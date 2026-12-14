"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  LayoutDashboard, Boxes, ShoppingCart, Truck, PackageOpen, Undo2, ShieldAlert, Package,
  Users, Building2, BarChart3, History, UserCog, LogOut, Menu, X, Wrench,
} from "lucide-react";
import { can, canReturn, ROLE_LABELS, type Role } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/client";
import { cx } from "./ui";

interface NavItem {
  href: string;
  label: string;
  icon: typeof Boxes;
  show: (role: Role) => boolean;
  badge?: number;
}

export function AppShell({
  role, name, pendingApprovals, children,
}: { role: Role; name: string; pendingApprovals: number; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const items: NavItem[] = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard, show: () => true },
    { href: "/stock", label: "Stock", icon: Boxes, show: () => true },
    { href: "/sales", label: "Sales", icon: ShoppingCart, show: (r) => can(r, "sell") },
    { href: "/purchases", label: "Purchases", icon: Truck, show: (r) => can(r, "viewPurchases") },
    { href: "/box-opening", label: "Open boxes", icon: PackageOpen, show: (r) => can(r, "openBox") },
    { href: "/returns", label: "Returns", icon: Undo2, show: (r) => canReturn(r) },
    {
      href: "/adjustments", label: "Damage & corrections", icon: ShieldAlert,
      show: (r) => can(r, "requestAdjustment") || can(r, "approve"),
      badge: can(role, "approve") ? pendingApprovals : 0,
    },
    { href: "/products", label: "Products", icon: Package, show: (r) => can(r, "manageProducts") },
    { href: "/customers", label: "Customers", icon: Users, show: (r) => can(r, "manageCustomers") },
    { href: "/suppliers", label: "Suppliers", icon: Building2, show: (r) => can(r, "manageSuppliers") },
    { href: "/reports", label: "Reports", icon: BarChart3, show: (r) => can(r, "reports") },
    { href: "/activity", label: "Activity log", icon: History, show: (r) => can(r, "activity") },
    { href: "/users", label: "Users", icon: UserCog, show: (r) => can(r, "users") },
  ];

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-4">
      {items.filter((i) => i.show(role)).map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cx(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
              isActive(item.href) ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1">{item.label}</span>
            {!!item.badge && (
              <span className="rounded-full bg-brand-500 px-2 py-0.5 text-xs font-semibold text-white">{item.badge}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-t border-white/10 p-3">
      <div className="px-3 pb-2">
        <div className="truncate text-sm font-medium text-white">{name}</div>
        <div className="text-xs text-slate-400">{ROLE_LABELS[role]}</div>
      </div>
      <button
        onClick={signOut}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
      >
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </div>
  );

  const brand = (
    <Link href="/" className="flex items-center gap-2 px-6 py-5 text-white">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600">
        <Wrench className="h-4 w-4" />
      </span>
      <span className="font-semibold tracking-tight">Parts Inventory</span>
    </Link>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      {/* desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-slate-900 lg:flex">
        {brand}
        {nav}
        {footer}
      </aside>

      {/* mobile top bar */}
      <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 text-white">
            <Wrench className="h-3.5 w-3.5" />
          </span>
          Parts Inventory
        </Link>
        <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-slate-100">
          <Menu className="h-5 w-5" />
          {pendingApprovals > 0 && can(role, "approve") && (
            <span className="sr-only">{pendingApprovals} pending approvals</span>
          )}
        </button>
      </header>

      {/* mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col bg-slate-900">
            <div className="flex items-center justify-between pr-3">
              {brand}
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-lg p-2 text-slate-300 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
            {footer}
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
