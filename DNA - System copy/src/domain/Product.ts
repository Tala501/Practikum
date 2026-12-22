/**
 * Product — module 2 of the Class Diagram. Wraps one product row from the
 * database and exposes the stock behaviour. `getProduct` is the receiver of
 * Sequence message 2.1 (FR6 and FR13); `reduceStock` is the FR7 / FR13
 * behind-the-scenes deduction, appending to the StockHistory ledger.
 */
import type { Product as ProductRow, StockMovement } from "@/lib/types";
import { type Ctx, nextId, now } from "./runtime";

export class Product {
  constructor(private ctx: Ctx, public row: ProductRow) {}

  /** Sequence FR6 2.1 / FR13 2.1 — look a product up by barcode or id. */
  // @seq fr6:2.1 fr13:2.1
  static getProduct(ctx: Ctx, code: string | number): Product | null {
    const row = ctx.db.products.find(
      (p) => p.itemCode === String(code) || p.productID === Number(code)
    );
    return row ? new Product(ctx, row) : null;
  }

  /** Class diagram: reduceStock(qty, by: Employee). FR7 / FR13 — append an OUT
   *  movement to the append-only StockHistory ledger (the single source of
   *  truth for quantityInStore). */
  // @seq fr6:4.2 fr13:3.1
  reduceStock(qty: number, by: number, notes: string) {
    const mv: StockMovement = {
      historyID: nextId(this.ctx.db.stockHistory, "historyID"),
      productID: this.row.productID,
      employeeID: by,
      actionType: "Out",
      quantity: qty,
      date: now(),
      notes,
    };
    this.ctx.db.stockHistory.push(mv);
    this.ctx.changed.stockHistory.push(mv.historyID);
  }

  /** Class diagram: isLowStock(). */
  isLowStock(): boolean {
    return this.row.quantityInStore <= this.row.minQuantity;
  }

  get productID() {
    return this.row.productID;
  }
  get name() {
    return this.row.name;
  }
  get price() {
    return this.row.price;
  }
  get quantityInStore() {
    return this.row.quantityInStore;
  }
}
