/**
 * StoreSale + StoreSaleItem — module 3 of the Class Diagram. StoreSale is the
 * aggregate root of a cash-register sale and receives the FR6 messages
 * addItem (2.3) / deleteItem (3.1) / processPayment (4.1).
 */
import type {
  PaymentDetails,
  PaymentMethod,
  StoreSale as StoreSaleRow,
  StoreSaleItem as StoreSaleItemRow,
} from "@/lib/types";
import { type Ctx, nextId, now, r2, receiptNo } from "./runtime";
import { Product } from "./Product";

/** One priced line of a sale (price is snapshotted at sale time). */
export class StoreSaleItem {
  constructor(
    public lineID: number,
    public productID: number,
    public name: string,
    public price: number,
    public quantity: number,
    public discountPercent = 0
  ) {}

  static fromProduct(lineID: number, product: Product, quantity: number, discountPercent = 0) {
    return new StoreSaleItem(lineID, product.productID, product.name, product.price, quantity, discountPercent);
  }

  /** Class diagram: calculateLineTotal(). */
  calculateLineTotal(): number {
    return r2((this.quantity * this.price * (100 - this.discountPercent)) / 100);
  }

  toRow(): StoreSaleItemRow {
    return {
      lineID: this.lineID,
      productID: this.productID,
      name: this.name,
      quantity: this.quantity,
      price: this.price,
      discountPercent: this.discountPercent,
      total: this.calculateLineTotal(),
    };
  }
}

export class StoreSale {
  saleID: number;
  customerID: number | null;
  employeeID: number;
  date: string;
  discount: number;
  status: StoreSaleRow["status"] = "completed";
  receiptNumber: string | null = null;
  paymentMethod: PaymentMethod | null = null;
  paymentDetails?: PaymentDetails;
  customerInfo?: { name: string; phone?: string } | null;
  isPaid = false;
  items: StoreSaleItem[] = [];

  constructor(
    private ctx: Ctx,
    saleID: number,
    employeeID: number,
    customerID: number | null,
    discount = 0,
    customerInfo?: { name: string; phone?: string } | null
  ) {
    this.saleID = saleID;
    this.employeeID = employeeID;
    this.customerID = customerID;
    this.discount = discount;
    this.customerInfo = customerInfo ?? null;
    this.date = now();
  }

  /** Sequence FR6 2.3 — add a scanned product to the sale. */
  // @seq fr6:2.3
  addItem(product: Product, qty: number) {
    const existing = this.items.find((i) => i.productID === product.productID);
    if (existing) {
      existing.quantity += qty;
      return;
    }
    const lineID = nextId([...this.ctx.db.storeSales.flatMap((s) => s.items), ...this.items], "lineID");
    this.items.push(StoreSaleItem.fromProduct(lineID, product, qty, this.discount));
  }

  /** Sequence FR6 3.1 — remove a line (opt fragment "cashier remove item"). */
  // @seq fr6:3.1
  deleteItem(product: Product, qty: number) {
    const line = this.items.find((i) => i.productID === product.productID);
    if (!line) return;
    line.quantity -= qty;
    if (line.quantity <= 0) this.items = this.items.filter((i) => i !== line);
  }

  /** Class diagram: calculateTotal(). */
  calculateTotal(): number {
    return r2(this.items.reduce((a, i) => a + i.calculateLineTotal(), 0));
  }

  /** Sequence FR6 4.1 — settle the sale with the chosen payment method.
   *  `details` is an additive carry-through of the per-method form (cash change,
   *  card last-4, transfer/check reference) for the receipt and the DB. */
  // @seq fr6:4.1
  processPayment(method: PaymentMethod, details?: PaymentDetails) {
    this.paymentMethod = method;
    this.paymentDetails = details;
    this.isPaid = true;
    this.status = "completed";
    this.receiptNumber = receiptNo("R", this.saleID);
  }

  /** InvoiceSystem interface: getReceiptNumber(). */
  getReceiptNumber(): string | null {
    return this.receiptNumber;
  }

  toRow(): StoreSaleRow {
    return {
      saleID: this.saleID,
      customerID: this.customerID,
      employeeID: this.employeeID,
      date: this.date,
      discount: this.discount,
      total: this.calculateTotal(),
      status: this.status,
      receiptNumber: this.receiptNumber,
      paymentMethod: this.paymentMethod,
      paymentDetails: this.paymentDetails,
      customerInfo: this.customerInfo,
      isPaid: this.isPaid,
      items: this.items.map((i) => i.toRow()),
    };
  }
}
