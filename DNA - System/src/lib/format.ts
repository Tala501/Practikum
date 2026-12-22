import {
  format,
  formatDistanceToNowStrict,
  isToday,
  isTomorrow,
  parseISO,
} from "date-fns";
import { he } from "date-fns/locale";

/** ₪ currency, Israeli grouping. */
export function shekel(n: number, withDecimals = true): string {
  return new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    minimumFractionDigits: withDecimals ? 2 : 0,
    maximumFractionDigits: withDecimals ? 2 : 0,
  }).format(n || 0);
}

export function num(n: number): string {
  return new Intl.NumberFormat("he-IL").format(n || 0);
}

/** Israeli VAT (מע״מ). Shelf prices in the system are VAT-inclusive. */
export const VAT_RATE = 0.18;

/** Break a VAT-inclusive (gross) amount into net + VAT components. */
export function vatBreakdown(gross: number, rate = VAT_RATE) {
  const g = gross || 0;
  const net = g / (1 + rate);
  return {
    gross: Math.round(g * 100) / 100,
    net: Math.round(net * 100) / 100,
    vat: Math.round((g - net) * 100) / 100,
    rate,
  };
}

export function pct(n: number): string {
  return `${(n || 0).toFixed(0)}%`;
}

/** Parse the app's 'YYYY-MM-DD HH:MM[:SS]' or ISO strings safely. */
export function toDate(s: string | null | undefined): Date {
  if (!s) return new Date(NaN);
  const norm = s.includes("T") ? s : s.replace(" ", "T");
  const d = parseISO(norm);
  return isNaN(d.getTime()) ? new Date(s) : d;
}

export function fmtDate(s: string, pattern = "d בMMM yyyy"): string {
  const d = toDate(s);
  return isNaN(d.getTime()) ? s : format(d, pattern, { locale: he });
}

export function fmtTime(s: string): string {
  const d = toDate(s);
  return isNaN(d.getTime()) ? s : format(d, "HH:mm");
}

export function fmtDateTime(s: string): string {
  const d = toDate(s);
  return isNaN(d.getTime()) ? s : format(d, "d בMMM, HH:mm", { locale: he });
}

export function relativeDay(s: string): string {
  const d = toDate(s);
  if (isNaN(d.getTime())) return s;
  if (isToday(d)) return "היום";
  if (isTomorrow(d)) return "מחר";
  return format(d, "EEEE, d בMMM", { locale: he });
}

export function timeAgo(s: string): string {
  const d = toDate(s);
  if (isNaN(d.getTime())) return s;
  return formatDistanceToNowStrict(d, { locale: he, addSuffix: true });
}

export function initials(first: string, last = ""): string {
  return `${first?.[0] ?? ""}${last?.[0] ?? ""}`.trim() || "?";
}
