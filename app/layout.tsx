import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gestión de Stock · Los Cortesanos",
  description: "Sistema interno de gestión de inventario.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#FAFAF7",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="min-h-screen">
        {children}
        <Toaster
          position="top-center"
          richColors
          theme="light"
          toastOptions={{ style: { borderRadius: 14 } }}
        />
      </body>
    </html>
  );
}
