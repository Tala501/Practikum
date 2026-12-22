import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRightLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  Mail,
  Minus,
  Plus,
  Receipt as ReceiptIcon,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Receipt as ReceiptView } from "@/components/Receipt";
import { SendReceiptEmail } from "@/components/SendReceiptEmail";
import { PrintReceiptButton } from "@/components/PrintReceiptButton";
import { RealtimeProof } from "@/components/RealtimeProof";
import { CustomerPicker, type CustomerChoice } from "@/components/CustomerPicker";
import { Card, Empty, Modal, Pill, toast } from "@/components/ui";
import { categoryName, customerName } from "@/lib/analytics";
import { shekel, vatBreakdown } from "@/lib/format";
import { sendReceiptEmail } from "@/lib/email";
import { useStore } from "@/lib/store";
import type { PaymentDetails, PaymentMethod, Product, StoreSale } from "@/lib/types";
import { makeCtx, now } from "@/domain/runtime";
import { CashRegister } from "@/domain/boundary";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PAYMENTS: { id: PaymentMethod; label: string; icon: typeof Banknote }[] = [
  { id: "CASH", label: "מזומן", icon: Banknote },
  { id: "CREDIT", label: "אשראי", icon: CreditCard },
  { id: "TRANSFER", label: "העברה בנקאית", icon: ArrowRightLeft },
  { id: "CHECK", label: "צ׳ק", icon: FileCheck2 },
];
const payLabel = (m: PaymentMethod | null) => PAYMENTS.find((p) => p.id === m)?.label ?? "—";

/** Short human note about how a finished sale was paid, for the receipt. */
function payExtra(sale: StoreSale): string | null {
  const d = sale.paymentDetails;
  if (!d) return null;
  switch (sale.paymentMethod) {
    case "CASH":
      return d.amountPaid != null ? `שולם ${shekel(d.amountPaid)} · עודף ${shekel(d.change ?? 0)}` : null;
    case "CREDIT":
      return d.cardLast4 ? `כרטיס אשראי •••• ${d.cardLast4}` : null;
    case "TRANSFER":
      return d.reference ? `העברה בנקאית · אסמכתא ${d.reference}` : "העברה בנקאית";
    case "CHECK":
      return d.checkNumber ? `צ׳ק מס׳ ${d.checkNumber}${d.bankName ? ` · ${d.bankName}` : ""}` : null;
    default:
      return null;
  }
}

interface Line {
  product: Product;
  quantity: number;
}

