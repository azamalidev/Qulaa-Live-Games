"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Small SVG charts for the admin dashboard, sized to their container.
 * Colours are validated for the site's dark card surface (#211145):
 * blue #338ced and orange #e76624 (bet / paid), red #eb6263 (house loss).
 */
export const CHART = {
  blue: "#338ced",
  orange: "#e76624",
  red: "#eb6263",
  grid: "rgba(255,255,255,0.08)",
  axis: "#b8a9da", // text-muted
  surface: "#211145",
};

const H = 230;
const PAD = { top: 14, right: 16, bottom: 28, left: 52 };

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en");

export const dayLabel = (iso: string, long = false) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(long ? { weekday: "short" } : {}),
  });
};

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** About `count` round-number ticks covering [lo, hi], always including 0. */
function ticks(lo: number, hi: number, count = 4) {
  lo = Math.min(0, lo);
  hi = Math.max(0, hi);
  if (hi === lo) hi = lo + 1;
  const raw = (hi - lo) / count;
  const base = 10 ** Math.floor(Math.log10(raw));
  const step = base * ([1, 2, 2.5, 5, 10].find((n) => base * n >= raw) ?? 10);
  const out: number[] = [];
  for (let v = Math.floor(lo / step) * step; v <= hi + step * 1e-9; v += step) {
    out.push(Math.round(v * 1e6) / 1e6);
  }
  if (out[out.length - 1] < hi) out.push(out[out.length - 1] + step);
  return out;
}

/** Indices of x labels to show so they never crowd (first and last kept). */
function labelIndices(n: number, width: number) {
  const fit = Math.max(2, Math.floor(width / 70));
  if (n <= fit) return new Set(Array.from({ length: n }, (_, i) => i));
  const every = Math.ceil((n - 1) / (fit - 1));
  const s = new Set<number>();
  for (let i = 0; i < n; i += every) s.add(i);
  s.add(n - 1);
  // drop the label just before the last one if they would touch
  const sorted = [...s].sort((a, b) => a - b);
  if (sorted.length > 2 && n - 1 - sorted[sorted.length - 2] < every / 2) s.delete(sorted[sorted.length - 2]);
  return s;
}

function Axes({
  width,
  days,
  yTicks,
  y,
  x,
}: {
  width: number;
  days: string[];
  yTicks: number[];
  y: (v: number) => number;
  x: (i: number) => number;
}) {
  const show = labelIndices(days.length, width - PAD.left - PAD.right);
  return (
    <g fontSize="11" fill={CHART.axis}>
      {yTicks.map((t) => (
        <g key={t}>
          <line
            x1={PAD.left}
            x2={width - PAD.right}
            y1={y(t)}
            y2={y(t)}
            stroke={t === 0 ? "rgba(255,255,255,0.25)" : CHART.grid}
          />
          <text x={PAD.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">
            {compact.format(t)}
          </text>
        </g>
      ))}
      {days.map((d, i) =>
        show.has(i) ? (
          <text
            key={d}
            x={x(i)}
            y={H - 8}
            textAnchor={i === 0 && days.length > 1 ? "start" : i === days.length - 1 && days.length > 1 ? "end" : "middle"}
          >
            {dayLabel(d)}
          </text>
        ) : null
      )}
    </g>
  );
}

function Tooltip({
  left,
  width,
  children,
}: {
  left: number;
  width: number;
  children: React.ReactNode;
}) {
  // Beside the hovered day, never on top of it: right if it fits, else left.
  const w = 180;
  const gap = 14;
  const x = left + gap + w <= width ? left + gap : Math.max(0, left - gap - w);
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-2 z-10 rounded-xl border border-white/15 bg-[#160a33]/95 px-3 py-2 text-xs shadow-xl backdrop-blur"
      style={{ left: x, width: w }}
    >
      {children}
    </div>
  );
}

export interface Series {
  key: string;
  label: string;
  color: string;
  values: number[];
}

/** Lines over days, one shared y-axis. Hover shows every series for a day. */
export function LineChart({
  days,
  series,
  label,
}: {
  days: string[];
  series: Series[];
  label: string;
}) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const n = days.length;
  const all = series.flatMap((s) => s.values);
  const yTicks = ticks(Math.min(0, ...all), Math.max(1, ...all));
  const lo = yTicks[0];
  const hi = yTicks[yTicks.length - 1];
  const innerW = Math.max(1, width - PAD.left - PAD.right);
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (n > 1 ? (i / (n - 1)) * innerW : innerW / 2);
  const y = (v: number) => PAD.top + innerH - ((v - lo) / (hi - lo)) * innerH;

  function onMove(e: React.MouseEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left - PAD.left;
    const i = n > 1 ? Math.round((px / innerW) * (n - 1)) : 0;
    setHover(Math.min(n - 1, Math.max(0, i)));
  }

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg
          width={width}
          height={H}
          role="img"
          aria-label={label}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          className="block"
        >
          <Axes width={width} days={days} yTicks={yTicks} y={y} x={x} />
          {hover !== null && (
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={PAD.top}
              y2={PAD.top + innerH}
              stroke="rgba(255,255,255,0.35)"
              strokeDasharray="3 3"
            />
          )}
          {series.map((s) => (
            <g key={s.key}>
              {n > 1 && (
                <path
                  d={s.values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("")}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              {(n === 1 || hover !== null) && (
                <circle
                  cx={x(hover ?? 0)}
                  cy={y(s.values[hover ?? 0])}
                  r={4.5}
                  fill={s.color}
                  stroke={CHART.surface}
                  strokeWidth={2}
                />
              )}
            </g>
          ))}
          {/* full-height hit area so hovering anywhere picks a day */}
          <rect x={PAD.left} y={PAD.top} width={innerW} height={innerH} fill="transparent" />
        </svg>
      )}
      {hover !== null && (
        <Tooltip left={x(hover)} width={width}>
          <div className="mb-1 font-semibold">{dayLabel(days[hover], true)}</div>
          {series.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-muted">
                <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                {s.label}
              </span>
              <span className="font-semibold tabular-nums">{full.format(s.values[hover])}</span>
            </div>
          ))}
        </Tooltip>
      )}
    </div>
  );
}

