"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Camera, History, Upload, Settings, Users } from "lucide-react";
import clsx from "clsx";

interface Props { isAdmin?: boolean; }

export default function BottomNav({ isAdmin = false }: Props) {
  const pathname = usePathname();

  const items = [
    { href: "/dashboard",            label: "Stock",    Icon: Home    },
    { href: "/dashboard/scanner",    label: "Escanear", Icon: Camera  },
    { href: "/dashboard/historial",  label: "Historial",Icon: History },
    ...(isAdmin ? [
      { href: "/dashboard/importar", label: "Importar", Icon: Upload  },
      { href: "/dashboard/usuarios", label: "Usuarios", Icon: Users   },
    ] : []),
    { href: "/dashboard/configuracion", label: "Ajustes", Icon: Settings },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 bg-paper-50/95 backdrop-blur
                    border-t border-paper-200 pb-[max(0px,env(safe-area-inset-bottom))]">
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(({ href, label, Icon }) => {
          const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
          return (
            <li key={href}>
              <Link
                href={href}
                className={clsx(
                  "flex flex-col items-center justify-center py-2 text-[10px] gap-0.5",
                  active ? "text-ink-900" : "text-ink-500",
                )}>
                <Icon size={20} strokeWidth={active ? 2.2 : 1.7}/>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
