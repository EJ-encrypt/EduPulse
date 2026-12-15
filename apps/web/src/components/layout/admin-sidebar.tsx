"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { logout } from "@/services/auth.service";

const navigation = [
  {
    name: "Dashboard",
    href: "/dashboard",
  },
  {
    name: "Students",
    href: "/dashboard/students",
  },
  {
    name: "Teachers",
    href: "/dashboard/teachers",
  },
  {
    name: "Classes",
    href: "/dashboard/classes",
  },
  {
    name: "Subjects",
    href: "/dashboard/subjects",
  },
  {
    name: "BECE Pulse",
    href: "/dashboard/bece-pulse",
  },
  {
    name: "Performance",
    href: "/dashboard/performance",
  },
  {
    name: "Quizzes",
    href: "/dashboard/quizzes",
  },
  {
    name: "Reports",
    href: "/dashboard/reports",
  },
  {
    name: "Settings",
    href: "/dashboard/settings",
  },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    try {
      await logout();
    } finally {
      router.push("/login");
    }
  }

  return (
    <aside className="flex min-h-screen w-64 flex-col border-r bg-white">

      <div className="border-b p-6">
        <h1 className="text-xl font-bold">
          EduPulse
        </h1>

        <p className="text-sm text-gray-500">
          School Administration
        </p>
      </div>


      <nav className="flex-1 p-4">

        <div className="space-y-1">

          {navigation.map((item) => {

            const isActive =
              pathname === item.href ||
              pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`block rounded-md px-4 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-black text-white"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {item.name}
              </Link>
            );

          })}

        </div>

      </nav>


      <div className="border-t p-4">

        <button
          onClick={handleLogout}
          className="w-full rounded-md px-4 py-2 text-left text-sm text-gray-600 hover:bg-gray-100"
        >
          Logout
        </button>

      </div>

    </aside>
  );
}