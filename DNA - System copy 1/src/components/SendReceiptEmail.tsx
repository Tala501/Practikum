import { Check, Mail, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "./ui";
import { sendReceiptEmail } from "@/lib/email";
import { shekel, vatBreakdown } from "@/lib/format";
import { now } from "@/domain/runtime";
import { useStore } from "@/lib/store";

interface Line {
  name: string;
  quantity?: number;
  total: number; // gross, VAT-inclusive
}

interface Props {
  defaultEmail?: string | null;
  toName: string;
  receiptNumber: string | null;
  date: string;
  lines: Line[];
  total: number; // gross, VAT-inclusive
  paymentLabel?: string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "שליחת קבלה למייל" — sends a real e-mail (EmailJS) and logs it to the
 *  Outbox with a second-precision timestamp (the §8 bonus proof). */
export function SendReceiptEmail({ defaultEmail, toName, receiptNumber, date, lines, total, paymentLabel }: Props) {
  const commit = useStore((s) => s.commit);
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [sending, setSending] = useState(false);
  const [sentAt, setSentAt] = useState<string | null>(null);

  const valid = EMAIL_RE.test(email.trim());

  const send = async () => {
    if (!valid) return toast("יש להזין כתובת מייל תקינה", "red");
    setSending(true);
    const vb = vatBreakdown(total);
    try {
      await sendReceiptEmail({
        toEmail: email.trim(),
        toName: toName || "לקוח",
        receiptNumber: receiptNumber ?? "—",
        receiptDate: date,
        items: lines.map((l) => ({ name: l.name, quantity: l.quantity, total: shekel(l.total) })),
        subtotal: shekel(vb.net),
        vat: shekel(vb.vat),
        total: shekel(vb.gross),
        paymentMethod: paymentLabel ?? "—",
      });
      const at = now();
      // log to the Outbox → shown in the DB-proof "mail" tab with timestamp
      commit((db) =>
        db.outbox.push({
          to: email.trim(),
          subject: `קבלה ${receiptNumber ?? ""} — טמבור DNA`.trim(),
          body: `קבלה ${receiptNumber ?? ""} נשלחה אל ${toName || "לקוח"} (${email.trim()}) · סה״כ ${shekel(total)}`,
          at,
        })
      );
      setSentAt(at);
      toast("הקבלה נשלחה למייל בהצלחה ✓", "green");
    } catch (e) {
      console.error("receipt email failed", e);
      toast("שליחת המייל נכשלה — בדקו את הכתובת ונסו שוב", "red");
    } finally {
      setSending(false);
    }
  };

  if (sentAt) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl bg-success/10 px-3 py-2.5 text-sm font-bold text-success">
        <Check size={16} /> הקבלה נשלחה אל {email} · {sentAt.slice(11)}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-black/10 p-3 dark:border-white/10">
      <div className="mb-2 flex items-center gap-1.5 text-sm font-bold">
        <Mail size={15} className="text-brand" /> שליחת קבלה למייל
      </div>
      <div className="flex gap-1.5">
        <input
          className="input !py-2 flex-1 text-sm"
          dir="ltr"
          type="email"
          inputMode="email"
          placeholder="customer@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className="btn-brand !px-3 !py-2 text-sm" disabled={!valid || sending} onClick={send}>
          {sending ? (
            "שולח…"
          ) : (
            <>
              <Send size={15} /> שלח
            </>
          )}
        </button>
      </div>
    </div>
  );
}
