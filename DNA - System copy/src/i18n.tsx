import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Lang = "he" | "en";

type Dict = Record<string, { he: string; en: string }>;

const STR: Dict = {
  appName: { he: "טמבור DNA", en: "Tambour DNA" },
  appTag: { he: "חומרי בניין + שירותי הנדימן", en: "Building materials + handyman" },
  // roles
  manager: { he: "מנהל", en: "Manager" },
  cashier: { he: "קופאי", en: "Cashier" },
  handyman: { he: "איש שטח", en: "Handyman" },
  // nav
  nav_home: { he: "בית", en: "Home" },
  nav_sale: { he: "קופה", en: "Cash Register" },
  nav_inventory: { he: "מלאי בחנות", en: "Inventory" },
  nav_scheduler: { he: "יומן עבודות", en: "Scheduler" },
  nav_field: { he: "אפליקציית שטח", en: "Field App" },
  nav_users: { he: "ניהול משתמשים", en: "Users" },
  nav_mapping: { he: "מיפוי חי", en: "Live Mapping" },
  nav_database: { he: "מסד נתונים", en: "Database" },
  nav_diagrams: { he: "תרשימים", en: "Diagrams" },
  nav_presentation: { he: "מצב הצגה", en: "Presentation" },
  groupManage: { he: "ניהול", en: "Management" },
  groupPresent: { he: "חומרי הגשה (למרצה)", en: "Submission (for grading)" },
  // common
  search: { he: "חיפוש…", en: "Search…" },
  searchProduct: { he: "חיפוש מוצר לפי שם או מק״ט…", en: "Search product by name or code…" },
  add: { he: "הוספה", en: "Add" },
  save: { he: "שמירה", en: "Save" },
  cancel: { he: "ביטול", en: "Cancel" },
  close: { he: "סגירה", en: "Close" },
  edit: { he: "עריכה", en: "Edit" },
  delete: { he: "מחיקה", en: "Delete" },
  confirm: { he: "אישור", en: "Confirm" },
  total: { he: "סה״כ", en: "Total" },
  today: { he: "היום", en: "Today" },
  all: { he: "הכל", en: "All" },
  logout: { he: "התנתקות", en: "Log out" },
  login: { he: "כניסה למערכת", en: "Sign in" },
  darkMode: { he: "מצב כהה", en: "Dark mode" },
  lightMode: { he: "מצב בהיר", en: "Light mode" },
  // stat labels
  revenueToday: { he: "הכנסה היום", en: "Revenue today" },
  revenueMonth: { he: "הכנסה החודש", en: "Revenue this month" },
  salesCount: { he: "מכירות היום", en: "Sales today" },
  avgBasket: { he: "סל ממוצע", en: "Avg. basket" },
  stockValue: { he: "שווי מלאי", en: "Stock value" },
  lowStock: { he: "מתחת לסף מלאי", en: "Below stock threshold" },
  openJobs: { he: "עבודות פתוחות", en: "Open jobs" },
  jobsToday: { he: "עבודות שטח היום", en: "Field jobs today" },
  outOfStock: { he: "אזל מהמלאי", en: "Out of stock" },
};

interface I18nCtx {
  lang: Lang;
  dir: "rtl" | "ltr";
  t: (key: string) => string;
  setLang: (l: Lang) => void;
}

const Ctx = createContext<I18nCtx>({
  lang: "he",
  dir: "rtl",
  t: (k) => k,
  setLang: () => {},
});
const KEY = "tambour.lang";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(
    () => (localStorage.getItem(KEY) as Lang) || "he"
  );
  const dir = lang === "he" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    localStorage.setItem(KEY, lang);
  }, [lang, dir]);

  const t = (key: string) => STR[key]?.[lang] ?? key;
  const setLang = (l: Lang) => setLangState(l);

  return <Ctx.Provider value={{ lang, dir, t, setLang }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
