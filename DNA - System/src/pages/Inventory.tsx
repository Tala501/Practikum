import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowDownUp,
  Boxes,
  History,
  PackageX,
  Search,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Card, Empty, Pill, SectionTitle, Stat, cx } from "@/components/ui";
import { categoryName, employeeName, kpis, productName, recentLedger } from "@/lib/analytics";
import { shekel, timeAgo } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { Product } from "@/lib/types";

type StatusKey = "oos" | "low" | "ok";
const statusOf = (p: Product): StatusKey =>
  p.quantityInStore <= 0 ? "oos" : p.quantityInStore <= p.minQuantity ? "low" : "ok";
const STATUS_ORDER: Record<StatusKey, number> = { oos: 0, low: 1, ok: 2 };

/**
 * מלאי בחנות (FR — דרישה 4). מסך ניהול שמציג את מצב המלאי של כל המוצרים.
 * המלאי נגזר מספר תנועות המלאי (StockHistory) — כל מכירה (FR7) וכל סיום עבודה
 * (FR13) מוסיפים תנועת Out ומעדכנים אותו אוטומטית, כך שהמסך תמיד מסונכרן.
 */
export function Inventory() {
  const db = useStore((s) => s.db);
  const k = kpis(db);

  const [q, setQ] = useState("");
  const [cat, setCat] = useState<number | "all">("all");
  const [onlyAlerts, setOnlyAlerts] = useState(false);

  const rows = useMemo(() => {
    const term = q.trim();
    return db.products
      .filter((p) => {
        if (cat !== "all" && p.categoryID !== cat) return false;
        if (onlyAlerts && statusOf(p) === "ok") return false;
        if (!term) return true;
        return p.name.includes(term) || p.itemCode.includes(term);
      })
      .sort((a, b) => STATUS_ORDER[statusOf(a)] - STATUS_ORDER[statusOf(b)] || a.name.localeCompare(b.name, "he"));
  }, [db.products, q, cat, onlyAlerts]);

  const ledger = useMemo(() => recentLedger(db, 14), [db]);
  const alerts = k.lowStock + k.outOfStock;

  return (
    <div className="space-y-5">
      {/* header */}
      <div className="flex flex-wrap items-center gap-2">
        <Boxes size={20} className="text-brand" />
        <div>
          <h2 className="text-lg font-black leading-tight">מלאי בחנות</h2>
          <p className="text-xs text-slate-500">מצב המלאי של כל המוצרים — מסונכרן אוטומטית עם כל מכירה וסיום עבודה.</p>
        </div>
        {alerts > 0 && (
          <Pill tone={k.outOfStock ? "red" : "amber"} className="ms-auto">
            {alerts} התראות מלאי
          </Pill>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="סך מוצרים" value={db.products.length} icon={<Boxes size={16} />} tone="brand" />
        <Stat label="שווי מלאי" value={k.stockValue} format={(n) => shekel(n, false)} icon={<Wallet size={16} />} tone="blue" />
        <Stat label="מתחת לסף" value={k.lowStock} icon={<AlertTriangle size={16} />} tone="amber" delay={0.05} />
        <Stat label="אזלו מהמלאי" value={k.outOfStock} icon={<PackageX size={16} />} tone="red" delay={0.1} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1fr_360px]">
        {/* products table */}
        <Card pad={false}>
          {/* toolbar */}
          <div className="flex flex-wrap items-center gap-2 border-b border-black/5 p-4 dark:border-white/10">
            <div className="relative min-w-[200px] flex-1">
              <Search size={16} className="pointer-events-none absolute top-3 start-3.5 text-slate-400" />
              <input
                className="input !ps-10 !py-2"
                placeholder="חיפוש מוצר לפי שם או מק״ט…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <button
              onClick={() => setOnlyAlerts((v) => !v)}
              className={cx(
                "chip transition",
                onlyAlerts ? "bg-danger/15 text-danger" : "bg-black/5 text-slate-600 hover:bg-black/10 dark:bg-white/10 dark:text-slate-300"
              )}
            >
              <AlertTriangle size={13} /> רק התראות
            </button>
          </div>

          {/* category chips */}
          <div className="flex flex-wrap gap-1.5 px-4 pt-3">
            <CatChip active={cat === "all"} onClick={() => setCat("all")}>
              הכל
            </CatChip>
            {db.categories.map((c) => (
              <CatChip key={c.categoryID} active={cat === c.categoryID} onClick={() => setCat(c.categoryID)}>
                {c.categoryName}
              </CatChip>
            ))}
          </div>

          {/* table */}
          <div className="overflow-auto p-4">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wide text-slate-400">
                  <th className="px-2 py-2 text-start font-bold">מוצר</th>
                  <th className="px-2 py-2 text-start font-bold">קטגוריה</th>
                  <th className="px-2 py-2 text-center font-bold">במלאי</th>
                  <th className="px-2 py-2 text-center font-bold">סף</th>
                  <th className="px-2 py-2 text-center font-bold">סטטוס</th>
                  <th className="px-2 py-2 text-end font-bold">מחיר יח׳</th>
                  <th className="px-2 py-2 text-end font-bold">שווי מלאי</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p, i) => {
                  const st = statusOf(p);
                  return (
                    <motion.tr
                      key={p.productID}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i * 0.015, 0.2) }}
                      className="border-t border-black/5 hover:bg-black/[.02] dark:border-white/10 dark:hover:bg-white/[.03]"
                    >
                      <td className="px-2 py-2.5">
                        <div className="font-bold">{p.name}</div>
                        <div className="font-mono text-[10px] text-slate-400" dir="ltr">
                          {p.itemCode}
                        </div>
                      </td>
                      <td className="px-2 py-2.5 text-slate-500">{categoryName(db, p.categoryID)}</td>
                      <td className="px-2 py-2.5 text-center font-black tabular-nums">
                        {p.quantityInStore}
                        <span className="ms-1 text-[10px] font-medium text-slate-400">{p.measureUnit}</span>
                      </td>
                      <td className="px-2 py-2.5 text-center tabular-nums text-slate-500">{p.minQuantity}</td>
                      <td className="px-2 py-2.5 text-center">
                        {st === "oos" ? (
                          <Pill tone="red">אזל</Pill>
                        ) : st === "low" ? (
                          <Pill tone="amber">נמוך</Pill>
                        ) : (
                          <Pill tone="green">תקין</Pill>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-end tabular-nums">{shekel(p.price)}</td>
                      <td className="px-2 py-2.5 text-end font-bold tabular-nums text-brand">
                        {shekel(p.quantityInStore * p.price, false)}
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
            {!rows.length && <Empty icon={<Search size={30} />} title="לא נמצאו מוצרים" sub="נסו שם, מק״ט או קטגוריה אחרת" />}
          </div>
        </Card>

        {/* live stock movements — proves the screen is synced with system actions */}
        <Card pad={false}>
          <div className="p-4 pb-2">
            <SectionTitle
              icon={<History size={18} />}
              title="תנועות מלאי אחרונות"
              sub="כל פעולה במערכת מעדכנת כאן"
            />
          </div>
          <div className="space-y-1.5 p-4 pt-1">
            {ledger.map((m) => {
              const isIn = m.actionType === "In";
              return (
                <div key={m.historyID} className="flex items-center gap-3 rounded-xl border border-black/5 p-2.5 dark:border-white/10">
                  <div
                    className={cx(
                      "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                      isIn ? "bg-success/10 text-success" : "bg-danger/10 text-danger"
                    )}
                  >
                    {isIn ? <TrendingUp size={16} /> : <ArrowDownUp size={16} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{productName(db, m.productID)}</div>
                    <div className="truncate text-[11px] text-slate-500">
                      {m.notes || "תנועת מלאי"} · {employeeName(db, m.employeeID)}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className={cx("text-sm font-black tabular-nums", isIn ? "text-success" : "text-danger")}>
                      {isIn ? "+" : "−"}
                      {m.quantity}
                    </div>
                    <div className="text-[10px] text-slate-400">{timeAgo(m.date)}</div>
                  </div>
                </div>
              );
            })}
            {!ledger.length && <Empty icon={<History size={26} />} title="אין תנועות מלאי" />}
          </div>
        </Card>
      </div>
    </div>
  );
}

function CatChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        "chip transition",
        active ? "bg-brand text-white" : "bg-black/5 text-slate-600 hover:bg-black/10 dark:bg-white/10 dark:text-slate-300"
      )}
    >
      {children}
    </button>
  );
}
