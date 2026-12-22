import { Check, Search, User, UserPlus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { Modal, toast } from "./ui";

/** What the caller gets back: an existing/saved customer id, ad-hoc details that
 *  were entered but NOT saved (receipt only, no discount), or nothing (walk-in). */
export type CustomerChoice =
  | { customerID: number; info: null }
  | { customerID: null; info: { name: string; phone?: string } }
  | { customerID: null; info: null };

interface Props {
  value: number | null;
  adhoc?: { name: string; phone?: string } | null;
  onChange: (c: CustomerChoice) => void;
  /** Jobs need a real customerID, so a new customer must be persisted. */
  persistRequired?: boolean;
  /** POS allows "walk-in / no customer"; the scheduler requires a customer. */
  allowWalkIn?: boolean;
  walkInLabel?: string;
}

export function CustomerPicker({
  value,
  adhoc,
  onChange,
  persistRequired = false,
  allowWalkIn = true,
  walkInLabel = "לקוח מזדמן (ללא הנחה)",
}: Props) {
  const customers = useStore((s) => s.db.customers);
  const addCustomer = useStore((s) => s.addCustomer);

  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  // POS opens on the "לקוח מזדמן" default; only when the user actively asks to
  // pick a customer do we reveal the search / new-customer UI (דרישה 1).
  const [picking, setPicking] = useState(false);

  const selected = customers.find((c) => c.customerID === value) ?? null;

  const results = useMemo(() => {
    const term = q.trim();
    const list = term
      ? customers.filter(
          (c) => `${c.firstName} ${c.lastName}`.includes(term) || c.phone.replace(/-/g, "").includes(term.replace(/-/g, ""))
        )
      : customers;
    return list.slice(0, 8);
  }, [customers, q]);

  const chooseWalkIn = () => {
    onChange({ customerID: null, info: null });
    setPicking(false);
    setQ("");
  };

  // ---- already chosen: show a chip + change/clear ----
  if (selected || adhoc) {
    const label = selected
      ? `${selected.firstName} ${selected.lastName}`.trim()
      : `${adhoc!.name}`.trim();
    const sub = selected
      ? selected.discountPercent
        ? `${selected.discountPercent}% הנחת לקוח קבוע`
        : selected.type === "business"
        ? "לקוח עסקי"
        : "לקוח רשום"
      : `${adhoc!.phone ?? ""} · פרטים לקבלה (לא נשמר)`;
    return (
      <div className="flex items-center gap-2 rounded-xl border border-brand/30 bg-brand/[.06] px-3 py-2">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand text-xs font-black text-white">
          {(selected?.firstName ?? adhoc!.name)[0] ?? "?"}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold">{label}</div>
          <div className="truncate text-[11px] text-slate-500">{sub}</div>
        </div>
        <button
          className="btn-ghost !px-2 !py-1 text-xs"
          onClick={() => {
            onChange({ customerID: null, info: null });
            setPicking(true);
          }}
        >
          החלף
        </button>
      </div>
    );
  }

  // ---- POS default: "לקוח מזדמן" is pre-selected and clearly marked (דרישה 1) ----
  if (allowWalkIn && !picking) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-brand/40 bg-brand/[.07] px-3 py-2">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand/15 text-brand">
          <User size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-bold">
            לקוח מזדמן
            <span className="rounded-full bg-brand px-1.5 py-0.5 text-[9px] font-black text-white">ברירת מחדל</span>
          </div>
          <div className="truncate text-[11px] text-slate-500">ללא הנחה · לבחירת לקוח רשום או הוספת חדש</div>
        </div>
        <button className="btn-ghost !px-2.5 !py-1 text-xs" onClick={() => setPicking(true)}>
          בחירת לקוח
        </button>
      </div>
    );
  }

  // ---- picking: search existing / add new / back to walk-in ----
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute top-3 start-3.5 text-slate-400" />
        <input
          className="input !ps-10"
          placeholder="חיפוש לקוח לפי שם או טלפון…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {q.trim() && (
        <div className="max-h-44 space-y-1 overflow-auto rounded-xl border border-black/5 p-1 dark:border-white/10">
          {results.map((c) => (
            <button
              key={c.customerID}
              onClick={() => {
                onChange({ customerID: c.customerID, info: null });
                setQ("");
                setPicking(false);
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-sm hover:bg-brand/[.08]"
            >
              <span className="flex-1 truncate font-semibold">
                {c.firstName} {c.lastName}
              </span>
              {c.discountPercent > 0 && <span className="chip bg-success/15 text-success">{c.discountPercent}%</span>}
              <span className="text-[11px] text-slate-400" dir="ltr">
                {c.phone}
              </span>
            </button>
          ))}
          {!results.length && <div className="px-2 py-3 text-center text-xs text-slate-400">לא נמצא לקוח — אפשר להוסיף חדש</div>}
        </div>
      )}

      <div className="flex gap-2">
        <button className="btn-ghost flex-1 !py-2 text-sm" onClick={() => setAdding(true)}>
          <UserPlus size={16} /> לקוח חדש
        </button>
        {allowWalkIn && (
          <button className="btn-ghost flex-1 !py-2 text-sm" onClick={chooseWalkIn}>
            {walkInLabel}
          </button>
        )}
      </div>

      <NewCustomerModal
        open={adding}
        onClose={() => setAdding(false)}
        persistRequired={persistRequired}
        onDone={(choice) => {
          onChange(choice);
          setAdding(false);
          setQ("");
          setPicking(false);
        }}
        addCustomer={addCustomer}
      />
    </div>
  );
}

