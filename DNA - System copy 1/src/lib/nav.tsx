import { Boxes, CalendarRange, Database, Home, ScanLine, Share2, Smartphone, UserCog, Workflow } from "lucide-react";
import type { ReactNode } from "react";
import type { EmployeeRole } from "./types";

export interface NavItem {
  to: string;
  key: string;
  icon: ReactNode;
}

/** The clean management interface — the only thing day-to-day users see. */
export const NAV: NavItem[] = [
  { to: "/", key: "nav_home", icon: <Home size={18} /> },
  { to: "/sale", key: "nav_sale", icon: <ScanLine size={18} /> },
  { to: "/inventory", key: "nav_inventory", icon: <Boxes size={18} /> },
  { to: "/scheduler", key: "nav_scheduler", icon: <CalendarRange size={18} /> },
  { to: "/field", key: "nav_field", icon: <Smartphone size={18} /> },
  { to: "/users", key: "nav_users", icon: <UserCog size={18} /> },
];

/** Academic / developer artifacts (ERD, class & sequence diagrams, live mapping,
 *  DB proof). Kept in the code but reachable only through the discreet
 *  "presentation mode" page — never shown in the management UI. */
export const PRESENT_ITEMS: NavItem[] = [
  { to: "/mapping", key: "nav_mapping", icon: <Workflow size={18} /> },
  { to: "/database", key: "nav_database", icon: <Database size={18} /> },
  { to: "/diagrams", key: "nav_diagrams", icon: <Share2 size={18} /> },
];

const PRESENT_PATHS = ["/presentation", ...PRESENT_ITEMS.map((n) => n.to)];

// the clean flows are gated per actor; the presentation pages are open to all
const ROLE_ACCESS: Record<EmployeeRole, string[] | "*"> = {
  manager: "*",
  cashier: ["/", "/sale", "/inventory", ...PRESENT_PATHS],
  handyman: ["/", "/field", "/scheduler", ...PRESENT_PATHS],
};

export const canAccess = (role: EmployeeRole, to: string) =>
  ROLE_ACCESS[role] === "*" || (ROLE_ACCESS[role] as string[]).includes(to);

export const homeFor = (_role: EmployeeRole) => "/";

export const titleKeyFor = (path: string) => {
  if (path === "/presentation") return "nav_presentation";
  return [...NAV, ...PRESENT_ITEMS].find((n) => n.to === path)?.key ?? "nav_home";
};
