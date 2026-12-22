/**
 * HandymanJob + JobItem — module 4 of the Class Diagram. HandymanJob is the
 * aggregate root of a field job. It receives checkConflict (FR12 1.2) /
 * schedule (FR12 2.1) and getJob (FR13 1.1) / addMaterial (FR13 2.3).
 *
 * Per DIAGRAM_COMPLIANCE: the method is `checkConflict` (the Sequence name),
 * `addMaterial` lives on the job (not on JobItem), and `getJob` is static —
 * the job already exists from the scheduling step, so FR13 loads it.
 */
import type { HandymanJob as HandymanJobRow, JobItem as JobItemRow } from "@/lib/types";
import { type Ctx, nextId, now, r2, receiptNo } from "./runtime";
import { Product } from "./Product";

/** One material line used on a field job. */
export class JobItem {
  constructor(
    public jobItemID: number,
    public productID: number,
    public name: string,
    public price: number,
    public quantity: number
  ) {}

  static fromProduct(jobItemID: number, product: Product, quantity: number) {
    return new JobItem(jobItemID, product.productID, product.name, product.price, quantity);
  }
  static fromRow(row: JobItemRow) {
    return new JobItem(row.jobItemID, row.productID, row.name, row.price, row.quantity);
  }

  /** Class diagram: calculateLineTotal(). */
  calculateLineTotal(): number {
    return r2(this.quantity * this.price);
  }

  toRow(): JobItemRow {
    return {
      jobItemID: this.jobItemID,
      productID: this.productID,
      name: this.name,
      quantity: this.quantity,
      price: this.price,
      total: this.calculateLineTotal(),
    };
  }
}

export interface JobInit {
  jobID: number;
  customerID: number;
  jobTypeID: number;
  jobTypeName?: string;
  workerID: number;
  jobDate: string;
  address?: string;
  description?: string;
  workPrice?: number;
}

export class HandymanJob {
  jobID: number;
  customerID: number;
  jobTypeID: number;
  jobTypeName?: string;
  workerID: number;
  jobDate: string;
  updatedAt?: string;
  address: string;
  description: string;
  status: HandymanJobRow["status"];
  workPrice: number;
  paymentMethod: HandymanJobRow["paymentMethod"];
  isPaid: boolean;
  receiptNumber: string | null;
  notes: string;
  items: JobItem[] = [];

  constructor(private ctx: Ctx, init: JobInit & Partial<HandymanJobRow>) {
    this.jobID = init.jobID;
    this.customerID = init.customerID;
    this.jobTypeID = init.jobTypeID;
    this.jobTypeName = init.jobTypeName;
    this.workerID = init.workerID;
    this.jobDate = init.jobDate;
    this.updatedAt = init.updatedAt;
    this.address = init.address ?? "";
    this.description = init.description ?? "";
    this.status = init.status ?? "SCHEDULED";
    this.workPrice = init.workPrice ?? 0;
    this.paymentMethod = init.paymentMethod ?? null;
    this.isPaid = init.isPaid ?? false;
    this.receiptNumber = init.receiptNumber ?? null;
    this.notes = init.notes ?? "";
    if (init.items) this.items = init.items.map(JobItem.fromRow);
  }

  /** FR13 1.1 — load an already-scheduled job from the database (static). */
  // @seq fr13:1.1
  static getJob(ctx: Ctx, jobID: number): HandymanJob | null {
    const row = ctx.db.handymanJobs.find((j) => j.jobID === jobID);
    return row ? new HandymanJob(ctx, row) : null;
  }

  /** FR12 1.2 — does this worker already have a job in the same time window? */
  // @seq fr12:1.2
  checkConflict(): boolean {
    const start = new Date(this.jobDate.replace(" ", "T")).getTime();
    const end = start + this.duration() * 60000;
    return this.ctx.db.handymanJobs.some((j) => {
      if (j.jobID === this.jobID) return false;
      if (j.workerID !== this.workerID) return false;
      if (j.status === "COMPLETED" || j.status === "CANCELLED") return false;
      const s = new Date(j.jobDate.replace(" ", "T")).getTime();
      const d = this.ctx.db.jobTypes.find((t) => t.typeID === j.jobTypeID)?.timeInMinutes ?? 60;
      return start < s + d * 60000 && s < end;
    });
  }

  /** Alias kept for the old class-diagram name (DIAGRAM_COMPLIANCE C1). */
  checkScheduleConflict(): boolean {
    return this.checkConflict();
  }

  /** FR12 2.1 — confirm the booking (status → SCHEDULED). Stamp the real-time
   *  clock so the DB proof shows a second-precision update moment. */
  // @seq fr12:2.1
  schedule() {
    this.updateStatus("SCHEDULED");
    this.updatedAt = now();
  }

  /** FR13 2.3 — the job creates its own JobItem («create») and keeps its books. */
  // @seq fr13:2.3
  addMaterial(product: Product, qty: number) {
    const id = nextId([...this.ctx.db.handymanJobs.flatMap((j) => j.items), ...this.items], "jobItemID");
    this.items.push(JobItem.fromProduct(id, product, qty));
    if (this.status === "SCHEDULED") this.status = "IN_PROGRESS";
  }

  /** Free-text material not in the catalogue: priced manually, productID 0 so it
   *  never touches the stock ledger (nothing to reduce). Additive to FR13. */
  addManualMaterial(name: string, price: number, qty: number) {
    const id = nextId([...this.ctx.db.handymanJobs.flatMap((j) => j.items), ...this.items], "jobItemID");
    this.items.push(new JobItem(id, 0, name, r2(price), qty));
    if (this.status === "SCHEDULED") this.status = "IN_PROGRESS";
  }

  /** Class diagram: updateStatus(s). */
  updateStatus(s: HandymanJobRow["status"]) {
    this.status = s;
  }

  /** Mark the job finished and assign a receipt number (FR13 finish). The
   *  completion moment is stamped to the second — the "synced with the clock"
   *  requirement: the saved actions only "take effect" now. */
  markFinished() {
    this.status = "COMPLETED";
    this.receiptNumber = receiptNo("J", this.jobID);
    this.updatedAt = now();
  }

  duration(): number {
    return this.ctx.db.jobTypes.find((t) => t.typeID === this.jobTypeID)?.timeInMinutes ?? 60;
  }
  get materialsPrice(): number {
    return r2(this.items.reduce((a, i) => a + i.calculateLineTotal(), 0));
  }
  /** Class diagram: calculateTotal() = work + materials. */
  calculateTotal(): number {
    return r2(this.workPrice + this.materialsPrice);
  }

  toRow(): HandymanJobRow {
    return {
      jobID: this.jobID,
      customerID: this.customerID,
      jobTypeID: this.jobTypeID,
      jobTypeName: this.jobTypeName,
      workerID: this.workerID,
      jobDate: this.jobDate,
      updatedAt: this.updatedAt,
      address: this.address,
      description: this.description,
      status: this.status,
      workPrice: this.workPrice,
      materialsPrice: this.materialsPrice,
      totalPrice: this.calculateTotal(),
      paymentMethod: this.paymentMethod,
      isPaid: this.isPaid,
      receiptNumber: this.receiptNumber,
      notes: this.notes,
      items: this.items.map((i) => i.toRow()),
    };
  }
}