/** Bar with a 4px rounded end away from the zero line. */
function barPath(x: number, y0: number, y1: number, w: number) {
  const up = y1 < y0;
  const h = Math.abs(y1 - y0);
  const r = Math.min(4, w / 2, h);
  if (h < 0.5) return "";
  if (up) {
    return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
  }
  return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}

/**
 * Bars over days. Values below zero use `negColor`. `rows` adds extra
 * lines to the tooltip for each day.
 */
export function BarChart({
  days,
  values,
  color,
  negColor = color,
  valueLabel,
  rows,
  label,
}: {
  days: string[];
  values: number[];
  color: string;
  negColor?: string;
  valueLabel: string;
  rows?: (i: number) => [string, string][];
  label: string;
}) {
  const [ref, width] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const n = days.length;
  const yTicks = ticks(Math.min(0, ...values), Math.max(1, ...values));
  const lo = yTicks[0];
  const hi = yTicks[yTicks.length - 1];
  const innerW = Math.max(1, width - PAD.left - PAD.right);
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / Math.max(1, n);
  const barW = Math.max(1, Math.min(36, slot - 2)); // 2px surface gap between bars
  const x = (i: number) => PAD.left + slot * i + slot / 2;
  const y = (v: number) => PAD.top + innerH - ((v - lo) / (hi - lo)) * innerH;

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg
          width={width}
          height={H}
          role="img"
          aria-label={label}
          onMouseLeave={() => setHover(null)}
          className="block"
        >
          <Axes width={width} days={days} yTicks={yTicks} y={y} x={x} />
          {values.map((v, i) => (
            <path
              key={days[i]}
              d={barPath(x(i) - barW / 2, y(0), y(v), barW)}
              fill={v < 0 ? negColor : color}
              opacity={hover === null || hover === i ? 1 : 0.55}
            />
          ))}
          {values.map((_, i) => (
            <rect
              key={`hit-${days[i]}`}
              x={PAD.left + slot * i}
              y={PAD.top}
              width={slot}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            />
          ))}
        </svg>
      )}
      {hover !== null && (
        <Tooltip left={x(hover)} width={width}>
          <div className="mb-1 font-semibold">{dayLabel(days[hover], true)}</div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted">{valueLabel}</span>
            <span className="font-semibold tabular-nums">
              {values[hover] < 0 ? "−" : ""}
              {full.format(Math.abs(values[hover]))}
            </span>
          </div>
          {rows?.(hover).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-3">
              <span className="text-muted">{k}</span>
              <span className="font-semibold tabular-nums">{v}</span>
            </div>
          ))}
        </Tooltip>
      )}
    </div>
  );
}

/** Colour key shown above a chart with two or more series. */
export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
