"use client";

import { useState } from "react";

/**
 * Graphiques SVG légers (aucune dépendance).
 * Palette catégorielle validée (validate_palette.js) : #257de0 / #f47230 ; contraste < 3:1 pour
 * l'orange → légende + infobulle + vue tableau systématiques. Le texte reste en encre neutre.
 */
const SERIES = ["#257de0", "#f47230"] as const;
const TEXT_2 = "#78716c";
const GRID = "#e7e5e4";

function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = Math.ceil(v / p);
  return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

const dayLabel = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
};

export type ColumnSeries = { key: string; label: string };

/** Colonnes (empilées si plusieurs séries) dans le temps, une seule échelle. */
export function TimeColumns({ data, series, caption }: {
  data: ({ day: string } & Record<string, number | string>)[];
  series: ColumnSeries[];
  caption: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 220, padL = 32, padB = 24, padT = 8;
  const plotW = W - padL, plotH = H - padB - padT;
  const totals = data.map((d) => series.reduce((s, k) => s + Number(d[k.key] ?? 0), 0));
  const max = niceMax(Math.max(0, ...totals));
  const step = plotW / Math.max(1, data.length);
  const barW = Math.max(2, step - 2);
  const y = (v: number) => padT + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const sum = totals.reduce((a, b) => a + b, 0);

  return (
    <figure>
      {series.length > 1 && (
        <figcaption className="mb-3 flex flex-wrap gap-4 text-xs text-stone-600">
          {series.map((s, i) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-2.5 rounded-sm" style={{ background: SERIES[i] }} />{s.label}
            </span>
          ))}
        </figcaption>
      )}
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${caption} — total ${sum}`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
              <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize={10} fill={TEXT_2}>{t}</text>
            </g>
          ))}
          {data.map((d, i) => {
            let acc = 0;
            const x = padL + i * step + 1;
            return (
              <g key={d.day}>
                {series.map((s, si) => {
                  const v = Number(d[s.key] ?? 0);
                  if (v <= 0) return null;
                  const top = y(acc + v);
                  const h = Math.max(1, y(acc) - top - (acc > 0 ? 2 : 0));
                  acc += v;
                  const isTop = series.slice(si + 1).every((n) => Number(d[n.key] ?? 0) === 0);
                  return <rect key={s.key} x={x} y={top} width={barW} height={h} rx={isTop ? Math.min(4, barW / 2) : 0} fill={SERIES[si]} />;
                })}
                {(i % Math.ceil(data.length / 6) === 0 || i === data.length - 1) && (
                  <text x={x + barW / 2} y={H - 6} textAnchor="middle" fontSize={10} fill={TEXT_2}>{dayLabel(d.day)}</text>
                )}
                {/* Zone de survol plus large que la marque */}
                <rect x={padL + i * step} y={padT} width={step} height={plotH} fill="transparent"
                  onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
              </g>
            );
          })}
          {hover !== null && <line x1={padL + hover * step + step / 2} x2={padL + hover * step + step / 2} y1={padT} y2={padT + plotH} stroke="#a8a29e" strokeDasharray="3 3" pointerEvents="none" />}
        </svg>
        {hover !== null && (
          <div className="pointer-events-none absolute top-0 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs shadow-lg"
            style={{ left: `clamp(0px, calc(${((padL + hover * step) / W) * 100}% - 60px), calc(100% - 150px))` }}>
            <p className="font-medium text-stone-900">{dayLabel(data[hover].day)}</p>
            {series.map((s, i) => (
              <p key={s.key} className="flex items-center gap-1.5 text-stone-700">
                <span aria-hidden className="size-2 rounded-sm" style={{ background: SERIES[i] }} />{s.label} : <span className="tabular-nums">{Number(data[hover][s.key] ?? 0)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
      <details className="mt-3 text-xs text-stone-600">
        <summary className="cursor-pointer select-none">Voir les données en tableau</summary>
        <div className="mt-2 max-h-56 overflow-auto">
          <table className="w-full text-left">
            <thead><tr><th className="py-1 pr-3">Jour</th>{series.map((s) => <th key={s.key} className="py-1 pr-3">{s.label}</th>)}</tr></thead>
            <tbody>{data.map((d) => <tr key={d.day}><td className="pr-3">{d.day}</td>{series.map((s) => <td key={s.key} className="pr-3 tabular-nums">{Number(d[s.key] ?? 0)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** Barres horizontales triées (une série) : répartition par catégorie. */
export function HorizontalBars({ rows }: { rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label} : ${r.count}`}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate text-stone-700">{r.label}</span>
            <span className="tabular-nums text-stone-900">{r.count}</span>
          </div>
          <div className="h-2 rounded-full bg-stone-100">
            <div className="h-2 rounded-full" style={{ width: `${(r.count / max) * 100}%`, background: SERIES[0] }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
