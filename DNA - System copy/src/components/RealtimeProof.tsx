import { ArrowLeft, Database, Mail } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useStore } from "@/lib/store";
import { customerName, productName } from "@/lib/analytics";
import { shekel } from "@/lib/format";

/**
 * Req 12 — at the end of every process, prove the data was written in real time:
 * a compact SELECT of exactly the rows the flow just changed, each with its
 * second-precision timestamp. A link opens the full DB-proof tables.
 */
export function RealtimeProof() {
  const db = useStore((s) => s.db);
  const flow = useStore((s) => s.lastFlow);
  const changed = useStore((s) => s.lastChanged);
  const navigate = useNavigate();
  if (!flow) return null;

  const saleRows = db.storeSales.filter((s) => changed.storeSales.includes(s.saleID));
  const jobRows = db.handymanJobs.filter((j) => changed.handymanJobs.includes(j.jobID));
  const stockRows = db.stockHistory.filter((m) => changed.stockHistory.includes(m.historyID));
  const mail = flow === "fr12" ? db.outbox[db.outbox.length - 1] : null;
  const empty = !saleRows.length && !jobRows.length && !stockRows.length && !mail;

  return (
    <div className="overflow-hidden rounded-xl border border-black/10 dark:border-white/10">
      <div className="flex items-center gap-2 bg-surface-950 px-3 py-2 font-mono text-[11px] text-cyan-200" dir="ltr">
        <Database size={13} className="shrink-0" />
        <span className="text-emerald-400">SQL&gt;</span> SELECT * FROM updated_rows — timestamp to the second
      </div>
      <div className="space-y-1.5 p-3">
        {saleRows.map((s) => (
          <ProofLine
            key={`s${s.saleID}`}
            table="StoreSales"
            id={s.saleID}
            sub={`${customerName(db, s.customerID)} · ${shekel(s.total)} · ${s.receiptNumber}`}
            stamp={s.date}
          />
        ))}
        {jobRows.map((j) => (
          <ProofLine
            key={`j${j.jobID}`}
            table="HandymanJobs"
            id={j.jobID}
            sub={`status=${j.status} · ${shekel(j.totalPrice)}`}
            stamp={j.updatedAt ?? j.jobDate}
          />
        ))}
        {stockRows.map((m) => (
          <ProofLine
            key={`m${m.historyID}`}
            table="StockHistory"
            id={m.historyID}
            sub={`${productName(db, m.productID)} · OUT −${m.quantity}`}
            stamp={m.date}
          />
        ))}
        {mail && (
          <div className="flex items-center gap-2 rounded-lg bg-black/[.03] px-2.5 py-1.5 dark:bg-white/[.04]">
            <Mail size={13} className="shrink-0 text-brand" />
            <span className="min-w-0 flex-1 truncate text-[11.5px]">
              <span className="font-bold">Outbox</span> · {mail.subject}
            </span>
            <span className="shrink-0 font-mono text-[11px] font-bold text-brand" dir="ltr">
              {mail.at.slice(11)}
            </span>
          </div>
        )}
        {empty && <p className="text-center text-[11px] text-slate-400">—</p>}
      </div>
      <button
        onClick={() => navigate("/database")}
        className="flex w-full items-center justify-center gap-1 border-t border-black/10 py-2 text-xs font-bold text-brand transition hover:bg-brand/5 dark:border-white/10"
      >
        לטבלאות המלאות · הוכחת מסד הנתונים <ArrowLeft size={13} />
      </button>
    </div>
  );
}

function ProofLine({ table, id, sub, stamp }: { table: string; id: number; sub: string; stamp: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-black/[.03] px-2.5 py-1.5 dark:bg-white/[.04]">
      <span className="shrink-0 font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
        {table}#{id}
      </span>
      <span className="min-w-0 flex-1 truncate text-[11.5px] text-slate-500">{sub}</span>
      <span className="shrink-0 font-mono text-[11px] font-bold text-brand" dir="ltr">
        {stamp}
      </span>
    </div>
  );
}
