import { motion } from "framer-motion";
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  MapPin,
  Pencil,
  TriangleAlert,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CustomerPicker, type CustomerChoice } from "@/components/CustomerPicker";
import { RealtimeProof } from "@/components/RealtimeProof";
import { Card, Empty, Modal, Pill, SectionTitle, TimeSelect, toast } from "@/components/ui";
import { JOB_OVERDUE_MSG, customerName, isJobOverdue, jobLabel, jobTypeName } from "@/lib/analytics";
import { fmtTime, relativeDay, shekel } from "@/lib/format";
import { useStore } from "@/lib/store";
import { makeCtx, now } from "@/domain/runtime";
import { Scheduler as SchedulerGUI } from "@/domain/boundary";
import { previewConflict } from "@/domain/preview";
import type { Database, HandymanJob } from "@/lib/types";

const START = 8;
const END = 24; // show the full working day through midnight (00:00) — דרישה 4
const SPAN = (END - START) * 60;
const STATUS_TONE: Record<string, string> = {
  SCHEDULED: "bg-blue-500/85 border-blue-400",
  IN_PROGRESS: "bg-amber border-amber-300 text-ink",
  COMPLETED: "bg-success/80 border-success",
  CANCELLED: "bg-slate-400/70 border-slate-300",
};
const STATUS_LABEL: Record<string, string> = {
  SCHEDULED: "משובצת",
  IN_PROGRESS: "בעבודה",
  COMPLETED: "הושלמה",
  CANCELLED: "בוטלה",
};
const STATUS_PILL: Record<string, "blue" | "amber" | "green" | "slate"> = {
  SCHEDULED: "blue",
  IN_PROGRESS: "amber",
  COMPLETED: "green",
  CANCELLED: "slate",
};
const r2 = (n: number) => Math.round(n * 100) / 100;
const parseJob = (s: string) => new Date(s.replace(" ", "T"));
const dateOnly = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const durationOf = (db: Database, j: HandymanJob) => db.jobTypes.find((t) => t.typeID === j.jobTypeID)?.timeInMinutes ?? 60;
/** True if `worker` already has an overlapping non-cancelled job (excluding self). */
function hasOverlap(db: Database, workerID: number, startMs: number, durMin: number, excludeJobID?: number) {
  const end = startMs + durMin * 60000;
  return db.handymanJobs.some((j) => {
    if (j.jobID === excludeJobID) return false;
    if (j.workerID !== workerID) return false;
    if (j.status === "COMPLETED" || j.status === "CANCELLED") return false;
    const s = parseJob(j.jobDate).getTime();
    const d = durationOf(db, j);
    return startMs < s + d * 60000 && s < end;
  });
}

