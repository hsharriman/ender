import { ReactNode, useEffect, useRef } from "react";

export interface StepMenuItem {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  /** Destroys something: shown in red. */
  danger?: boolean;
}

export interface StepMenuProps {
  label: string;
  open: boolean;
  /** Shown without hovering, as on the selected row or while open. */
  shown: boolean;
  onToggle: (open: boolean) => void;
  items: StepMenuItem[];
}

/**
 * A "⋮" button that opens a menu of step actions, listed top to bottom,
 * just above the button with their right edges lined up.
 */
export const StepMenu = ({
  label,
  open,
  shown,
  onToggle,
  items,
}: StepMenuProps) => {
  const ref = useRef<HTMLDivElement>(null);

  // A click anywhere else, or Escape, closes the menu.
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
      {/* The menu is placed against the button itself, not the whole row. */}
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
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const MenuIcon = ({ children }: { children: ReactNode }) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    {children}
  </svg>
);

/** A row with a plus under it: a step added after this one. */
export const InsertIcon = () => (
  <MenuIcon>
    <rect x="3" y="3" width="18" height="7" rx="1.5" />
    <path d="M12 14v7M8.5 17.5h7" />
  </MenuIcon>
);

/** An eraser: the step is emptied, not removed. */
export const ClearIcon = () => (
  <MenuIcon>
    <path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21" />
    <path d="M22 21H7" />
    <path d="m5 11 9 9" />
  </MenuIcon>
);

/** A bin: the step is removed. */
export const DeleteIcon = () => (
  <MenuIcon>
    <path d="M3 6h18" />
    <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6" />
  </MenuIcon>
);
