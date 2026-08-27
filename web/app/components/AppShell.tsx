"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ReactNode } from "react";
import { LayoutGrid, User, Terminal, LogOut } from "lucide-react";
import { useClerk, useUser } from "@clerk/nextjs";
import { BottomNav, navItems } from "./BottomNav";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user } = useUser();
  const { signOut } = useClerk();

  const handleSignOut = () => {
    signOut({ redirectUrl: "/sign-in" });
  };

  return (
    <div className="min-h-screen bg-[#0d0d0e] text-zinc-100 flex flex-col lg:flex-row">
      {/* Mobile Top Bar */}
      <header className="flex h-14 items-center justify-between border-b border-white/[0.06] bg-[#111113] px-4 lg:hidden sticky top-0 z-40 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-white/10 flex items-center justify-center text-white">
            <Terminal size={14} />
          </div>
          <span className="font-semibold text-sm text-white tracking-tight">RemoteAI</span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/profile"
            className="flex items-center gap-2 p-1 rounded-lg hover:bg-white/[0.06] transition-colors"
          >
            {user?.imageUrl ? (
              <Image
                src={user.imageUrl}
                alt={user.fullName ?? "User"}
                width={26}
                height={26}
                className="h-6.5 w-6.5 rounded-full object-cover border border-white/10"
              />
            ) : (
              <div className="h-6.5 w-6.5 rounded-full bg-white/10 flex items-center justify-center text-xs font-medium text-zinc-300">
                {user?.firstName?.[0] ?? "U"}
              </div>
            )}
          </Link>
          <button
            onClick={handleSignOut}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
            title="Log out"
            aria-label="Log out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-white/[0.06] bg-[#111113] p-4">
        {/* App Logo */}
        <div className="flex items-center gap-2.5 px-3 py-3 mb-6">
          <div className="h-7 w-7 rounded-lg bg-white/10 flex items-center justify-center text-white">
            <Terminal size={15} />
          </div>
          <div>
            <span className="font-semibold text-sm text-zinc-100 tracking-tight">RemoteAI</span>
            <span className="ml-2 text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-400">
              Live
            </span>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1">
          {navItems.map(({ href, icon: Icon, label }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-white/[0.08] text-white"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]"
                }`}
              >
                <Icon size={16} className={active ? "text-white" : "text-zinc-400"} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Account & Logout Footer */}
        <div className="mt-auto pt-4 border-t border-white/[0.06]">
          <div className="flex items-center justify-between p-2 rounded-xl bg-white/[0.02] border border-white/[0.04]">
            <Link href="/profile" className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-80 transition-opacity">
              {user?.imageUrl ? (
                <Image
                  src={user.imageUrl}
                  alt={user.fullName ?? "User"}
                  width={32}
                  height={32}
                  className="h-8 w-8 rounded-lg object-cover border border-white/10 shrink-0"
                />
              ) : (
                <div className="h-8 w-8 rounded-lg bg-white/10 flex items-center justify-center text-xs font-semibold text-zinc-200 shrink-0">
                  {user?.firstName?.[0] ?? "U"}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-zinc-200 truncate">{user?.fullName ?? "Account"}</p>
                <p className="text-[11px] text-zinc-500 truncate">{user?.primaryEmailAddress?.emailAddress ?? "Active"}</p>
              </div>
            </Link>

            <button
              onClick={handleSignOut}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0 ml-1"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        <main className="flex-1 p-4 sm:p-6 md:p-8 max-w-6xl w-full mx-auto pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
