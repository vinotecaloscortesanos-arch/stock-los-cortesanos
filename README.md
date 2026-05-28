# Los Cortesanos · Gestión de Stock

App interna mobile-first para gestionar el stock de las dos sucursales de la vinoteca **Los Cortesanos** (Esperanza y Rafaela).

> Stack: Next.js 14 (App Router) · TypeScript · Tailwind CSS · Supabase (Auth + Postgres + Realtime + RLS) · ZXing para escaneo de códigos · SheetJS para importar Excel.

---

## 1. Características

- Login con email/contraseña.
- Roles: **Administrador**, **Encargado**, **Empleado** (enforced por RLS y por la RPC `apply_stock_movement`).
- Stock separado por sucursal con cambios en **tiempo real** (Supabase Realtime).
- Stock en **botellas sueltas** + **cajas cerradas**, con `unidades_por_caja` configurable por producto.
- Suma/resta con motivo y observación; el sistema guarda *stock anterior* y *stock nuevo* en cada movimiento.
- **Escaneo de códigos de barra/QR** desde la cámara del celular (ZXing).
- Importación de **Excel** con mapeo de columnas y autodetección de headers (`xlsx` parseado en cliente).
- Historial filtrable por sucursal, tipo y producto.
- Stock negativo bloqueado por defecto; un admin puede habilitar el flag `permitir_negativo` por usuario.

---

## 2. Estructura del proyecto

```
los-cortesanos-stock/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                        # redirige según sesión
│   ├── login/page.tsx
│   ├── auth/callback/route.ts
│   └── dashboard/
│       ├── layout.tsx                  # auth guard + shell
│       ├── page.tsx                    # pantalla principal
│       ├── scanner/page.tsx
│       ├── historial/page.tsx
│       ├── importar/page.tsx           # Excel
│       ├── usuarios/page.tsx           # sólo admin
│       ├── configuracion/page.tsx
│       └── producto/
│           ├── nuevo/page.tsx
│           └── [id]/page.tsx
├── components/
│   ├── DashboardShell.tsx
│   ├── Header.tsx
│   ├── BranchSelector.tsx
│   ├── BottomNav.tsx
│   ├── StatsCards.tsx
│   ├── ProductCard.tsx
│   ├── BarcodeScanner.tsx
│   ├── StockMovementModal.tsx
│   └── AssignCodeModal.tsx
├── hooks/
│   ├── useStock.ts                     # con realtime
│   ├── useBranches.ts
│   └── useProfile.ts
├── lib/
│   ├── stock.ts                        # helpers de cálculo / estado
│   ├── store.ts                        # zustand: sucursal seleccionada
│   └── supabase/{client,server,middleware}.ts
├── middleware.ts                       # protección de rutas
├── supabase/migrations/0001_schema.sql # base de datos completa
├── types/db.ts                         # tipos del dominio
├── tailwind.config.ts · postcss.config.js · tsconfig.json
├── package.json · next.config.js
└── .env.local.example
```

---

## 3. Instalación local

