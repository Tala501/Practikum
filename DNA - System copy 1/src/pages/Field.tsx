import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, MapPin, Package, PencilLine, Plus, Receipt as ReceiptIcon, Signal, Trash2, Wifi } from "lucide-react";
import { useEffect, useState } from "react";
import { Receipt as ReceiptView } from "@/components/Receipt";
import { SendReceiptEmail } from "@/components/SendReceiptEmail";
import { PrintReceiptButton } from "@/components/PrintReceiptButton";
import { RealtimeProof } from "@/components/RealtimeProof";
import { Card, Empty, Modal, Pill, SectionTitle, toast } from "@/components/ui";
import { JOB_OVERDUE_MSG, customerName, isJobOverdue, jobLabel } from "@/lib/analytics";
import { fmtTime, shekel } from "@/lib/format";
import { useStore } from "@/lib/store";
import { makeCtx } from "@/domain/runtime";
import { FieldApp } from "@/domain/boundary";

const STATUS: Record<string, { label: string; tone: "blue" | "amber" | "green" | "slate" }> = {
  SCHEDULED: { label: "משובצת", tone: "blue" },
  IN_PROGRESS: { label: "בעבודה", tone: "amber" },
  COMPLETED: { label: "הושלמה", tone: "green" },
  CANCELLED: { label: "בוטלה", tone: "slate" },
};

type Staged =
  | { kind: "catalog"; productID: number; qty: number }
  | { kind: "manual"; name: string; price: number; qty: number };

