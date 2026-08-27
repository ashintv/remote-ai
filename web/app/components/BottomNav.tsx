"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, User } from "lucide-react";

export const navItems = [
  { href: "/dashboard", icon: LayoutGrid, label: "Sessions" },
  { href: "/profile", icon: User, label: "Profile" },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 p-3 bg-[#111113]/90 backdrop-blur-md border-t border-white/[0.06] lg:hidden">
      <div className="flex items-center justify-around max-w-md mx-auto">
        {navItems.map(({ href, icon: Icon, label }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
                active
                  ? "bg-white/[0.08] text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Icon size={16} className={active ? "text-white" : "text-zinc-400"} />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
