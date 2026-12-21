import Link from "next/link";
import type { ReactNode } from "react";
import { fmtInt } from "./format";
import { buttonClass } from "./ui";

/** Tableaux, filtres et pagination côté serveur (formulaires GET : partageables, sans JavaScript). */

export type Column<T> = { header: string; cell: (row: T) => ReactNode; className?: string };

export function DataTable<T>({ rows, columns, rowKey }: { rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-stone-200 text-sm">
        <thead className="bg-stone-50">
          <tr>
            {columns.map((c) => (
              <th key={c.header} scope="col" className={`whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-stone-500 ${c.className ?? ""}`}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="hover:bg-stone-50/70">
              {columns.map((c) => <td key={c.header} className={`px-4 py-3 align-middle text-stone-700 ${c.className ?? ""}`}>{c.cell(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Params = Record<string, string | string[] | undefined>;

function hrefWith(basePath: string, params: Params, changes: Record<string, string | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    const value = Array.isArray(v) ? v[0] : v;
    if (value && k !== "notice") qs.set(k, value);
  }
  for (const [k, v] of Object.entries(changes)) {
    if (v) qs.set(k, v);
    else qs.delete(k);
  }
  const s = qs.toString();
  return s ? `${basePath}?${s}` : basePath;
}

export function Pagination({ basePath, params, page, pageCount, total }: { basePath: string; params: Params; page: number; pageCount: number; total: number }) {
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-col items-center justify-between gap-3 text-sm text-stone-600 sm:flex-row">
      <p>{fmtInt(total)} résultat(s) · page {page} sur {pageCount}</p>
      <div className="flex gap-2">
        {page > 1 ? <Link className={buttonClass.secondary} href={hrefWith(basePath, params, { page: String(page - 1) })}>← Précédent</Link>
          : <span aria-disabled className={`${buttonClass.secondary} pointer-events-none opacity-40`}>← Précédent</span>}
        {page < pageCount ? <Link className={buttonClass.secondary} href={hrefWith(basePath, params, { page: String(page + 1) })}>Suivant →</Link>
          : <span aria-disabled className={`${buttonClass.secondary} pointer-events-none opacity-40`}>Suivant →</span>}
      </div>
    </nav>
  );
}

export type Filter =
  | { type: "search"; name: string; placeholder: string }
  | { type: "select"; name: string; label: string; options: [string, string][] }
  | { type: "date"; name: string; label: string };

const fieldCls = "min-h-10 rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-800 outline-none focus-visible:ring-2 focus-visible:ring-stone-900";

export function FilterBar({ basePath, params, filters }: { basePath: string; params: Params; filters: Filter[] }) {
  const value = (name: string) => { const v = params[name]; return (Array.isArray(v) ? v[0] : v) ?? ""; };
  const active = filters.some((f) => value(f.name));
  return (
    <form method="get" action={basePath} className="mb-4 flex flex-wrap items-end gap-3 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
      {filters.map((f) => {
        if (f.type === "search") {
          return (
            <label key={f.name} className="min-w-[200px] flex-1 text-xs text-stone-500">
              <span className="sr-only">Recherche</span>
              <input type="search" name={f.name} defaultValue={value(f.name)} placeholder={f.placeholder} className={`${fieldCls} w-full`} />
            </label>
          );
        }
        if (f.type === "date") {
          return (
            <label key={f.name} className="flex flex-col gap-1 text-xs text-stone-500">{f.label}
              <input type="date" name={f.name} defaultValue={value(f.name)} className={fieldCls} />
            </label>
          );
        }
        return (
          <label key={f.name} className="flex flex-col gap-1 text-xs text-stone-500">{f.label}
            <select name={f.name} defaultValue={value(f.name)} className={fieldCls}>
              <option value="">Tous</option>
              {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        );
      })}
      <div className="flex gap-2">
        <button className={buttonClass.primary}>Filtrer</button>
        {active && <Link href={basePath} className={buttonClass.ghost}>Réinitialiser</Link>}
      </div>
    </form>
  );
}