export function Field() {
  const db = useStore((s) => s.db);
  const user = useStore((s) => s.currentUser)!;
  const applyFlow = useStore((s) => s.applyFlow);

  const handymen = db.employees.filter((e) => e.role === "handyman");
  const [workerID, setWorkerID] = useState(user.role === "handyman" ? user.employeeID : handymen[0]?.employeeID ?? 3);
  const isToday = (s: string) => new Date(s.replace(" ", "T")).toDateString() === new Date().toDateString();

  const jobs = db.handymanJobs
    .filter((j) => j.workerID === workerID && j.status !== "CANCELLED")
    .sort((a, b) => a.jobDate.localeCompare(b.jobDate));
  const myJobs = jobs.filter((j) => isToday(j.jobDate) || j.status === "IN_PROGRESS" || j.status === "SCHEDULED");

  const [jobID, setJobID] = useState<number | null>(null);
  const [staged, setStaged] = useState<Staged[]>([]);
  const [mode, setMode] = useState<"catalog" | "manual">("catalog");
  const [pid, setPid] = useState<number>(db.products.find((p) => p.quantityInStore > 0)?.productID ?? 1);
  const [qty, setQty] = useState(1);
  const [mName, setMName] = useState("");
  const [mPrice, setMPrice] = useState("");
  const [done, setDone] = useState<number | null>(null);

  const job = db.handymanJobs.find((j) => j.jobID === jobID) ?? null;
  const doneJob = db.handymanJobs.find((j) => j.jobID === done) ?? null;

  const openJob = (id: number) => {
    setJobID(id);
    setStaged([]);
  };

  useEffect(() => {
    if (!myJobs.find((j) => j.jobID === jobID)) {
      setJobID(myJobs[0]?.jobID ?? null);
      setStaged([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workerID, db]);

  const worker = db.employees.find((e) => e.employeeID === workerID)!;

  // displayed materials = persisted (usually none until finish) + staged in memory
  const stagedItems = staged.map((s, i) => {
    if (s.kind === "catalog") {
      const p = db.products.find((x) => x.productID === s.productID)!;
      return { key: `s${i}`, idx: i, name: p.name, quantity: s.qty, total: p.price * s.qty, manual: false };
    }
    return { key: `s${i}`, idx: i, name: s.name, quantity: s.qty, total: s.price * s.qty, manual: true };
  });
  const persistedItems = (job?.items ?? []).map((it) => ({ key: `p${it.jobItemID}`, idx: -1, name: it.name, quantity: it.quantity, total: it.total, manual: it.productID === 0 }));
  const allItems = [...persistedItems, ...stagedItems];
  const materialsPrice = allItems.reduce((a, x) => a + x.total, 0);
  const totalPrice = (job?.workPrice ?? 0) + materialsPrice;

  const stagedQtyFor = (productID: number) =>
    staged.filter((s): s is Extract<Staged, { kind: "catalog" }> => s.kind === "catalog" && s.productID === productID).reduce((a, s) => a + s.qty, 0);

  const addCatalog = () => {
    const p = db.products.find((x) => x.productID === pid);
    if (!p) return;
    if (qty + stagedQtyFor(pid) > p.quantityInStore) {
      toast(`אין מספיק מלאי של ${p.name} (${p.quantityInStore} זמין)`, "red");
      return;
    }
    setStaged((prev) => [...prev, { kind: "catalog", productID: pid, qty }]);
    setQty(1);
    toast("החומר נוסף לעבודה", "green");
  };

  const addManual = () => {
    const price = parseFloat(mPrice) || 0;
    if (!mName.trim()) return toast("יש להזין שם חומר", "red");
    if (price <= 0) return toast("יש להזין מחיר", "red");
    setStaged((prev) => [...prev, { kind: "manual", name: mName.trim(), price, qty }]);
    setMName("");
    setMPrice("");
    setQty(1);
    toast("החומר הידני נוסף לעבודה", "green");
  };

  /** FR13 finish — replay open + every staged material + finish as ONE
   *  transaction. Catalogue items deduct stock; manual items are priced only. */
  const finish = () => {
    if (!job) return;
    const ctx = makeCtx(structuredClone(db), "fr13");
    const app = new FieldApp(ctx);
    app.openJob(job.jobID); // 1 · 1.1 · 1.2 · 1.3
    for (const s of staged) {
      if (s.kind === "catalog") {
        const p = db.products.find((x) => x.productID === s.productID)!;
        app.addMaterialInput(p.itemCode, s.qty); // 2 · 2.1 · 2.2 · 2.3 · 2.4
      } else {
        app.job?.addManualMaterial(s.name, s.price, s.qty); // free-text material
      }
    }
    app.finish(); // 3 · 3.1 (saveJob + reduceStock) · 3.2
    applyFlow(ctx);
    setStaged([]);
    setDone(job.jobID);
    toast("העבודה הושלמה והמלאי עודכן ✓", "green");
  };

  // worker's day summary (extra panel)
  const todayJobs = jobs.filter((j) => isToday(j.jobDate));
  const doneToday = todayJobs.filter((j) => j.status === "COMPLETED");
  const earningsToday = doneToday.reduce((a, j) => a + j.totalPrice, 0);

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[420px_1fr]">
      {/* phone frame */}
      <div className="mx-auto w-full max-w-[420px]">
        <div className="overflow-hidden rounded-[2.2rem] border-[6px] border-ink/90 bg-surface-950 shadow-lift dark:border-black">
          <div className="flex items-center justify-between bg-brand px-5 py-2 text-xs font-bold text-white">
            <span>{new Date().toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}</span>
            <span className="flex items-center gap-1.5">
              <Signal size={12} /> <Wifi size={12} /> 🔋
            </span>
          </div>
          <div className="bg-brand px-5 pb-4 text-white">
            <div className="text-xs/relaxed opacity-80">אפליקציית שטח</div>
            <div className="text-lg font-black">שלום {worker.firstName} 👷</div>
            {user.role === "manager" && (
              <select
                className="mt-2 w-full rounded-lg bg-white/15 px-2 py-1.5 text-sm font-bold text-white outline-none"
                value={workerID}
                onChange={(e) => setWorkerID(+e.target.value)}
              >
                {handymen.map((h) => (
                  <option key={h.employeeID} value={h.employeeID} className="text-ink">
                    {h.firstName} {h.lastName}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="max-h-[66vh] space-y-3 overflow-auto p-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {myJobs.map((j) => (
                <button
                  key={j.jobID}
                  onClick={() => openJob(j.jobID)}
                  className={`relative shrink-0 rounded-xl border px-3 py-2 text-start transition ${
                    j.jobID === jobID ? "border-brand bg-brand/10" : "border-black/10 dark:border-white/10"
                  } ${isJobOverdue(j) ? "!border-danger ring-1 ring-danger/40" : ""}`}
                >
                  {isJobOverdue(j) && <span className="absolute -end-1 -top-1 h-2.5 w-2.5 animate-pulse rounded-full bg-danger" />}
                  <div className="flex items-center gap-1 text-sm font-black">
                    {isJobOverdue(j) && <AlertTriangle size={12} className="text-danger" />}
                    {fmtTime(j.jobDate)}
                  </div>
                  <div className="text-[11px] text-slate-500">{jobLabel(db, j)}</div>
                </button>
              ))}
              {!myJobs.length && (
                <div className="w-full">
                  <Empty title="אין עבודות פתוחות" />
                </div>
              )}
            </div>

            {job && (
              <>
                {/* full job details incl. address */}
                <div className="rounded-2xl border border-black/10 bg-white p-3 dark:border-white/10 dark:bg-surface-900">
                  <div className="flex items-center justify-between">
                    <div className="font-black">{jobLabel(db, job)}</div>
                    <Pill tone={STATUS[job.status].tone}>{STATUS[job.status].label}</Pill>
                  </div>
                  <div className="mt-1 text-sm text-slate-500">{customerName(db, job.customerID)}</div>
                  <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin size={12} /> {job.address}
                  </div>
                  {job.description && <div className="mt-1 text-xs text-slate-500">{job.description}</div>}
                  {isJobOverdue(job) && (
                    <div className="mt-2 flex items-center gap-1.5 rounded-lg border border-danger/40 bg-danger/10 p-2 text-xs font-bold text-danger">
                      <AlertTriangle size={14} className="shrink-0" /> {JOB_OVERDUE_MSG} — סמנו "סיום עבודה".
                    </div>
                  )}
                </div>

                {/* materials */}
                <div className="rounded-2xl border border-black/10 bg-white p-3 dark:border-white/10 dark:bg-surface-900">
                  <div className="mb-2 flex items-center gap-1.5 text-sm font-extrabold">
                    <Package size={15} className="text-brand" /> חומרים שהוצאתי
                  </div>
                  <div className="space-y-1.5">
                    {allItems.map((it) => (
                      <motion.div
                        key={it.key}
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="flex items-center gap-2 rounded-lg bg-black/[.03] p-2 text-sm dark:bg-white/5"
                      >
                        <span className="flex-1 truncate">
                          {it.name}
                          {it.manual && <span className="ms-1 text-[10px] font-bold text-amber-600 dark:text-amber">ידני</span>}
                        </span>
                        <span className="text-slate-500">×{it.quantity}</span>
                        <span className="font-bold tabular-nums">{shekel(it.total, false)}</span>
                        {it.idx >= 0 && job.status !== "COMPLETED" && (
                          <button
                            onClick={() => setStaged((prev) => prev.filter((_, i) => i !== it.idx))}
                            className="text-slate-400 hover:text-danger"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </motion.div>
                    ))}
                    {!allItems.length && <p className="py-2 text-center text-xs text-slate-400">טרם נרשמו חומרים</p>}
                  </div>

                  {job.status !== "COMPLETED" && (
                    <div className="mt-2.5">
                      {/* mode toggle */}
                      <div className="mb-2 flex overflow-hidden rounded-lg border border-black/10 text-xs font-bold dark:border-white/10">
                        <button
                          onClick={() => setMode("catalog")}
                          className={`flex-1 py-1.5 transition ${mode === "catalog" ? "bg-brand text-white" : "text-slate-500"}`}
                        >
                          מהמאגר
                        </button>
                        <button
                          onClick={() => setMode("manual")}
                          className={`flex-1 py-1.5 transition ${mode === "manual" ? "bg-brand text-white" : "text-slate-500"}`}
                        >
                          הזנה ידנית
                        </button>
                      </div>

                      {mode === "catalog" ? (
                        <div className="flex gap-1.5">
                          <select className="input !py-2 flex-1 text-sm" value={pid} onChange={(e) => setPid(+e.target.value)}>
                            {db.products
                              .filter((p) => p.quantityInStore > 0)
                              .map((p) => (
                                <option key={p.productID} value={p.productID}>
                                  {p.name} ({p.quantityInStore})
                                </option>
                              ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            value={qty}
                            onChange={(e) => setQty(Math.max(1, +e.target.value))}
                            className="input !py-2 w-14 text-center text-sm"
                          />
                          <button className="btn-brand !px-3 !py-2" onClick={addCatalog}>
                            <Plus size={16} />
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1 text-[11px] text-slate-400">
                            <PencilLine size={12} /> חומר שאינו במאגר — לא יגרע מהמלאי
                          </div>
                          <input
                            className="input !py-2 text-sm"
                            placeholder="שם החומר"
                            value={mName}
                            onChange={(e) => setMName(e.target.value)}
                          />
                          <div className="flex gap-1.5">
                            <input
                              type="number"
                              className="input !py-2 flex-1 text-sm"
                              dir="ltr"
                              placeholder="מחיר ₪"
                              value={mPrice}
                              onChange={(e) => setMPrice(e.target.value)}
                            />
                            <input
                              type="number"
                              min={1}
                              value={qty}
                              onChange={(e) => setQty(Math.max(1, +e.target.value))}
                              className="input !py-2 w-14 text-center text-sm"
                            />
                            <button className="btn-brand !px-3 !py-2" onClick={addManual}>
                              <Plus size={16} />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* totals */}
                <div className="rounded-2xl bg-ink p-3 text-white dark:bg-surface-900">
                  <Row label="עלות עבודה" value={shekel(job.workPrice)} />
                  <Row label="חומרים" value={shekel(materialsPrice)} />
                  <div className="mt-1 flex items-center justify-between border-t border-white/15 pt-1.5 text-base font-black">
                    <span>סה״כ (כולל מע״מ)</span>
                    <span>{shekel(totalPrice)}</span>
                  </div>
                </div>

                {job.status === "COMPLETED" ? (
                  <button
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-success/15 py-2.5 text-sm font-bold text-success"
                    onClick={() => setDone(job.jobID)}
                  >
                    <ReceiptIcon size={16} /> הצג קבלה · {job.receiptNumber}
                  </button>
                ) : (
                  <button className="btn-brand w-full !py-3" onClick={finish}>
                    <CheckCircle2 size={18} /> סיום עבודה והפקת קבלה
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* side: worker day summary */}
      <div className="space-y-4">
        <Card>
          <SectionTitle title="סיכום היום שלי" sub={`${worker.firstName} ${worker.lastName}`} />
          <div className="grid grid-cols-3 gap-3">
            <MiniStat label="עבודות היום" value={String(todayJobs.length)} />
            <MiniStat label="הושלמו" value={String(doneToday.length)} />
            <MiniStat label="הכנסה היום" value={shekel(earningsToday, false)} />
          </div>
        </Card>
        <Card className="bg-brand/[.05]">
          <div className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <b className="text-ink dark:text-white">איך זה עובד:</b> בוחרים עבודה, מתעדים את החומרים שהוצאתם (מהמאגר או
            בהזנה ידנית), ולוחצים <b>"סיום עבודה"</b>. המערכת מחשבת את העלות הכוללת, גורעת את חומרי המאגר מהמלאי, ומפיקה קבלה
            עם מע״מ — הכול במקום אחד.
          </div>
        </Card>
      </div>

      {/* receipt on finish */}
      <Modal open={!!done} onClose={() => setDone(null)} title="קבלה — עבודת שטח">
        {doneJob && (
          <div className="space-y-3">
            <ReceiptView
              receiptNumber={doneJob.receiptNumber}
              date={doneJob.jobDate}
              customer={customerName(db, doneJob.customerID)}
              address={doneJob.address}
              lines={[
                { name: `עבודה — ${jobLabel(db, doneJob)}`, total: doneJob.workPrice },
                ...doneJob.items.map((it) => ({ name: it.name, quantity: it.quantity, total: it.total })),
              ]}
              total={doneJob.totalPrice}
            />
            <SendReceiptEmail
              defaultEmail={db.customers.find((c) => c.customerID === doneJob.customerID)?.email ?? ""}
              toName={customerName(db, doneJob.customerID)}
              receiptNumber={doneJob.receiptNumber}
              date={doneJob.jobDate}
              lines={[
                { name: `עבודה — ${jobLabel(db, doneJob)}`, total: doneJob.workPrice },
                ...doneJob.items.map((it) => ({ name: it.name, quantity: it.quantity, total: it.total })),
              ]}
              total={doneJob.totalPrice}
              paymentLabel="תשלום בשטח"
            />
            <PrintReceiptButton
              title="קבלה — עבודת שטח"
              receiptNumber={doneJob.receiptNumber}
              date={doneJob.jobDate}
              customer={customerName(db, doneJob.customerID)}
              address={doneJob.address}
              lines={[
                { name: `עבודה — ${jobLabel(db, doneJob)}`, total: doneJob.workPrice },
                ...doneJob.items.map((it) => ({ name: it.name, quantity: it.quantity, total: it.total })),
              ]}
              total={doneJob.totalPrice}
              paymentLabel="תשלום בשטח"
            />
            <p className="text-center text-xs text-slate-500">✓ העבודה סומנה כהושלמה · חומרי המאגר נגרעו מהמלאי</p>
            <RealtimeProof />
            <button className="btn-brand w-full" onClick={() => setDone(null)}>
              סגירה
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm opacity-90">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-black/[.03] p-3 text-center dark:bg-white/[.04]">
      <div className="text-lg font-black tabular-nums">{value}</div>
      <div className="text-[11px] font-semibold text-slate-500">{label}</div>
    </div>
  );
}
