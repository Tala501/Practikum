import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { Pill } from "./ui";
import { shekel, vatBreakdown, VAT_RATE } from "@/lib/format";

export interface ReceiptLine {
  name: string;
  quantity?: number;
  note?: string;
  total: number;
}

interface Props {
  receiptNumber: string | null;
  date: string;
  lines: ReceiptLine[];
  total: number; // gross, VAT-inclusive
  customer?: string | null;
  customerPhone?: string | null;
  address?: string | null;
  paymentLabel?: string | null;
  extra?: ReactNode; // change due / transfer reference / etc.
}

/** A printable-style receipt with the מע״מ (VAT) component broken out of the
 *  VAT-inclusive total. Shared by the cash register and the field app. */
export function Receipt({ receiptNumber, date, lines, total, customer, customerPhone, address, paymentLabel, extra }: Props) {
  const vat = vatBreakdown(total);
  const pct = Math.round(VAT_RATE * 100);
  return (
    <div className="rounded-xl border border-dashed border-black/15 p-4 dark:border-white/15">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Logo size={26} />
          <div className="font-black leading-tight">
            טמבור DNA
            <div className="text-[10px] font-medium text-slate-400">חומרי בניין + שירותי הנדימן</div>
          </div>
        </div>
        <Pill tone="green">שולם</Pill>
      </div>

      <div className="mb-2 text-xs text-slate-500">
        {receiptNumber && <>קבלה {receiptNumber} · </>}
        {date}
      </div>

      {(customer || address) && (
        <div className="mb-2 rounded-lg bg-black/[.03] px-2.5 py-1.5 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-300">
          {customer && (
            <div>
              לקוח: <b>{customer}</b>
              {customerPhone ? ` · ${customerPhone}` : ""}
            </div>
          )}
          {address && <div>כתובת: {address}</div>}
        </div>
      )}

      <table className="w-full text-sm">
        <tbody>
          {lines.map((it, i) => (
            <tr key={i} className="border-b border-black/5 last:border-0 dark:border-white/5">
              <td className="py-1.5">
                {it.name}
                {it.note && <span className="text-slate-400"> · {it.note}</span>}
              </td>
              {it.quantity != null && <td className="py-1.5 text-center text-slate-500">×{it.quantity}</td>}
              <td className="py-1.5 text-end font-bold tabular-nums">{shekel(it.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 space-y-1 border-t border-black/10 pt-2 text-sm dark:border-white/10">
        <div className="flex items-center justify-between text-slate-500">
          <span>סכום לפני מע״מ</span>
          <span className="tabular-nums">{shekel(vat.net)}</span>
        </div>
        <div className="flex items-center justify-between text-slate-500">
          <span>מע״מ ({pct}%)</span>
          <span className="tabular-nums">{shekel(vat.vat)}</span>
        </div>
        <div className="flex items-center justify-between pt-1 text-base font-black">
          <span>סה״כ לתשלום</span>
          <span className="text-brand">{shekel(vat.gross)}</span>
        </div>
      </div>

      {paymentLabel && <div className="mt-2 text-xs text-slate-500">אמצעי תשלום: {paymentLabel}</div>}
      {extra && <div className="mt-1 text-xs text-slate-500">{extra}</div>}
    </div>
  );
}