function NewCustomerModal({
  open,
  onClose,
  onDone,
  persistRequired,
  addCustomer,
}: {
  open: boolean;
  onClose: () => void;
  onDone: (c: CustomerChoice) => void;
  persistRequired: boolean;
  addCustomer: ReturnType<typeof useStore.getState>["addCustomer"];
}) {
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [save, setSave] = useState(persistRequired);
  const [discount, setDiscount] = useState(0);

  const reset = () => {
    setFirst("");
    setLast("");
    setPhone("");
    setAddress("");
    setSave(persistRequired);
    setDiscount(0);
  };

  const submit = () => {
    if (!first.trim()) return toast("יש להזין שם פרטי", "red");
    const persist = persistRequired || save;
    if (persist) {
      const c = addCustomer({
        firstName: first,
        lastName: last,
        phone,
        address,
        discountPercent: save ? discount : 0,
      });
      toast(`הלקוח ${c.firstName} נשמר`, "green");
      onDone({ customerID: c.customerID, info: null });
    } else {
      onDone({ customerID: null, info: { name: `${first} ${last}`.trim(), phone: phone.trim() || undefined } });
      toast("פרטי הלקוח נוספו לקבלה", "green");
    }
    reset();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="לקוח חדש"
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
          <button className="btn-brand" onClick={submit}>
            <Check size={16} /> אישור
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-slate-500">שם פרטי *</span>
          <input className="input" value={first} onChange={(e) => setFirst(e.target.value)} autoFocus />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-slate-500">שם משפחה</span>
          <input className="input" value={last} onChange={(e) => setLast(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-slate-500">טלפון</span>
          <input className="input" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-slate-500">כתובת</span>
          <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
        </label>
      </div>

      {!persistRequired && (
        <label className="mt-3 flex items-center gap-2.5 rounded-xl bg-black/[.03] p-3 text-sm dark:bg-white/5">
          <input type="checkbox" className="h-4 w-4 accent-brand" checked={save} onChange={(e) => setSave(e.target.checked)} />
          <span className="font-semibold">שמירה כלקוח קבוע (לזכאות להנחות)</span>
        </label>
      )}

      {(save || persistRequired) && (
        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-bold text-slate-500">אחוז הנחת לקוח קבוע</span>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={20}
              value={discount}
              onChange={(e) => setDiscount(+e.target.value)}
              className="flex-1 accent-brand"
            />
            <span className="w-12 text-end font-black tabular-nums">{discount}%</span>
          </div>
        </label>
      )}
    </Modal>
  );
}
