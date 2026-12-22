import type { Database, HandymanJob, Product } from "./types";

const toMs = (s: string) => new Date(s.replace(" ", "T")).getTime();
const dayKey = (ms: number) => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const startOfMonth = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
};

export const productName = (db: Database, id: number) =>
  db.products.find((p) => p.productID === id)?.name ?? "—";
export const customerName = (db: Database, id: number | null) => {
  if (id == null) return "לקוח מזדמן";
  const c = db.customers.find((x) => x.customerID === id);
  return c ? `${c.firstName} ${c.lastName}`.trim() : "—";
};
export const employeeName = (db: Database, id: number) => {
  const e = db.employees.find((x) => x.employeeID === id);
  return e ? `${e.firstName} ${e.lastName}`.trim() : "—";
};
export const categoryName = (db: Database, id: number) =>
  db.categories.find((c) => c.categoryID === id)?.categoryName ?? "—";
export const jobTypeName = (db: Database, id: number) =>
  db.jobTypes.find((j) => j.typeID === id)?.typeName ?? "—";
/** Label for a job — the free-text override wins over the catalogued type.
 *  Accepts any object carrying the type fields (a DB row or a domain instance). */
export const jobLabel = (db: Database, job: { jobTypeID: number; jobTypeName?: string }) =>
  job.jobTypeName?.trim() || jobTypeName(db, job.jobTypeID);

/** Req 6 — a job whose scheduled time has passed but no worker confirmed
 *  "סיום עבודה" (still SCHEDULED/IN_PROGRESS) is overdue and must raise an
 *  alert on that job alone. */
export const JOB_OVERDUE_MSG = "עדיין לא אושר סיום עבודה";
export function isJobOverdue(j: { status: string; jobDate: string }): boolean {
  if (j.status === "COMPLETED" || j.status === "CANCELLED") return false;
  return new Date(j.jobDate.replace(" ", "T")).getTime() < Date.now();
}

export interface Kpis {
  revenueToday: number;
  revenueMonth: number;
  salesToday: number;
  avgBasket: number;
  stockValue: number;
  lowStock: number;
  outOfStock: number;
  openJobs: number;
  jobsToday: number;
}

export function kpis(db: Database): Kpis {
  const t0 = startOfToday();
  const m0 = startOfMonth();
  const completed = db.storeSales.filter((s) => s.status === "completed");
  const salesToday = completed.filter((s) => toMs(s.date) >= t0);
  const revenueToday =
    salesToday.reduce((a, s) => a + s.total, 0) +
    db.handymanJobs
      .filter((j) => j.status === "COMPLETED" && toMs(j.jobDate) >= t0)
      .reduce((a, j) => a + j.totalPrice, 0);
  const monthSales = completed.filter((s) => toMs(s.date) >= m0).reduce((a, s) => a + s.total, 0);
  const monthJobs = db.handymanJobs
    .filter((j) => j.status === "COMPLETED" && toMs(j.jobDate) >= m0)
    .reduce((a, j) => a + j.totalPrice, 0);
  const avgBasket = salesToday.length ? revenueToday / (salesToday.length || 1) : 0;
  const stockValue = db.products.reduce((a, p) => a + p.quantityInStore * p.price, 0);
  return {
    revenueToday,
    revenueMonth: monthSales + monthJobs,
    salesToday: salesToday.length,
    avgBasket,
    stockValue,
    lowStock: db.products.filter((p) => p.quantityInStore > 0 && p.quantityInStore <= p.minQuantity).length,
    outOfStock: db.products.filter((p) => p.quantityInStore <= 0).length,
    openJobs: db.handymanJobs.filter((j) => j.status === "SCHEDULED" || j.status === "IN_PROGRESS").length,
    jobsToday: db.handymanJobs.filter((j) => toMs(j.jobDate) >= t0 && toMs(j.jobDate) < t0 + 864e5).length,
  };
}

export function revenueByDay(db: Database, days = 14) {
  const map = new Map<string, { store: number; field: number }>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    map.set(dayKey(d.getTime()), { store: 0, field: 0 });
  }
  db.storeSales
    .filter((s) => s.status === "completed")
    .forEach((s) => {
      const k = dayKey(toMs(s.date));
      if (map.has(k)) map.get(k)!.store += s.total;
    });
  db.handymanJobs
    .filter((j) => j.status === "COMPLETED")
    .forEach((j) => {
      const k = dayKey(toMs(j.jobDate));
      if (map.has(k)) map.get(k)!.field += j.totalPrice;
    });
  return [...map.entries()].map(([k, v]) => {
    const d = new Date(k);
    return {
      day: `${d.getDate()}/${d.getMonth() + 1}`,
      store: Math.round(v.store),
      field: Math.round(v.field),
      total: Math.round(v.store + v.field),
    };
  });
}