export function Sale() {
  const db = useStore((s) => s.db);
  const user = useStore((s) => s.currentUser)!;
  const applyFlow = useStore((s) => s.applyFlow);
  const commit = useStore((s) => s.commit);

  const [q, setQ] = useState("");
  const [cat, setCat] = useState<number | "all">("all");
  const [lines, setLines] = useState<Line[]>([]);
  const [customerID, setCustomerID] = useState<number | null>(null);
  const [adhoc, setAdhoc] = useState<{ name: string; phone?: string } | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [checkout, setCheckout] = useState(false);
  const [receipt, setReceipt] = useState<StoreSale | null>(null);
  const [history, setHistory] = useState(false);
  // Req 3 — the receipt e-mail is sent as part of closing the sale, not after it.
  const [emailStatus, setEmailStatus] = useState<
    | { state: "sending"; to: string }
    | { state: "sent"; to: string; at: string }
    | { state: "failed"; to: string }
    | null
  >(null);

  const customer = customerID ? db.customers.find((c) => c.customerID === customerID) ?? null : null;
  const discount = customer?.discountPercent ?? 0;

  const products = useMemo(() => {
    const term = q.trim();
    return db.products.filter((p) => {
      if (cat !== "all" && p.categoryID !== cat) return false;
      if (!term) return true;
      return p.name.includes(term) || p.itemCode.includes(term);
    });
  }, [db.products, q, cat]);

  const inCart = (id: number) => lines.find((l) => l.product.productID === id);
  const addToCart = (p: Product) => {
    if (p.quantityInStore <= 0) return toast(`${p.name} אזל מהמלאי`, "red");
    setLines((prev) => {
      const ex = prev.find((l) => l.product.productID === p.productID);
      if (ex) {
        if (ex.quantity >= p.quantityInStore) {
          toast("הגעת לכמות המקסימלית במלאי", "amber");
          return prev;
        }
        return prev.map((l) => (l.product.productID === p.productID ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [...prev, { product: p, quantity: 1 }];
    });
  };
  const setQty = (id: number, delta: number) =>
    setLines((prev) =>
      prev
        .map((l) => {
          if (l.product.productID !== id) return l;
          const qn = Math.min(l.product.quantityInStore, Math.max(0, l.quantity + delta));
          return { ...l, quantity: qn };
        })
        .filter((l) => l.quantity > 0)
    );
  const removeLine = (id: number) => setLines((prev) => prev.filter((l) => l.product.productID !== id));

  const subtotal = lines.reduce((a, l) => a + l.product.price * l.quantity, 0);
  const total = subtotal * (1 - discount / 100);
  const itemCount = lines.reduce((a, l) => a + l.quantity, 0);

  const onPickCustomer = (c: CustomerChoice) => {
    setCustomerID(c.customerID);
    setAdhoc(c.customerID == null ? c.info : null);
  };

  const openCheckout = () => {
    if (!lines.length) return toast("אין פריטים בעסקה", "red");
    const short = lines.find((l) => {
      const cur = db.products.find((p) => p.productID === l.product.productID);
      return !cur || l.quantity > cur.quantityInStore;
    });
    if (short) return toast(`אין מספיק מלאי של ${short.product.name}`, "red");
    setCheckout(true);
  };

  /** Run the whole FR6 Sequence through the CashRegister boundary, commit, and
   *  send the receipt e-mail — which is a mandatory part of closing the sale. */
  const confirmPayment = async (details: PaymentDetails, email: string) => {
    const ctx = makeCtx(structuredClone(db), "fr6");
    const reg = new CashRegister(ctx, user.employeeID);
    reg.openNewSale(customerID, discount, adhoc); // 1
    for (const l of lines) {
      const p = reg.scanProduct(l.product.itemCode); // 2 · 2.1 · 2.2
      if (p) reg.addItem(p, l.quantity); // 2.3 · 2.4
    }
    const saleRow = reg.pay(method, details); // 4 · 4.1 · 4.2 (FR7) · 4.3
    applyFlow(ctx);

    const toName = customerID ? customerName(db, customerID) : adhoc?.name ?? "לקוח מזדמן";

    setReceipt(saleRow);
    setCheckout(false);
    setLines([]);
    setCustomerID(null);
    setAdhoc(null);
    toast("התשלום בוצע בהצלחה ✓", "green");

    // Req 3 — produce + e-mail the receipt now, and log the send to the Outbox
    // with a second-precision timestamp (the §8 proof bonus).
    setEmailStatus({ state: "sending", to: email });
    try {
      const vb = vatBreakdown(saleRow.total);
      await sendReceiptEmail({
        toEmail: email,
        toName,
        receiptNumber: saleRow.receiptNumber ?? "—",
        receiptDate: saleRow.date,
        items: saleRow.items.map((it) => ({ name: it.name, quantity: it.quantity, total: shekel(it.total) })),
        subtotal: shekel(vb.net),
        vat: shekel(vb.vat),
        total: shekel(vb.gross),
        paymentMethod: payLabel(saleRow.paymentMethod),
      });
      const at = now();
      commit((d) =>
        d.outbox.push({
          to: email,
          subject: `קבלה ${saleRow.receiptNumber ?? ""} — טמבור DNA`.trim(),
          body: `קבלה ${saleRow.receiptNumber ?? ""} נשלחה אל ${toName} (${email}) · סה״כ ${shekel(saleRow.total)}`,
          at,
        })
      );
      setEmailStatus({ state: "sent", to: email, at });
      toast("הקבלה נשלחה למייל ✓", "green");
    } catch (e) {
      console.error("receipt email failed", e);
      setEmailStatus({ state: "failed", to: email });
      toast("העסקה בוצעה אך שליחת המייל נכשלה — נסו לשלוח שוב", "amber");
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      {/* catalog */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={17} className="pointer-events-none absolute top-3 start-3.5 text-slate-400" />
            <input
              className="input !ps-10"
              placeholder="חיפוש מוצר לפי שם או מק״ט…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <button className="btn-ghost shrink-0" onClick={() => setHistory(true)}>
            <ReceiptIcon size={16} /> כל הקבלות
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <CatChip active={cat === "all"} onClick={() => setCat("all")}>
            הכל
          </CatChip>
          {db.categories.map((c) => (
            <CatChip key={c.categoryID} active={cat === c.categoryID} onClick={() => setCat(c.categoryID)}>
              {c.categoryName}
            </CatChip>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => {
            const cartQty = inCart(p.productID)?.quantity ?? 0;
            const oos = p.quantityInStore <= 0;
            const low = p.quantityInStore > 0 && p.quantityInStore <= p.minQuantity;
            return (
              <motion.button
                key={p.productID}
                whileTap={{ scale: 0.97 }}
                disabled={oos}
                onClick={() => addToCart(p)}
                className={`card card-pad relative text-start transition hover:shadow-lift disabled:opacity-60 ${
                  cartQty ? "!border-brand ring-2 ring-brand/30" : ""
                } ${oos ? "!border-danger/40" : ""}`}
              >
                {cartQty > 0 && (
                  <span className="absolute -top-2 -start-2 grid h-6 w-6 place-items-center rounded-full bg-brand text-xs font-black text-white shadow">
                    {cartQty}
                  </span>
                )}
                <div className="flex items-start justify-between">
                  <span className="text-[11px] font-semibold text-slate-400">{categoryName(db, p.categoryID)}</span>
                  {oos ? (
                    <Pill tone="red">אזל</Pill>
                  ) : low ? (
                    <Pill tone="amber">{p.quantityInStore} במלאי</Pill>
                  ) : (
                    <Pill tone="green">{p.quantityInStore} במלאי</Pill>
                  )}
                </div>
                <div className="mt-1.5 line-clamp-2 text-sm font-bold leading-snug">{p.name}</div>
                <div className="mt-1 font-mono text-[10px] text-slate-400" dir="ltr">
                  {p.itemCode}
                </div>
                <div className="mt-1.5 text-lg font-black text-brand">{shekel(p.price)}</div>
              </motion.button>
            );
          })}
          {!products.length && (
            <div className="col-span-full">
              <Empty icon={<Search size={32} />} title="לא נמצאו מוצרים" sub="נסו שם או מק״ט אחר" />
            </div>
          )}
        </div>
      </div>

      {/* cart */}
      <div className="space-y-3">
        <Card className="flex h-full flex-col" pad={false}>
          <div className="flex items-center gap-2 border-b border-black/5 p-4 dark:border-white/10">
            <ShoppingCart size={18} className="text-brand" />
            <h3 className="font-extrabold">עגלת קנייה</h3>
            {itemCount > 0 && (
              <Pill tone="brand" className="ms-auto">
                {itemCount} פריטים
              </Pill>
            )}
          </div>

          <div className="max-h-[38vh] flex-1 space-y-2 overflow-auto p-3">
            {lines.map((l) => (
              <motion.div
                key={l.product.productID}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-2 rounded-xl border border-black/5 p-2 dark:border-white/10"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{l.product.name}</div>
                  <div className="text-xs text-slate-500">{shekel(l.product.price)} ליחידה</div>
                </div>
                <div className="flex items-center gap-1">
                  <button className="btn-ghost !p-1.5" onClick={() => setQty(l.product.productID, -1)}>
                    <Minus size={14} />
                  </button>
                  <span className="w-6 text-center text-sm font-bold tabular-nums">{l.quantity}</span>
                  <button className="btn-ghost !p-1.5" onClick={() => setQty(l.product.productID, +1)}>
                    <Plus size={14} />
                  </button>
                </div>
                <div className="w-16 text-end text-sm font-extrabold tabular-nums">
                  {shekel(l.product.price * l.quantity, false)}
                </div>
                <button className="text-slate-400 hover:text-danger" onClick={() => removeLine(l.product.productID)}>
                  <Trash2 size={15} />
                </button>
              </motion.div>
            ))}
            {!lines.length && <Empty icon={<ShoppingCart size={30} />} title="העגלה ריקה" sub="הקליקו על מוצר כדי להוסיף" />}
          </div>

          <div className="space-y-3 border-t border-black/5 p-4 dark:border-white/10">
            <div>
              <div className="mb-1.5 text-xs font-bold text-slate-500">לקוח</div>
              <CustomerPicker value={customerID} adhoc={adhoc} onChange={onPickCustomer} />
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {PAYMENTS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setMethod(p.id)}
                  className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-bold transition ${
                    method === p.id
                      ? "border-brand bg-brand/10 text-brand"
                      : "border-black/10 text-slate-500 hover:border-black/20 dark:border-white/10"
                  }`}
                >
                  <p.icon size={17} />
                  {p.label}
                </button>
              ))}
            </div>

            <div className="space-y-1 text-sm">
              <Row label="ביניים" value={shekel(subtotal)} />
              {discount > 0 && (
                <Row label={`הנחת לקוח (${discount}%)`} value={`−${shekel(subtotal * (discount / 100))}`} tone="text-success" />
              )}
              <div className="flex items-center justify-between pt-1 text-lg font-black">
                <span>לתשלום</span>
                <span className="text-brand">{shekel(total)}</span>
              </div>
            </div>

            <button className="btn-brand w-full !py-3" disabled={!lines.length} onClick={openCheckout}>
              <CheckCircle2 size={18} /> סגירת עסקה ותשלום
            </button>
          </div>
        </Card>
      </div>

      {/* checkout: confirm + per-method details */}
      <CheckoutModal
        open={checkout}
        onClose={() => setCheckout(false)}
        total={total}
        itemCount={itemCount}
        subtotal={subtotal}
        discount={discount}
        customerLabel={customer ? `${customer.firstName} ${customer.lastName}` : adhoc?.name ?? "לקוח מזדמן"}
        defaultEmail={customer?.email ?? ""}
        method={method}
        setMethod={setMethod}
        onConfirm={confirmPayment}
      />

      {/* receipt */}
      <Modal
        open={!!receipt}
        onClose={() => {
          setReceipt(null);
          setEmailStatus(null);
        }}
        title="הקבלה הופקה ונשלחה ✓"
      >
        {receipt && (
          <div className="space-y-3">
            <ReceiptView
              receiptNumber={receipt.receiptNumber}
              date={receipt.date}
              lines={receipt.items.map((it) => ({ name: it.name, quantity: it.quantity, total: it.total }))}
              total={receipt.total}
              customer={receipt.customerID ? customerName(db, receipt.customerID) : receipt.customerInfo?.name ?? null}
              customerPhone={receipt.customerInfo?.phone ?? null}
              paymentLabel={payLabel(receipt.paymentMethod)}
              extra={payExtra(receipt)}
            />

            {/* Req 3 — the receipt e-mail went out as part of closing the sale */}
            {emailStatus?.state === "sending" && (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-brand/10 px-3 py-2.5 text-sm font-bold text-brand">
                שולח את הקבלה אל {emailStatus.to}…
              </div>
            )}
            {emailStatus?.state === "sent" && (
              <div className="flex items-center justify-center gap-2 rounded-xl bg-success/10 px-3 py-2.5 text-sm font-bold text-success">
                <Mail size={16} /> הקבלה נשלחה אל {emailStatus.to} · {emailStatus.at.slice(11)}
              </div>
            )}
            {emailStatus?.state === "failed" && (
              <div className="space-y-1.5">
                <p className="flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber">
                  <AlertCircle size={13} /> שליחת הקבלה נכשלה — נסו לשלוח שוב:
                </p>
                <SendReceiptEmail
                  defaultEmail={emailStatus.to}
                  toName={receipt.customerID ? customerName(db, receipt.customerID) : receipt.customerInfo?.name ?? "לקוח מזדמן"}
                  receiptNumber={receipt.receiptNumber}
                  date={receipt.date}
                  lines={receipt.items.map((it) => ({ name: it.name, quantity: it.quantity, total: it.total }))}
                  total={receipt.total}
                  paymentLabel={payLabel(receipt.paymentMethod)}
                />
              </div>
            )}

            <PrintReceiptButton
              receiptNumber={receipt.receiptNumber}
              date={receipt.date}
              lines={receipt.items.map((it) => ({ name: it.name, quantity: it.quantity, total: it.total }))}
              total={receipt.total}
              customer={receipt.customerID ? customerName(db, receipt.customerID) : receipt.customerInfo?.name ?? null}
              customerPhone={receipt.customerInfo?.phone ?? null}
              paymentLabel={payLabel(receipt.paymentMethod)}
              extra={payExtra(receipt)}
            />
            <p className="text-center text-xs text-slate-500">✓ המלאי עודכן אוטומטית — הפריטים נגרעו מהמלאי בסגירת העסקה</p>
            <RealtimeProof />
            <button
              className="btn-brand w-full"
              onClick={() => {
                setReceipt(null);
                setEmailStatus(null);
              }}
            >
              סגירה
            </button>
          </div>
        )}
      </Modal>

      {/* all receipts history */}
      <HistoryModal open={history} onClose={() => setHistory(false)} />
    </div>
  );
}

function CheckoutModal({
  open,
  onClose,
  total,
  itemCount,
  subtotal,
  discount,
  customerLabel,
  defaultEmail,
  method,
  setMethod,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  total: number;
  itemCount: number;
  subtotal: number;
  discount: number;
  customerLabel: string;
  defaultEmail: string;
  method: PaymentMethod;
  setMethod: (m: PaymentMethod) => void;
  onConfirm: (d: PaymentDetails, email: string) => void;
}) {
  // Req 3 — receipt e-mail (mandatory to close the sale)
  const [email, setEmail] = useState(defaultEmail);
  // Req 2 — once the user presses "אישור תשלום", surface a red asterisk on every
  // field that still needs fixing (even empty ones).
  const [triggered, setTriggered] = useState(false);
  // prefill the e-mail from the chosen customer each time the modal opens
  useEffect(() => {
    if (open) {
      setEmail(defaultEmail);
      setTriggered(false);
    }
  }, [open, defaultEmail]);

  // cash
  const [paid, setPaid] = useState("");
  // credit
  const [card, setCard] = useState("");
  const [holder, setHolder] = useState("");
  const [exp, setExp] = useState("");
  const [cvv, setCvv] = useState("");
  // transfer / check
  const [bank, setBank] = useState("");
  const [branch, setBranch] = useState("");
  const [account, setAccount] = useState("");
  const [reference, setReference] = useState("");
  const [checkNo, setCheckNo] = useState("");
  const [checkDate, setCheckDate] = useState("");

  const vat = vatBreakdown(total);
  const paidNum = parseFloat(paid) || 0;
  const change = paidNum - total;

  // Req 8 — treat every field as a real transaction: enforce legal formats and
  // block confirmation until they pass. Digit-only fields reject non-digits on
  // input; lengths/expiry are validated here.
  const onlyDigits = (s: string) => s.replace(/\D/g, "");
  const cardDigits = onlyDigits(card);
  const cvvDigits = onlyDigits(cvv);
  const expDigits = onlyDigits(exp);
  const branchDigits = onlyDigits(branch);
  const accountDigits = onlyDigits(account);
  const checkNoDigits = onlyDigits(checkNo);

  const expValid = (() => {
    if (expDigits.length !== 4) return false;
    const mm = +expDigits.slice(0, 2);
    const yy = +expDigits.slice(2);
    if (mm < 1 || mm > 12) return false;
    const firstAfterExpiry = new Date(2000 + yy, mm, 1); // start of the month after expiry
    return firstAfterExpiry > new Date();
  })();

  const errors: Record<string, string> = {};
  // Req 3 — a valid receipt e-mail is required for every sale, any payment method
  if (!EMAIL_RE.test(email.trim())) errors.email = "יש להזין כתובת מייל תקינה להפקת הקבלה";
  switch (method) {
    case "CASH":
      if (paidNum < total - 0.001) errors.paid = "הסכום ששולם נמוך מהסכום לתשלום";
      break;
    case "CREDIT":
      if (cardDigits.length !== 16) errors.card = "מספר כרטיס חייב להכיל 16 ספרות";
      if (holder.trim().length < 2) errors.holder = "יש להזין שם בעל כרטיס";
      if (!expValid) errors.exp = "תוקף לא תקין או שפג (MM/YY)";
      if (cvvDigits.length !== 3) errors.cvv = "CVV חייב להכיל 3 ספרות בדיוק";
      break;
    case "TRANSFER":
      if (bank.trim().length < 2) errors.bank = "יש להזין שם בנק";
      if (branchDigits.length < 1) errors.branch = "מספר סניף בספרות";
      if (accountDigits.length < 4) errors.account = "מספר חשבון — לפחות 4 ספרות";
      break;
    case "CHECK":
      if (bank.trim().length < 2) errors.bank = "יש להזין שם בנק";
      if (checkNoDigits.length < 1) errors.checkNo = "מספר צ׳ק בספרות";
      if (accountDigits.length < 4) errors.account = "מספר חשבון — לפחות 4 ספרות";
      if (!checkDate) errors.checkDate = "יש להזין תאריך פירעון";
      break;
  }
  const valid = Object.keys(errors).length === 0;

  const buildDetails = (): PaymentDetails => {
    switch (method) {
      case "CASH":
        return { amountPaid: Math.round(paidNum * 100) / 100, change: Math.round(Math.max(0, change) * 100) / 100 };
      case "CREDIT":
        return { cardLast4: cardDigits.slice(-4), cardHolder: holder.trim() };
      case "TRANSFER":
        return { bankName: bank.trim(), branch: branch.trim(), account: account.trim(), reference: reference.trim() };
      case "CHECK":
        return { bankName: bank.trim(), branch: branch.trim(), account: account.trim(), checkNumber: checkNo.trim(), checkDate };
      default:
        return {};
    }
  };

  const reset = () => {
    setPaid("");
    setCard("");
    setHolder("");
    setExp("");
    setCvv("");
    setBank("");
    setBranch("");
    setAccount("");
    setReference("");
    setCheckNo("");
    setCheckDate("");
    setEmail(defaultEmail);
    setTriggered(false);
  };

  // a field is flagged with a red asterisk once "אישור תשלום" was pressed while
  // it was still invalid; its message shows once typed-into OR after that press.
  const inv = (key: string) => triggered && !!errors[key];
  const fieldErr = (key: string, raw: string) =>
    errors[key] && (raw.trim().length > 0 || triggered) ? (
      <p className="mt-1 flex items-center gap-1 text-[11px] font-bold text-danger">
        <AlertCircle size={12} /> {errors[key]}
      </p>
    ) : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="סיכום ואישור תשלום"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            ביטול
          </button>
          <button
            className="btn-brand"
            onClick={() => {
              if (!valid) return setTriggered(true);
              onConfirm(buildDetails(), email.trim());
              reset();
            }}
          >
            <CheckCircle2 size={16} /> אישור תשלום · {shekel(total)}
          </button>
        </>
      }
    >
      {/* purchase summary */}
      <div className="rounded-xl border border-black/10 p-3 text-sm dark:border-white/10">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-slate-500">לקוח</span>
          <span className="font-bold">{customerLabel}</span>
        </div>
        <Row label={`${itemCount} פריטים (כולל מע״מ)`} value={shekel(subtotal)} />
        {discount > 0 && <Row label={`הנחה (${discount}%)`} value={`−${shekel(subtotal * (discount / 100))}`} tone="text-success" />}
        <Row label="מתוכו מע״מ 18%" value={shekel(vat.vat)} />
        <div className="mt-1 flex items-center justify-between border-t border-black/10 pt-1.5 text-base font-black dark:border-white/10">
          <span>סה״כ לתשלום</span>
          <span className="text-brand">{shekel(total)}</span>
        </div>
      </div>

      {/* Req 3 — receipt e-mail is a mandatory condition for closing the sale */}
      <div className="mt-4">
        <Field label="מייל לקבלה (חובה לסיום העסקה)" invalid={inv("email")}>
          <input
            className="input"
            dir="ltr"
            type="email"
            inputMode="email"
            placeholder="customer@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {fieldErr("email", email)}
        </Field>
      </div>

      {/* method tabs */}
      <div className="mt-4 grid grid-cols-4 gap-1.5">
        {PAYMENTS.map((p) => (
          <button
            key={p.id}
            onClick={() => setMethod(p.id)}
            className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[11px] font-bold transition ${
              method === p.id ? "border-brand bg-brand/10 text-brand" : "border-black/10 text-slate-500 dark:border-white/10"
            }`}
          >
            <p.icon size={17} />
            {p.label}
          </button>
        ))}
      </div>

      {/* method-specific form */}
      <div className="mt-3">
        {method === "CASH" && (
          <div className="space-y-2">
            <Field label="סכום ששולם (₪)" invalid={inv("paid")}>
              <input
                type="number"
                inputMode="decimal"
                className="input"
                dir="ltr"
                placeholder={`${total}`}
                value={paid}
                onChange={(e) => setPaid(e.target.value)}
                autoFocus
              />
            </Field>
            <div className="flex flex-wrap gap-1.5">
              {[total, Math.ceil(total / 10) * 10, Math.ceil(total / 50) * 50, Math.ceil(total / 100) * 100]
                .filter((v, i, a) => a.indexOf(v) === i)
                .map((v) => (
                  <button key={v} className="chip bg-black/5 text-slate-600 dark:bg-white/10 dark:text-slate-300" onClick={() => setPaid(String(v))}>
                    {shekel(v, false)}
                  </button>
                ))}
            </div>
            <div
              className={`flex items-center justify-between rounded-xl p-3 text-sm font-black ${
                paidNum >= total ? "bg-success/10 text-success" : "bg-danger/10 text-danger"
              }`}
            >
              <span>{paidNum >= total ? "עודף ללקוח" : "חסר לתשלום"}</span>
              <span className="tabular-nums">{shekel(Math.abs(change))}</span>
            </div>
          </div>
        )}

        {method === "CREDIT" && (
          <div className="space-y-2">
            <p className="text-xs text-slate-500">מילוי פרטי כרטיס האשראי לפני ביצוע החיוב (נשמרות 4 ספרות אחרונות בלבד).</p>
            <Field label="מספר כרטיס (16 ספרות)" invalid={inv("card")}>
              <input
                className="input"
                dir="ltr"
                inputMode="numeric"
                maxLength={19}
                placeholder="0000 0000 0000 0000"
                value={card}
                onChange={(e) => setCard(onlyDigits(e.target.value).slice(0, 16).replace(/(.{4})(?=.)/g, "$1 "))}
                autoFocus
              />
              {fieldErr("card", card)}
            </Field>
            <Field label="שם בעל הכרטיס" invalid={inv("holder")}>
              <input className="input" value={holder} onChange={(e) => setHolder(e.target.value.replace(/[0-9]/g, ""))} />
              {fieldErr("holder", holder)}
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="תוקף (MM/YY)" invalid={inv("exp")}>
                <input
                  className="input"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="12/28"
                  value={exp}
                  onChange={(e) => {
                    const d = onlyDigits(e.target.value).slice(0, 4);
                    setExp(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
                  }}
                />
                {fieldErr("exp", exp)}
              </Field>
              <Field label="CVV (3 ספרות)" invalid={inv("cvv")}>
                <input
                  className="input"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={3}
                  placeholder="123"
                  value={cvv}
                  onChange={(e) => setCvv(onlyDigits(e.target.value).slice(0, 3))}
                />
                {fieldErr("cvv", cvv)}
              </Field>
            </div>
          </div>
        )}

        {method === "TRANSFER" && (
          <div className="space-y-2">
            <p className="text-xs text-slate-500">פרטי ההעברה הבנקאית לרישום במערכת.</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="שם הבנק" invalid={inv("bank")}>
                <input className="input" value={bank} onChange={(e) => setBank(e.target.value)} autoFocus />
                {fieldErr("bank", bank)}
              </Field>
              <Field label="סניף (ספרות)" invalid={inv("branch")}>
                <input className="input" dir="ltr" inputMode="numeric" value={branch} onChange={(e) => setBranch(onlyDigits(e.target.value))} />
                {fieldErr("branch", branch)}
              </Field>
              <Field label="מספר חשבון (ספרות)" invalid={inv("account")}>
                <input className="input" dir="ltr" inputMode="numeric" value={account} onChange={(e) => setAccount(onlyDigits(e.target.value))} />
                {fieldErr("account", account)}
              </Field>
              <Field label="אסמכתא (לא חובה)">
                <input className="input" dir="ltr" value={reference} onChange={(e) => setReference(e.target.value)} />
              </Field>
            </div>
          </div>
        )}

        {method === "CHECK" && (
          <div className="space-y-2">
            <p className="text-xs text-slate-500">פרטי הצ׳ק לרישום במערכת.</p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="שם הבנק" invalid={inv("bank")}>
                <input className="input" value={bank} onChange={(e) => setBank(e.target.value)} autoFocus />
                {fieldErr("bank", bank)}
              </Field>
              <Field label="מספר צ׳ק (ספרות)" invalid={inv("checkNo")}>
                <input className="input" dir="ltr" inputMode="numeric" value={checkNo} onChange={(e) => setCheckNo(onlyDigits(e.target.value))} />
                {fieldErr("checkNo", checkNo)}
              </Field>
              <Field label="סניף (ספרות)">
                <input className="input" dir="ltr" inputMode="numeric" value={branch} onChange={(e) => setBranch(onlyDigits(e.target.value))} />
              </Field>
              <Field label="מספר חשבון (ספרות)" invalid={inv("account")}>
                <input className="input" dir="ltr" inputMode="numeric" value={account} onChange={(e) => setAccount(onlyDigits(e.target.value))} />
                {fieldErr("account", account)}
              </Field>
              <Field label="תאריך פירעון" className="col-span-2" invalid={inv("checkDate")}>
                <input type="date" className="input" dir="ltr" value={checkDate} onChange={(e) => setCheckDate(e.target.value)} />
                {fieldErr("checkDate", checkDate)}
              </Field>
            </div>
          </div>
        )}

        {triggered && !valid && (
          <p className="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-danger/10 py-2 text-center text-xs font-bold text-danger">
            <AlertCircle size={13} /> יש להשלים את השדות המסומנים ב־<span className="font-black">*</span> כדי לאשר את הרכישה
          </p>
        )}
      </div>
    </Modal>
  );
}

function HistoryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const db = useStore((s) => s.db);
  const [view, setView] = useState<StoreSale | null>(null);
  const sales = useMemo(
    () => [...db.storeSales].filter((s) => s.status === "completed").sort((a, b) => b.date.localeCompare(a.date)),
    [db.storeSales]
  );

  return (
    <Modal open={open} onClose={onClose} title={view ? "צפייה בקבלה" : "כל הקבלות"} wide>
      {view ? (
        <div className="space-y-3">
          <button className="text-sm font-bold text-brand" onClick={() => setView(null)}>
            → חזרה לרשימה
          </button>
          <ReceiptView
            receiptNumber={view.receiptNumber}
            date={view.date}
            lines={view.items.map((it) => ({ name: it.name, quantity: it.quantity, total: it.total }))}
            total={view.total}
            customer={view.customerID ? customerName(db, view.customerID) : view.customerInfo?.name ?? null}
            customerPhone={view.customerInfo?.phone ?? null}
            paymentLabel={payLabel(view.paymentMethod)}
            extra={payExtra(view)}
          />
          <PrintReceiptButton
            receiptNumber={view.receiptNumber}
            date={view.date}
            lines={view.items.map((it) => ({ name: it.name, quantity: it.quantity, total: it.total }))}
            total={view.total}
            customer={view.customerID ? customerName(db, view.customerID) : view.customerInfo?.name ?? null}
            customerPhone={view.customerInfo?.phone ?? null}
            paymentLabel={payLabel(view.paymentMethod)}
            extra={payExtra(view)}
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-black/5 dark:border-white/10">
          <table className="w-full text-sm">
            <thead className="bg-black/[.03] text-[11px] uppercase tracking-wide text-slate-400 dark:bg-white/[.04]">
              <tr>
                <th className="p-2.5 text-start font-bold">קבלה</th>
                <th className="p-2.5 text-start font-bold">תאריך</th>
                <th className="p-2.5 text-start font-bold">לקוח</th>
                <th className="p-2.5 text-start font-bold">תשלום</th>
                <th className="p-2.5 text-end font-bold">סכום</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr
                  key={s.saleID}
                  onClick={() => setView(s)}
                  className="cursor-pointer border-t border-black/5 hover:bg-brand/[.06] dark:border-white/10"
                >
                  <td className="p-2.5 font-mono text-[11px]" dir="ltr">
                    {s.receiptNumber}
                  </td>
                  <td className="p-2.5 text-slate-500">{s.date.slice(0, 16)}</td>
                  <td className="p-2.5">{s.customerID ? customerName(db, s.customerID) : s.customerInfo?.name ?? "מזדמן"}</td>
                  <td className="p-2.5 text-slate-500">{payLabel(s.paymentMethod)}</td>
                  <td className="p-2.5 text-end font-black tabular-nums text-brand">{shekel(s.total, false)}</td>
                </tr>
              ))}
              {!sales.length && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-400">
                    אין קבלות עדיין
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

function CatChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`chip transition ${
        active ? "bg-brand text-white" : "bg-black/5 text-slate-600 hover:bg-black/10 dark:bg-white/10 dark:text-slate-300"
      }`}
    >
      {children}
    </button>
  );
}

function Field({
  label,
  children,
  className,
  invalid,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  invalid?: boolean;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1 block text-xs font-bold text-slate-500 dark:text-slate-400">
        {label}
        {invalid && <span className="ms-0.5 font-black text-danger">*</span>}
      </span>
      {children}
    </label>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
      <span>{label}</span>
      <span className={`tabular-nums ${tone ?? ""}`}>{value}</span>
    </div>
  );
}
