import { motion } from "framer-motion";
import { ArrowLeft, Boxes, Database, Play, Workflow } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Card } from "@/components/ui";

const ITEMS = [
  {
    to: "/mapping",
    icon: Workflow,
    title: "מיפוי חי קוד ↔ Sequence",
    sub: "סעיף 8.1 · כל הודעה בתרשים הרצף ממופה לשורת הקוד שמריצה אותה",
  },
  {
    to: "/database",
    icon: Database,
    title: "הוכחת מסד נתונים — חותמת זמן",
    sub: "סעיף 8 · הרשומות שכל תהליך יצר/עדכן, עם חותמת זמן",
  },
  {
    to: "/diagrams",
    icon: Boxes,
    title: "תרשימי חלק ב' (ERD · מחלקות · רצף · מצבים)",
    sub: "סעיף 2 · התרשימים שעל פיהם נבנתה המערכת",
  },
];

/** A discreet hub for the academic submission materials, kept out of the clean
 *  management UI but available for the in-class presentation / grading. */
export function Presentation() {
  const navigate = useNavigate();
  return (
    <div className="space-y-5">
      <Card className="bg-amber/[.06]">
        <div className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <b className="text-ink dark:text-white">מצב הצגה — חומרי הגשה.</b> האזור הזה מיועד להצגה בכיתה ולבדיקה,
          ואינו חלק מממשק הניהול היומיומי. כאן מרוכזים התרשימים, המיפוי החי בין הקוד לתרשימי הרצף, והוכחת מסד הנתונים.
        </div>
      </Card>

      {/* featured: the full slide deck (req 11) */}
      <button onClick={() => navigate("/slides")} className="block w-full text-start">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="card relative overflow-hidden bg-gradient-to-l from-brand/15 to-brand/[.04] p-6 transition hover:-translate-y-0.5 hover:!border-brand/50 hover:shadow-lift"
        >
          <div className="absolute -end-10 -top-10 h-44 w-44 rounded-full bg-brand/15 blur-3xl" />
          <div className="relative z-10 flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand text-white shadow-lift">
              <Play size={26} />
            </span>
            <div className="flex-1">
              <div className="kicker mb-0.5">מצגת מלאה · 12 שקופיות</div>
              <h3 className="text-xl font-black leading-tight">הצגת הפרויקט — מסך מלא</h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                סקירת המערכת, שלושת תהליכי הליבה, דרישות 2, והפערים מול תרשימי חלק ב' — עם המלצה לכל פער.
              </p>
            </div>
            <ArrowLeft size={22} className="hidden text-brand sm:block" />
          </div>
        </motion.div>
      </button>

      <div className="grid gap-3 md:grid-cols-3">
        {ITEMS.map((it, i) => (
          <Link key={it.to} to={it.to}>
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
              className="card card-pad group h-full transition hover:-translate-y-0.5 hover:!border-brand/40 hover:shadow-lift"
            >
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand/10 text-brand">
                <it.icon size={22} />
              </span>
              <h3 className="mt-3 text-base font-black leading-tight">{it.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{it.sub}</p>
              <div className="mt-3 flex items-center gap-1 text-sm font-bold text-brand">
                פתיחה <ArrowLeft size={16} className="transition group-hover:-translate-x-1" />
              </div>
            </motion.div>
          </Link>
        ))}
      </div>
    </div>
  );
}
