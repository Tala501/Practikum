import { motion } from "framer-motion";
import { ShieldCheck, Trash2, UserCog, UserPlus, Users as UsersIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { Card, Empty, Modal, Pill, SectionTitle, Stat, toast } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { Employee, EmployeeRole } from "@/lib/types";

const ROLE_LABEL: Record<EmployeeRole, string> = { manager: "מנהל", cashier: "קופאי", handyman: "איש שטח" };
const ROLE_TONE: Record<EmployeeRole, "brand" | "blue" | "green"> = { manager: "brand", cashier: "blue", handyman: "green" };
const ROLES: EmployeeRole[] = ["manager", "cashier", "handyman"];
const USERNAME_RE = /^[a-zA-Z0-9._-]{3,}$/;

/**
 * ניהול משתמשים (דרישה 1) — מסך למנהלת בלבד: הוספת משתמש חדש למערכת
 * (עם תפקיד ופרטי התחברות) ומחיקת משתמש קיים.
 */
export function Users() {
  const db = useStore((s) => s.db);
  const me = useStore((s) => s.currentUser)!;
  const addEmployee = useStore((s) => s.addEmployee);
  const deleteEmployee = useStore((s) => s.deleteEmployee);

  const employees = db.employees;
  const managers = employees.filter((e) => e.role === "manager");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [role, setRole] = useState<EmployeeRole>("cashier");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [toDelete, setToDelete] = useState<Employee | null>(null);

  const usernameTaken = useMemo(
    () => employees.some((e) => e.username.toLowerCase() === username.trim().toLowerCase()),
    [employees, username]
  );

  const errors: Record<string, string> = {};
  if (firstName.trim().length < 2) errors.firstName = "יש להזין שם פרטי";
  if (!USERNAME_RE.test(username.trim())) errors.username = "שם משתמש: 3+ תווים באנגלית/ספרות";
  else if (usernameTaken) errors.username = "שם המשתמש כבר קיים במערכת";
  if (password.length < 4) errors.password = "סיסמה: לפחות 4 תווים";
  const valid = Object.keys(errors).length === 0;

  const fieldErr = (key: string, raw: string) =>
    errors[key] && raw.trim().length > 0 ? <p className="mt-1 text-[11px] font-bold text-danger">{errors[key]}</p> : null;

  const submit = () => {
    if (!valid) return toast("יש להשלים את פרטי המשתמש כנדרש", "red");
    const created = addEmployee({
      firstName,
      lastName,
      role,
      username: username.trim(),
      password,
      phone,
      email,
    });
    toast(`המשתמש ${created.firstName} ${created.lastName} נוסף בהצלחה ✓`, "green");
    setFirstName("");
    setLastName("");
    setRole("cashier");
    setUsername("");
    setPassword("");
    setPhone("");
    setEmail("");
  };

  // guard rails: never delete yourself or the last remaining manager
  const blockReason = (e: Employee): string | null => {
    if (e.employeeID === me.employeeID) return "לא ניתן למחוק את המשתמש שאיתו מחוברים";
    if (e.role === "manager" && managers.length <= 1) return "חייב להישאר לפחות מנהל אחד במערכת";
    return null;
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    deleteEmployee(toDelete.employeeID);
    toast(`המשתמש ${toDelete.firstName} ${toDelete.lastName} נמחק`, "amber");
    setToDelete(null);
  };

  return (
    <div className="space-y-5">
      {/* header */}
      <div className="flex flex-wrap items-center gap-2">
        <UserCog size={20} className="text-brand" />
        <div>
          <h2 className="text-lg font-black leading-tight">ניהול משתמשים</h2>
          <p className="text-xs text-slate-500">הוספה ומחיקה של משתמשי המערכת והרשאות הגישה שלהם.</p>
        </div>
        <Pill tone="brand" className="ms-auto">
          {employees.length} משתמשים
        </Pill>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="סך משתמשים" value={employees.length} icon={<UsersIcon size={16} />} tone="brand" />
        <Stat label="מנהלים" value={managers.length} icon={<ShieldCheck size={16} />} tone="brand" delay={0.03} />
        <Stat label="קופאים" value={employees.filter((e) => e.role === "cashier").length} icon={<UsersIcon size={16} />} tone="blue" delay={0.06} />
        <Stat label="אנשי שטח" value={employees.filter((e) => e.role === "handyman").length} icon={<UsersIcon size={16} />} tone="green" delay={0.09} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[360px_1fr]">
        {/* add user */}
        <Card>
          <SectionTitle icon={<UserPlus size={18} />} title="הוספת משתמש חדש" sub="המשתמש יוכל להתחבר מיד עם הפרטים הבאים" />
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <FieldL label="שם פרטי">
                <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                {fieldErr("firstName", firstName)}
              </FieldL>
              <FieldL label="שם משפחה">
                <input className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </FieldL>
            </div>

            <FieldL label="תפקיד">
              <div className="grid grid-cols-3 gap-1.5">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                      role === r ? "border-brand bg-brand/10 text-brand" : "border-black/10 text-slate-500 dark:border-white/10"
                    }`}
                  >
                    {ROLE_LABEL[r]}
                  </button>
                ))}
              </div>
            </FieldL>

            <FieldL label="שם משתמש">
              <input className="input" dir="ltr" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" />
              {fieldErr("username", username)}
            </FieldL>
            <FieldL label="סיסמה">
              <input className="input" dir="ltr" type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••" />
              {fieldErr("password", password)}
            </FieldL>

            <div className="grid grid-cols-2 gap-2">
              <FieldL label="טלפון (לא חובה)">
                <input className="input" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </FieldL>
              <FieldL label="אימייל (לא חובה)">
                <input className="input" dir="ltr" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </FieldL>
            </div>

            <button className="btn-brand w-full !py-2.5" disabled={!valid} onClick={submit}>
              <UserPlus size={17} /> הוספת משתמש
            </button>
          </div>
        </Card>

        {/* users list */}
        <Card pad={false}>
          <div className="p-4 pb-2">
            <SectionTitle icon={<UsersIcon size={18} />} title="משתמשי המערכת" sub="כל המשתמשים הפעילים והרשאותיהם" />
          </div>
          <div className="overflow-auto p-4 pt-1">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wide text-slate-400">
                  <th className="px-2 py-2 text-start font-bold">משתמש</th>
                  <th className="px-2 py-2 text-start font-bold">תפקיד</th>
                  <th className="px-2 py-2 text-start font-bold">שם משתמש</th>
                  <th className="px-2 py-2 text-start font-bold">מתאריך</th>
                  <th className="px-2 py-2 text-end font-bold" />
                </tr>
              </thead>
              <tbody>
                {employees.map((e, i) => {
                  const blocked = blockReason(e);
                  return (
                    <motion.tr
                      key={e.employeeID}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i * 0.02, 0.2) }}
                      className="border-t border-black/5 hover:bg-black/[.02] dark:border-white/10 dark:hover:bg-white/[.03]"
                    >
                      <td className="px-2 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand/10 text-sm font-black text-brand">
                            {e.firstName[0]}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-bold">
                              {e.firstName} {e.lastName}
                              {e.employeeID === me.employeeID && <span className="ms-1.5 text-[10px] font-bold text-brand">(אני)</span>}
                            </div>
                            <div className="truncate text-[11px] text-slate-500">{e.email || e.phone || "—"}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2.5">
                        <Pill tone={ROLE_TONE[e.role]}>{ROLE_LABEL[e.role]}</Pill>
                      </td>
                      <td className="px-2 py-2.5 font-mono text-[12px] text-slate-500" dir="ltr">
                        {e.username}
                      </td>
                      <td className="px-2 py-2.5 text-slate-500">{fmtDate(e.startDate)}</td>
                      <td className="px-2 py-2.5 text-end">
                        <button
                          className="btn-ghost !p-2 !text-danger disabled:opacity-30"
                          disabled={!!blocked}
                          title={blocked ?? "מחיקת משתמש"}
                          onClick={() => setToDelete(e)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
            {!employees.length && <Empty icon={<UsersIcon size={30} />} title="אין משתמשים" />}
          </div>
        </Card>
      </div>

      {/* delete confirmation */}
      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="מחיקת משתמש"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setToDelete(null)}>
              ביטול
            </button>
            <button className="btn-brand !bg-danger" onClick={confirmDelete}>
              <Trash2 size={16} /> מחיקה לצמיתות
            </button>
          </>
        }
      >
        {toDelete && (
          <p className="text-sm leading-relaxed">
            למחוק את המשתמש <b>{toDelete.firstName} {toDelete.lastName}</b> ({ROLE_LABEL[toDelete.role]})? המשתמש לא יוכל
            עוד להתחבר למערכת. פעולה זו אינה הפיכה.
          </p>
        )}
      </Modal>
    </div>
  );
}

function FieldL({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-bold text-slate-500 dark:text-slate-400">{label}</span>
      {children}
    </label>
  );
}
