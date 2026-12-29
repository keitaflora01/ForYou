"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

export const ADMIN_NAV = [
  { href: "/gestion_foryou", label: "Vue d’ensemble", icon: "▦" },
  { href: "/gestion_foryou/categories", label: "Catégories", icon: "◧" },
  { href: "/gestion_foryou/templates", label: "Modèles", icon: "▤" },
  { href: "/gestion_foryou/cards", label: "Cartes", icon: "✉" },
  { href: "/gestion_foryou/downloads", label: "Téléchargements", icon: "↓" },
  { href: "/gestion_foryou/users", label: "Utilisateurs", icon: "♙" },
  { href: "/gestion_foryou/sessions", label: "Sessions anonymes", icon: "◉" },
  { href: "/gestion_foryou/payments", label: "Paiements", icon: "₣" },
  { href: "/gestion_foryou/ai-generations", label: "Générations IA", icon: "✦" },
  { href: "/gestion_foryou/settings", label: "Paramètres", icon: "⚙" },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/gestion_foryou") return pathname === "/gestion_foryou";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration" className="flex flex-col gap-1">
      {ADMIN_NAV.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition ${active ? "bg-white/10 text-white" : "text-stone-300 hover:bg-white/5 hover:text-white"}`}
          >
            <span aria-hidden className="w-5 text-center text-base">{item.icon}</span>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand() {
  return (
    <Link href="/gestion_foryou" className="flex items-center gap-2 px-3 py-1 text-white">
      <span className="flex size-8 items-center justify-center rounded-lg bg-white text-sm font-bold text-stone-900">F</span>
      <span className="font-semibold">ForYou <span className="font-normal text-stone-400">Admin</span></span>
    </Link>
  );
}

export function AdminShell({ topbar, children }: { topbar: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      {/* Barre latérale fixe (bureau) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-6 bg-stone-900 p-4 lg:flex">
        <Brand />
        <Nav />
        <Link href="/" className="mt-auto px-3 text-xs text-stone-400 hover:text-white">← Voir le site public</Link>
      </aside>

      {/* Barre latérale mobile */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu d’administration">
          <button aria-label="Fermer le menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-72 max-w-[85%] flex-col gap-6 bg-stone-900 p-4">
            <div className="flex items-center justify-between">
              <Brand />
              <button onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-stone-300 hover:bg-white/10" aria-label="Fermer">✕</button>
            </div>
            <Nav onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-stone-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button onClick={() => setOpen(true)} className="rounded-lg border border-stone-300 px-3 py-2 text-sm lg:hidden" aria-label="Ouvrir le menu">☰</button>
          {topbar}
        </header>
        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
