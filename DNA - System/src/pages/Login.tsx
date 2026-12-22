import { motion } from "framer-motion";
import { ArrowLeft, Lock, User } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { toast } from "@/components/ui";
import { useI18n } from "@/i18n";
import { homeFor } from "@/lib/nav";
import { useStore } from "@/lib/store";

const DEMO = [
  { u: "dana", label: "דנה לוי", role: "מנהלת", tone: "bg-brand" },
  { u: "yossi", label: "יוסי כהן", role: "קופאי", tone: "bg-blue-600" },
  { u: "avi", label: "אבי מזרחי", role: "איש שטח", tone: "bg-success" },
  { u: "roni", label: "רוני שטרן", role: "איש שטח", tone: "bg-violet-600" },
];

export function Login() {
  const { t } = useI18n();
  const login = useStore((s) => s.login);
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState(false);

  const doLogin = (u: string, p: string) => {
    const emp = login(u, p);
    if (emp) {
      toast(`שלום ${emp.firstName} 👋`, "green");
      navigate(homeFor(emp.role));
    } else {
      setErr(true);
      toast("שם משתמש או סיסמה שגויים", "brand");
    }
  };

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-surface-950 p-4 text-slate-100">
      <div className="grid-dots absolute inset-0 opacity-40" />
      <div className="absolute -top-40 end-[-10%] h-[36rem] w-[36rem] rounded-full bg-brand/25 blur-[120px]" />
      <div className="absolute -bottom-40 start-[-10%] h-[30rem] w-[30rem] rounded-full bg-amber/15 blur-[120px]" />

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-surface-900/80 p-7 shadow-lift backdrop-blur-xl"
      >
        <div className="mb-6 flex items-center gap-3">
          <Logo size={52} />
          <div>
            <h1 className="text-2xl font-black tracking-tight">Tambour DNA</h1>
            <p className="text-sm text-slate-400">מערכת ניהול חנות ושירותי שטח</p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            doLogin(username, password);
          }}
          className="space-y-3"
        >
          <div className="relative">
            <User size={17} className="pointer-events-none absolute top-3.5 start-3.5 text-slate-500" />
            <input
              className="input !ps-10 !bg-surface-950"
              placeholder="שם משתמש"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setErr(false);
              }}
            />
          </div>
          <div className="relative">
            <Lock size={17} className="pointer-events-none absolute top-3.5 start-3.5 text-slate-500" />
            <input
              type="password"
              className="input !ps-10 !bg-surface-950"
              placeholder="סיסמה"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErr(false);
              }}
            />
          </div>
          {err && <p className="text-sm font-semibold text-brand-300">פרטי ההתחברות שגויים. נסו שוב.</p>}
          <button type="submit" className="btn-brand w-full !py-3">
            {t("login")}
            <ArrowLeft size={18} />
          </button>
        </form>

        <div className="mt-6">
          <div className="mb-2 text-center text-xs font-bold text-slate-500">כניסה מהירה להדגמה (סיסמה 1234)</div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO.map((d) => (
              <button
                key={d.u}
                onClick={() => {
                  setUsername(d.u);
                  setPassword("1234");
                  doLogin(d.u, "1234");
                }}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[.03] p-2.5 text-start transition hover:border-white/25 hover:bg-white/[.07]"
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-black text-white ${d.tone}`}>
                  {d.label[0]}
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-sm font-bold">{d.label}</span>
                  <span className="block text-[11px] text-slate-400">{d.role}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
