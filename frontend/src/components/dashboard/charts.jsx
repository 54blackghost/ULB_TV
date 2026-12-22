/*
 * Graphiques du tableau de bord : une seule série par graphique (pas de double axe),
 * teinte de marque validée sur fond blanc, survol avec info-bulle et tableau consultable.
 */
import { useEffect, useId, useRef, useState } from "react";
import { formatCount } from "@/lib/format";

const BRAND = "#1677e8";
const dayLabel = (date) => new Date(`${date}T00:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

/** Complète les jours sans donnée par 0 sur la période, pour une courbe honnête. */
export function fillDays(rows, days = 30, valueKey = "count") {
  const byDate = Object.fromEntries(rows.map((row) => [String(row.date).slice(0, 10), row[valueKey]]));
  const today = new Date();
  return Array.from({ length: days }, (_, index) => {
    const day = new Date(today);
    day.setDate(today.getDate() - (days - 1 - index));
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    return { date: key, value: byDate[key] ?? 0 };
  });
}

function DataTable({ points, unit }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-ui font-semibold text-muted hover:text-ink">Voir les données</summary>
      <div className="max-h-56 overflow-auto mt-2">
        <table className="w-full text-left">
          <thead>
            <tr className="text-muted">
              <th className="py-1 font-medium">Jour</th>
              <th className="py-1 font-medium text-right">{unit}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point) => (
              <tr key={point.date} className="border-t border-line">
                <td className="py-1">{dayLabel(point.date)}</td>
                <td className="py-1 text-right tabular-nums">{point.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Largeur réelle du conteneur : le graphique est dessiné à l'échelle 1, texte toujours lisible. */
function useWidth(initial = 600) {
  const ref = useRef(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry.contentRect.width))));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

/** Courbe aire sur 30 jours avec réticule et info-bulle au survol (souris ou clavier). */
export function AreaChart({ title, points, unit = "Valeur", height = 180 }) {
  const id = useId();
  const [active, setActive] = useState(null);
  const [box, width] = useWidth();
  const pad = { top: 12, right: 8, bottom: 22, left: 36 };
  const max = Math.max(1, ...points.map((point) => point.value));
  const step = (width - pad.left - pad.right) / Math.max(1, points.length - 1);
  const x = (index) => pad.left + index * step;
  const y = (value) => pad.top + (1 - value / max) * (height - pad.top - pad.bottom);
  const line = points.map((point, index) => `${index ? "L" : "M"}${x(index)},${y(point.value)}`).join(" ");
  const area = `${line} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const total = points.reduce((sum, point) => sum + point.value, 0);
  const ticks = [...new Set([0, Math.round(max / 2), max])];
  const current = active === null ? null : points[active];

  const pick = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = width / box.width;
    const index = Math.round(((event.clientX - box.left) * ratio - pad.left) / step);
    setActive(Math.min(points.length - 1, Math.max(0, index)));
  };

  return (
    <figure className="min-w-0 rounded-2xl bg-white border border-line p-5">
      <figcaption className="flex items-baseline justify-between gap-4">
        <span className="font-ui text-sm font-semibold text-muted">{title}</span>
        <span className="font-display text-2xl font-bold tabular-nums">{formatCount(total)}</span>
      </figcaption>
      <div ref={box} className="relative mt-3 overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          className="block touch-none"
          role="img"
          aria-labelledby={`${id}-desc`}
          tabIndex={0}
          onPointerMove={pick}
          onPointerLeave={() => setActive(null)}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") setActive((value) => Math.min(points.length - 1, (value ?? -1) + 1));
            if (event.key === "ArrowLeft") setActive((value) => Math.max(0, (value ?? points.length) - 1));
          }}
          onBlur={() => setActive(null)}
        >
          <desc id={`${id}-desc`}>
            {title} : {total} sur {points.length} jours, maximum {max} par jour.
          </desc>
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} stroke="#dfe5ee" strokeDasharray={tick ? "3 4" : undefined} />
              <text x={pad.left - 6} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="#5b6678">
                {formatCount(tick)}
              </text>
            </g>
          ))}
          {[0, Math.floor(points.length / 2), points.length - 1].map((index) => (
            <text key={index} x={x(index)} y={height - 6} textAnchor={index === 0 ? "start" : index === points.length - 1 ? "end" : "middle"} fontSize="11" fill="#5b6678">
              {dayLabel(points[index].date)}
            </text>
          ))}
          <path d={area} fill={BRAND} fillOpacity="0.1" />
          <path d={line} fill="none" stroke={BRAND} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {current && (
            <g>
              <line x1={x(active)} x2={x(active)} y1={pad.top} y2={y(0)} stroke="#101827" strokeOpacity="0.25" />
              <circle cx={x(active)} cy={y(current.value)} r="5" fill={BRAND} stroke="#fff" strokeWidth="2" />
            </g>
          )}
        </svg>
        {current && (
          <div
            className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-lg bg-ink text-white text-xs px-2.5 py-1.5 whitespace-nowrap shadow-lg"
            style={{ left: `${(x(active) / width) * 100}%` }}
            role="status"
          >
            <span className="text-white/70">{dayLabel(current.date)}</span> · <strong className="tabular-nums">{current.value}</strong> {unit.toLowerCase()}
          </div>
        )}
      </div>
      <DataTable points={points} unit={unit} />
    </figure>
  );
}

/** Barres horizontales triées, valeur écrite au bout : comparaison de grandeurs. */
export function BarList({ title, items, empty = "Pas encore de données." }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <figure className="min-w-0 rounded-2xl bg-white border border-line p-5">
      <figcaption className="font-ui text-sm font-semibold text-muted">{title}</figcaption>
      {items.length === 0 ? (
        <p className="text-sm text-muted mt-4">{empty}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.label} title={`${item.label} : ${item.value}`}>
              <div className="flex justify-between text-sm gap-3">
                <span className="truncate">{item.label}</span>
                <span className="tabular-nums font-semibold">{formatCount(item.value)}</span>
              </div>
              <div className="h-2 mt-1 rounded-full bg-mist">
                <div className="h-2 rounded-full" style={{ width: `${(item.value / max) * 100}%`, background: BRAND }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
