import { AnimatePresence, motion } from "framer-motion";
import { Boxes, Database, GitBranch, Minus, PencilLine, Plus, Wand2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Card, cx, Pill, SectionTitle } from "@/components/ui";
import { CLASS_MODULES, DIAGRAM_FIXES, ERD_RELATIONS, ERD_TABLES, STATE_MACHINES } from "@/lib/diagrams";

const TABS = [
  { id: "class", label: "תרשים מחלקות", icon: <Boxes size={16} /> },
  { id: "erd", label: "ERD", icon: <Database size={16} /> },
  { id: "state", label: "תרשימי מצבים", icon: <GitBranch size={16} /> },
  { id: "fixes", label: "תיקונים (§2)", icon: <PencilLine size={16} /> },
] as const;

const MOD_COLOR: Record<number, string> = {
  1: "border-blue-400/60 bg-blue-500/10",
  2: "border-success/50 bg-success/10",
  3: "border-brand/50 bg-brand/10",
  4: "border-amber/60 bg-amber/10",
};

export function Diagrams() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("class");
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={cx("btn", tab === t.id ? "bg-brand text-white shadow-glow" : "btn-ghost")}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {tab === "class" && <ClassView />}
          {tab === "erd" && <ErdView />}
          {tab === "state" && <StateView />}
          {tab === "fixes" && <FixesView />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// ---- Class diagram ---------------------------------------------------------
function ClassView() {
  const [mod, setMod] = useState(1);
  const m = CLASS_MODULES.find((x) => x.id === mod)!;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {CLASS_MODULES.map((cm) => (
          <button key={cm.id} onClick={() => setMod(cm.id)} className={cx("chip", mod === cm.id ? "bg-brand text-white" : "bg-black/5 dark:bg-white/10")}>
            {cm.title}
          </button>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        מחלקה עם מסגרת כחולה = תוקנה/נוספה בחלק ג' כדי להתאים לקוד ולתרשימי ה-Sequence (ראו לשונית "תיקונים").
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {m.classes.map((c) => (
          <motion.div
            key={c.name}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cx(
              "overflow-hidden rounded-xl border bg-white shadow-card dark:bg-surface-900",
              c.added ? "border-blue-400 ring-1 ring-blue-400/40" : "border-black/10 dark:border-white/10"
            )}
          >
            <div className="border-b border-black/10 bg-black/[.03] px-3 py-2 text-center dark:border-white/10 dark:bg-white/5">
              {c.stereotype && <div className="text-[10px] italic text-slate-400">«{c.stereotype}»</div>}
              <div className="font-mono font-black" dir="ltr">{c.name}</div>
              {c.added && <div className="mt-0.5 text-[9px] font-bold text-blue-500">תוקן/נוסף בחלק ג'</div>}
            </div>
            {c.attrs.length > 0 && (
              <div className="space-y-0.5 border-b border-black/10 px-3 py-2 dark:border-white/10">
                {c.attrs.map((a) => (
                  <div key={a} className="font-mono text-[11px] text-slate-600 dark:text-slate-300" dir="ltr">{a}</div>
                ))}
              </div>
            )}
            <div className="space-y-0.5 px-3 py-2">
              {c.methods.map((mm) => (
                <div key={mm} className="font-mono text-[11px] text-slate-700 dark:text-slate-200" dir="ltr">{mm}</div>
              ))}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// ---- ERD -------------------------------------------------------------------
function ErdView() {
  const [sel, setSel] = useState<string | null>(null);
  const related = useMemo(() => {
    if (!sel) return new Set<string>();
    const s = new Set<string>();
    ERD_RELATIONS.forEach((r) => {
      if (r.from === sel) s.add(r.to);
      if (r.to === sel) s.add(r.from);
    });
    return s;
  }, [sel]);
  const selTable = ERD_TABLES.find((t) => t.id === sel);

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
      <Card>
        <SectionTitle title="מודל הנתונים (ERD)" sub="הקליקו טבלה כדי להאיר את הקשרים" action={<Pill tone="brand">חלק א'</Pill>} />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {ERD_TABLES.map((t) => {
            const dim = sel && sel !== t.id && !related.has(t.id);
            const active = sel === t.id;
            return (
              <motion.button
                key={t.id}
                layout
                onClick={() => setSel(active ? null : t.id)}
                animate={{ opacity: dim ? 0.35 : 1, scale: active ? 1.03 : 1 }}
                className={cx("rounded-xl border p-2.5 text-start transition", MOD_COLOR[t.module], active && "ring-2 ring-brand shadow-glow", related.has(t.id) && "ring-2 ring-amber")}
              >
                <div className="font-mono text-[13px] font-black" dir="ltr">{t.id}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.he}</div>
              </motion.button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-[11px]">
          {[1, 2, 3, 4].map((mo) => (
            <span key={mo} className="flex items-center gap-1.5 text-slate-500">
              <span className={cx("h-3 w-3 rounded border", MOD_COLOR[mo])} /> מודול {mo}
            </span>
          ))}
        </div>
      </Card>

      <Card>
        {selTable ? (
          <>
            <SectionTitle title={selTable.id} sub={selTable.he} />
            <div className="space-y-1">
              {selTable.fields.map((f) => (
                <div key={f.name} className="flex items-center justify-between rounded-lg bg-black/[.03] px-2.5 py-1.5 text-sm dark:bg-white/5">
                  <span className="font-mono" dir="ltr">{f.name}</span>
                  {f.key && <Pill tone={f.key === "PK" ? "brand" : "blue"}>{f.key}</Pill>}
                </div>
              ))}
            </div>
            <div className="mt-3 text-xs font-bold text-slate-500">קשרים</div>
            <div className="mt-1 space-y-1">
              {ERD_RELATIONS.filter((r) => r.from === sel || r.to === sel).map((r, i) => (
                <div key={i} className="text-sm" dir="ltr">
                  <span className="font-mono text-brand">{r.from}</span> → <span className="font-mono">{r.to}</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="grid h-full place-items-center text-center text-sm text-slate-400">בחרו טבלה כדי לראות שדות וקשרים</div>
        )}
      </Card>
    </div>
  );
}

// ---- State machines --------------------------------------------------------
function StateView() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {STATE_MACHINES.map((sm) => (
        <Card key={sm.id}>
          <SectionTitle title={sm.title} sub="המסלולים המודגשים הם אלה שהמערכת מממשת" />
          <div className="flex flex-wrap items-center gap-2">
            {sm.states.map((s) => (
              <span
                key={s.id}
                className={cx(
                  "rounded-xl border px-3 py-2 text-sm font-bold",
                  s.muted ? "border-dashed border-slate-300 text-slate-400 dark:border-white/15" : "border-brand bg-brand/10 text-brand"
                )}
              >
                {s.label}
                {s.muted && <span className="ms-1 text-[10px]">(לא בסקופ)</span>}
              </span>
            ))}
          </div>
          <div className="mt-3 space-y-1.5">
            {sm.transitions.map((t, i) => (
              <div key={i} className="flex items-center gap-2 text-sm" dir="ltr">
                <span className="rounded bg-black/5 px-2 py-0.5 font-mono text-[11px] dark:bg-white/10">{t.from}</span>
                <span className="text-slate-400">→</span>
                <span className="rounded bg-black/5 px-2 py-0.5 font-mono text-[11px] dark:bg-white/10">{t.to}</span>
                <code className="text-[11px] text-slate-500">{t.label}</code>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}

// ---- §2 corrections --------------------------------------------------------
const KIND: Record<string, { icon: typeof Plus; tone: string; label: string }> = {
  add: { icon: Plus, tone: "text-success bg-success/10", label: "הוספה" },
  remove: { icon: Minus, tone: "text-brand bg-brand/10", label: "הסרה" },
  rename: { icon: Wand2, tone: "text-amber-600 bg-amber/10 dark:text-amber", label: "שינוי שם" },
};

function FixesView() {
  return (
    <Card>
      <SectionTitle
        title="תיקוני התרשימים מול הקוד (חלק ג' §2)"
        sub="עיקרון ההכרעה: תרשים ה-Sequence הוא חוזה המימוש — הקוד עוקב אחריו, ותרשים המחלקות מתוקן"
        action={<Pill tone="brand">15%</Pill>}
      />
      <p className="mb-3 rounded-xl bg-amber/10 p-3 text-xs leading-relaxed text-amber-700 dark:text-amber">
        ה-PDF-ים המוגשים מסמנים את השינויים בצבע שונה. כאן הם מרוכזים: כל אי-התאמה בין התרשימים שהוגשו בחלק ב' לבין
        המערכת בפועל, והסיבה.
      </p>
      <div className="space-y-2">
        {DIAGRAM_FIXES.map((f, i) => {
          const k = KIND[f.kind];
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.03 }}
              className="flex items-start gap-3 rounded-xl border border-black/10 p-3 dark:border-white/10"
            >
              <span className={cx("mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg", k.tone)}>
                <k.icon size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-400">{f.diagram}</span>
                  <Pill tone="slate" className="!py-0.5 !text-[9px]">{k.label}</Pill>
                </div>
                <code className="mt-0.5 block font-mono text-[12.5px] font-bold text-ink dark:text-slate-100" dir="ltr">
                  {f.change}
                </code>
                <p className="mt-0.5 text-xs text-slate-500">{f.why}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </Card>
  );
}
