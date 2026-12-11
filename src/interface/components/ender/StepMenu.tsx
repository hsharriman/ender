import { useEffect, useRef } from "react";
import { MenuIcon, MenuIconName } from "./MenuIcon";

export interface StepMenuItem {
  label: string;
  icon: MenuIconName;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
}

export interface StepMenuProps {
  label: string;
  open: boolean;
  shown: boolean;
  onToggle: (open: boolean) => void;
  items: StepMenuItem[];
}

export const StepMenu = ({
  label,
  open,
  shown,
  onToggle,
  items,
}: StepMenuProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) onToggle(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onToggle(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onToggle]);

  return (
    <div ref={ref} className="w-6 flex items-center">
      <div className="relative">
        <button
          type="button"
          title="Step options"
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => onToggle(!open)}
          className={`w-6 h-8 flex items-center justify-center rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 focus:outline-none ${
            shown ? "visible" : "invisible group-hover:visible"
          } ${open ? "bg-slate-100 text-slate-900" : ""}`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
            <circle cx="12" cy="5" r="2" fill="currentColor" />
            <circle cx="12" cy="12" r="2" fill="currentColor" />
            <circle cx="12" cy="19" r="2" fill="currentColor" />
          </svg>
        </button>
        {open && (
          <div
            role="menu"
            className="absolute right-0 bottom-full mb-1 z-50 flex flex-col gap-0.5 p-1 bg-white border border-slate-200 rounded-md shadow-md text-sm font-normal whitespace-nowrap"
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={item.onSelect}
                className={`flex items-center gap-1.5 px-2 py-1 rounded hover:bg-slate-100 disabled:text-slate-300 disabled:hover:bg-transparent focus:outline-none ${
                  item.danger
                    ? "text-red-600 hover:bg-red-50"
                    : "text-slate-800"
                }`}
              >
                <MenuIcon name={item.icon} />
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