export function Scheduler() {
  const db = useStore((s) => s.db);
  const lastFlow = useStore((s) => s.lastFlow);
  const [view, setView] = useState<"day" | "month" | "year">("day");
  const [cursor, setCursor] = useState(() => new Date());
  const [proofOpen, setProofOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [newDate, setNewDate] = useState<string | undefined>(undefined);
  const [detailID, setDetailID] = useState<number | null>(null);
  const [editID, setEditID] = useState<number | null>(null);
  const [showPast, setShowPast] = useState(false);

  const nav = (dir: -1 | 1) => {
    const d = new Date(cursor);
    if (view === "day") d.setDate(d.getDate() + dir);
    else if (view === "month") d.setMonth(d.getMonth() + dir);
    else d.setFullYear(d.getFullYear() + dir);
    setCursor(d);
  };

  const headerTitle =
    view === "day"
      ? cursor.toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
      : view === "month"
      ? cursor.toLocaleDateString("he-IL", { month: "long", year: "numeric" })
      : String(cursor.getFullYear());

  const openNewOn = (date?: string) => {
    setNewDate(date);
    setNewOpen(true);
  };

  // future + past lists below the board
  const now = Date.now();
  const futureJobs = useMemo(
    () =>
      db.handymanJobs
        .filter((j) => (j.status === "SCHEDULED" || j.status === "IN_PROGRESS") && parseJob(j.jobDate).getTime() >= now - 36e5)
        .sort((a, b) => a.jobDate.localeCompare(b.jobDate)),
    [db.handymanJobs, now]
  );
  const pastJobs = useMemo(
    () => db.handymanJobs.filter((j) => j.status === "COMPLETED").sort((a, b) => b.jobDate.localeCompare(a.jobDate)),
    [db.handymanJobs]
  );
  // Req 6 — jobs whose time has passed but were never marked "סיום עבודה"
  const overdueJobs = useMemo(
    () => db.handymanJobs.filter(isJobOverdue).sort((a, b) => a.jobDate.localeCompare(b.jobDate)),
    [db.handymanJobs]
  );

  return (
    <div className="space-y-4">
      {/* Req 12 — real-time proof of the scheduling write (dismissible) */}
      {proofOpen && lastFlow === "fr12" && (
        <Card className="relative border-2 !border-brand/30 bg-brand/[.04]">
          <button className="btn-ghost absolute end-2 top-2 !p-1.5" onClick={() => setProofOpen(false)} aria-label="סגירה">
            <X size={16} />
          </button>
          <div className="mb-2 flex items-center gap-2 text-sm font-extrabold text-brand">
            <CalendarPlus size={16} /> העבודה שובצה — הוכחת עדכון בזמן אמת
          </div>
          <RealtimeProof />
        </Card>
      )}

      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex overflow-hidden rounded-xl border border-black/10 text-sm font-bold dark:border-white/10">
          {(["day", "month", "year"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 py-2 transition ${view === v ? "bg-brand text-white" : "text-slate-500 hover:bg-black/5 dark:hover:bg-white/5"}`}
            >
              {v === "day" ? "יום" : v === "month" ? "חודש" : "שנה"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button className="btn-ghost !p-2" onClick={() => nav(1)}>
            <ChevronRight size={18} />
          </button>
          <button className="btn-ghost !px-3 !py-2 text-sm" onClick={() => setCursor(new Date())}>
            היום
          </button>
          <button className="btn-ghost !p-2" onClick={() => nav(-1)}>
            <ChevronLeft size={18} />
          </button>
        </div>
        <div className="text-sm font-black">{headerTitle}</div>
        <button className="btn-brand ms-auto" onClick={() => openNewOn()}>
          <CalendarPlus size={18} /> שיבוץ עבודה
        </button>
      </div>

      {/* Req 6 — overdue jobs raise an alert (one row per affected job) */}
      {overdueJobs.length > 0 && (
        <Card className="border-2 !border-danger/40 bg-danger/[.06]">
          <div className="mb-2 flex items-center gap-2 text-sm font-extrabold text-danger">
            <TriangleAlert size={18} /> {JOB_OVERDUE_MSG} · {overdueJobs.length} עבודות שעבר זמנן
          </div>
          <div className="space-y-1.5">
            {overdueJobs.map((j) => (
              <button
                key={j.jobID}
                onClick={() => setDetailID(j.jobID)}
                className="flex w-full items-center gap-3 rounded-xl border border-danger/30 bg-white/60 p-2.5 text-start transition hover:border-danger dark:bg-white/5"
              >
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-danger/10 text-danger">
                  <TriangleAlert size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{jobLabel(db, j)}</div>
                  <div className="truncate text-[11px] text-slate-500">
                    {customerName(db, j.customerID)} · {worker(db, j.workerID)}
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-xs font-bold text-danger">{relativeDay(j.jobDate)}</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">{fmtTime(j.jobDate)}</div>
                </div>
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* body */}
      {view === "day" && <DayBoard day={cursor} onJobClick={setDetailID} />}
      {view === "month" && (
        <MonthGrid
          cursor={cursor}
          onPickDay={(d) => {
            setCursor(d);
            setView("day");
          }}
          onAddDay={(iso) => openNewOn(iso)}
        />
      )}
      {view === "year" && (
        <YearGrid
          cursor={cursor}
          onPickMonth={(d) => {
            setCursor(d);
            setView("month");
          }}
        />
      )}

      {/* future jobs + past toggle */}
      <Card pad={false}>
        <div className="flex items-center justify-between p-4 pb-2">
          <SectionTitle
            icon={showPast ? <History size={18} /> : <CalendarDays size={18} />}
            title={showPast ? "עבודות שבוצעו בעבר" : "עבודות עתידיות"}
          />
          <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setShowPast((s) => !s)}>
            {showPast ? "← עבודות עתידיות" : "עבודות שבוצעו →"}
          </button>
        </div>
        <div className="space-y-1.5 p-4 pt-1">
          {(showPast ? pastJobs : futureJobs).slice(0, 12).map((j) => (
            <button
              key={j.jobID}
              onClick={() => setDetailID(j.jobID)}
              className="flex w-full items-center gap-3 rounded-xl border border-black/5 p-2.5 text-start transition hover:border-brand/40 dark:border-white/10"
            >
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                <CalendarDays size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{jobLabel(db, j)}</div>
                <div className="truncate text-[11px] text-slate-500">
                  {customerName(db, j.customerID)} · {worker(db, j.workerID)}
                </div>
              </div>
              <div className="text-end">
                <div className="text-xs font-bold">{relativeDay(j.jobDate)}</div>
                <div className="text-[11px] text-slate-500 tabular-nums">{fmtTime(j.jobDate)}</div>
              </div>
              <Pill tone={STATUS_PILL[j.status]}>{STATUS_LABEL[j.status]}</Pill>
            </button>
          ))}
          {!(showPast ? pastJobs : futureJobs).length && (
            <Empty icon={<CalendarDays size={26} />} title={showPast ? "אין עבודות שהושלמו" : "אין עבודות עתידיות"} />
          )}
        </div>
      </Card>

      {newOpen && (
        <NewJobModal
          open={newOpen}
          onClose={() => setNewOpen(false)}
          defaultDate={newDate ?? dateOnly(cursor)}
          onEditConflict={(id) => setEditID(id)}
          onScheduled={(d, viaFlow) => {
            // Req 7 — jump the calendar to the new job's day so it appears at once
            setCursor(parseJob(d));
            setView("day");
            // Req 12 — surface the real-time DB proof for the scheduling flow
            if (viaFlow) setProofOpen(true);
          }}
        />
      )}
      <JobDetailModal
        jobID={detailID}
        onClose={() => setDetailID(null)}
        onEdit={(id) => {
          setDetailID(null);
          setEditID(id);
        }}
      />
      <EditJobModal jobID={editID} onClose={() => setEditID(null)} />
    </div>
  );
}

const worker = (db: Database, id: number) => {
  const e = db.employees.find((x) => x.employeeID === id);
  return e ? `${e.firstName} ${e.lastName}` : "—";
};

/* ───────────────────────────── day board (gantt) ───────────────────────────── */
function DayBoard({ day, onJobClick }: { day: Date; onJobClick: (id: number) => void }) {
  const db = useStore((s) => s.db);
  const dayKey = dateOnly(day);
  const handymen = db.employees.filter((e) => e.role === "handyman");
  const jobsOfDay = db.handymanJobs.filter((j) => j.jobDate.startsWith(dayKey) && j.status !== "CANCELLED");

  // Req 4 — shade the hours that already passed (whole day if it ended, up to
  // "now" if it's today, nothing for a future day) + draw a live "now" line.
  const nowDate = new Date();
  const todayKey = dateOnly(nowDate);
  const isToday = dayKey === todayKey;
  const isPastDay = dayKey < todayKey;
  const nowMin = (nowDate.getHours() - START) * 60 + nowDate.getMinutes();
  const nowPct = Math.max(0, Math.min(100, (nowMin * 100) / SPAN));
  const pastPct = isPastDay ? 100 : isToday ? nowPct : 0;

  return (
    <Card>
      <SectionTitle title="לוח עבודות יומי" sub="פסי זמן לפי איש שטח (08:00–00:00) · לחיצה על עבודה לפרטים" />
      <div className="relative mb-1 h-5 select-none">
        {Array.from({ length: END - START + 1 }).map((_, i) => {
          const hour = START + i;
          const hourPast = isPastDay || (isToday && hour <= nowDate.getHours());
          return (
            <span
              key={i}
              className={`absolute text-[10px] ${hourPast ? "text-slate-300 dark:text-slate-600" : "text-slate-400"}`}
              style={{ insetInlineStart: `${(i * 60 * 100) / SPAN}%`, transform: "translateX(50%)" }}
            >
              {hour === 24 ? "00" : String(hour).padStart(2, "0")}
            </span>
          );
        })}
      </div>
      <div className="space-y-2">
        {handymen.map((h) => {
          const lane = jobsOfDay.filter((j) => j.workerID === h.employeeID);
          return (
            <div key={h.employeeID} className="flex items-center gap-3">
              <div className="w-24 shrink-0 text-sm font-bold">
                {h.firstName} {h.lastName}
              </div>
              <div className="relative h-14 flex-1 overflow-hidden rounded-xl border border-black/5 bg-black/[.02] dark:border-white/10 dark:bg-white/[.02]">
                {pastPct > 0 && (
                  <div
                    className="pointer-events-none absolute inset-y-0 bg-slate-500/[.14] dark:bg-white/[.09]"
                    style={{ insetInlineStart: 0, width: `${pastPct}%` }}
                  />
                )}
                {Array.from({ length: END - START }).map((_, i) => (
                  <div
                    key={i}
                    className="absolute inset-y-0 border-s border-dashed border-black/5 dark:border-white/5"
                    style={{ insetInlineStart: `${((i + 1) * 60 * 100) / SPAN}%` }}
                  />
                ))}
                {isToday && nowPct > 0 && nowPct < 100 && (
                  <div
                    className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-danger/70"
                    style={{ insetInlineStart: `${nowPct}%` }}
                  />
                )}
                {lane.map((j) => {
                  const start = parseJob(j.jobDate);
                  const startMin = (start.getHours() - START) * 60 + start.getMinutes();
                  const left = Math.max(0, (startMin * 100) / SPAN);
                  const width = Math.min(100 - left, (durationOf(db, j) * 100) / SPAN);
                  return (
                    <motion.button
                      key={j.jobID}
                      initial={{ opacity: 0, scaleX: 0.6 }}
                      animate={{ opacity: 1, scaleX: 1 }}
                      onClick={() => onJobClick(j.jobID)}
                      className={`absolute inset-y-1.5 origin-right overflow-hidden rounded-lg border px-2 py-1 text-start text-[11px] font-bold text-white shadow transition hover:brightness-110 ${STATUS_TONE[j.status]} ${
                        isJobOverdue(j) ? "ring-2 ring-danger ring-offset-1 ring-offset-white dark:ring-offset-surface-900" : ""
                      }`}
                      style={{ insetInlineStart: `${left}%`, width: `${width}%` }}
                    >
                      <div className="flex items-center gap-1 truncate">
                        {isJobOverdue(j) && <TriangleAlert size={11} className="shrink-0" />}
                        {jobLabel(db, j)}
                      </div>
                      <div className="truncate opacity-90">
                        {fmtTime(j.jobDate)} · {customerName(db, j.customerID)}
                      </div>
                    </motion.button>
                  );
                })}
                {!lane.length && <span className="absolute inset-0 grid place-items-center text-xs text-slate-400">אין עבודות</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-xs">
        <Legend tone="bg-blue-500" label="משובצת" />
        <Legend tone="bg-amber" label="בעבודה" />
        <Legend tone="bg-success" label="הושלמה" />
      </div>
    </Card>
  );
}

/* ───────────────────────────── month grid ───────────────────────────── */
function MonthGrid({ cursor, onPickDay, onAddDay }: { cursor: Date; onPickDay: (d: Date) => void; onAddDay: (iso: string) => void }) {
  const db = useStore((s) => s.db);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const startPad = first.getDay(); // 0=Sun (Israeli week starts Sunday)
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = dateOnly(new Date());

  const byDay = useMemo(() => {
    const m = new Map<string, HandymanJob[]>();
    db.handymanJobs
      .filter((j) => j.status !== "CANCELLED")
      .forEach((j) => {
        const k = j.jobDate.slice(0, 10);
        if (!m.has(k)) m.set(k, []);
        m.get(k)!.push(j);
      });
    return m;
  }, [db.handymanJobs]);

  const cells: (Date | null)[] = [
    ...Array.from({ length: startPad }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ];

  return (
    <Card>
      <div className="grid grid-cols-7 gap-1.5">
        {["א", "ב", "ג", "ד", "ה", "ו", "ש"].map((d) => (
          <div key={d} className="pb-1 text-center text-[11px] font-bold text-slate-400">
            {d}
          </div>
        ))}
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const key = dateOnly(d);
          const jobs = byDay.get(key) ?? [];
          const isToday = key === todayKey;
          return (
            <button
              key={i}
              onClick={() => onPickDay(d)}
              onDoubleClick={() => onAddDay(key)}
              className={`group flex min-h-[68px] flex-col rounded-xl border p-1.5 text-start transition hover:border-brand/40 ${
                isToday ? "border-brand bg-brand/[.06]" : "border-black/5 dark:border-white/10"
              }`}
            >
              <span className={`text-xs font-bold ${isToday ? "text-brand" : "text-slate-500"}`}>{d.getDate()}</span>
              <div className="mt-0.5 space-y-0.5 overflow-hidden">
                {jobs.slice(0, 2).map((j) => (
                  <div key={j.jobID} className={`truncate rounded px-1 py-0.5 text-[9px] font-bold text-white ${STATUS_TONE[j.status]}`}>
                    {fmtTime(j.jobDate)} {jobLabel(db, j)}
                  </div>
                ))}
                {jobs.length > 2 && <div className="px-1 text-[9px] font-bold text-slate-400">+{jobs.length - 2} נוספות</div>}
              </div>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-center text-[11px] text-slate-400">לחיצה על יום פותחת אותו · לחיצה כפולה משבצת עבודה באותו יום</p>
    </Card>
  );
}

/* ───────────────────────────── year grid ───────────────────────────── */
function YearGrid({ cursor, onPickMonth }: { cursor: Date; onPickMonth: (d: Date) => void }) {
  const db = useStore((s) => s.db);
  const year = cursor.getFullYear();
  const counts = useMemo(() => {
    const c = Array(12).fill(0);
    db.handymanJobs
      .filter((j) => j.status !== "CANCELLED" && j.jobDate.slice(0, 4) === String(year))
      .forEach((j) => (c[+j.jobDate.slice(5, 7) - 1] += 1));
    return c;
  }, [db.handymanJobs, year]);
  const max = Math.max(1, ...counts);

  return (
    <Card>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 12 }, (_, m) => {
          const d = new Date(year, m, 1);
          const n = counts[m];
          const intensity = n / max;
          return (
            <button
              key={m}
              onClick={() => onPickMonth(d)}
              className="flex items-center justify-between rounded-xl border border-black/5 p-3 transition hover:border-brand/40 dark:border-white/10"
            >
              <div>
                <div className="text-sm font-black">{d.toLocaleDateString("he-IL", { month: "long" })}</div>
                <div className="text-[11px] text-slate-500">{n ? `${n} עבודות` : "—"}</div>
              </div>
              <span
                className="grid h-9 w-9 place-items-center rounded-lg text-sm font-black"
                style={{ background: `rgba(6,155,166,${0.1 + intensity * 0.6})`, color: intensity > 0.4 ? "#fff" : "#069BA6" }}
              >
                {n}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

/* ───────────────────────────── new job modal ───────────────────────────── */
function NewJobModal({
  open,
  onClose,
  defaultDate,
  onEditConflict,
  onScheduled,
}: {
  open: boolean;
  onClose: () => void;
  defaultDate: string;
  onEditConflict: (jobID: number) => void;
  onScheduled: (jobDate: string, viaFlow: boolean) => void;
}) {
  const db = useStore((s) => s.db);
  const applyFlow = useStore((s) => s.applyFlow);
  const commit = useStore((s) => s.commit);
  const handymen = db.employees.filter((e) => e.role === "handyman");

  const [customerID, setCustomerID] = useState<number | null>(null);
  const [typeText, setTypeText] = useState("");
  const [workerID, setWorkerID] = useState(handymen[0]?.employeeID ?? 3);
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState("09:00");
  const [address, setAddress] = useState("");
  const [price, setPrice] = useState("");
  const [priceTouched, setPriceTouched] = useState(false);
  const [casual, setCasual] = useState(false);

  const todayKey = dateOnly(new Date());
  const matched = db.jobTypes.find((t) => t.typeName === typeText.trim());
  const jobTypeID = matched?.typeID ?? 0;
  const workPrice = parseFloat(price) || 0;
  const jobDate = `${date} ${time}`;

  // keep the address in sync with the chosen customer
  useEffect(() => {
    const c = db.customers.find((x) => x.customerID === customerID);
    if (c) setAddress(c.address);
  }, [customerID, db.customers]);

  // default the price from a catalogued type until the user edits it
  useEffect(() => {
    if (!priceTouched && matched) setPrice(String(matched.basePrice));
  }, [matched, priceTouched]);

  const isPast = parseJob(jobDate).getTime() < Date.now();
  const clash = useMemo(
    () =>
      casual || !customerID
        ? null
        : previewConflict(db, { customerID, jobTypeID, jobTypeName: matched ? undefined : typeText.trim(), workerID, jobDate, address }),
    [db, casual, customerID, jobTypeID, matched, typeText, workerID, jobDate, address]
  );

  const canSubmit = !!customerID && typeText.trim().length > 0 && workPrice > 0 && (casual || (!clash && !isPast));

  const reset = () => {
    setCustomerID(null);
    setTypeText("");
    setDate(defaultDate);
    setTime("09:00");
    setAddress("");
    setPrice("");
    setPriceTouched(false);
    setCasual(false);
  };

  const submit = () => {
    if (!customerID) return toast("יש לבחור לקוח", "red");
    const jobTypeName = matched ? undefined : typeText.trim();
    const description = matched?.description ?? typeText.trim();

    if (casual) {
      // a job that already happened — recorded as COMPLETED, no conflict check
      commit((d) => {
        const id = d.handymanJobs.reduce((m, j) => Math.max(m, j.jobID), 0) + 1;
        d.handymanJobs.push({
          jobID: id,
          customerID,
          jobTypeID,
          jobTypeName,
          workerID,
          jobDate,
          updatedAt: now(),
          address,
          description,
          status: "COMPLETED",
          workPrice,
          materialsPrice: 0,
          totalPrice: r2(workPrice),
          paymentMethod: null,
          isPaid: false,
          receiptNumber: null,
          notes: "עבודה מזדמנת",
          items: [],
        });
      });
      toast("העבודה המזדמנת נרשמה כהושלמה ✓", "green");
      onScheduled(jobDate, false);
      reset();
      onClose();
      return;
    }

    if (isPast) return toast("לא ניתן לשבץ עבודה בתאריך שעבר — סמנו 'עבודה מזדמנת'", "red");

    // FR12 — the real scheduling sequence (conflict check → schedule → notify → save)
    const ctx = makeCtx(structuredClone(db), "fr12");
    const sched = new SchedulerGUI(ctx);
    sched.enterJobDetails({ customerID, jobTypeID, jobTypeName, workerID, jobDate, address, description, workPrice }); // 1 · 1.2 · 1.3
    const res = sched.confirm(); // 2 → 2.1..2.4 (or 3)
    applyFlow(ctx);
    if (res.ok) {
      toast("העבודה שובצה · נשלחה הודעת שיבוץ לעובד 📩", "green");
      onScheduled(jobDate, true);
      reset();
      onClose();
    } else {
      toast("קיימת התנגשות בלו״ז — בחרו שעה/עובד אחר או ערכו את העבודה המתנגשת", "red");
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="שיבוץ עבודת שטח"
      footer={
        <>
          <button
            className="btn-ghost"
            onClick={() => {
              reset();
              onClose();
            }}
          >
            ביטול
          </button>
          <button className="btn-brand" disabled={!canSubmit} onClick={submit}>
            {casual ? "רישום עבודה מזדמנת" : "אישור ושיבוץ"}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <FieldL label="לקוח">
          <CustomerPicker
            value={customerID}
            onChange={(c: CustomerChoice) => setCustomerID(c.customerID)}
            persistRequired
            allowWalkIn={false}
          />
        </FieldL>

        <div className="grid grid-cols-2 gap-3">
          <FieldL label="סוג עבודה (הזנה חופשית)" className="col-span-2">
            <input
              className="input"
              list="jobtypes"
              placeholder="לדוגמה: תיקון תריס, התקנת מזגן…"
              value={typeText}
              onChange={(e) => setTypeText(e.target.value)}
            />
            <datalist id="jobtypes">
              {db.jobTypes.map((t) => (
                <option key={t.typeID} value={t.typeName} />
              ))}
            </datalist>
          </FieldL>

          <FieldL label="איש שטח">
            <select className="input" value={workerID} onChange={(e) => setWorkerID(+e.target.value)}>
              {handymen.map((h) => (
                <option key={h.employeeID} value={h.employeeID}>
                  {h.firstName} {h.lastName}
                </option>
              ))}
            </select>
          </FieldL>
          <FieldL label="עלות עבודה (₪) — ידני">
            <input
              type="number"
              inputMode="decimal"
              dir="ltr"
              className="input"
              placeholder="0"
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                setPriceTouched(true);
              }}
            />
          </FieldL>

          <FieldL label="תאריך">
            <input
              type="date"
              className="input"
              dir="ltr"
              min={casual ? undefined : todayKey}
              max={casual ? todayKey : undefined}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </FieldL>
          <FieldL label="שעה (24 שעות)">
            <TimeSelect value={time} onChange={setTime} />
          </FieldL>

          <FieldL label="כתובת ביצוע" className="col-span-2">
            <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
          </FieldL>
        </div>

        <label className="flex items-center gap-2.5 rounded-xl bg-black/[.03] p-3 text-sm dark:bg-white/5">
          <input type="checkbox" className="h-4 w-4 accent-brand" checked={casual} onChange={(e) => setCasual(e.target.checked)} />
          <span>
            <b>עבודה מזדמנת</b> — עבודה שכבר התרחשה בעבר. תירשם כ<b>"הושלמה"</b> וללא בדיקת התנגשות.
          </span>
        </label>

        {/* conflict — prominent red + resolve options */}
        {!casual && isPast && !clash && (
          <div className="flex items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm font-bold text-danger">
            <TriangleAlert size={18} className="shrink-0" /> לא ניתן לשבץ עבודה בתאריך/שעה שעברו.
          </div>
        )}
        {clash && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border-2 border-danger bg-danger/10 p-3 text-sm">
            <div className="flex items-start gap-2 font-bold text-danger">
              <TriangleAlert size={18} className="mt-0.5 shrink-0" />
              <span>
                התנגשות בלו״ז! ל{worker(db, workerID)} כבר משובצת עבודה ב-{fmtTime(clash.jobDate)} ({jobLabel(db, clash)}).
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2 ps-6">
              <span className="text-xs text-slate-500">פתרון:</span>
              <button className="chip bg-danger/15 text-danger" onClick={() => onEditConflict(clash.jobID)}>
                <Pencil size={12} /> ערוך את העבודה המתנגשת
              </button>
              <span className="chip bg-black/5 text-slate-500 dark:bg-white/10">או שנו כאן שעה/עובד</span>
            </div>
          </motion.div>
        )}
        {!casual && !clash && !isPast && customerID && (
          <p className="text-center text-xs text-success">✓ החלון פנוי — שיבוץ ישלח הודעת מייל לעובד</p>
        )}
      </div>
    </Modal>
  );
}

/* ───────────────────────────── job detail modal ───────────────────────────── */
function JobDetailModal({ jobID, onClose, onEdit }: { jobID: number | null; onClose: () => void; onEdit: (id: number) => void }) {
  const db = useStore((s) => s.db);
  const commit = useStore((s) => s.commit);
  const job = db.handymanJobs.find((j) => j.jobID === jobID) ?? null;
  if (!job) return null;

  const isFuture = parseJob(job.jobDate).getTime() > Date.now();
  const editable = isFuture && job.status !== "COMPLETED" && job.status !== "CANCELLED";
  const cancellable = job.status !== "COMPLETED" && job.status !== "CANCELLED";

  const cancel = () => {
    commit((d) => {
      const j = d.handymanJobs.find((x) => x.jobID === job.jobID);
      if (j) {
        j.status = "CANCELLED";
        j.updatedAt = now();
      }
    });
    toast("העבודה בוטלה", "amber");
    onClose();
  };

  return (
    <Modal open={!!jobID} onClose={onClose} title="פרטי עבודה">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-black">{jobLabel(db, job)}</h3>
          <Pill tone={STATUS_PILL[job.status]}>{STATUS_LABEL[job.status]}</Pill>
        </div>
        {isJobOverdue(job) && (
          <div className="flex items-center gap-2 rounded-xl border-2 border-danger bg-danger/10 p-2.5 text-sm font-bold text-danger">
            <TriangleAlert size={16} className="shrink-0" /> {JOB_OVERDUE_MSG} — מועד הביצוע חלף.
          </div>
        )}
        <div className="space-y-1.5 rounded-xl border border-black/5 p-3 text-sm dark:border-white/10">
          <DetailRow label="לקוח" value={customerName(db, job.customerID)} />
          <DetailRow label="איש שטח" value={worker(db, job.workerID)} />
          <DetailRow label="מועד" value={`${relativeDay(job.jobDate)} · ${fmtTime(job.jobDate)}`} icon={<Clock size={13} />} />
          <DetailRow label="כתובת" value={job.address} icon={<MapPin size={13} />} />
          {job.description && <DetailRow label="תיאור" value={job.description} />}
        </div>
        <div className="space-y-1 rounded-xl bg-black/[.03] p-3 text-sm dark:bg-white/5">
          <DetailRow label="עלות עבודה" value={shekel(job.workPrice)} />
          <DetailRow label="חומרים" value={shekel(job.materialsPrice)} />
          <div className="flex items-center justify-between border-t border-black/10 pt-1.5 font-black dark:border-white/10">
            <span>סה״כ</span>
            <span>{shekel(job.totalPrice)}</span>
          </div>
        </div>

        {!editable && job.status !== "CANCELLED" && (
          <p className="text-center text-[11px] text-slate-400">ניתן לערוך עבודה עד למועד ביצועה בלבד</p>
        )}

        <div className="flex gap-2">
          {cancellable && (
            <button className="btn-ghost flex-1 !border-danger/30 !text-danger" onClick={cancel}>
              <X size={16} /> ביטול עבודה
            </button>
          )}
          <button className="btn-brand flex-1 disabled:opacity-40" disabled={!editable} onClick={() => onEdit(job.jobID)}>
            <Pencil size={16} /> עריכה
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ───────────────────────────── edit job modal ───────────────────────────── */
function EditJobModal({ jobID, onClose }: { jobID: number | null; onClose: () => void }) {
  const db = useStore((s) => s.db);
  const commit = useStore((s) => s.commit);
  const handymen = db.employees.filter((e) => e.role === "handyman");
  const job = db.handymanJobs.find((j) => j.jobID === jobID) ?? null;

  const [workerID, setWorkerID] = useState(0);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [price, setPrice] = useState("");

  useEffect(() => {
    if (job) {
      setWorkerID(job.workerID);
      setDate(job.jobDate.slice(0, 10));
      setTime(job.jobDate.slice(11, 16));
      setPrice(String(job.workPrice));
    }
  }, [jobID]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!job) return null;
  const todayKey = dateOnly(new Date());
  const jobDate = `${date} ${time}`;
  const dur = durationOf(db, job);
  const clash = date && time ? hasOverlap(db, workerID, parseJob(jobDate).getTime(), dur, job.jobID) : false;
  const isPast = parseJob(jobDate).getTime() < Date.now();
  const workPrice = parseFloat(price) || 0;

  const save = () => {
    if (clash) return toast("עדיין קיימת התנגשות — בחרו שעה/עובד אחר", "red");
    if (isPast) return toast("לא ניתן להעביר עבודה לתאריך שעבר", "red");
    commit((d) => {
      const j = d.handymanJobs.find((x) => x.jobID === job.jobID);
      if (!j) return;
      j.workerID = workerID;
      j.jobDate = jobDate;
      j.workPrice = workPrice;
      j.totalPrice = r2(workPrice + j.materialsPrice);
      j.updatedAt = now();
    });
    toast("העבודה עודכנה ✓ — חזרה למסך השיבוץ", "green");
    onClose();
  };

  return (
    <Modal
      open={!!jobID}
      onClose={onClose}
      title={`עריכת עבודה · ${jobLabel(db, job)}`}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            ביטול
          </button>
          <button className="btn-brand" disabled={!!clash || isPast} onClick={save}>
            שמירה
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <FieldL label="איש שטח" className="col-span-2">
          <select className="input" value={workerID} onChange={(e) => setWorkerID(+e.target.value)}>
            {handymen.map((h) => (
              <option key={h.employeeID} value={h.employeeID}>
                {h.firstName} {h.lastName}
              </option>
            ))}
          </select>
        </FieldL>
        <FieldL label="תאריך">
          <input type="date" className="input" dir="ltr" min={todayKey} value={date} onChange={(e) => setDate(e.target.value)} />
        </FieldL>
        <FieldL label="שעה (24 שעות)">
          <TimeSelect value={time} onChange={setTime} />
        </FieldL>
        <FieldL label="עלות עבודה (₪)" className="col-span-2">
          <input type="number" inputMode="decimal" dir="ltr" className="input" value={price} onChange={(e) => setPrice(e.target.value)} />
        </FieldL>
      </div>
      {clash && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border-2 border-danger bg-danger/10 p-3 text-sm font-bold text-danger">
          <TriangleAlert size={18} className="shrink-0" /> השעה החדשה עדיין מתנגשת עם עבודה אחרת של העובד.
        </div>
      )}
    </Modal>
  );
}

/* ───────────────────────────── small bits ───────────────────────────── */
function FieldL({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1 block text-xs font-bold text-slate-500 dark:text-slate-400">{label}</span>
      {children}
    </label>
  );
}

function DetailRow({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-1.5 text-slate-500">
        {icon}
        {label}
      </span>
      <span className="text-end font-semibold">{value}</span>
    </div>
  );
}

function Legend({ tone, label }: { tone: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
      <span className={`h-3 w-3 rounded ${tone}`} /> {label}
    </span>
  );
}
