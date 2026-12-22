/**
 * Boundary controllers — the GUI lifelines from the Sequence Diagrams
 * (DIAGRAM_COMPLIANCE C7): `CashRegister` (FR6), `Scheduler` (FR12) and
 * `FieldApp` (FR13). Each method body is a line-by-line transcript of the
 * diagram: it `step(...)`s the message and then invokes the receiver. Reading
 * top to bottom IS reading the diagram top to bottom — that is the §8.1 demo.
 */
import type { PaymentDetails, PaymentMethod } from "@/lib/types";
import { type Ctx, nextId, step } from "./runtime";
import { Product } from "./Product";
import { StoreSale } from "./StoreSale";
import { HandymanJob, type JobInit } from "./HandymanJob";
import { System } from "./System";
import { Handyman } from "./actors";
import type { OutboundEmail } from "@/lib/types";

const FILE = "boundary.ts";

/* ─────────────────────────  FR6 — Sale & Payment  ───────────────────────── */
export class CashRegister {
  sale!: StoreSale;
  private system: System;
  constructor(private ctx: Ctx, private employeeID: number) {
    this.system = new System(ctx);
  }

  /** FR6 1 — open a new sale («create» StoreSale). */
  openNewSale(customerID: number | null, discount = 0, customerInfo?: { name: string; phone?: string } | null) {
    step(this.ctx, "1", "CashRegister", "openNewSale", "open new sale «create» StoreSale", FILE);
    this.sale = new StoreSale(
      this.ctx,
      nextId(this.ctx.db.storeSales, "saleID"),
      this.employeeID,
      customerID,
      discount,
      customerInfo
    );
  }

  /** FR6 2 → 2.1 getProduct → 2.2 product. */
  scanProduct(code: string | number): Product | null {
    step(this.ctx, "2", "CashRegister", "scanProduct", "scan product", FILE);
    step(this.ctx, "2.1", "Product", "getProduct", "getProduct(code)", "Product.ts");
    const product = Product.getProduct(this.ctx, code);
    step(this.ctx, "2.2", "Product", "getProduct", "product", "Product.ts");
    return product;
  }

  /** FR6 2.3 addItem → 2.4 showSubtotal. */
  addItem(product: Product, qty: number) {
    step(this.ctx, "2.3", "StoreSale", "addItem", "addItem(product, qty)", "StoreSale.ts");
    this.sale.addItem(product, qty);
    step(this.ctx, "2.4", "CashRegister", "showSubtotal", "showSubtotal()", FILE);
    this.showSubtotal();
  }

  /** FR6 opt — 3 remove product → 3.1 deleteItem → 3.2 showSubtotal. */
  removeItem(product: Product, qty: number) {
    step(this.ctx, "3", "CashRegister", "removeItem", "remove product", FILE);
    step(this.ctx, "3.1", "StoreSale", "deleteItem", "deleteItem(product, qty)", "StoreSale.ts");
    this.sale.deleteItem(product, qty);
    step(this.ctx, "3.2", "CashRegister", "showSubtotal", "showSubtotal()", FILE);
    this.showSubtotal();
  }

  /** FR6 4 → 4.1 processPayment → 4.2 saveSale (FR7) → 4.3 showReceipt. */
  pay(method: PaymentMethod, details?: PaymentDetails) {
    step(this.ctx, "4", "CashRegister", "pay", "pay", FILE);
    step(this.ctx, "4.1", "StoreSale", "processPayment", "processPayment(method)", "StoreSale.ts");
    this.sale.processPayment(method, details);
    step(this.ctx, "4.2", "System", "saveSale", "saveSale() · reduceStock() (FR7)", "System.ts");
    this.system.saveSale(this.sale);
    step(this.ctx, "4.3", "CashRegister", "showReceipt", "showReceipt()", FILE);
    return this.showReceipt();
  }

  // GUI render messages
  showSubtotal(): number {
    return this.sale.calculateTotal();
  }
  showReceipt() {
    return this.sale.toRow();
  }
}

/* ──────────────────────  FR12 — Schedule Field Job  ─────────────────────── */
export class Scheduler {
  job!: HandymanJob;
  hasConflict = false;
  private system: System;
  constructor(private ctx: Ctx) {
    this.system = new System(ctx);
  }

