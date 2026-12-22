import { AnimatePresence, motion } from "framer-motion";
import { LogOut, Menu, Moon, Presentation, RefreshCw, Sun, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useI18n } from "@/i18n";
import { canAccess, NAV, titleKeyFor } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { useTheme } from "@/theme";
import { initials } from "@/lib/format";
import { Logo } from "./Logo";
import { cx, toast } from "./ui";

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const user = useStore((s) => s.currentUser)!;
  const items = NAV.filter((n) => canAccess(user.role, n.to));
  return (
    <div className="flex h-full flex-col gap-1">
      <Link to="/" onClick={onNavigate} className="mb-3 flex items-center gap-2.5 px-2">
        <Logo size={38} />
        <div className="leading-tight">
          <div className="text-base font-black tracking-tight">{t("appName")}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{t("appTag")}</div>
        </div>
      </Link>
      <nav className="flex-1 space-y-1 overflow-auto pe-1">
        <div className="mb-1 px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
          {t("groupManage")}
        </div>
        {items.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === "/"}
            onClick={onNavigate}
            className={({ isActive }) => cx("nav-link", isActive && "nav-link-active")}
          >
            {n.icon}
            <span className="flex-1">{t(n.key)}</span>
          </NavLink>
        ))}
      </nav>

      {/* discreet entry to the academic/submission materials — not part of the
          day-to-day management UI */}
      <NavLink
        to="/presentation"
        onClick={onNavigate}
        className={({ isActive }) =>
          cx(
            "flex items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-semibold text-slate-400 transition-colors hover:text-brand",
            isActive && "text-brand"
          )
        }
      >
        <Presentation size={14} />
        <span>{t("nav_presentation")}</span>
      </NavLink>

      <div className="mt-1 rounded-2xl bg-black/[.03] p-3 dark:bg-white/[.04]">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-brand text-sm font-black text-white">
            {initials(user.firstName, user.lastName)}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-sm font-bold">
              {user.firstName} {user.lastName}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">{t(user.role)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Layout() {
  const { t, lang, setLang } = useI18n();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const logout = useStore((s) => s.logout);
  const reset = useStore((s) => s.reset);
  const [drawer, setDrawer] = useState(false);
  const titleKey = titleKeyFor(location.pathname);

  return (
    <div className="flex h-screen overflow-hidden bg-paper text-ink dark:bg-surface-950 dark:text-slate-100">
      {/* desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-s border-black/5 bg-white/70 p-3 backdrop-blur lg:block dark:border-white/10 dark:bg-surface-900/60">
        <SidebarContent />
      </aside>

      {/* mobile drawer */}
      <AnimatePresence>
        {drawer && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/40 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawer(false)}
            />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 end-0 z-50 w-72 bg-white p-3 shadow-lift lg:hidden dark:bg-surface-900"
            >
              <button className="btn-ghost mb-2 !p-2" onClick={() => setDrawer(false)}>
                <X size={18} />
              </button>
              <SidebarContent onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-black/5 bg-white/70 px-4 py-3 backdrop-blur dark:border-white/10 dark:bg-surface-900/60">
          <button className="btn-ghost !p-2 lg:hidden" onClick={() => setDrawer(true)}>
            <Menu size={18} />
          </button>
          <h1 className="text-lg font-black tracking-tight">{t(titleKey)}</h1>
          <div className="ms-auto flex items-center gap-1.5">
            <div className="flex overflow-hidden rounded-xl bg-black/[.04] p-0.5 text-xs font-bold dark:bg-white/[.06]">
              {(["he", "en"] as const).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={cx(
                    "rounded-lg px-2.5 py-1.5 transition",
                    lang === l ? "bg-white text-brand shadow-sm dark:bg-surface-950" : "text-slate-500"
                  )}
                >
                  {l === "he" ? "עב" : "EN"}
                </button>
              ))}
            </div>
            <button className="btn-ghost !p-2.5" onClick={toggle} title={theme === "dark" ? t("lightMode") : t("darkMode")}>
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className="btn-ghost !p-2.5"
              title="אתחול נתוני הדגמה"
              onClick={() => {
                reset();
                toast("הנתונים אותחלו לברירת המחדל", "blue");
              }}
            >
              <RefreshCw size={18} />
            </button>
            <button
              className="btn-ghost !p-2.5"
              title={t("logout")}
              onClick={() => {
                logout();
                navigate("/login");
              }}
            >
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="mx-auto w-full max-w-[1400px] p-4 sm:p-6"
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