### 3.1 Prerequisitos
- Node.js 18+ y npm.
- Cuenta gratis en [supabase.com](https://supabase.com).

### 3.2 Crear el proyecto en Supabase

1. Entrá a tu dashboard → **New project** → ponele nombre, contraseña y región.
2. Ir a **SQL Editor** → pegá todo el contenido de `supabase/migrations/0001_schema.sql` → **Run**. Esto crea tablas, RLS, triggers y la RPC `apply_stock_movement`.
3. En **Database → Replication**, verificá que la publicación `supabase_realtime` incluya `products`, `stock` y `stock_movements` (la migración los agrega).
4. En **Authentication → Providers**, dejá **Email** activo. Desactivá *Confirm email* si no querés que los empleados confirmen mail (interno).
5. En **Authentication → Users → Add user**, creá tu primer usuario (será administrador en el paso siguiente).

### 3.3 Asignar el primer admin

Después de crear el primer usuario, en el **SQL Editor** corré:

```sql
update public.profiles
   set rol = 'admin', activo = true
 where email = 'tu_email@empresa.com';
```

A partir de ahí, desde la app (sección **Usuarios**) podés cambiar roles del resto.

### 3.4 Configurar el front

```bash
cd los-cortesanos-stock
cp .env.local.example .env.local
# editá .env.local y pegá NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY
npm install
npm run dev
```

Abrí <http://localhost:3000>.

> Tip: para probar desde el celular en la misma red, corré `npm run dev -- -H 0.0.0.0` y entrá desde `http://IP-DE-TU-PC:3000`. La cámara requiere HTTPS o `localhost`; para probar el escáner desde celular usá **un túnel** como `ngrok` o desplegá en Vercel.

---

## 4. Deploy en Vercel

1. Push del repo a GitHub.
2. En Vercel → **Add New Project** → seleccioná el repo.
3. En **Environment Variables**, pegá las mismas dos variables que en `.env.local`.
4. Deploy. Listo.

Como Vercel sirve HTTPS, el escáner ya funciona desde celular.

---

## 5. Importar Excel

1. Entrá a **Importar** (sólo admin / encargado).
2. Elegí la **sucursal destino** (`Esperanza` o `Rafaela`).
3. Subí el `.xlsx`.
4. El sistema autodetecta las columnas. Verificá el mapeo y tocá **Importar**.
5. Por cada fila se llama a la RPC `upsert_product_with_stock`:
   - Si existe el producto por SKU o código de barra → actualiza datos y reemplaza el stock de **esa sucursal** (no toca la otra).
   - Si no existe → lo crea.
   - Registra el movimiento como `importacion`.

Campos soportados (cualquier subset alcanza, mínimo el `nombre_producto`):
`nombre`, `sku`, `categoría`, `marca/bodega`, `código_barra`, `código_qr`, `unidades_por_caja`, `stock_minimo`, `stock_botellas`, `stock_cajas`.

---

## 6. Flujos típicos

### Recibir mercadería
Escanear → aparece el producto → **Sumar** → **Cajas cerradas** → cantidad → motivo "Compra" / "Reposición" → confirmar.

### Vender / descontar
Escanear → producto → **Restar** → Botellas → cantidad → motivo "Venta" → confirmar.

### Abrir caja para vender sueltas
Es un movimiento explícito (`apertura_caja` en la base) que descuenta 1 caja y suma `unidades_por_caja` botellas. Lo dejé como RPC pero la UI todavía no expone el botón — agregalo en `ProductCard` si lo necesitan rápido.

---

## 7. Modelo de datos (resumen)

- **branches**: `Esperanza`, `Rafaela` (seed automático).
- **profiles**: extiende `auth.users`. Campos: `nombre`, `email`, `rol`, `sucursal_principal`, `activo`, `permitir_negativo`.
- **products**: ficha del producto, **sin stock** (es global a la empresa).
- **stock**: una fila por `(product_id, branch_id)` con `stock_botellas` + `stock_cajas`.
- **stock_movements**: historial inmutable de movimientos.
- **products_with_stock** (view): producto + stock + estado calculado.
- **apply_stock_movement(...)**: única función que modifica stock. Atómica, valida rol, bloquea negativo.

---

## 8. Seguridad

- RLS activo en todas las tablas.
- `stock` y `stock_movements`: **lectura para todos los autenticados**, **escritura sólo vía RPC** (security definer).
- Borrar productos: sólo `admin`.
- Importar / editar productos: `admin` y `encargado`.
- Tokens en cookies httpOnly vía `@supabase/ssr`.

---

## 9. Tests rápidos a mano

Antes de poner en producción, te recomiendo:
1. Crear 2 users (admin + empleado) y verificar que el empleado **no** puede borrar productos.
2. Subir un Excel chico (3 filas) a Esperanza y otro a Rafaela. Confirmar que los stocks no se pisan.
3. Desde un celular y una computadora a la vez: hacer un suma desde la PC y ver el celular actualizarse solo (realtime).
4. Intentar restar más de lo que hay → debe rebotar con "stock_negativo_no_permitido".

---

## 10. Próximos pasos (no incluidos pero fáciles de agregar)

- Export del historial a CSV.
- Selector de rango de fechas en historial (hoy filtra por sucursal/tipo/búsqueda).
- Foto del producto (Supabase Storage).
- Modal de "abrir caja" en `ProductCard`.
- Modo offline con `IndexedDB` + reenvío al volver online.
- PWA (`next-pwa`) para instalar en home screen.
#   s t o c k - l o s - c o r t e s a n o s  
 