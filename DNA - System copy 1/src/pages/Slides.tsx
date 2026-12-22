import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  ExternalLink,
  GitCompareArrows,
  LayoutDashboard,
  Maximize2,
  Minimize2,
  Receipt,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Workflow,
  Wrench,
  X,
  ZoomIn,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { cx } from "@/components/ui";
import { kpis } from "@/lib/analytics";
import { useStore } from "@/lib/store";

/** The real Part-B sequence diagrams (draw.io exports), one per core requirement. */
type Zoomable = { src: string; title: string };
const SEQ_DIAGRAMS: Record<"fr6" | "fr12" | "fr13", Zoomable> = {
  fr6: { src: "/diagrams/seq-fr6.png", title: "FR6 · מכירה ותשלום בקופה — תרשים רצף" },
  fr12: { src: "/diagrams/seq-fr12.png", title: "FR12 · שיבוץ עבודת שטח — תרשים רצף" },
  fr13: { src: "/diagrams/seq-fr13.png", title: "FR13 · תיעוד חומרים בשטח — תרשים רצף" },
};

/**
 * Req 11 — a structured, detailed in-class presentation of the whole system,
 * including an explicit slide on the gaps between the built system and the
 * Part B diagrams with a recommendation for each.
 */
export function Slides() {
  const db = useStore((s) => s.db);
  const navigate = useNavigate();
  const k = kpis(db);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [zoom, setZoom] = useState<Zoomable | null>(null);

  const slides = buildSlides(
    {
      products: db.products.length,
      employees: db.employees.length,
      customers: db.customers.length,
      jobs: db.handymanJobs.length,
      stockValue: Math.round(k.stockValue),
    },
    setZoom
  );
  const n = slides.length;

  const go = (d: number) => {
    setDir(d);
    setI((p) => Math.min(n - 1, Math.max(0, p + d)));
  };
  const exit = () => navigate("/presentation");

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      // while a diagram is open full-screen, keys drive the lightbox, not the deck
      if (zoom) {
        if (e.key === "Escape") {
          e.preventDefault();
          setZoom(null);
        }
        return;
      }
      if (e.key === "ArrowLeft" || e.key === " ") {
        e.preventDefault();
        go(1); // RTL: left = forward
      } else if (e.key === "ArrowRight") {
        go(-1);
      } else if (e.key === "Escape") {
        exit();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, zoom]);

  const slide = slides[i];

  return (
    <div className="relative grid h-screen w-screen place-items-center overflow-hidden bg-surface-950 text-slate-100" dir="rtl">
      {/* cinematic backdrop */}
      <div className="grid-dots absolute inset-0 opacity-30" />
      <div className="absolute -top-40 end-[-10%] h-[40rem] w-[40rem] rounded-full bg-brand/20 blur-[130px]" />
      <div className="absolute -bottom-40 start-[-10%] h-[34rem] w-[34rem] rounded-full bg-amber/10 blur-[130px]" />

      {/* top bar */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2.5">
          <Logo size={30} />
          <span className="text-sm font-black tracking-tight">טמבור DNA</span>
          <span className="hidden text-xs text-slate-400 sm:inline">· מצגת פרויקט מערכות מידע</span>
        </div>
        <button onClick={exit} className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-3 py-1.5 text-xs font-bold text-slate-300 transition hover:bg-white/[.1]">
          <X size={14} /> יציאה
        </button>
      </div>

      {/* slide */}
      <div className="relative z-10 mx-auto w-full max-w-4xl px-6">
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div
            key={i}
            custom={dir}
            initial={{ opacity: 0, x: dir > 0 ? 60 : -60 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir > 0 ? -60 : 60 }}
            transition={{ duration: 0.34, ease: "easeOut" }}
          >
            {slide}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* controls */}
      <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between px-6 py-5">
        <button
          onClick={() => go(-1)}
          disabled={i === 0}
          className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[.04] px-3 py-2 text-sm font-bold text-slate-200 transition hover:bg-white/[.1] disabled:opacity-30"
        >
          <ChevronRight size={16} /> הקודם
        </button>

        <div className="flex items-center gap-1.5">
          {slides.map((_, idx) => (
            <button
              key={idx}
              onClick={() => {
                setDir(idx > i ? 1 : -1);
                setI(idx);
              }}
              className={`h-2 rounded-full transition-all ${idx === i ? "w-6 bg-brand" : "w-2 bg-white/20 hover:bg-white/40"}`}
              aria-label={`שקופית ${idx + 1}`}
            />
          ))}
        </div>

        <button
          onClick={() => go(1)}
          disabled={i === n - 1}
          className="flex items-center gap-1 rounded-xl bg-brand px-3 py-2 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-30"
        >
          הבא <ChevronLeft size={16} />
        </button>
      </div>

      <div className="absolute bottom-6 start-6 z-20 hidden font-mono text-[11px] text-slate-500 lg:block">
        {String(i + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
      </div>

      <Lightbox data={zoom} onClose={() => setZoom(null)} />
    </div>
  );
}

/* ─────────────────────────── diagram embedding ─────────────────────────── */
/** A framed preview of a real Part-B sequence diagram, sitting on the dark deck
 *  as a clean white card. Click anywhere on it to open the full-screen viewer. */
function SeqDiagram({ d, onZoom }: { d: Zoomable; onZoom: (z: Zoomable) => void }) {
  return (
    <figure className="min-w-0">
      <button
        onClick={() => onZoom(d)}
        className="group relative block w-full overflow-hidden rounded-2xl border border-white/15 bg-white p-2 shadow-lift ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:border-brand/60 hover:shadow-glow"
        aria-label={`הגדלת ${d.title}`}
        dir="ltr"
      >
        <img src={d.src} alt={d.title} loading="eager" className="mx-auto block max-h-[42vh] w-full object-contain" />
        <span className="pointer-events-none absolute inset-0 hidden items-center justify-center bg-ink/0 transition group-hover:flex group-hover:bg-ink/[.06]" />
        <span className="pointer-events-none absolute end-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg bg-ink/85 px-2 py-1 text-[11px] font-bold text-white opacity-0 backdrop-blur transition group-hover:opacity-100">
          <ZoomIn size={13} /> הגדלה
        </span>
      </button>
      <figcaption className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
        <Workflow size={12} className="text-brand" />
        תרשים הרצף המקורי שהוגש בחלק ב' · לחצו להגדלה למסך מלא
      </figcaption>
    </figure>
  );
}

/** Full-screen diagram viewer tuned for a projector: fit-to-screen by default,
 *  one click toggles to 100% (actual pixels) with scroll, Esc closes. */
function Lightbox({ data, onClose }: { data: Zoomable | null; onClose: () => void }) {
  const [actual, setActual] = useState(false);
  useEffect(() => {
    setActual(false);
  }, [data?.src]);

  return (
    <AnimatePresence>
      {data && (
        <motion.div
          key="lightbox"
          className="fixed inset-0 z-[80] flex flex-col bg-surface-950/96 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          dir="rtl"
        >
          {/* toolbar */}
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-3">
            <div className="flex min-w-0 items-center gap-2 text-sm font-black text-slate-100">
              <Workflow size={16} className="shrink-0 text-brand" />
              <span className="truncate">{data.title}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                onClick={() => setActual((a) => !a)}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-white/[.1]"
              >
                {actual ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                {actual ? "התאמה למסך" : "גודל מלא"}
              </button>
              <a
                href={data.src}
                target="_blank"
                rel="noreferrer"
                className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-3 py-1.5 text-xs font-bold text-slate-200 transition hover:bg-white/[.1] sm:flex"
              >
                <ExternalLink size={14} /> בלשונית חדשה
              </a>
              <button
                onClick={onClose}
                className="flex items-center gap-1.5 rounded-xl bg-brand px-3 py-1.5 text-xs font-bold text-white transition hover:brightness-110"
              >
                <X size={14} /> סגירה
              </button>
            </div>
          </div>

          {/* canvas */}
          <div className={cx("flex-1 p-4", actual ? "overflow-auto" : "grid place-items-center overflow-hidden")}>
            <img
              src={data.src}
              alt={data.title}
              onClick={() => setActual((a) => !a)}
              className={cx(
                "rounded-xl bg-white p-2 shadow-lift",
                actual ? "max-w-none cursor-zoom-out" : "max-h-full max-w-full cursor-zoom-in object-contain"
              )}
            />
          </div>

          <div className="border-t border-white/10 px-5 py-2 text-center text-[11px] text-slate-500">
            Esc לסגירה · קליק על התרשים מחליף בין התאמה למסך לגודל מלא
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ─────────────────────────── slide building blocks ─────────────────────────── */
function Slide({ kicker, title, sub, children }: { kicker: string; title: ReactNode; sub?: string; children?: ReactNode }) {
  return (
    <div>
      <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand">
        <Sparkles size={12} /> {kicker}
      </div>
      <h2 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">{title}</h2>
      {sub && <p className="mt-2 max-w-2xl text-base text-slate-300">{sub}</p>}
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}

function Bullet({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-white/10 bg-white/[.03] p-4">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand/15 text-brand">{icon ?? <Check size={18} />}</span>
      <div>
        <div className="font-extrabold">{title}</div>
        {children && <div className="mt-0.5 text-sm leading-relaxed text-slate-300">{children}</div>}
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand font-mono text-xs font-black text-white">{n}</span>
      <div className="pt-0.5">
        <span className="font-bold">{title}</span>
        {children && <span className="text-sm text-slate-300"> — {children}</span>}
      </div>
    </div>
  );
}

function Gap({ area, gap, rec }: { area: string; gap: string; rec: ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[.03] p-4">
      <div className="mb-1 flex items-center gap-2 text-sm font-black text-amber">
        <GitCompareArrows size={15} /> {area}
      </div>
      <p className="text-sm leading-relaxed text-slate-300">
        <b className="text-slate-100">הפער:</b> {gap}
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-emerald-300">
        <b>ההמלצה:</b> {rec}
      </p>
    </div>
  );
}

/* ─────────────────────────── the deck ─────────────────────────── */
function buildSlides(
  stat: { products: number; employees: number; customers: number; jobs: number; stockValue: number },
  onZoom: (z: Zoomable) => void
): ReactNode[] {
  return [
    // 1 — title
    <div className="text-center">
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5 }} className="mx-auto mb-6 w-fit">
        <Logo size={84} />
      </motion.div>
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand">
        מערכות מידע · פרויקט גמר
      </div>
      <h1 className="text-5xl font-black leading-tight tracking-tight sm:text-6xl">טמבור DNA</h1>
      <p className="mt-3 text-xl text-slate-300">מערכת ניהול חנות חומרי בניין ושירותי הנדימן</p>
      <p className="mt-6 text-sm text-slate-500">שלושה תהליכי ליבה · ניהול מלאי, קופה, יומן ושטח · הוכחת עדכון בזמן אמת</p>
    </div>,

    // 2 — business background
    <Slide
      kicker="הרקע העסקי"
      title="מה המערכת פותרת"
      sub="טמבוריה משלבת שני עסקים תחת קורת גג אחת: מכירת חומרי בניין בחנות, ומתן שירותי הנדימן בשטח. שני הערוצים חולקים את אותו מלאי — וזה בדיוק מקור הכאב."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Bullet icon={<ScanLine size={18} />} title="קופה">מכירה, תשלום וקבלה — וגריעת מלאי אוטומטית.</Bullet>
        <Bullet icon={<Wrench size={18} />} title="שירותי שטח">תיעוד חומרים בעבודה, סיום והפקת קבלה.</Bullet>
        <Bullet icon={<Boxes size={18} />} title="מלאי אחוד">מקור אמת אחד למלאי — מתעדכן מכל פעולה.</Bullet>
      </div>
    </Slide>,

    // 3 — roles & dashboards (req 9)
    <Slide
      kicker="תפקידים והרשאות · דרישה 9"
      title="דאשבורד לפי תפקיד"
      sub="לכל משתמש מסך בית מותאם — הרשאות הגישה והמידע נגזרים מהתפקיד."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Bullet icon={<ShieldCheck size={18} />} title="מנהלת — הכל">הכנסות, מכירות, עבודות, מלאי, עובדים וגרף מגמה.</Bullet>
        <Bullet icon={<Receipt size={18} />} title="קופאי — מכירות+מלאי">מכירות החנות והתראות המלאי בלבד.</Bullet>
        <Bullet icon={<Smartphone size={18} />} title="איש שטח — עבודות">המשימות שלו בלבד — ללא נתוני הכנסה/מכירות.</Bullet>
      </div>
      <p className="mt-4 text-sm text-slate-400">בנוסף (דרישות 2–3): כל כרטיסיית מידע לחיצה ופותחת פירוט, ו״התראות מלאי״ במינוח אחיד.</p>
    </Slide>,

    // 4 — architecture
    <Slide
      kicker="ארכיטקטורה"
      title="נאמנות לתרשימי חלק ב'"
      sub="הקוד בנוי על תרשימי ה-ERD, המחלקות והרצף. שמות המחלקות והמתודות זהים לתרשים — כך שהמיפוי בין הקוד לרצף מחזיק."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Bullet icon={<Database size={18} />} title="מקור אמת אחד">{`כמות במלאי = Σ תנועות (StockHistory). ${stat.products} מוצרים, שווי מלאי ₪${stat.stockValue.toLocaleString("he-IL")}.`}</Bullet>
        <Bullet icon={<GitCompareArrows size={18} />} title="שכבת דומיין נאמנה">CashRegister / Scheduler / FieldApp — כל מתודה היא שורה בתרשים הרצף.</Bullet>
        <Bullet icon={<LayoutDashboard size={18} />} title="נתוני הדגמה">{`${stat.employees} עובדים · ${stat.customers} לקוחות · ${stat.jobs} עבודות מתוזמנות.`}</Bullet>
        <Bullet icon={<Check size={18} />} title="עקביות מסחרית">מחירים כוללים מע״מ 18% · מיתוג וטרמינולוגיה בעברית.</Bullet>
      </div>
    </Slide>,

    // 5 — FR6
    <Slide kicker="תהליך ליבה · FR6" title="מכירה ותשלום בקופה" sub="סריקה → הוספה → תשלום → קבלה, ובסגירה — גריעת מלאי אוטומטית (FR7).">
      <div className="grid items-start gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <Step n="1" title="פתיחת מכירה">openNewSale — יצירת StoreSale.</Step>
          <Step n="2" title="הוספת מוצרים">scanProduct → addItem → showSubtotal.</Step>
          <Step n="3" title="תשלום חוקי · דרישה 8">ולידציה אמיתית: 16 ספרות כרטיס, CVV, תוקף, שדות ספרתיים — אחרת אי אפשר לאשר.</Step>
          <Step n="4" title="קבלה · דרישה 10">קבלה עם מע״מ — שליחה למייל או הורדה כ-PDF מקצועי.</Step>
        </div>
        <SeqDiagram d={SEQ_DIAGRAMS.fr6} onZoom={onZoom} />
      </div>
    </Slide>,

    // 6 — FR12
    <Slide kicker="תהליך ליבה · FR12" title="שיבוץ עבודת שטח" sub="הזנת פרטים → בדיקת התנגשות → שיבוץ → הודעה לעובד → שמירה.">
      <div className="grid items-start gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <Step n="1" title="enterJobDetails">יצירת HandymanJob ובדיקת checkConflict.</Step>
          <Step n="2" title="confirm">אין התנגשות → schedule → notifyAssignment → saveJob.</Step>
          <Step n="3" title="הופעה מיידית · דרישה 7">העבודה מופיעה ביומן באותו רגע — אם אין התנגשות שעות.</Step>
          <Step n="4" title="פתרון התנגשות">התנגשות מוצגת באדום עם אפשרות לערוך את העבודה המתנגשת.</Step>
        </div>
        <SeqDiagram d={SEQ_DIAGRAMS.fr12} onZoom={onZoom} />
      </div>
    </Slide>,

    // 7 — FR13 + reqs 5,6
    <Slide kicker="תהליך ליבה · FR13" title="תיעוד חומרים וסיום עבודה" sub="פתיחת עבודה → תיעוד חומרים → סיום — ורק אז הפעולות 'יוצאות לפועל'.">
      <div className="grid items-start gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <Step n="1" title="openJob → addMaterial">החומרים נשמרים זמנית בעבודה (catalog או הזנה ידנית).</Step>
          <Step n="2" title="סיום עבודה · דרישה 5">בלחיצה על 'סיום עבודה' המידע מתעדכן וגריעת המלאי יוצאת לפועל — בסנכרון עם השעון.</Step>
          <Step n="3" title="התראת איחור · דרישה 6">עבודה שעבר זמנה ולא אושרה מקפיצה התראה ייעודית: "עדיין לא אושר סיום עבודה".</Step>
        </div>
        <SeqDiagram d={SEQ_DIAGRAMS.fr13} onZoom={onZoom} />
      </div>
    </Slide>,

    // 8 — inventory (req 4)
    <Slide
      kicker="מלאי בחנויות · דרישה 4"
      title="מלאי מסונכרן בזמן אמת"
      sub="מסך ייעודי המציג את מצב כל המוצרים — מתעדכן אוטומטית מכל מכירה ומכל סיום עבודה."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Bullet icon={<Boxes size={18} />} title="מצב מלא">כמות, סף, שווי וסטטוס לכל מוצר.</Bullet>
        <Bullet icon={<AlertTriangle size={18} />} title="התראות">פריטים שאזלו או מתחת לסף — בולטים באדום/כתום.</Bullet>
        <Bullet icon={<ArrowLeftRight size={18} />} title="ספר תנועות">כל תנועת Out מתועדת עם חותמת זמן.</Bullet>
      </div>
    </Slide>,

    // 9 — real-time proof (req 12)
    <Slide
      kicker="אימות בזמן אמת · דרישה 12"
      title="הוכחה אחרי כל תהליך"
      sub="בסיום כל פעולה מוצג כיצד היא השפיעה על המערכת — SELECT של הרשומות שעודכנו, עם חותמת זמן מדויקת לרמת השנייה."
    >
      <div className="rounded-2xl border border-white/10 bg-surface-900/70 p-4 font-mono text-[12px] text-cyan-200" dir="ltr">
        <div className="text-emerald-400">SQL&gt; SELECT * FROM StockHistory ORDER BY Date DESC;</div>
        <div className="mt-2 text-slate-300">historyID=152 · שפכטל יפני · OUT −3 · <span className="text-brand">2026-06-25 14:08:31</span></div>
        <div className="text-slate-300">saleID=42 · R-20260625-0042 · ₪257.00 · <span className="text-brand">2026-06-25 14:08:31</span></div>
        <div className="mt-2 text-emerald-400">// כלי נוסף (בונוס): Outbox — מיילים עם חותמת זמן</div>
      </div>
    </Slide>,

    // 10 — what's new (requirements_2)
    <Slide kicker="דרישות 2 · מה חידשנו" title="12 השינויים שיושמו" sub="">
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        {[
          "ניהול משתמשים — הוספה ומחיקה (1)",
          "כרטיסיות לחיצות במסך הבית (2)",
          "מינוח 'התראות מלאי' (3)",
          "מסך מלאי בחנויות מסונכרן (4)",
          "כפתור 'סיום עבודה' מסונכרן לשעון (5)",
          "התראת איחור על עבודה (6)",
          "הופעת עבודה מיידית ביומן (7)",
          "ולידציית תשלום אמיתית (8)",
          "דאשבורד לפי תפקיד (9)",
          "קבלה למייל / PDF מקצועי (10)",
          "מצב מצגת מפורט (11)",
          "הוכחת עדכון בזמן אמת עם חותמת זמן (12)",
        ].map((t) => (
          <div key={t} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.03] px-3 py-2">
            <Check size={15} className="shrink-0 text-emerald-400" /> {t}
          </div>
        ))}
      </div>
    </Slide>,

    // 11 — gaps vs diagrams (REQUIRED)
    <Slide
      kicker="פערים מול תרשימי חלק ב'"
      title="היכן המערכת חורגת מהתרשים — ומה עדיף"
      sub="זוהו פערים אדיטיביים בלבד; ליבת שלושת התהליכים תואמת לתרשימי הרצף במדויק."
    >
      <div className="grid gap-3">
        <Gap
          area="StoreSale — פרטי תשלום"
          gap="נוספו paymentDetails (4 ספרות כרטיס, עודף, אסמכתא) ו-customerInfo ללקוח מזדמן — לא קיימים בתרשים המחלקות."
          rec="לעדכן את תרשים המחלקות (תוספת תכונות). הפיצ׳ר נדרש בדרישה 8/10 — עדיף לשקף אותו בתרשים מאשר להסירו."
        />
        <Gap
          area="HandymanJob — עבודה/חומר חופשי"
          gap="נוספו jobTypeName (סוג עבודה חופשי) ו-addManualMaterial (חומר שאינו במאגר) ו-updatedAt לחותמת זמן."
          rec="לעדכן את התרשים — עבודת שטח אמיתית כוללת משימות וחומרים חד-פעמיים; התוספת אדיטיבית ואינה שוברת את הרצף."
        />
        <Gap
          area="מסכים חדשים (מלאי, משתמשים, דאשבורדים)"
          gap="אינם מיוצגים כבקרי-גבול בתרשימי הרצף, שמכסים רק FR6/FR12/FR13."
          rec="להוסיפם לתרשים מקרי-השימוש/מחלקות כ-UI ניהולי סביב שלושת התהליכים — ללא שינוי בשלושת הרצפים עצמם."
        />
      </div>
    </Slide>,

    // 12 — closing
    <div className="text-center">
      <div className="mx-auto mb-5 w-fit">
        <Logo size={64} />
      </div>
      <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-brand">
        סיכום
      </div>
      <h2 className="text-4xl font-black leading-tight tracking-tight sm:text-5xl">מערכת אחת · עסק שלם</h2>
      <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-300">
        שלושה תהליכי ליבה נאמנים לתרשימים, ממשק ניהול נקי לפי תפקיד, מלאי מסונכרן, וקבלות מקצועיות — עם הוכחת עדכון בזמן אמת בכל שלב.
      </p>
      <p className="mt-8 text-2xl font-black text-brand">תודה 🙏</p>
    </div>,
  ];
}
