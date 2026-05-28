// Tipos del dominio. No autogenerados — están escritos para ser legibles.
export type UserRole = "admin" | "encargado" | "empleado";

export type MovementKind =
  | "suma"
  | "resta"
  | "ajuste"
  | "importacion"
  | "apertura_caja"
  | "traslado";

export type UnitKind = "botella" | "caja";

export type StockStatus = "ok" | "critico" | "sin_stock";

export interface Branch {
  id: string;
  nombre: string;
  ciudad: string;
  activo: boolean;
}

export interface Profile {
  id: string;
  nombre: string;
  email: string;
  rol: UserRole;
  sucursal_principal: string | null;
  activo: boolean;
  permitir_negativo: boolean;
}

export interface Product {
  id: string;
  nombre: string;
  sku: string | null;
  categoria: string | null;
  marca: string | null;
  codigo_barra: string | null;
  codigo_qr: string | null;
  unidades_por_caja: number;
  stock_minimo: number;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Stock {
  id: string;
  product_id: string;
  branch_id: string;
  stock_botellas: number;
  stock_cajas: number;
  updated_at: string;
}

export interface ProductWithStock {
  product_id: string;
  nombre: string;
  sku: string | null;
  categoria: string | null;
  marca: string | null;
  codigo_barra: string | null;
  codigo_qr: string | null;
  unidades_por_caja: number;
  stock_minimo: number;
  activo: boolean;
  branch_id: string;
  branch_nombre: string;
  stock_botellas: number;
  stock_cajas: number;
  total_unidades: number;
  estado: StockStatus;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  product_id: string;
  branch_id: string;
  user_id: string | null;
  tipo_movimiento: MovementKind;
  tipo_unidad: UnitKind;
  cantidad: number;
  stock_anterior_botellas: number;
  stock_anterior_cajas: number;
  stock_nuevo_botellas: number;
  stock_nuevo_cajas: number;
  motivo: string | null;
  observacion: string | null;
  created_at: string;
}

// Motivos sugeridos en la UI
export const MOTIVOS_SUMA = [
  "Compra",
  "Reposición",
  "Ajuste",
  "Devolución",
  "Traslado",
  "Otro",
] as const;

export const MOTIVOS_RESTA = [
  "Venta",
  "Rotura",
  "Degustación",
  "Traslado",
  "Ajuste",
  "Otro",
] as const;
