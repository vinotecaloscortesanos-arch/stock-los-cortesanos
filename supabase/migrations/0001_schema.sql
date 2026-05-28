-- ============================================================================
-- Los Cortesanos · Sistema de Stock
-- Migración 0001: esquema completo
-- ============================================================================
-- Idempotente: podés correrla más de una vez.

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ENUMs
-- ----------------------------------------------------------------------------
do $$ begin
  create type user_role as enum ('admin', 'encargado', 'empleado');
exception when duplicate_object then null; end $$;

do $$ begin
  create type movement_kind as enum (
    'suma', 'resta', 'ajuste', 'importacion', 'apertura_caja', 'traslado'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type unit_kind as enum ('botella', 'caja');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 2. SUCURSALES
-- ----------------------------------------------------------------------------
create table if not exists public.branches (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null unique,
  ciudad      text not null,
  activo      boolean not null default true,
  created_at  timestamptz not null default now()
);

insert into public.branches (nombre, ciudad)
values ('Los Cortesanos Esperanza', 'Esperanza'),
       ('Los Cortesanos Rafaela',  'Rafaela')
on conflict (nombre) do nothing;

-- ----------------------------------------------------------------------------
-- 3. PROFILES (extiende a auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  nombre               text not null,
  email                text not null,
  rol                  user_role not null default 'empleado',
  sucursal_principal   uuid references public.branches(id),
  activo               boolean not null default true,
  permitir_negativo    boolean not null default false, -- override admin
  created_at           timestamptz not null default now()
);

-- Trigger para crear profile cuando se da de alta un user en auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, nombre, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nombre', split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 4. PRODUCTS  (datos del producto, sin stock)
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id                  uuid primary key default gen_random_uuid(),
  nombre              text not null,
  sku                 text unique,
  categoria           text,
  marca               text,              -- "bodega" para vinos
  codigo_barra        text unique,
  codigo_qr           text unique,
  unidades_por_caja   integer not null default 6 check (unidades_por_caja > 0),
  stock_minimo        integer not null default 0 check (stock_minimo >= 0),
  activo              boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists products_nombre_trgm
  on public.products using gin (nombre gin_trgm_ops);
-- nota: si no querés instalar pg_trgm, comentá la línea anterior y la próxima.
create extension if not exists pg_trgm;

create index if not exists products_sku_idx          on public.products (sku);
create index if not exists products_codigo_barra_idx on public.products (codigo_barra);

-- ----------------------------------------------------------------------------
-- 5. STOCK (una fila por producto x sucursal)
-- ----------------------------------------------------------------------------
create table if not exists public.stock (
  id                            uuid primary key default gen_random_uuid(),
  product_id                    uuid not null references public.products(id) on delete cascade,
  branch_id                     uuid not null references public.branches(id) on delete restrict,
  stock_botellas                integer not null default 0 check (stock_botellas >= 0),
  stock_cajas                   integer not null default 0 check (stock_cajas    >= 0),
  updated_at                    timestamptz not null default now(),
  unique (product_id, branch_id)
);
-- Nota: total_unidades_equivalentes se calcula en la vista products_with_stock
-- y en el cliente (ver lib/stock.ts). No se almacena para evitar inconsistencia
-- si cambia unidades_por_caja del producto.

create index if not exists stock_branch_idx on public.stock (branch_id);

-- Crear automáticamente filas de stock 0 al crear un producto, una por sucursal
create or replace function public.seed_stock_for_new_product()
returns trigger
language plpgsql
as $$
begin
  insert into public.stock (product_id, branch_id, stock_botellas, stock_cajas)
  select new.id, b.id, 0, 0 from public.branches b
  on conflict (product_id, branch_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_seed_stock on public.products;
create trigger trg_seed_stock
  after insert on public.products
  for each row execute function public.seed_stock_for_new_product();

-- updated_at touch
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists trg_touch_products on public.products;
create trigger trg_touch_products before update on public.products
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_touch_stock on public.stock;
create trigger trg_touch_stock before update on public.stock
  for each row execute function public.touch_updated_at();

-- ----------------------------------------------------------------------------
-- 6. MOVIMIENTOS DE STOCK (historial inmutable)
-- ----------------------------------------------------------------------------
create table if not exists public.stock_movements (
  id                        uuid primary key default gen_random_uuid(),
  product_id                uuid not null references public.products(id) on delete restrict,
  branch_id                 uuid not null references public.branches(id) on delete restrict,
  user_id                   uuid references public.profiles(id) on delete set null,
  tipo_movimiento           movement_kind not null,
  tipo_unidad               unit_kind     not null,
  cantidad                  integer not null check (cantidad > 0),
  stock_anterior_botellas   integer not null,
  stock_anterior_cajas      integer not null,
  stock_nuevo_botellas      integer not null,
  stock_nuevo_cajas         integer not null,
  motivo                    text,
  observacion               text,
  created_at                timestamptz not null default now()
);

create index if not exists mov_product_idx  on public.stock_movements (product_id);
create index if not exists mov_branch_idx   on public.stock_movements (branch_id);
create index if not exists mov_user_idx     on public.stock_movements (user_id);
create index if not exists mov_created_idx  on public.stock_movements (created_at desc);

-- ----------------------------------------------------------------------------
-- 7. RPC: aplicar movimiento (operación atómica)
-- ----------------------------------------------------------------------------
-- Esta función es la ÚNICA forma en que la app modifica stock. Garantiza:
--   * actualización atómica de stock + escritura de movimiento
--   * no permite stock negativo salvo que el profile.permitir_negativo = true
--   * registra stock anterior/nuevo
create or replace function public.apply_stock_movement(
  p_product_id      uuid,
  p_branch_id       uuid,
  p_tipo_movimiento movement_kind,
  p_tipo_unidad     unit_kind,
  p_cantidad        integer,
  p_motivo          text default null,
  p_observacion     text default null
) returns public.stock_movements
language plpgsql
security definer set search_path = public
as $$
declare
  v_stock   public.stock%rowtype;
  v_profile public.profiles%rowtype;
  v_new_bot integer;
  v_new_caj integer;
  v_signo   integer;
  v_mov     public.stock_movements%rowtype;
begin
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'cantidad_invalida';
  end if;

  select * into v_profile from public.profiles where id = auth.uid();
  if v_profile.id is null or v_profile.activo = false then
    raise exception 'usuario_no_autorizado';
  end if;

  -- Sólo admin puede usar 'ajuste' negativo arbitrario
  if p_tipo_movimiento = 'ajuste' and v_profile.rol <> 'admin' then
    raise exception 'solo_admin_puede_ajustar';
  end if;

  -- Lock pesimista sobre la fila de stock
  select * into v_stock
    from public.stock
   where product_id = p_product_id and branch_id = p_branch_id
   for update;

  if v_stock.id is null then
    -- Si no existe (producto nuevo), crearla
    insert into public.stock (product_id, branch_id) values (p_product_id, p_branch_id)
    returning * into v_stock;
  end if;

  -- Determinar signo según tipo de movimiento
  v_signo := case
    when p_tipo_movimiento in ('suma','importacion','traslado') then  1
    when p_tipo_movimiento in ('resta')                          then -1
    when p_tipo_movimiento  = 'ajuste'                           then  1 -- el motivo dirá
    when p_tipo_movimiento  = 'apertura_caja'                    then  0 -- caso especial
    else 1 end;

  v_new_bot := v_stock.stock_botellas;
  v_new_caj := v_stock.stock_cajas;

  if p_tipo_movimiento = 'apertura_caja' then
    -- Convierte 1 caja en N botellas. p_cantidad = cajas a abrir.
    declare upc integer;
    begin
      select unidades_por_caja into upc from public.products where id = p_product_id;
      v_new_caj := v_stock.stock_cajas    - p_cantidad;
      v_new_bot := v_stock.stock_botellas + p_cantidad * upc;
    end;
  else
    if p_tipo_unidad = 'botella' then
      v_new_bot := v_stock.stock_botellas + v_signo * p_cantidad;
    else
      v_new_caj := v_stock.stock_cajas    + v_signo * p_cantidad;
    end if;
  end if;

  -- Bloquear negativo salvo override
  if (v_new_bot < 0 or v_new_caj < 0) and v_profile.permitir_negativo = false then
    raise exception 'stock_negativo_no_permitido';
  end if;

  update public.stock
     set stock_botellas = v_new_bot,
         stock_cajas    = v_new_caj,
         updated_at     = now()
   where id = v_stock.id;

  insert into public.stock_movements (
    product_id, branch_id, user_id,
    tipo_movimiento, tipo_unidad, cantidad,
    stock_anterior_botellas, stock_anterior_cajas,
    stock_nuevo_botellas,    stock_nuevo_cajas,
    motivo, observacion
  ) values (
    p_product_id, p_branch_id, v_profile.id,
    p_tipo_movimiento, p_tipo_unidad, p_cantidad,
    v_stock.stock_botellas, v_stock.stock_cajas,
    v_new_bot,              v_new_caj,
    p_motivo, p_observacion
  ) returning * into v_mov;

  return v_mov;
end;
$$;

grant execute on function public.apply_stock_movement(
  uuid, uuid, movement_kind, unit_kind, integer, text, text
) to authenticated;

-- ----------------------------------------------------------------------------
-- 8. RPC helper: upsert masivo de producto + stock (para importación Excel)
-- ----------------------------------------------------------------------------
create or replace function public.upsert_product_with_stock(
  p_nombre            text,
  p_sku               text,
  p_categoria         text,
  p_marca             text,
  p_codigo_barra      text,
  p_codigo_qr         text,
  p_unidades_por_caja integer,
  p_stock_minimo      integer,
  p_branch_id         uuid,
  p_stock_botellas    integer,
  p_stock_cajas       integer
) returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_prod_id uuid;
  v_profile public.profiles%rowtype;
begin
  select * into v_profile from public.profiles where id = auth.uid();
  if v_profile.id is null or v_profile.rol not in ('admin','encargado') then
    raise exception 'solo_admin_encargado_puede_importar';
  end if;

  -- Buscar por SKU primero, después por código de barra
  select id into v_prod_id from public.products where sku = p_sku and p_sku is not null limit 1;
  if v_prod_id is null and p_codigo_barra is not null then
    select id into v_prod_id from public.products where codigo_barra = p_codigo_barra limit 1;
  end if;

  if v_prod_id is null then
    insert into public.products (nombre, sku, categoria, marca, codigo_barra, codigo_qr,
                                 unidades_por_caja, stock_minimo)
    values (p_nombre, p_sku, p_categoria, p_marca, p_codigo_barra, p_codigo_qr,
            coalesce(p_unidades_por_caja, 6), coalesce(p_stock_minimo, 0))
    returning id into v_prod_id;
  else
    update public.products set
      nombre            = coalesce(p_nombre, nombre),
      categoria         = coalesce(p_categoria, categoria),
      marca             = coalesce(p_marca, marca),
      codigo_barra      = coalesce(p_codigo_barra, codigo_barra),
      codigo_qr         = coalesce(p_codigo_qr, codigo_qr),
      unidades_por_caja = coalesce(p_unidades_por_caja, unidades_por_caja),
      stock_minimo      = coalesce(p_stock_minimo, stock_minimo)
    where id = v_prod_id;
  end if;

  -- upsert de stock para la sucursal
  insert into public.stock (product_id, branch_id, stock_botellas, stock_cajas)
  values (v_prod_id, p_branch_id, coalesce(p_stock_botellas, 0), coalesce(p_stock_cajas, 0))
  on conflict (product_id, branch_id) do update
    set stock_botellas = excluded.stock_botellas,
        stock_cajas    = excluded.stock_cajas,
        updated_at     = now();

  -- Registrar movimiento de tipo importación (sumar la diferencia)
  insert into public.stock_movements (
    product_id, branch_id, user_id, tipo_movimiento, tipo_unidad, cantidad,
    stock_anterior_botellas, stock_anterior_cajas, stock_nuevo_botellas, stock_nuevo_cajas,
    motivo
  ) values (
    v_prod_id, p_branch_id, v_profile.id, 'importacion', 'botella',
    greatest(1, coalesce(p_stock_botellas,0) + coalesce(p_stock_cajas,0)),
    0, 0, coalesce(p_stock_botellas,0), coalesce(p_stock_cajas,0),
    'Importación desde Excel'
  );

  return v_prod_id;
end;
$$;

grant execute on function public.upsert_product_with_stock(
  text,text,text,text,text,text,integer,integer,uuid,integer,integer
) to authenticated;

-- ----------------------------------------------------------------------------
-- 9. RLS
-- ----------------------------------------------------------------------------
alter table public.branches        enable row level security;
alter table public.profiles        enable row level security;
alter table public.products        enable row level security;
alter table public.stock           enable row level security;
alter table public.stock_movements enable row level security;

-- helper para obtener rol del user actual
create or replace function public.current_role()
returns user_role language sql stable security definer set search_path=public as $$
  select rol from public.profiles where id = auth.uid();
$$;

-- branches: lectura para todos los autenticados, escritura sólo admin
drop policy if exists branches_read on public.branches;
create policy branches_read on public.branches
  for select to authenticated using (true);

drop policy if exists branches_write on public.branches;
create policy branches_write on public.branches
  for all to authenticated
  using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

-- profiles: cada uno ve su perfil; admin ve todos; admin escribe todos.
drop policy if exists profiles_read_self on public.profiles;
create policy profiles_read_self on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.current_role() = 'admin');

drop policy if exists profiles_admin_write on public.profiles;
create policy profiles_admin_write on public.profiles
  for all to authenticated
  using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

-- products: todos los autenticados leen. Admin/encargado pueden insertar/editar.
-- Sólo admin puede borrar (soft delete = activo=false está cubierto por update).
drop policy if exists products_read on public.products;
create policy products_read on public.products
  for select to authenticated using (true);

drop policy if exists products_insert on public.products;
create policy products_insert on public.products
  for insert to authenticated
  with check (public.current_role() in ('admin','encargado'));

drop policy if exists products_update on public.products;
create policy products_update on public.products
  for update to authenticated
  using (public.current_role() in ('admin','encargado'))
  with check (public.current_role() in ('admin','encargado'));

drop policy if exists products_delete on public.products;
create policy products_delete on public.products
  for delete to authenticated
  using (public.current_role() = 'admin');

-- stock: lectura para todos. Escritura SÓLO vía RPC apply_stock_movement
-- (que corre como security definer). Por eso bloqueamos UPDATE/INSERT/DELETE
-- directos desde clientes.
drop policy if exists stock_read on public.stock;
create policy stock_read on public.stock
  for select to authenticated using (true);

-- Sin policies de write → bloqueado para clientes. La RPC bypassea por SECURITY DEFINER.

-- stock_movements: lectura para todos los autenticados; insert via RPC.
drop policy if exists movs_read on public.stock_movements;
create policy movs_read on public.stock_movements
  for select to authenticated using (true);

-- ----------------------------------------------------------------------------
-- 10. REALTIME publication
-- ----------------------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.products;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.stock;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.stock_movements;
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 11. VISTA cómoda
-- ----------------------------------------------------------------------------
create or replace view public.products_with_stock as
select
  p.id                              as product_id,
  p.nombre, p.sku, p.categoria, p.marca,
  p.codigo_barra, p.codigo_qr,
  p.unidades_por_caja, p.stock_minimo, p.activo,
  b.id                              as branch_id,
  b.nombre                          as branch_nombre,
  s.stock_botellas, s.stock_cajas,
  (s.stock_botellas + s.stock_cajas * p.unidades_por_caja) as total_unidades,
  case
    when (s.stock_botellas + s.stock_cajas * p.unidades_por_caja) = 0 then 'sin_stock'
    when (s.stock_botellas + s.stock_cajas * p.unidades_por_caja) <= p.stock_minimo then 'critico'
    else 'ok'
  end                               as estado,
  s.updated_at
from public.products p
cross join public.branches b
left join public.stock s on s.product_id = p.id and s.branch_id = b.id
where p.activo = true;

-- ----------------------------------------------------------------------------
-- 12. Seeds opcionales (productos de ejemplo)
-- ----------------------------------------------------------------------------
insert into public.products (nombre, sku, categoria, marca, unidades_por_caja, stock_minimo)
values
 ('Malbec Reserva 750cc',  'MR-750',  'Vino tinto',  'Bodega Norte', 6, 6),
 ('Jägermeister 700cc',     'JAG-700', 'Licor',       'Jägermeister', 6, 3),
 ('Cinzano Rosso 950cc',    'CIN-950', 'Vermouth',    'Cinzano',      6, 6),
 ('Chandon Extra Brut',     'CHA-EB',  'Espumante',   'Chandon',      6, 6)
on conflict (sku) do nothing;
