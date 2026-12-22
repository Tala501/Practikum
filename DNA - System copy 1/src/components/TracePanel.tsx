import { AnimatePresence, motion } from "framer-motion";
import { Activity, ArrowLeftRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useStore } from "@/lib/store";
import { Card, Pill } from "./ui";

const FLOW_LABEL: Record<string, string> = {
  fr6: "FR6 — מכירה ותשלום",
  fr12: "FR12 — שיבוץ עבודת שטח",
  fr13: "FR13 — תיעוד חומרים בשטח",
};

/** The course §8.1 live aid: the Sequence messages the last flow actually fired,
 *  in order — each one is a real, identically-named call in the domain code. */
export function TracePanel({ compact = false }: { compact?: boolean }) {
  const trace = useStore((s) => s.trace);
  const flow = useStore((s) => s.lastFlow);
  if (!trace.length || !flow) return null;

  return (
    <Card className={compact ? "!p-3" : ""}>
      <div className="mb-2.5 flex items-center gap-2">
        <Activity size={16} className="text-brand" />
        <span className="text-sm font-extrabold">מיפוי חי: קוד ↔ Sequence</span>
        <Pill tone="brand" className="ms-auto">
          {FLOW_LABEL[flow]}
        </Pill>
      </div>
      <ol className="space-y-1">
        <AnimatePresence initial={false}>
          {trace.map((m, i) => (
            <motion.li
              key={`${m.at}-${i}`}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04 }}
              className="flex items-center gap-2.5 rounded-lg px-1.5 py-1 text-sm odd:bg-black/[.02] dark:odd:bg-white/[.02]"
            >
              <span className="grid h-6 min-w-[2.4rem] place-items-center rounded-md bg-brand/12 px-1 font-mono text-[11px] font-bold text-brand">
                {m.seq}
              </span>
              <code className="font-mono text-[12.5px] text-ink dark:text-slate-100" dir="ltr">
                {m.label}
              </code>
              <span className="ms-auto font-mono text-[10.5px] text-slate-400" dir="ltr">
                {m.object}.{m.method}
              </span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
      <Link
        to="/mapping"
        className="mt-2.5 flex items-center justify-center gap-1.5 rounded-lg border border-brand/30 py-1.5 text-[11px] font-bold text-brand transition hover:bg-brand/10"
      >
        <ArrowLeftRight size={13} /> פתחו את מרכז המיפוי המלא (§8.1)
      </Link>
    </Card>
  );
}
