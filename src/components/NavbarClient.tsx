"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  BookmarkCheck,
  ClipboardCheck,
  LogOut,
  LogIn,
  X,
} from "lucide-react";
import type { AuthenticatedUser } from "@/lib/auth-guards";

interface NavbarClientProps {
  user: AuthenticatedUser | null;
  signOutAction: () => Promise<void>;
}

export function NavbarClient({ user, signOutAction }: NavbarClientProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/syllabus", label: "Syllabus", icon: BookOpen },
    { href: "/test/new", label: "Mock Test", icon: ClipboardCheck },
    { href: "/practice/review", label: "Study Deck", icon: BookmarkCheck },
  ];

  if (user?.role === "admin") {
    navItems.push({ href: "/admin", label: "Admin", icon: ShieldCheck });
  }

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="glass-nav sticky top-0 z-40 border-b border-[#e4dfd3] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#17191c] hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f4c5c] text-white shadow-[0_8px_18px_rgba(15,76,92,0.22)]">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-editorial text-base font-semibold tracking-tight sm:text-lg">
              KUK MBA Prep Studio
            </span>
            <span className="text-[11px] font-medium text-[#6e7580]">
              Kurukshetra University Exam Prep
            </span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#e6f1f4] text-[#0f4c5c]"
                    : "text-[#4f5661] hover:bg-[#f3efe6] hover:text-[#17191c]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Auth */}
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-full border border-[#e4dfd3] bg-white px-3 py-1">
                <span className="max-w-[140px] truncate text-xs font-semibold text-[#17191c]">
                  {user.name}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    user.role === "admin"
                      ? "bg-[#fef3c7] text-[#92400e]"
                      : "bg-[#e6f1f4] text-[#0f4c5c]"
                  }`}
                >
                  {user.role}
                </span>
              </div>
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e4dfd3] bg-white px-3 py-1.5 text-xs font-semibold text-[#4f5661] hover:border-[#c8c0b0] hover:text-[#17191c]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </button>
              </form>
            </div>
          ) : (
            <Link
              href="/signin"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f4c5c] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a3844]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Sign in with Google
            </Link>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#e4dfd3] bg-white text-[#17191c] md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Nav Drawer */}
      {mobileOpen ? (
        <div
          id="mobile-nav-drawer"
          className="border-t border-[#e4dfd3] bg-white px-4 py-3 md:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active
                      ? "bg-[#e6f1f4] text-[#0f4c5c]"
                      : "text-[#4f5661] hover:bg-[#f3efe6]"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 border-t border-[#e4dfd3] pt-3">
            {user ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#17191c]">
                    {user.name}
                  </span>
                  <span className="rounded bg-[#e6f1f4] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#0f4c5c]">
                    {user.role}
                  </span>
                </div>
                <form action={signOutAction}>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e4dfd3] px-3 py-1.5 text-xs font-semibold text-[#4f5661]"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign out
                  </button>
                </form>
              </div>
            ) : (
              <Link
                href="/signin"
                onClick={() => setMobileOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f4c5c] px-4 py-2.5 text-sm font-semibold text-white"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                Sign in with Google
              </Link>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
