/**
 * Domain runtime — the small shared infrastructure that lets the three flows
 * run as real, identically-named class methods over a working copy of the
 * database, while recording every Sequence-Diagram message in order.
 *
 * This is what powers the course §8.1 live mapping (25%): each `step(...)` below
 * is one message in the diagram, and the boundary controllers call them in the
 * exact order the diagram draws them.
 */
import type { Database } from "@/lib/types";

export type Flow = "fr6" | "fr12" | "fr13";

/** One executed Sequence-Diagram message. */
export interface TraceStep {
  flow: Flow;
  seq: string; // "2.3"
  object: string; // receiver class, e.g. "StoreSale"
  method: string; // "addItem"
  label: string; // "addItem(product, qty)"
  file: string; // source file the method lives in
  at: number;
}

/** Row ids each flow touched — the DB-proof page highlights exactly these. */
export interface ChangeSet {
  storeSales: number[];
  storeSaleItems: number[];
  handymanJobs: number[];
  jobItems: number[];
  stockHistory: number[];
}

/** The transaction context shared by every entity during one flow. */
export interface Ctx {
  db: Database;
  flow: Flow;
  trace: TraceStep[];
  changed: ChangeSet;
}

export function makeCtx(db: Database, flow: Flow): Ctx {
  return {
    db,
    flow,
    trace: [],
    changed: { storeSales: [], storeSaleItems: [], handymanJobs: [], jobItems: [], stockHistory: [] },
  };
}

/** Record that a Sequence message fired — same order as the diagram. */
export function step(
  ctx: Ctx,
  seq: string,
  object: string,
  method: string,
  label: string,
  file: string
) {
  ctx.trace.push({ flow: ctx.flow, seq, object, method, label, file, at: Date.now() });
}

const p2 = (n: number) => String(n).padStart(2, "0");

/** 'YYYY-MM-DD HH:MM:SS' — the second-precision stamp the course §8 demands. */
export function now(): string {
  const d = new Date();
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(
    d.getMinutes()
  )}:${p2(d.getSeconds())}`;
}

export const r2 = (n: number) => Math.round(n * 100) / 100;

export function nextId<T>(arr: T[], key: keyof T): number {
  return arr.reduce((m, x) => Math.max(m, (x[key] as unknown as number) || 0), 0) + 1;
}

export function receiptNo(prefix: string, n: number): string {
  const d = new Date();
  return `${prefix}-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${String(n).padStart(4, "0")}`;
}
