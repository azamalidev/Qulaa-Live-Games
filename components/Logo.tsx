import icon from "@/app/icon.svg";

/** `plain` sets the name in white instead of the brand gradient. */
export default function Logo({ plain = false }: { plain?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-lg font-bold">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={icon.src} alt="" className="h-9 w-9" />
      <span
        className={`whitespace-nowrap ${plain ? "" : "brand-gradient bg-clip-text text-transparent"}`}
      >
        Qulaa Live
      </span>
    </span>
  );
}
