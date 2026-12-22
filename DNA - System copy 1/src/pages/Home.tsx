import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CalendarPlus,
  CalendarRange,
  CheckCircle2,
  Package,
  PackageX,
  Receipt,
  ScanLine,
  Smartphone,
  TrendingUp,
  UserCog,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CHART, ChartTip, Empty, Modal, Pill, SectionTitle, Stat, cx } from "@/components/ui";
import {
  customerName,
  employeeName,
  jobLabel,
  kpis,
  lowStockItems,
  revenueByDay,
} from "@/lib/analytics";
import { fmtTime, relativeDay, shekel, timeAgo } from "@/lib/format";
import { canAccess } from "@/lib/nav";
import { useStore } from "@/lib/store";
import type { Database, HandymanJob, Product, StoreSale } from "@/lib/types";

const PAY_LABEL: Record<string, string> = {
  CASH: "מזומן",
  CREDIT: "אשראי",
  TRANSFER: "העברה בנקאית",
  CHECK: "צ׳ק",
};

const ROLE_LABEL: Record<string, string> = { manager: "מנהל", cashier: "קופאי", handyman: "איש שטח" };

const SUBTITLE: Record<string, string> = {
  manager: "תמונת מצב יומית של הטמבוריה — מכירות, עבודות שטח ומלאי.",
  cashier: "תמונת מצב הקופה והמלאי — מכירות החנות להיום.",
  handyman: "העבודות שלך להיום — שטח ויומן עבודות.",
};

const toMs = (s: string) => new Date(s.replace(" ", "T")).getTime();
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "בוקר טוב";
  if (h < 17) return "צהריים טובים";
  if (h < 21) return "ערב טוב";
  return "לילה טוב";
}

// ---- reusable list rows (shared by the dashboard cards + the drill modals) --
function JobRow({ db, j, showWorker }: { db: Database; j: HandymanJob; showWorker?: boolean }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-black/5 p-2.5 dark:border-white/10">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
        <CalendarRange size={18} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-bold">{jobLabel(db, j)}</div>
        <div className="truncate text-[11px] text-slate-500">
          {customerName(db, j.customerID)} · {showWorker ? employeeName(db, j.workerID) : j.address}
        </div>
      </div>
      <div className="text-end">
        <div className="text-xs font-bold">{relativeDay(j.jobDate)}</div>
        <div className="text-[11px] text-slate-500 tabular-nums">{fmtTime(j.jobDate)}</div>
      </div>
    </div>
  );
}

function CompletedJobRow({ db, j }: { db: Database; j: HandymanJob }) {
  return (
    <div className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-black/[.02] dark:hover:bg-white/[.03]">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-success/10 text-success">
        <CheckCircle2 size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-bold">{jobLabel(db, j)}</div>
        <div className="truncate text-[11px] text-slate-500">
          {customerName(db, j.customerID)} · {j.address}
        </div>
      </div>
      <div className="text-[11px] text-slate-500 tabular-nums">{relativeDay(j.jobDate)}</div>
    </div>
  );
}

function SaleRow({ db, s }: { db: Database; s: StoreSale }) {
  return (
    <div className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-black/[.02] dark:hover:bg-white/[.03]">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-success/10 text-success">
        <Receipt size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-bold">
          {s.customerID ? customerName(db, s.customerID) : s.customerInfo?.name || "לקוח מזדמן"}
        </div>
        <div className="text-[11px] text-slate-500">
          {s.items.length} פריטים · {PAY_LABEL[s.paymentMethod ?? ""] ?? "—"} · {timeAgo(s.date)}
        </div>
      </div>
      <div className="font-black tabular-nums text-brand">{shekel(s.total, false)}</div>
    </div>
  );
}

function StockRow({ p }: { p: Product }) {
  const oos = p.quantityInStore <= 0;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-black/5 p-2.5 dark:border-white/10">
      <div
        className={cx(
          "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
          oos ? "bg-danger/10 text-danger" : "bg-amber/15 text-amber-600 dark:text-amber"
        )}
      >
        {oos ? <PackageX size={17} /> : <AlertTriangle size={16} />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-bold">{p.name}</div>
        <div className="text-[11px] text-slate-500">
          סף מינימום: {p.minQuantity} {p.measureUnit}
        </div>
      </div>
      {oos ? <Pill tone="red">אזל</Pill> : <Pill tone="amber">{p.quantityInStore} נותרו</Pill>}
    </div>
  );
}