  /** FR12 1 «create» → 1.2 checkConflict → 1.3 hasConflict:boolean. */
  enterJobDetails(input: Omit<JobInit, "jobID">): boolean {
    step(this.ctx, "1", "Scheduler", "enterJobDetails", "enter job details «create» HandymanJob", FILE);
    this.job = new HandymanJob(this.ctx, { jobID: nextId(this.ctx.db.handymanJobs, "jobID"), ...input });
    step(this.ctx, "1.2", "HandymanJob", "checkConflict", "checkConflict()", "HandymanJob.ts");
    this.hasConflict = this.job.checkConflict();
    step(this.ctx, "1.3", "HandymanJob", "checkConflict", "hasConflict : boolean", "HandymanJob.ts");
    return this.hasConflict;
  }

  /** FR12 2 → alt[no conflict] 2.1 schedule → 2.2 notifyAssignment → 2.3 saveJob
   *  → 2.4 showSuccess · [conflict] 3 showError. */
  confirm(): { ok: boolean; email?: OutboundEmail } {
    step(this.ctx, "2", "Scheduler", "confirm", "confirm", FILE);
    if (this.hasConflict) {
      step(this.ctx, "3", "Scheduler", "showError", "showError()", FILE);
      this.showError();
      return { ok: false };
    }
    step(this.ctx, "2.1", "HandymanJob", "schedule", "schedule()", "HandymanJob.ts");
    this.job.schedule();
    step(this.ctx, "2.2", "Handyman", "notifyAssignment", "notifyAssignment(job)", "actors.ts");
    const email = new Handyman(this.ctx, this.job.workerID).notifyAssignment(this.job);
    step(this.ctx, "2.3", "System", "saveJob", "saveJob()", "System.ts");
    this.system.saveJob(this.job);
    step(this.ctx, "2.4", "Scheduler", "showSuccess", "showSuccess()", FILE);
    this.showSuccess();
    return { ok: true, email };
  }

  // GUI render messages
  showSuccess() {
    return this.job.toRow();
  }
  showError(): string {
    return "קיימת התנגשות בלוח הזמנים של העובד";
  }
}

/* ─────────────────────  FR13 — Record Materials Used  ───────────────────── */
export class FieldApp {
  job: HandymanJob | null = null;
  private system: System;
  constructor(private ctx: Ctx) {
    this.system = new System(ctx);
  }

  /** FR13 1 → 1.1 getJob → 1.2 job details → 1.3 showJob. */
  openJob(jobID: number): HandymanJob | null {
    step(this.ctx, "1", "FieldApp", "openJob", "open job (jobID)", FILE);
    step(this.ctx, "1.1", "HandymanJob", "getJob", "getJob(jobID)", "HandymanJob.ts");
    this.job = HandymanJob.getJob(this.ctx, jobID);
    step(this.ctx, "1.2", "HandymanJob", "getJob", "job details", "HandymanJob.ts");
    step(this.ctx, "1.3", "FieldApp", "showJob", "showJob()", FILE);
    this.showJob();
    return this.job;
  }

  /** FR13 loop — 2 add Material → 2.1 getProduct → 2.2 product → 2.3 addMaterial
   *  («create» JobItem) → 2.4 showUpdate. */
  addMaterialInput(code: string | number, qty: number): boolean {
    if (!this.job) return false;
    step(this.ctx, "2", "FieldApp", "addMaterialInput", "add Material", FILE);
    step(this.ctx, "2.1", "Product", "getProduct", "getProduct(code)", "Product.ts");
    const product = Product.getProduct(this.ctx, code);
    step(this.ctx, "2.2", "Product", "getProduct", "product", "Product.ts");
    if (!product) return false;
    step(this.ctx, "2.3", "HandymanJob", "addMaterial", "addMaterial(product, qty) «create» JobItem", "HandymanJob.ts");
    this.job.addMaterial(product, qty);
    step(this.ctx, "2.4", "FieldApp", "showUpdate", "showUpdate()", FILE);
    this.showUpdate();
    return true;
  }

  /** FR13 3 → 3.1 saveJob (deduct materials) → 3.2 showConfirmation. */
  finish(): boolean {
    if (!this.job) return false;
    step(this.ctx, "3", "FieldApp", "finish", "finish", FILE);
    step(this.ctx, "3.1", "System", "saveJob", "saveJob() · reduceStock()", "System.ts");
    this.system.saveJob(this.job, { deductMaterials: true });
    step(this.ctx, "3.2", "FieldApp", "showConfirmation", "showConfirmation()", FILE);
    this.showConfirmation();
    return true;
  }

  // GUI render messages
  showJob() {
    return this.job?.toRow();
  }
  showUpdate(): number {
    return this.job?.materialsPrice ?? 0;
  }
  showConfirmation() {
    return this.job?.toRow();
  }
}
