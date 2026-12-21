import { fmt } from "@/lib/format";

export const PAGE_SIZE = 10;

/** Pages to offer (from 0): first, last and those around the current one. */
function pageList(page: number, pages: number): (number | null)[] {
  const near = Array.from({ length: pages }, (_, i) => i).filter(
    (i) => i === 0 || i === pages - 1 || Math.abs(i - page) <= 1
  );
  // null marks a gap
  return near.flatMap((i, k) => (k && i - near[k - 1] > 1 ? [null, i] : [i]));
}

/** "1–10 of 337" and page buttons. Hidden when everything fits one page. */
export default function Pager({
  page,
  total,
  onPage,
  label,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
  /** What is paged, for screen readers, e.g. "Latest rounds". */
  label: string;
}) {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  const button =
    "h-9 min-w-9 rounded-lg border px-2.5 text-sm font-semibold transition-colors disabled:opacity-40";
  const plain = "border-white/15 text-muted enabled:hover:text-white";
  return (
    <nav
      aria-label={`${label} pages`}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-3 tabular-nums"
    >
      <span className="text-xs text-muted">
        {fmt(page * PAGE_SIZE + 1)}–{fmt(Math.min(total, (page + 1) * PAGE_SIZE))} of {fmt(total)}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className={`${button} ${plain}`} disabled={page === 0} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        {pageList(page, pages).map((p, i) =>
          p === null ? (
            <span key={`gap-${i}`} className="px-1 text-muted">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              aria-label={`Page ${p + 1}`}
              aria-current={p === page ? "page" : undefined}
              onClick={() => onPage(p)}
              className={`${button} ${p === page ? "border-gold bg-gold/15 text-gold" : plain}`}
            >
              {fmt(p + 1)}
            </button>
          )
        )}
        <button
          type="button"
          className={`${button} ${plain}`}
          disabled={page >= pages - 1}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}
