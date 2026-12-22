/**
 * System — the «System» class (DIAGRAM_COMPLIANCE C6). It is the transactional
 * persistence layer that receives saveSale (FR6 4.2) and saveJob (FR12 2.3 /
 * FR13 3.1), and it drives the behind-the-scenes stock deduction (FR7 / FR13).
 */
import { type Ctx } from "./runtime";
import { Product } from "./Product";
import type { StoreSale } from "./StoreSale";
import type { HandymanJob } from "./HandymanJob";

export class System {
  constructor(private ctx: Ctx) {}

  /** FR6 4.2 — persist the sale and deduct every sold line from stock (FR7). */
  // @seq fr6:4.2
  saveSale(sale: StoreSale) {
    const row = sale.toRow();
    this.ctx.db.storeSales.push(row);
    this.ctx.changed.storeSales.push(row.saleID);
    row.items.forEach((it) => this.ctx.changed.storeSaleItems.push(it.lineID));
    // FR7 — automatic stock deduction at sale close, behind the scenes
    for (const it of row.items) {
      Product.getProduct(this.ctx, it.productID)?.reduceStock(it.quantity, row.employeeID, `מכירה #${row.saleID}`);
    }
  }

  /** FR12 2.3 — persist a scheduled job. FR13 3.1 — on finish, also deduct the
   *  materials used from stock (per the submitted state diagram). */
  // @seq fr12:2.3 fr13:3.1
  saveJob(job: HandymanJob, opts: { deductMaterials?: boolean } = {}) {
    if (opts.deductMaterials) job.markFinished();
    const row = job.toRow();
    const idx = this.ctx.db.handymanJobs.findIndex((j) => j.jobID === row.jobID);
    if (idx >= 0) this.ctx.db.handymanJobs[idx] = row;
    else this.ctx.db.handymanJobs.push(row);
    this.ctx.changed.handymanJobs.push(row.jobID);
    row.items.forEach((it) => this.ctx.changed.jobItems.push(it.jobItemID));
    if (opts.deductMaterials) {
      for (const it of row.items) {
        Product.getProduct(this.ctx, it.productID)?.reduceStock(it.quantity, row.workerID, `עבודה #${row.jobID}`);
      }
    }
  }
}
