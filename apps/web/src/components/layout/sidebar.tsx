"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { LogOut } from "lucide-react";

export interface SidebarNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

interface SidebarProps {
  brand?: string;
  roleLabel: string;
  navItems: SidebarNavItem[];
  onLogout: () => void;
}

export default function Sidebar({
  brand = "EduPulse",
  roleLabel,
  navItems,
  onLogout,
}: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="flex min-h-screen w-64 flex-col border-r bg-white">

      <div className="border-b p-6">
        <h1 className="text-xl font-bold">
          {brand}
        </h1>

        <p className="text-sm text-gray-500">
          {roleLabel}
        </p>
      </div>

      <nav className="flex-1 p-4">
        <div className="space-y-1">
          {navItems.map((item) => {

            const isActive =
              pathname === item.href;

            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-md px-4 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-black text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );

          })}
        </div>
      </nav>

      <div className="border-t p-4">
        <button
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-md px-4 py-2 text-left text-sm text-gray-600 hover:bg-gray-100"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Logout
        </button>
      </div>

    </aside>
  );
}
