import Link from "next/link";
import type { ReactNode } from "react";
import { STATUS_LABELS } from "./format";

/** Briques d'interface de l'administration (composants serveur, sans état). */

export type Crumb = { label: string; href?: string };

export function PageHeader({ title, description, crumbs, actions }: { title: string; description?: string; crumbs?: Crumb[]; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <nav aria-label="Fil d’Ariane" className="mb-2 text-xs text-stone-500">
          <ol className="flex flex-wrap items-center gap-1">
            <li><Link href="/gestion_foryou" className="hover:text-stone-900">Administration</Link></li>
            {crumbs?.map((c) => (
              <li key={c.label} className="flex items-center gap-1">
                <span aria-hidden>/</span>
                {c.href ? <Link href={c.href} className="hover:text-stone-900">{c.label}</Link> : <span aria-current="page" className="text-stone-700">{c.label}</span>}
              </li>
            ))}
          </ol>
        </nav>
        <h1 className="truncate text-2xl font-semibold tracking-tight text-stone-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-stone-500">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ title, description, children, actions, className = "" }: { title?: string; description?: string; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-stone-200 bg-white shadow-sm ${className}`}>
      {(title || actions) && (
        <div className="flex items-start justify-between gap-3 border-b border-stone-100 px-5 py-4">
          <div>
            {title && <h2 className="text-sm font-semibold text-stone-900">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-stone-500">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function StatCard({ label, value, hint, href }: { label: string; value: string | number; hint?: string; href?: string }) {
  const body = (
    <>
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-2 text-3xl font-semibold tabular-nums text-stone-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </>
  );
  const cls = "block rounded-2xl border border-stone-200 bg-white p-5 shadow-sm";
  return href ? <Link href={href} className={`${cls} transition hover:border-stone-400`}>{body}</Link> : <div className={cls}>{body}</div>;
}

const tones = {
  green: "bg-green-50 text-green-800 ring-green-600/20",
  red: "bg-red-50 text-red-800 ring-red-600/20",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/20",
  blue: "bg-blue-50 text-blue-800 ring-blue-600/20",
  stone: "bg-stone-100 text-stone-700 ring-stone-500/20",
  violet: "bg-violet-50 text-violet-800 ring-violet-600/20",
} as const;
export type Tone = keyof typeof tones;

const STATUS_TONES: Record<string, Tone> = {
  COMPLETED: "green", READY: "green", ADMIN: "violet", AI: "violet", TEMPLATE: "blue",
  FAILED: "red", EXPIRED: "stone", REFUNDED: "amber", ARCHIVED: "stone",
  PENDING: "amber", PROCESSING: "blue", DRAFT: "stone", USER: "stone",
};

/** Badge texte (+ couleur) : l'information n'est jamais portée par la couleur seule. */
export function Badge({ tone = "stone", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${tones[tone]}`}>{children}</span>;
}

export function StatusBadge({ value }: { value: string }) {
  return <Badge tone={STATUS_TONES[value] ?? "stone"}>{STATUS_LABELS[value] ?? value}</Badge>;
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge tone={active ? "green" : "stone"}>{active ? "Actif" : "Inactif"}</Badge>;
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-stone-50/50 px-6 py-14 text-center">
      <div aria-hidden className="mb-3 flex size-10 items-center justify-center rounded-full bg-white text-stone-400 ring-1 ring-stone-200">∅</div>
      <p className="font-medium text-stone-800">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-stone-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Notice({ message, tone = "green" }: { message?: string; tone?: "green" | "red" }) {
  if (!message) return null;
  return (
    <div role="status" className={`mb-5 rounded-xl border px-4 py-3 text-sm ${tone === "green" ? "border-green-200 bg-green-50 text-green-900" : "border-red-200 bg-red-50 text-red-900"}`}>
      {message}
    </div>
  );
}

export function DetailList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[minmax(140px,auto)_1fr]">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-sm text-stone-500">{k}</dt>
          <dd className="min-w-0 break-words text-sm text-stone-900">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export const buttonClass = {
  primary: "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 text-sm font-medium text-white transition hover:bg-stone-700 disabled:opacity-50",
  secondary: "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 text-sm font-medium text-stone-800 transition hover:border-stone-500 disabled:opacity-50",
  danger: "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50",
  ghost: "inline-flex min-h-9 items-center justify-center rounded-lg px-3 text-sm font-medium text-stone-700 hover:bg-stone-100",
};

export function Skeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-3" aria-label="Chargement…" role="status">
      <div className="h-8 w-64 rounded-lg bg-stone-200" />
      {Array.from({ length: rows }, (_, i) => <div key={i} className="h-12 rounded-xl bg-stone-100" />)}
    </div>
  );
}