// ---- shared revenue/sales area chart ---------------------------------------
function TrendChart({
  series,
  showField,
  title,
  sub,
  badge,
}: {
  series: ReturnType<typeof revenueByDay>;
  showField: boolean;
  title: string;
  sub: string;
  badge?: React.ReactNode;
}) {
  return (
    <Card>
      <SectionTitle icon={<TrendingUp size={18} />} title={title} sub={sub} action={badge} />
      <div className="h-60" dir="ltr">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 6, right: 8, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="gStore" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART.brand} stopOpacity={0.35} />
                <stop offset="100%" stopColor={CHART.brand} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gField" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CHART.amber} stopOpacity={0.32} />
                <stop offset="100%" stopColor={CHART.amber} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(140,140,150,.15)" vertical={false} />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#94A3B8" }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} tickLine={false} axisLine={false} width={44} />
            <Tooltip content={<ChartTip unit=" ₪" />} />
            <Area type="monotone" dataKey="store" name="חנות" stroke={CHART.brand} strokeWidth={2} fill="url(#gStore)" />
            {showField && (
              <Area type="monotone" dataKey="field" name="שטח" stroke={CHART.amber} strokeWidth={2} fill="url(#gField)" />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

type DrillKey = "revenue" | "sales" | "jobs" | "stock" | null;

export function Home() {
  const db = useStore((s) => s.db);
  const user = useStore((s) => s.currentUser)!;
  const navigate = useNavigate();
  const role = user.role;

  const k = kpis(db);
  const series = revenueByDay(db, 14);

  const now = Date.now();
  const t0 = startOfToday();
  const weekAgo = now - 7 * 864e5;
  const isOpen = (j: HandymanJob) => j.status === "SCHEDULED" || j.status === "IN_PROGRESS";
  const byDateAsc = (a: HandymanJob, b: HandymanJob) => a.jobDate.localeCompare(b.jobDate);

  // employees (manager)
  const employees = db.employees;
  const activeEmployees = employees.filter((e) => e.isWorking);

  // jobs
  const openJobs = db.handymanJobs.filter(isOpen);
  const myOpenJobs = openJobs.filter((j) => j.workerID === user.employeeID);
  const upcomingAll = openJobs
    .filter((j) => toMs(j.jobDate) >= now - 36e5)
    .sort(byDateAsc)
    .slice(0, 5);
  const myUpcoming = openJobs
    .filter((j) => j.workerID === user.employeeID && toMs(j.jobDate) >= now - 36e5)
    .sort(byDateAsc)
    .slice(0, 5);
  const completedJobs = db.handymanJobs.filter((j) => j.status === "COMPLETED");
  const myCompletedRecent = completedJobs
    .filter((j) => j.workerID === user.employeeID)
    .sort((a, b) => b.jobDate.localeCompare(a.jobDate))
    .slice(0, 6);
  const myCompletedWeek = completedJobs.filter(
    (j) => j.workerID === user.employeeID && toMs(j.jobDate) >= weekAgo
  ).length;
  const myJobsToday = db.handymanJobs.filter(
    (j) => j.workerID === user.employeeID && toMs(j.jobDate) >= t0 && toMs(j.jobDate) < t0 + 864e5
  ).length;

  // sales
  const completedSales = db.storeSales.filter((s) => s.status === "completed");
  const recentSales = [...completedSales].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const todaySales = completedSales
    .filter((s) => toMs(s.date) >= t0)
    .sort((a, b) => b.date.localeCompare(a.date));
  const todayJobsCompleted = completedJobs.filter((j) => toMs(j.jobDate) >= t0);
  const storeRevToday = todaySales.reduce((a, s) => a + s.total, 0);
  const fieldRevToday = todayJobsCompleted.reduce((a, j) => a + j.totalPrice, 0);

  // stock
  const lowItems = lowStockItems(db);
  const outItems = lowItems.filter((p) => p.quantityInStore <= 0);
  const lowOnly = lowItems.filter((p) => p.quantityInStore > 0);
  const alertItems = [...outItems, ...lowOnly];

  const canSell = canAccess(role, "/sale");
  const canSchedule = canAccess(role, "/scheduler");
  const canField = canAccess(role, "/field");

  // ---- clickable-card drill-down --------------------------------------------
  const [drill, setDrill] = useState<DrillKey>(null);
  const DRILL_META: Record<Exclude<DrillKey, null>, { title: string; to: string; cta: string }> = {
    revenue: { title: "הכנסות היום", to: "/sale", cta: "צפייה במכירות" },
    sales: { title: "מכירות היום", to: "/sale", cta: "לכל המכירות" },
    jobs: { title: role === "handyman" ? "העבודות שלי" : "עבודות פתוחות", to: "/scheduler", cta: "ליומן העבודות" },
    stock: { title: "התראות מלאי", to: "/inventory", cta: "למסך המלאי" },
  };
  const meta = drill ? DRILL_META[drill] : null;
  const canGoToTarget = !!meta && canAccess(role, meta.to);

  const viewAll = (to: string) =>
    canAccess(role, to) ? (
      <Link to={to} className="flex items-center gap-1 text-xs font-bold text-brand">
        הצג הכל <ArrowLeft size={14} />
      </Link>
    ) : undefined;

  // ---- per-role dashboard bodies --------------------------------------------
  const managerDash = (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat onClick={() => setDrill("revenue")} label="הכנסה היום" value={k.revenueToday} format={(n) => shekel(n, false)} icon={<TrendingUp size={16} />} tone="brand" />
        <Stat onClick={() => setDrill("sales")} label="מכירות היום" value={k.salesToday} icon={<Receipt size={16} />} tone="blue" hint={`סל ממוצע ${shekel(k.avgBasket, false)}`} delay={0.03} />
        <Stat onClick={() => setDrill("jobs")} label="עבודות פתוחות" value={k.openJobs} icon={<CalendarRange size={16} />} tone="amber" hint={`${k.jobsToday} עבודות היום`} delay={0.06} />
        <Stat onClick={() => setDrill("stock")} label="התראות מלאי" value={k.lowStock + k.outOfStock} icon={<AlertTriangle size={16} />} tone="red" hint={`${k.outOfStock} אזלו · ${k.lowStock} בסף`} delay={0.09} />
      </div>

      <TrendChart
        series={series}
        showField
        title="הכנסות 14 הימים האחרונים"
        sub="מכירות בחנות מול עבודות שטח"
        badge={<Pill tone="brand">{shekel(k.revenueMonth, false)} החודש</Pill>}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* employees */}
        <Card pad={false}>
          <div className="p-4">
            <SectionTitle
              icon={<Users size={18} />}
              title="עובדים"
              sub={`${activeEmployees.length} פעילים מתוך ${employees.length}`}
              action={
                <Link to="/users" className="flex items-center gap-1 text-xs font-bold text-brand">
                  <UserCog size={14} /> ניהול משתמשים
                </Link>
              }
            />
            <div className="space-y-1.5">
              {employees.map((e) => (
                <div key={e.employeeID} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-black/[.02] dark:hover:bg-white/[.03]">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand/10 text-sm font-black text-brand">
                    {e.firstName[0]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">
                      {e.firstName} {e.lastName}
                    </div>
                    <div className="text-[11px] text-slate-500">{ROLE_LABEL[e.role]}</div>
                  </div>
                  <span className={`chip ${e.isWorking ? "bg-success/15 text-success" : "bg-slate-500/10 text-slate-500"}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${e.isWorking ? "bg-success" : "bg-slate-400"}`} />
                    {e.isWorking ? "פעיל" : "לא פעיל"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* upcoming jobs */}
        <Card pad={false}>
          <div className="p-4">
            <SectionTitle icon={<CalendarRange size={18} />} title="שיבוץ עבודות קרובות" action={viewAll("/scheduler")} />
            {upcomingAll.length ? (
              <div className="space-y-1.5">
                {upcomingAll.map((j) => (
                  <JobRow key={j.jobID} db={db} j={j} showWorker />
                ))}
              </div>
            ) : (
              <Empty icon={<CalendarRange size={28} />} title="אין עבודות קרובות" />
            )}
          </div>
        </Card>

        {/* recent sales */}
        <Card pad={false}>
          <div className="p-4">
            <SectionTitle icon={<Receipt size={18} />} title="מכירות אחרונות בחנות" action={viewAll("/sale")} />
            {recentSales.length ? (
              <div className="space-y-1.5">
                {recentSales.map((s) => (
                  <SaleRow key={s.saleID} db={db} s={s} />
                ))}
              </div>
            ) : (
              <Empty icon={<Receipt size={28} />} title="אין מכירות עדיין" />
            )}
          </div>
        </Card>

        {/* inventory alerts */}
        <Card pad={false}>
          <div className="p-4">
            <SectionTitle
              icon={<Package size={18} />}
              title="התראות מלאי"
              sub="פריטים שאזלו או מתקרבים לסף"
              action={
                <div className="flex items-center gap-2">
                  <Pill tone={outItems.length ? "red" : lowOnly.length ? "amber" : "green"}>{alertItems.length} התראות</Pill>
                  {viewAll("/inventory")}
                </div>
              }
            />
            {alertItems.length ? (
              <div className="space-y-1.5">
                {alertItems.slice(0, 6).map((p) => (
                  <StockRow key={p.productID} p={p} />
                ))}
              </div>
            ) : (
              <Empty icon={<Package size={28} />} title="המלאי תקין" sub="אין פריטים מתחת לסף" />
            )}
          </div>
        </Card>
      </div>
    </>
  );

  const cashierDash = (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat onClick={() => setDrill("revenue")} label="הכנסה היום" value={k.revenueToday} format={(n) => shekel(n, false)} icon={<TrendingUp size={16} />} tone="brand" />
        <Stat onClick={() => setDrill("sales")} label="מכירות היום" value={k.salesToday} icon={<Receipt size={16} />} tone="blue" hint={`סל ממוצע ${shekel(k.avgBasket, false)}`} delay={0.03} />
        <Stat onClick={() => setDrill("stock")} label="התראות מלאי" value={k.lowStock + k.outOfStock} icon={<AlertTriangle size={16} />} tone="red" hint={`${k.outOfStock} אזלו · ${k.lowStock} בסף`} delay={0.06} />
      </div>

      <TrendChart
        series={series}
        showField={false}
        title="מכירות החנות · 14 ימים"
        sub="סך מכירות הקופה היומיות"
        badge={<Pill tone="brand">{k.salesToday} מכירות היום</Pill>}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card pad={false}>
          <div className="p-4">
            <SectionTitle icon={<Receipt size={18} />} title="מכירות אחרונות בחנות" action={viewAll("/sale")} />
            {recentSales.length ? (
              <div className="space-y-1.5">
                {recentSales.map((s) => (
                  <SaleRow key={s.saleID} db={db} s={s} />
                ))}
              </div>
            ) : (
              <Empty icon={<Receipt size={28} />} title="אין מכירות עדיין" />
            )}
          </div>
        </Card>

        <Card pad={false}>
          <div className="p-4">
            <SectionTitle
              icon={<Package size={18} />}
              title="התראות מלאי"
              sub="פריטים שאזלו או מתקרבים לסף"
              action={
                <div className="flex items-center gap-2">
                  <Pill tone={outItems.length ? "red" : lowOnly.length ? "amber" : "green"}>{alertItems.length} התראות</Pill>
                  {viewAll("/inventory")}
                </div>
              }
            />
            {alertItems.length ? (
              <div className="space-y-1.5">
                {alertItems.slice(0, 6).map((p) => (
                  <StockRow key={p.productID} p={p} />
                ))}
              </div>
            ) : (
              <Empty icon={<Package size={28} />} title="המלאי תקין" sub="אין פריטים מתחת לסף" />
            )}
          </div>
        </Card>
      </div>
    </>
  );

  const handymanDash = (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat onClick={() => setDrill("jobs")} label="המשימות שלי" value={myOpenJobs.length} icon={<CalendarRange size={16} />} tone="brand" hint={`${myJobsToday} מתוכננות להיום`} />
        <Stat onClick={() => setDrill("jobs")} label="עבודות היום" value={myJobsToday} icon={<CalendarClock size={16} />} tone="amber" delay={0.03} />
        <Stat onClick={() => setDrill("jobs")} label="הושלמו השבוע" value={myCompletedWeek} icon={<CheckCircle2 size={16} />} tone="green" cta="לצפייה" delay={0.06} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* my upcoming jobs */}
        <Card pad={false}>
          <div className="p-4">
            <SectionTitle icon={<CalendarRange size={18} />} title="המשימות הקרובות שלי" action={viewAll("/scheduler")} />
            {myUpcoming.length ? (
              <div className="space-y-1.5">
                {myUpcoming.map((j) => (
                  <JobRow key={j.jobID} db={db} j={j} />
                ))}
              </div>
            ) : (
              <Empty icon={<CalendarRange size={28} />} title="אין עבודות קרובות" sub="היומן שלך פנוי" />
            )}
          </div>
        </Card>

        {/* my recently completed */}
        <Card pad={false}>
          <div className="p-4">
            <SectionTitle icon={<CheckCircle2 size={18} />} title="עבודות שהושלמו לאחרונה" />
            {myCompletedRecent.length ? (
              <div className="space-y-1.5">
                {myCompletedRecent.map((j) => (
                  <CompletedJobRow key={j.jobID} db={db} j={j} />
                ))}
              </div>
            ) : (
              <Empty icon={<CheckCircle2 size={28} />} title="אין עבודות שהושלמו" />
            )}
          </div>
        </Card>
      </div>
    </>
  );

  return (
    <div className="space-y-5">
      {/* welcome + quick actions */}
      <Card className="relative overflow-hidden">
        <div className="absolute -end-16 -top-16 h-56 w-56 rounded-full bg-brand/10 blur-3xl" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="kicker mb-1">
              {new Date().toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {greeting()}, {user.firstName} 👋
            </h1>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{SUBTITLE[role]}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canSell && (
              <button className="btn-brand" onClick={() => navigate("/sale")}>
                <ScanLine size={17} /> מכירה חדשה
              </button>
            )}
            {canSchedule && (
              <button className="btn-ghost" onClick={() => navigate("/scheduler")}>
                <CalendarPlus size={17} /> שיבוץ עבודה
              </button>
            )}
            {canField && role === "handyman" && (
              <button className="btn-ghost" onClick={() => navigate("/field")}>
                <Smartphone size={17} /> אפליקציית שטח
              </button>
            )}
            {role === "manager" && (
              <button className="btn-ghost" onClick={() => navigate("/users")}>
                <UserCog size={17} /> ניהול משתמשים
              </button>
            )}
          </div>
        </div>
      </Card>

      {role === "manager" && managerDash}
      {role === "cashier" && cashierDash}
      {role === "handyman" && handymanDash}

      {/* drill-down: clicking any KPI card opens the full details for that metric */}
      <Modal open={drill !== null} onClose={() => setDrill(null)} title={meta?.title ?? ""}
        footer={
          canGoToTarget ? (
            <button
              className="btn-brand"
              onClick={() => {
                navigate(meta!.to);
                setDrill(null);
              }}
            >
              {meta!.cta} <ArrowLeft size={16} />
            </button>
          ) : (
            <button className="btn-ghost" onClick={() => setDrill(null)}>
              סגירה
            </button>
          )
        }
      >
        {drill === "revenue" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-black/5 p-3 dark:border-white/10">
                <div className="kicker">מכירות חנות</div>
                <div className="stat-num mt-1 !text-xl">{shekel(storeRevToday, false)}</div>
                <div className="text-[11px] text-slate-500">{todaySales.length} מכירות</div>
              </div>
              <div className="rounded-xl border border-black/5 p-3 dark:border-white/10">
                <div className="kicker">עבודות שטח</div>
                <div className="stat-num mt-1 !text-xl">{shekel(fieldRevToday, false)}</div>
                <div className="text-[11px] text-slate-500">{todayJobsCompleted.length} עבודות</div>
              </div>
            </div>
            {todaySales.length ? (
              <div className="space-y-1.5">
                {todaySales.map((s) => (
                  <SaleRow key={s.saleID} db={db} s={s} />
                ))}
              </div>
            ) : (
              <Empty icon={<Receipt size={28} />} title="אין מכירות היום עדיין" />
            )}
          </div>
        )}

        {drill === "sales" &&
          (todaySales.length ? (
            <div className="space-y-1.5">
              {todaySales.map((s) => (
                <SaleRow key={s.saleID} db={db} s={s} />
              ))}
            </div>
          ) : (
            <Empty icon={<Receipt size={28} />} title="אין מכירות היום עדיין" />
          ))}

        {drill === "jobs" &&
          (role === "handyman" ? (
            <div className="space-y-4">
              <div>
                <div className="kicker mb-2">קרובות</div>
                {myUpcoming.length ? (
                  <div className="space-y-1.5">
                    {myUpcoming.map((j) => (
                      <JobRow key={j.jobID} db={db} j={j} />
                    ))}
                  </div>
                ) : (
                  <Empty icon={<CalendarRange size={28} />} title="אין עבודות קרובות" />
                )}
              </div>
              {myCompletedRecent.length > 0 && (
                <div>
                  <div className="kicker mb-2">הושלמו לאחרונה</div>
                  <div className="space-y-1.5">
                    {myCompletedRecent.map((j) => (
                      <CompletedJobRow key={j.jobID} db={db} j={j} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : openJobs.length ? (
            <div className="space-y-1.5">
              {[...openJobs].sort(byDateAsc).map((j) => (
                <JobRow key={j.jobID} db={db} j={j} showWorker />
              ))}
            </div>
          ) : (
            <Empty icon={<CalendarRange size={28} />} title="אין עבודות פתוחות" />
          ))}

        {drill === "stock" &&
          (alertItems.length ? (
            <div className="space-y-1.5">
              {alertItems.map((p) => (
                <StockRow key={p.productID} p={p} />
              ))}
            </div>
          ) : (
            <Empty icon={<Package size={28} />} title="המלאי תקין" sub="אין פריטים מתחת לסף" />
          ))}
      </Modal>
    </div>
  );
}
