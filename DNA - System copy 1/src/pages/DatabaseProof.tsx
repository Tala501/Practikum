import { motion } from "framer-motion";
import { Boxes, Database, Mail, Receipt, Wrench } from "lucide-react";
import { useState } from "react";
import { Card, Pill, cx } from "@/components/ui";
import { customerName, employeeName, jobTypeName, productName } from "@/lib/analytics";
import { shekel } from "@/lib/format";
import { useStore } from "@/lib/store";

type TabId = "sales" | "jobs" | "stock" | "mail";

interface Col {
  key: string;
  label: string;
  mono?: boolean;
  stamp?: boolean;
}

function SqlTable({
  sql,
  cols,
  rows,
  changed,
  idKey,
  limit = 30,
}: {
  sql: string;
  cols: Col[];
  rows: Record<string, any>[];
  changed: Set<number>;
  idKey: string;
  limit?: number;
}) {
  // always surface changed rows first, then the most recent
  const sorted = [...rows].sort((a, b) => {
    const ca = changed.has(a[idKey]) ? 1 : 0;
    const cb = changed.has(b[idKey]) ? 1 : 0;
    if (ca !== cb) return cb - ca;
    return 0;
  });
  const shown = sorted.slice(0, limit);
  return (
    <div className="overflow-hidden rounded-xl border border-black/10 dark:border-white/10">
      <div className="flex items-center gap-2 bg-surface-950 px-3 py-2 font-mono text-[11.5px] text-cyan-200" dir="ltr">
        <span className="text-emerald-400">SQL&gt;</span> {sql}
      </div>
      <div className="overflow-auto">
        <table className="w-full text-[12.5px]">
          <thead>
            <tr className="bg-black/[.03] text-start dark:bg-white/[.04]">
              {cols.map((c) => (
                <th key={c.key} className="whitespace-nowrap px-3 py-2 text-start font-extrabold text-slate-500">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => {
              const isNew = changed.has(r[idKey]);
              return (
                <motion.tr
                  key={r[idKey] ?? i}
                  initial={isNew ? { backgroundColor: "rgba(6,155,166,0.35)" } : false}
                  animate={{ backgroundColor: "rgba(0,0,0,0)" }}
                  transition={{ duration: 1.4 }}
                  className={cx(
                    "border-t border-black/5 dark:border-white/5",
                    isNew && "!bg-brand/10"
                  )}
                >
                  {cols.map((c) => (
                    <td
                      key={c.key}
                      className={cx(
                        "whitespace-nowrap px-3 py-1.5",
                        c.mono && "font-mono text-[11.5px]",
                        c.stamp && "font-mono text-[11px] font-bold text-brand"
                      )}
                      dir={c.mono || c.stamp ? "ltr" : undefined}
                    >
                      {c.stamp && isNew && <span className="me-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-brand align-middle" />}
                      {r[c.key]}
                    </td>
                  ))}
                  {isNew && (
                    <td className="px-2">
                      <Pill tone="brand" className="!py-0.5 !text-[9px]">
                        חדש
                      </Pill>
                    </td>
                  )}
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > shown.length && (
        <div className="bg-black/[.02] px-3 py-1.5 text-center text-[11px] text-slate-400 dark:bg-white/[.02]">
          מוצגות {shown.length} מתוך {rows.length} רשומות (האחרונות) · מסודר לפי חותמת זמן
        </div>
      )}
    </div>
  );
}

export function DatabaseProof() {
  const db = useStore((s) => s.db);
  const lastFlow = useStore((s) => s.lastFlow);
  const changed = useStore((s) => s.lastChanged);

  const defaultTab: TabId = lastFlow === "fr6" ? "sales" : lastFlow === "fr12" ? "jobs" : lastFlow === "fr13" ? "stock" : "stock";
  const [tab, setTab] = useState<TabId>(defaultTab);

  const tabs: { id: TabId; label: string; icon: typeof Database; n: number }[] = [
    { id: "sales", label: "מכירות", icon: Receipt, n: changed.storeSales.length },
    { id: "jobs", label: "עבודות שטח", icon: Wrench, n: changed.handymanJobs.length },
    { id: "stock", label: "ספר תנועות מלאי", icon: Boxes, n: changed.stockHistory.length },
    { id: "mail", label: "מיילים (בונוס)", icon: Mail, n: 0 },
  ];

  const totalChanged =
    changed.storeSales.length + changed.handymanJobs.length + changed.stockHistory.length + changed.jobItems.length + changed.storeSaleItems.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Database size={20} className="text-brand" />
        <div>
          <h2 className="text-lg font-black leading-tight">מסד הנתונים · הוכחת עדכון בזמן אמת</h2>
          <p className="text-xs text-slate-500">סעיף 8 — אחרי כל דרישה: SELECT עם עמודת חותמת זמן מדויקת לרמת השנייה.</p>
        </div>
        {lastFlow && (
          <Pill tone="green" className="ms-auto">
            עודכן זה עתה · {totalChanged} רשומות מודגשות
          </Pill>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cx(
              "flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold transition",
              t.id === tab ? "border-brand bg-brand text-white" : "border-black/10 hover:border-brand/40 dark:border-white/10"
            )}
          >
            <t.icon size={15} /> {t.label}
            {t.n > 0 && (
              <span className={cx("rounded-full px-1.5 text-[10px]", t.id === tab ? "bg-white/25" : "bg-brand/15 text-brand")}>{t.n}</span>
            )}
          </button>
        ))}
      </div>

      {tab === "sales" && (
        <Card className="space-y-4">
          <SqlTable
            sql="SELECT * FROM StoreSales ORDER BY CreatedAt DESC;"
            idKey="saleID"
            changed={new Set(changed.storeSales)}
            cols={[
              { key: "saleID", label: "SaleID", mono: true },
              { key: "receiptNumber", label: "Receipt", mono: true },
              { key: "customer", label: "Customer" },
              { key: "cashier", label: "Cashier" },
              { key: "total", label: "Total" },
              { key: "paymentMethod", label: "Payment", mono: true },
              { key: "createdAt", label: "CreatedAt (חותמת זמן)", stamp: true },
            ]}
            rows={[...db.storeSales]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((s) => ({
                saleID: s.saleID,
                receiptNumber: s.receiptNumber,
                customer: customerName(db, s.customerID),
                cashier: employeeName(db, s.employeeID),
                total: shekel(s.total),
                paymentMethod: s.paymentMethod,
                createdAt: s.date,
              }))}
          />
          <SqlTable
            sql="SELECT * FROM StoreSaleItems ORDER BY LineID DESC;"
            idKey="lineID"
            changed={new Set(changed.storeSaleItems)}
            cols={[
              { key: "lineID", label: "LineID", mono: true },
              { key: "saleID", label: "SaleID", mono: true },
              { key: "product", label: "Product" },
              { key: "quantity", label: "Qty", mono: true },
              { key: "price", label: "Price" },
              { key: "total", label: "Total" },
            ]}
            rows={[...db.storeSales]
              .sort((a, b) => b.saleID - a.saleID)
              .flatMap((s) => s.items.map((it) => ({ ...it, saleID: s.saleID })))
              .map((it) => ({
                lineID: it.lineID,
                saleID: it.saleID,
                product: it.name,
                quantity: it.quantity,
                price: shekel(it.price),
                total: shekel(it.total),
              }))}
          />
        </Card>
      )}

      {tab === "jobs" && (
        <Card className="space-y-4">
          <SqlTable
            sql="SELECT * FROM HandymanJobs ORDER BY UpdatedAt DESC;"
            idKey="jobID"
            changed={new Set(changed.handymanJobs)}
            cols={[
              { key: "jobID", label: "JobID", mono: true },
              { key: "jobType", label: "JobType" },
              { key: "customer", label: "Customer" },
              { key: "worker", label: "Worker" },
              { key: "status", label: "Status", mono: true },
              { key: "total", label: "Total" },
              { key: "receipt", label: "Receipt", mono: true },
              { key: "jobDate", label: "JobDate", mono: true },
              { key: "updatedAt", label: "UpdatedAt (חותמת זמן)", stamp: true },
            ]}
            rows={[...db.handymanJobs]
              .sort((a, b) => (b.updatedAt ?? b.jobDate).localeCompare(a.updatedAt ?? a.jobDate))
              .map((j) => ({
                jobID: j.jobID,
                jobType: jobTypeName(db, j.jobTypeID),
                customer: customerName(db, j.customerID),
                worker: employeeName(db, j.workerID),
                status: j.status,
                total: shekel(j.totalPrice),
                receipt: j.receiptNumber ?? "—",
                jobDate: j.jobDate,
                updatedAt: j.updatedAt ?? j.jobDate,
              }))}
          />
          <SqlTable
            sql="SELECT * FROM JobItems ORDER BY JobItemID DESC;"
            idKey="jobItemID"
            changed={new Set(changed.jobItems)}
            cols={[
              { key: "jobItemID", label: "JobItemID", mono: true },
              { key: "jobID", label: "JobID", mono: true },
              { key: "product", label: "Product" },
              { key: "quantity", label: "Qty", mono: true },
              { key: "total", label: "Total" },
            ]}
            rows={[...db.handymanJobs]
              .flatMap((j) => j.items.map((it) => ({ ...it, jobID: j.jobID })))
              .sort((a, b) => b.jobItemID - a.jobItemID)
              .map((it) => ({
                jobItemID: it.jobItemID,
                jobID: it.jobID,
                product: it.name,
                quantity: it.quantity,
                total: shekel(it.total),
              }))}
          />
        </Card>
      )}

      {tab === "stock" && (
        <Card className="space-y-3">
          <p className="text-xs leading-relaxed text-slate-500">
            טבלת <b>StockHistory</b> היא ספר תנועות מסוג הוספה-בלבד (append-only) — מקור האמת למלאי. כל מכירה (FR7) וכל
            סיום עבודה (FR13) מוסיפים כאן שורת <code dir="ltr">Out</code> עם חותמת זמן. שדה <code dir="ltr">QuantityInStore</code>
            במוצר נגזר מהספר הזה.
          </p>
          <SqlTable
            sql="SELECT * FROM StockHistory ORDER BY Date DESC;"
            idKey="historyID"
            changed={new Set(changed.stockHistory)}
            limit={24}
            cols={[
              { key: "historyID", label: "ID", mono: true },
              { key: "product", label: "Product" },
              { key: "actionType", label: "Action", mono: true },
              { key: "quantity", label: "Qty", mono: true },
              { key: "employee", label: "By" },
              { key: "notes", label: "Notes" },
              { key: "date", label: "Date (חותמת זמן)", stamp: true },
            ]}
            rows={[...db.stockHistory]
              .sort((a, b) => b.date.localeCompare(a.date) || b.historyID - a.historyID)
              .map((m) => ({
                historyID: m.historyID,
                product: productName(db, m.productID),
                actionType: m.actionType === "Out" ? "OUT ↓" : "IN ↑",
                quantity: m.quantity,
                employee: employeeName(db, m.employeeID),
                notes: m.notes,
                date: m.date,
              }))}
          />
        </Card>
      )}

      {tab === "mail" && (
        <Card className="space-y-3">
          <p className="text-xs leading-relaxed text-slate-500">
            כלי נוסף (בונוס §8): שיבוץ עבודה (FR12) מכין הודעת מייל לעובד עם חותמת זמן. כאן מוצג ה-Outbox.
          </p>
          {db.outbox.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">טרם נשלחו מיילים — שבצו עבודה במסך "יומן עבודות" (FR12).</p>
          ) : (
            <div className="space-y-2">
              {[...db.outbox].reverse().map((m, i) => (
                <div key={i} className="rounded-xl border border-black/10 p-3 dark:border-white/10">
                  <div className="flex items-center gap-2">
                    <Mail size={15} className="text-brand" />
                    <span className="text-sm font-bold">{m.subject}</span>
                    <span className="ms-auto font-mono text-[11px] font-bold text-brand" dir="ltr">
                      {m.at}
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500" dir="ltr">
                    To: {m.to}
                  </div>
                  <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-black/[.03] p-2 text-[11.5px] dark:bg-white/5">{m.body}</pre>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
