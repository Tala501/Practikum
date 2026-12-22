import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { create } from "zustand";
import clsx from "clsx";

export const cx = clsx;

// ---- chart palette ---------------------------------------------------------
export const CHART = {
  brand: "#069BA6",
  amber: "#F5A623",
  green: "#1E9E6A",
  blue: "#3B82F6",
  violet: "#8B5CF6",
  slate: "#94A3B8",
};
export const PIE_COLORS = [CHART.brand, CHART.amber, CHART.blue, CHART.green, CHART.violet];

// ---- count-up --------------------------------------------------------------
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
export function useCountUp(value: number, ms = 750) {
  const [n, setN] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    const from = prev.current;
    const start = performance.now();
    let raf = 0;
    const loop = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      setN(from + (value - from) * easeOut(p));
      if (p < 1) raf = requestAnimationFrame(loop);
      else prev.current = value;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return n;
}

// ---- primitives ------------------------------------------------------------
export function Card({
  className,
  children,
  pad = true,
}: {
  className?: string;
  children: ReactNode;
  pad?: boolean;
}) {
  return <div className={cx("card", pad && "card-pad", className)}>{children}</div>;
}

export function SectionTitle({
  icon,
  title,
  sub,
  action,
}: {
  icon?: ReactNode;
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {icon && <span className="text-brand">{icon}</span>}
        <div>
          <h3 className="text-[15px] font-extrabold leading-tight">{title}</h3>
          {sub && <p className="text-xs text-slate-500 dark:text-slate-400">{sub}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

type Tone = "brand" | "amber" | "green" | "blue" | "slate" | "violet" | "red";
const toneClass: Record<Tone, string> = {
  brand: "bg-brand/10 text-brand",
  amber: "bg-amber/15 text-amber-700 dark:text-amber",
  green: "bg-success/15 text-success",
  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  slate: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
  violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  red: "bg-danger/10 text-danger dark:text-danger-200",
};
export function Pill({
  children,
  tone = "slate",
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return <span className={cx("chip", toneClass[tone], className)}>{children}</span>;
}

export function Stat({
  label,
  value,
  format = (n) => n.toLocaleString("he-IL"),
  icon,
  tone = "brand",
  hint,
  delay = 0,
  onClick,
  cta = "לפרטים",
}: {
  label: string;
  value: number;
  format?: (n: number) => string;
  icon?: ReactNode;
  tone?: Tone;
  hint?: ReactNode;
  delay?: number;
  /** When provided the stat becomes a clickable card that drills into details. */
  onClick?: () => void;
  cta?: string;
}) {
  const n = useCountUp(value);
  const interactive = !!onClick;
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }}
      onClick={onClick}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={cx(
        "card card-pad relative overflow-hidden",
        interactive &&
          "group cursor-pointer transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
      )}
    >
      <div className="flex items-start justify-between">
        <span className="kicker">{label}</span>
        {icon && (
          <span className={cx("grid h-8 w-8 place-items-center rounded-lg", toneClass[tone])}>
            {icon}
          </span>
        )}
      </div>
      <div className="stat-num mt-2.5">{format(n)}</div>
      {hint && <div className="mt-1 text-[11px] font-medium text-slate-500 dark:text-zinc-400">{hint}</div>}
      {interactive && (
        <div className="mt-1.5 flex items-center gap-0.5 text-[11px] font-bold text-brand opacity-60 transition group-hover:opacity-100">
          {cta} <ChevronLeft size={13} />
        </div>
      )}
    </motion.div>
  );
}

/** 24-hour time picker (HH:MM) that never shows AM/PM, regardless of the
 *  browser locale — the Israeli clock the requirements ask for. */
export function TimeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [h = "09", m = "00"] = (value || "09:00").split(":");
  const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
  const mins = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));
  // keep an off-step minute (e.g. an existing :20) selectable
  if (!mins.includes(m)) mins.push(m);
  return (
    <div className="flex items-center gap-1.5" dir="ltr">
      <select className="input !px-2 text-center" value={h} onChange={(e) => onChange(`${e.target.value}:${m}`)}>
        {hours.map((hh) => (
          <option key={hh} value={hh}>
            {hh}
          </option>
        ))}
      </select>
      <span className="font-black">:</span>
      <select className="input !px-2 text-center" value={m} onChange={(e) => onChange(`${h}:${e.target.value}`)}>
        {mins.sort().map((mm) => (
          <option key={mm} value={mm}>
            {mm}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Empty({ icon, title, sub }: { icon?: ReactNode; title: string; sub?: string }) {
  return (
    <div className="grid place-items-center gap-2 py-10 text-center">
      {icon && <div className="text-slate-300 dark:text-slate-600">{icon}</div>}
      <p className="font-bold text-slate-500 dark:text-slate-400">{title}</p>
      {sub && <p className="text-sm text-slate-400">{sub}</p>}
    </div>
  );
}

// ---- modal -----------------------------------------------------------------
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    if (open) window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            initial={{ scale: 0.95, y: 14, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.97, y: 8, opacity: 0 }}
            transition={{ type: "spring", stiffness: 340, damping: 28 }}
            className={cx(
              "card relative z-10 max-h-[88vh] w-full overflow-hidden",
              wide ? "max-w-3xl" : "max-w-lg"
            )}
          >
            <div className="flex items-center justify-between border-b border-black/5 px-5 py-3.5 dark:border-white/10">
              <h3 className="font-extrabold">{title}</h3>
              <button className="btn-ghost !p-2" onClick={onClose} aria-label="סגירה">
                <X size={18} />
              </button>
            </div>
            <div className="max-h-[64vh] overflow-auto px-5 py-4">{children}</div>
            {footer && (
              <div className="flex justify-end gap-2 border-t border-black/5 px-5 py-3 dark:border-white/10">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---- toasts ----------------------------------------------------------------
interface Toast {
  id: number;
  msg: string;
  tone: Tone;
}
const useToastStore = create<{ items: Toast[]; push: (t: Omit<Toast, "id">) => void; dismiss: (id: number) => void }>(
  (set) => ({
    items: [],
    push: (t) => {
      const id = Date.now() + Math.random();
      set((s) => ({ items: [...s.items, { ...t, id }] }));
      setTimeout(() => set((s) => ({ items: s.items.filter((x) => x.id !== id) })), 3200);
    },
    dismiss: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
  })
);
export const toast = (msg: string, tone: Tone = "green") => useToastStore.getState().push({ msg, tone });

export function Toaster() {
  const { items, dismiss } = useToastStore();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2">
      <AnimatePresence>
        {items.map((t) => (
          <motion.button
            key={t.id}
            layout
            initial={{ opacity: 0, y: 24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            onClick={() => dismiss(t.id)}
            className={cx(
              "pointer-events-auto rounded-2xl px-4 py-2.5 text-sm font-bold text-white shadow-lift",
              t.tone === "green" && "bg-success",
              t.tone === "brand" && "bg-brand",
              t.tone === "red" && "bg-danger",
              t.tone === "amber" && "bg-amber text-ink",
              t.tone === "blue" && "bg-blue-600",
              (t.tone === "slate" || t.tone === "violet") && "bg-ink"
            )}
          >
            {t.msg}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ---- chart tooltip ---------------------------------------------------------
export function ChartTip({ active, payload, label, unit }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-black/10 bg-white/95 px-3 py-2 text-xs shadow-lift backdrop-blur dark:border-white/15 dark:bg-surface-900/95">
      {label != null && <div className="mb-1 font-bold">{label}</div>}
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.fill }} />
          <span className="text-slate-500 dark:text-slate-400">{p.name}:</span>
          <span className="font-bold">
            {typeof p.value === "number" ? p.value.toLocaleString("he-IL") : p.value}
            {unit}
          </span>
        </div>
      ))}
    </div>
  );
}