export function salesByCategory(db: Database) {
  const totals: Record<number, number> = {};
  db.storeSales
    .filter((s) => s.status === "completed")
    .forEach((s) =>
      s.items.forEach((it) => {
        const p = db.products.find((x) => x.productID === it.productID);
        if (p) totals[p.categoryID] = (totals[p.categoryID] ?? 0) + it.total;
      })
    );
  return db.categories
    .map((c) => ({ name: c.categoryName, value: Math.round(totals[c.categoryID] ?? 0) }))
    .filter((x) => x.value > 0);
}

export function topProducts(db: Database, n = 5) {
  const agg: Record<number, { qty: number; revenue: number }> = {};
  db.storeSales
    .filter((s) => s.status === "completed")
    .forEach((s) =>
      s.items.forEach((it) => {
        agg[it.productID] = agg[it.productID] ?? { qty: 0, revenue: 0 };
        agg[it.productID].qty += it.quantity;
        agg[it.productID].revenue += it.total;
      })
    );
  return Object.entries(agg)
    .map(([id, v]) => ({ name: productName(db, +id), qty: v.qty, revenue: Math.round(v.revenue) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, n);
}

export function lowStockItems(db: Database): Product[] {
  return db.products
    .filter((p) => p.quantityInStore <= p.minQuantity)
    .sort((a, b) => a.quantityInStore - a.minQuantity - (b.quantityInStore - b.minQuantity));
}

export function jobsByStatus(db: Database) {
  const order: HandymanJob["status"][] = ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
  const labels: Record<string, string> = {
    SCHEDULED: "משובצת",
    IN_PROGRESS: "בעבודה",
    COMPLETED: "הושלמה",
    CANCELLED: "בוטלה",
  };
  return order
    .map((st) => ({ status: labels[st], value: db.handymanJobs.filter((j) => j.status === st).length }))
    .filter((x) => x.value > 0);
}

export function utilization(db: Database) {
  return db.employees
    .filter((e) => e.role === "handyman")
    .map((e) => {
      const jobs = db.handymanJobs.filter((j) => j.workerID === e.employeeID);
      const open = jobs.filter((j) => j.status === "SCHEDULED" || j.status === "IN_PROGRESS").length;
      const minutes = jobs
        .filter((j) => j.status === "SCHEDULED" || j.status === "IN_PROGRESS")
        .reduce((a, j) => a + (db.jobTypes.find((t) => t.typeID === j.jobTypeID)?.timeInMinutes ?? 60), 0);
      return {
        name: `${e.firstName} ${e.lastName}`,
        open,
        hours: Math.round((minutes / 60) * 10) / 10,
        pct: Math.min(100, Math.round((minutes / (8 * 60)) * 100)),
      };
    });
}

/** Profitability by category: revenue vs. estimated cost (from supplier cost prices). */
export function profitByCategory(db: Database) {
  const cost = (pid: number) =>
    db.supplierItems.find((s) => s.productID === pid)?.costPrice ?? db.products.find((p) => p.productID === pid)!.price * 0.6;
  const agg: Record<number, { revenue: number; cost: number }> = {};
  db.storeSales
    .filter((s) => s.status === "completed")
    .forEach((s) =>
      s.items.forEach((it) => {
        const p = db.products.find((x) => x.productID === it.productID);
        if (!p) return;
        agg[p.categoryID] = agg[p.categoryID] ?? { revenue: 0, cost: 0 };
        agg[p.categoryID].revenue += it.total;
        agg[p.categoryID].cost += cost(it.productID) * it.quantity;
      })
    );
  const rows = db.categories
    .map((c) => {
      const v = agg[c.categoryID] ?? { revenue: 0, cost: 0 };
      return {
        name: c.categoryName,
        revenue: Math.round(v.revenue),
        profit: Math.round(v.revenue - v.cost),
      };
    })
    .filter((x) => x.revenue > 0);
  const fieldRevenue = db.handymanJobs
    .filter((j) => j.status === "COMPLETED")
    .reduce((a, j) => a + j.workPrice, 0);
  rows.push({ name: "עבודות הנדימן", revenue: Math.round(fieldRevenue), profit: Math.round(fieldRevenue * 0.8) });
  return rows;
}

/** Dead stock — items with no OUT movement in the last `days`. */
export function deadStock(db: Database, days = 21) {
  const cutoff = Date.now() - days * 864e5;
  return db.products
    .filter((p) => p.quantityInStore > 0)
    .map((p) => {
      const lastOut = db.stockHistory
        .filter((m) => m.productID === p.productID && m.actionType === "Out")
        .reduce((mx, m) => Math.max(mx, toMs(m.date)), 0);
      return { product: p, lastOut };
    })
    .filter((x) => x.lastOut < cutoff)
    .sort((a, b) => a.lastOut - b.lastOut);
}

export function recentLedger(db: Database, n = 12) {
  return [...db.stockHistory].sort((a, b) => toMs(b.date) - toMs(a.date)).slice(0, n);
}
