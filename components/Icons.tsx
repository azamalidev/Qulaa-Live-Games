import type { SVGProps } from "react";

const PATHS = {
  home: "M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20.500c1-4 4.200-5.500 8-5.500s7 1.500 8 5.500",
  back: "M15 5l-7 7 7 7",
  close: "M6 6l12 12M18 6L6 18",
  history: "M4 12a8 8 0 1 0 2.500-5.800L4 8.500M4 4v4.500h4.500M12 8v4.500l3 2",
  target: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v4M12 18v4M2 12h4M18 12h4",
  rules: "M6 3h9l4 4v14H6zM9.500 11h6M9.500 15h6",
  chart: "M4 20h16M7 16v-5M12 16V6M17 16v-8",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  rocket: "M12 3c3 2.500 4.500 6 4.500 9.500L15 17H9l-1.500-4.500C7.500 9 9 5.500 12 3zM7.500 12L5 15v4l4-2M16.500 12l2.500 3v4l-4-2M12 11v-1M12 19.500V22",
  sound: "M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11",
  muted: "M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5",
  tools: "M14.500 6.500a4 4 0 0 1 5-3.900l-2.600 2.600 1.900 1.900 2.600-2.600a4 4 0 0 1-5.400 4.700L8.300 16.900a2 2 0 1 1-2.800-2.800l7.700-7.700M4 4l5 5M14.500 14.500L20 20",
  logout: "M14 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h8M10 12h10M16.500 8.500L20 12l-3.500 3.500",
  eye: "M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  eyeOff: "M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 4l16 16",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Coin({ className = "h-4 w-4" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/coin.png"
      alt=""
      aria-hidden
      draggable={false}
      className={`inline-block shrink-0 select-none rounded-full drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] ${className}`}
    />
  );
}

const DRAWN = ["roulette", "lion-tiger", "greedy-cat"];

/** Drawn artwork for games without a picture; a plain token for new ones. */
export function GameArt({ id, ...svg }: { id: string } & Omit<SVGProps<SVGSVGElement>, "id">) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden {...svg}>
      {!DRAWN.includes(id) && (
        <>
          <circle cx="32" cy="32" r="26" fill="#ffc83d" />
          <circle cx="32" cy="32" r="20" fill="none" stroke="#a3660a" strokeWidth="3" />
          <path d="M26 24l14 8-14 8z" fill="#a3660a" />
        </>
      )}
      {id === "roulette" && (
        <>
          <circle cx="32" cy="32" r="28" fill="#ffc83d" />
          <circle cx="32" cy="32" r="24" fill="#1b1030" />
          <circle
            cx="32"
            cy="32"
            r="18"
            fill="none"
            stroke="#e5344a"
            strokeWidth="12"
            strokeDasharray="9.425 9.425"
          />
          <circle cx="32" cy="32" r="11" fill="#ffc83d" />
          <circle cx="32" cy="32" r="4" fill="#8a5608" />
          <circle cx="47" cy="19" r="3" fill="#fff" />
        </>
      )}
      {id === "lion-tiger" && (
        <>
          <g transform="rotate(-10 22 34)">
            <rect x="7" y="12" width="28" height="42" rx="5" fill="#ffc83d" />
            <path d="M21 23l8 10-8 11-8-11z" fill="#a34b00" />
          </g>
          <g transform="rotate(10 42 34)">
            <rect x="29" y="12" width="28" height="42" rx="5" fill="#fff" />
            <path
              d="M43 23c5 6 9 8 9 13a5 5 0 0 1-7.500 4l1.500 5h-6l1.500-5a5 5 0 0 1-7.500-4c0-5 4-7 9-13z"
              fill="#3d1d82"
            />
          </g>
        </>
      )}
      {id === "greedy-cat" && (
        <>
          <path
            d="M11 10l13 8h16l13-8 2 24c0 13-10 21-23 21S9 47 9 34z"
            fill="#ff8a3d"
          />
          <path d="M15 17l6 4-6 5zM49 17l-6 4 6 5z" fill="#ffd0ae" />
          <ellipse cx="32" cy="43" rx="13" ry="9" fill="#fff1e4" />
          <circle cx="22" cy="32" r="3.500" fill="#2b1440" />
          <circle cx="42" cy="32" r="3.500" fill="#2b1440" />
          <path
            d="M29 38h6l-3 3zM25 44c3 4 11 4 14 0"
            fill="#e5344a"
            stroke="#2b1440"
            strokeWidth="1.500"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}
