import icon from "@/app/icon.svg";

export default function Logo({ large = false }: { large?: boolean }) {
  return (
    <span
      className={`inline-flex items-center font-bold ${large ? "gap-3 text-3xl" : "gap-2.5 text-lg"}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={icon.src} alt="" className={large ? "h-14 w-14" : "h-9 w-9"} />
      <span className="brand-gradient whitespace-nowrap bg-clip-text text-transparent">
        Qulaa Live
      </span>
    </span>
  );
}
