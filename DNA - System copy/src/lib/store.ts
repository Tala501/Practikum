import { create } from "zustand";
import { persist } from "zustand/middleware";
import { buildSeed, recompute } from "./seed";
import type { Customer, Database, Employee, EmployeeRole } from "./types";
import type { ChangeSet, Ctx, Flow, TraceStep } from "@/domain/runtime";

const todayStr = () => new Date().toISOString().slice(0, 10);

export interface NewCustomerInput {
  firstName: string;
  lastName?: string;
  phone?: string;
  email?: string;
  address?: string;
  type?: Customer["type"];
  discountPercent?: number;
  notes?: string;
}

export interface NewEmployeeInput {
  firstName: string;
  lastName?: string;
  role: EmployeeRole;
  username: string;
  password: string;
  phone?: string;
  email?: string;
}

const EMPTY_CHANGE: ChangeSet = {
  storeSales: [],
  storeSaleItems: [],
  handymanJobs: [],
  jobItems: [],
  stockHistory: [],
};

interface AppState {
  db: Database;
  seededOn: string;
  currentUser: Employee | null;

  // last executed Sequence flow — feeds the live mapping + DB-proof screens
  trace: TraceStep[];
  lastFlow: Flow | null;
  lastChanged: ChangeSet;

  login: (username: string, password: string) => Employee | null;
  logout: () => void;

  /** Commit a finished flow transaction: recompute the ledger, then persist the
   *  mutated draft DB together with its Sequence trace and changed-row ids. */
  applyFlow: (ctx: Ctx) => void;

  /** Show the messages a (read-only) step fired, without persisting the DB —
   *  used for FR13's "open job" step, which reads but does not write. */
  setTrace: (trace: TraceStep[], flow: Flow) => void;

  /** Direct, persisted edit of the database for actions that are NOT one of the
   *  three graded Sequence flows (cancel/edit a job, add a casual job, add a
   *  customer). Clones the db, applies the mutator, recomputes the stock ledger. */
  commit: (mutator: (db: Database) => void) => void;

  /** Create and persist a new loyal customer; returns the created row. */
  addCustomer: (data: NewCustomerInput) => Customer;

  /** Req 1 — add a new system user (employee with login + role). */
  addEmployee: (data: NewEmployeeInput) => Employee;
  /** Req 1 — remove a user from the system. */
  deleteEmployee: (id: number) => void;

  reset: () => void;
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      db: buildSeed(),
      seededOn: todayStr(),
      currentUser: null,
      trace: [],
      lastFlow: null,
      lastChanged: EMPTY_CHANGE,

      login: (username, password) => {
        const emp =
          get().db.employees.find(
            (e) => e.username === username.trim() && e.password === password && e.isWorking
          ) ?? null;
        if (emp) set({ currentUser: emp });
        return emp;
      },
      logout: () => set({ currentUser: null }),

      applyFlow: (ctx) => {
        recompute(ctx.db.products, ctx.db.stockHistory);
        set({ db: ctx.db, trace: ctx.trace, lastFlow: ctx.flow, lastChanged: ctx.changed });
      },

      setTrace: (trace, flow) => set({ trace, lastFlow: flow }),

      commit: (mutator) =>
        set((s) => {
          const db = structuredClone(s.db);
          mutator(db);
          recompute(db.products, db.stockHistory);
          return { db };
        }),

      addCustomer: (data) => {
        const created: Customer = {
          customerID: 0,
          firstName: data.firstName.trim(),
          lastName: (data.lastName ?? "").trim(),
          phone: (data.phone ?? "").trim(),
          email: (data.email ?? "").trim(),
          address: (data.address ?? "").trim(),
          type: data.type ?? "private",
          discountPercent: data.discountPercent ?? 0,
          joinDate: todayStr(),
          notes: data.notes ?? "",
        };
        set((s) => {
          const db = structuredClone(s.db);
          created.customerID = db.customers.reduce((m, c) => Math.max(m, c.customerID), 0) + 1;
          db.customers.push({ ...created });
          return { db };
        });
        return created;
      },

      addEmployee: (data) => {
        const created: Employee = {
          employeeID: 0,
          firstName: data.firstName.trim(),
          lastName: (data.lastName ?? "").trim(),
          phone: (data.phone ?? "").trim(),
          email: (data.email ?? "").trim(),
          role: data.role,
          username: data.username.trim(),
          password: data.password,
          isWorking: true,
          startDate: todayStr(),
        };
        set((s) => {
          const db = structuredClone(s.db);
          created.employeeID = db.employees.reduce((m, e) => Math.max(m, e.employeeID), 0) + 1;
          db.employees.push({ ...created });
          return { db };
        });
        return created;
      },

      deleteEmployee: (id) =>
        set((s) => {
          const db = structuredClone(s.db);
          db.employees = db.employees.filter((e) => e.employeeID !== id);
          return { db };
        }),

      reset: () =>
        set({ db: buildSeed(), seededOn: todayStr(), trace: [], lastFlow: null, lastChanged: EMPTY_CHANGE }),
    }),
    {
      name: "tambour.studio.db",
      version: 3,
      // anything older than the domain-layer rewrite is discarded (starts fresh)
      migrate: (persisted, version) => (version < 3 ? (undefined as never) : (persisted as never)),
      partialize: (s) => ({ db: s.db, seededOn: s.seededOn, currentUser: s.currentUser }),
    }
  )
);

/** Keep the demo's "today" fresh: if data was seeded on a previous day, reseed. */
export function ensureFreshSeed() {
  if (useStore.getState().seededOn !== todayStr()) useStore.getState().reset();
}
