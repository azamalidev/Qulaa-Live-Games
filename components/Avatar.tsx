"use client";

import { useState } from "react";

/** Round profile picture; falls back to the name's first letter when there
 *  is no photo or it fails to load. */
export default function Avatar({
  src,
  name,
  className = "h-9 w-9",
}: {
  src?: string | null;
  name?: string | null;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const letter = (name?.trim()[0] ?? "?").toUpperCase();

  if (src && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={`shrink-0 rounded-full border border-white/15 object-cover ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full border border-white/15 bg-gradient-to-br from-violet to-[#ff4fa3] text-sm font-bold ${className}`}
    >
      {letter}
    </span>
  );
}
