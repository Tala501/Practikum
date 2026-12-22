/**
 * Req 10 — a professional, printable/PDF receipt. Opens a clean, self-contained
 * branded document in a new window and triggers the browser print dialog, where
 * the user can "Save as PDF". No backend, no PDF library — works offline.
 */
import { shekel, vatBreakdown, VAT_RATE } from "./format";

export interface PrintReceiptParams {
  receiptNumber: string | null;
  date: string;
  lines: { name: string; quantity?: number; total: number }[];
  total: number; // gross, VAT-inclusive
  customer?: string | null;
  customerPhone?: string | null;
  address?: string | null;
  paymentLabel?: string | null;
  extra?: string | null;
  title?: string; // e.g. "קבלה" / "קבלה — עבודת שטח"
}

const esc = (s: string | number | null | undefined) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export function printReceipt(p: PrintReceiptParams): boolean {
  const vat = vatBreakdown(p.total);
  const pct = Math.round(VAT_RATE * 100);
  const title = p.title ?? "קבלה";

  const rows = p.lines
    .map(
      (l) => `<tr>
        <td class="name">${esc(l.name)}</td>
        <td class="qty">${l.quantity != null ? "×" + esc(l.quantity) : ""}</td>
        <td class="amt">${esc(shekel(l.total))}</td>
      </tr>`
    )
    .join("");

  const customerBlock =
    p.customer || p.address
      ? `<div class="party">
          ${p.customer ? `<div>לקוח: <b>${esc(p.customer)}</b>${p.customerPhone ? " · " + esc(p.customerPhone) : ""}</div>` : ""}
          ${p.address ? `<div>כתובת: ${esc(p.address)}</div>` : ""}
        </div>`
      : "";

  const html = `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(title)} ${esc(p.receiptNumber ?? "")}</title>
<style>
  :root { --brand:#069BA6; --ink:#0F172A; --muted:#64748B; --line:#E2E8F0; }
  * { box-sizing: border-box; }
  body { margin:0; background:#F1F5F9; color:var(--ink);
    font-family:-apple-system,"Segoe UI",Rubik,Arial,sans-serif; padding:24px; }
  .receipt { max-width:420px; margin:0 auto; background:#fff; border-radius:16px;
    overflow:hidden; box-shadow:0 12px 40px rgba(0,0,0,.12); }
  .head { background:var(--brand); color:#fff; padding:18px 22px; }
  .brand { font-size:20px; font-weight:800; letter-spacing:-.3px; }
  .tag { font-size:11px; opacity:.85; margin-top:2px; }
  .doc { display:flex; justify-content:space-between; align-items:flex-end; margin-top:12px; }
  .doc .t { font-size:13px; font-weight:700; }
  .paid { background:rgba(255,255,255,.18); border:1px solid rgba(255,255,255,.35);
    padding:3px 10px; border-radius:999px; font-size:11px; font-weight:700; }
  .body { padding:18px 22px 22px; }
  .meta { font-size:12px; color:var(--muted); margin-bottom:12px; }
  .party { background:#F8FAFC; border:1px solid var(--line); border-radius:10px;
    padding:8px 11px; font-size:12px; color:#334155; margin-bottom:14px; }
  table { width:100%; border-collapse:collapse; font-size:13.5px; }
  td { padding:8px 0; border-bottom:1px solid #F1F5F9; vertical-align:top; }
  tr:last-child td { border-bottom:0; }
  td.qty { text-align:center; color:var(--muted); white-space:nowrap; width:48px; }
  td.amt { text-align:end; font-weight:700; font-variant-numeric:tabular-nums; white-space:nowrap; }
  .totals { margin-top:14px; border-top:2px solid var(--line); padding-top:12px; font-size:13.5px; }
  .totals .row { display:flex; justify-content:space-between; color:var(--muted); margin-bottom:5px; }
  .totals .grand { display:flex; justify-content:space-between; align-items:center;
    font-size:17px; font-weight:800; color:var(--ink); margin-top:6px; }
  .totals .grand .v { color:var(--brand); }
  .pay { margin-top:14px; font-size:12px; color:var(--muted); }
  .foot { margin-top:18px; text-align:center; font-size:11px; color:#94A3B8;
    border-top:1px dashed var(--line); padding-top:12px; }
  @media print {
    body { background:#fff; padding:0; }
    .receipt { box-shadow:none; max-width:100%; border-radius:0; }
    .noprint { display:none !important; }
  }
  .bar { text-align:center; padding:14px; }
  .bar button { background:var(--brand); color:#fff; border:0; padding:10px 20px;
    border-radius:10px; font-size:14px; font-weight:700; cursor:pointer; }
</style>
</head>
<body>
  <div class="receipt">
    <div class="head">
      <div class="brand">טמבור DNA</div>
      <div class="tag">חומרי בניין + שירותי הנדימן</div>
      <div class="doc">
        <div class="t">${esc(title)}${p.receiptNumber ? " · " + esc(p.receiptNumber) : ""}</div>
        <div class="paid">שולם ✓</div>
      </div>
    </div>
    <div class="body">
      <div class="meta">${esc(p.date)}</div>
      ${customerBlock}
      <table><tbody>${rows}</tbody></table>
      <div class="totals">
        <div class="row"><span>סכום לפני מע״מ</span><span>${esc(shekel(vat.net))}</span></div>
        <div class="row"><span>מע״מ (${pct}%)</span><span>${esc(shekel(vat.vat))}</span></div>
        <div class="grand"><span>סה״כ לתשלום</span><span class="v">${esc(shekel(vat.gross))}</span></div>
      </div>
      ${p.paymentLabel ? `<div class="pay">אמצעי תשלום: ${esc(p.paymentLabel)}</div>` : ""}
      ${p.extra ? `<div class="pay">${esc(p.extra)}</div>` : ""}
      <div class="foot">תודה שבחרתם בטמבור DNA · קבלה ממוחשבת</div>
    </div>
  </div>
  <div class="bar noprint"><button onclick="window.print()">הדפסה / שמירה כ-PDF</button></div>
  <script>window.onload = function(){ window.focus(); setTimeout(function(){ window.print(); }, 250); };</script>
</body>
</html>`;

  const w = window.open("", "_blank", "width=460,height=720");
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}
