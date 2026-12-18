import { Icon, type IconName } from "../Icons";

/** Small icon-and-label button for a game's bottom dock. */
export default function DockButton({
  icon,
  text,
  label,
  active = false,
  disabled,
  onClick,
}: {
  icon?: IconName;
  text?: string;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium disabled:opacity-40 ${
        active ? "text-gold" : "text-[#e4d8fa]"
      }`}
    >
      {icon ? (
        <Icon name={icon} className="h-6 w-6" />
      ) : (
        <span className="text-lg font-bold leading-6">{text}</span>
      )}
      {label}
    </button>
  );
}
