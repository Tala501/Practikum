/**
 * Domain types — names mirror the Part A ERD and the Part B/C Class Diagram
 * (modules 1–4) exactly, so the live code↔diagram mapping holds.
 */

// ---- enumerations (match models/enums.py) ---------------------------------
export type EmployeeRole = "manager" | "cashier" | "handyman";
export type CustomerType = "private" | "business";
export type ActionType = "In" | "Out";
export type OrderStatus = "DRAFT" | "SENT" | "RECEIVED" | "CANCELLED";
export type ReservationStatus = "ACTIVE" | "FULFILLED" | "CANCELLED" | "EXPIRED";
export type SaleStatus = "completed" | "cancelled" | "refunded";
export type JobStatus = "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type PaymentMethod = "CASH" | "CREDIT" | "TRANSFER" | "CHECK";

// ---- module 1 — people & permissions --------------------------------------
export interface Employee {
  employeeID: number;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  role: EmployeeRole;
  username: string;
  password: string; // demo only; never plain text in the real app
  isWorking: boolean;
  startDate: string;
}

export interface Customer {
  customerID: number;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  address: string;
  type: CustomerType;
  discountPercent: number; // 0..100 — loyal-customer discount
  joinDate: string;
  notes: string;
}

// ---- module 2 — stock & procurement ---------------------------------------
export interface Category {
  categoryID: number;
  categoryName: string;
  description: string;
}

export interface Product {
  productID: number;
  categoryID: number;
  itemCode: string; // barcode / SKU
  name: string;
  description: string;
  measureUnit: string;
  price: number;
  minQuantity: number;
  quantityInStore: number; // DERIVED from StockHistory ledger (append + recompute)
  isAvailable: boolean;
}

export interface StockMovement {
  historyID: number;
  productID: number;
  employeeID: number;
  actionType: ActionType;
  quantity: number;
  date: string;
  notes: string;
}

export interface Supplier {
  supplierID: number;
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  paymentTerms: string;
  balanceDue: number;
}

export interface SupplierItem {
  supplierID: number;
  productID: number;
  costPrice: number;
}

export interface SupplierOrderItem {
  lineID: number;
  productID: number;
  quantity: number;
  itemCost: number;
  totalLineCost: number;
}

export interface SupplierOrder {
  orderID: number;
  supplierID: number;
  employeeID: number;
  orderDate: string;
  deliveryDate: string | null;
  status: OrderStatus;
  totalCost: number;
  notes: string;
  items: SupplierOrderItem[];
}

export interface Reservation {
  reservationID: number;
  productID: number;
  customerID: number;
  quantity: number;
  reservedAt: string;
  expiresAt: string;
  status: ReservationStatus;
  notes: string;
}

// ---- module 3 — sales ------------------------------------------------------
/**
 * Optional, non-sensitive payment details captured at the register, per the
 * chosen method. Additive to the Class Diagram (display/persistence only — the
 * StoreSale.processPayment(method) message is unchanged).
 */
export interface PaymentDetails {
  amountPaid?: number; // cash — amount tendered
  change?: number; // cash — change due
  cardLast4?: string; // credit — last 4 digits only (demo)
  cardHolder?: string; // credit — name on card
  bankName?: string; // transfer / check
  branch?: string; // transfer / check
  account?: string; // transfer / check
  reference?: string; // transfer — reference / asmachta
  checkNumber?: string; // check — cheque number
  checkDate?: string; // check — cheque date
}

export interface StoreSaleItem {
  lineID: number;
  productID: number;
  name: string;
  quantity: number;
  price: number; // price snapshot at sale time
  discountPercent: number;
  total: number;
}

export interface StoreSale {
  saleID: number;
  customerID: number | null; // null = walk-in
  employeeID: number;
  date: string;
  discount: number;
  total: number;
  status: SaleStatus;
  receiptNumber: string | null;
  paymentMethod: PaymentMethod | null;
  paymentDetails?: PaymentDetails; // captured per method (cash change, card, …)
  customerInfo?: { name: string; phone?: string } | null; // walk-in details not saved as a Customer
  isPaid: boolean;
  items: StoreSaleItem[];
}

// ---- module 4 — handyman field jobs ---------------------------------------
export interface JobType {
  typeID: number;
  typeName: string;
  description: string;
  basePrice: number;
  timeInMinutes: number;
}

export interface JobItem {
  jobItemID: number;
  productID: number;
  name: string;
  quantity: number;
  price: number;
  total: number;
}

export interface HandymanJob {
  jobID: number;
  customerID: number;
  jobTypeID: number;
  jobTypeName?: string; // free-text override when the work isn't a catalogued JobType
  workerID: number;
  jobDate: string; // 'YYYY-MM-DD HH:MM' — the SCHEDULED slot
  updatedAt?: string; // 'YYYY-MM-DD HH:MM:SS' — real-time stamp of the last state change (schedule/finish/edit)
  address: string;
  description: string;
  status: JobStatus;
  workPrice: number;
  materialsPrice: number; // DERIVED from items
  totalPrice: number; // DERIVED: workPrice + materialsPrice
  paymentMethod: PaymentMethod | null;
  isPaid: boolean;
  receiptNumber: string | null;
  notes: string;
  items: JobItem[];
}

// ---- bonus tool (§8): a prepared assignment e-mail with a timestamp --------
export interface OutboundEmail {
  to: string;
  subject: string;
  body: string;
  at: string; // second-precision timestamp
}

// ---- the whole persisted database -----------------------------------------
export interface Database {
  employees: Employee[];
  customers: Customer[];
  categories: Category[];
  products: Product[];
  stockHistory: StockMovement[];
  suppliers: Supplier[];
  supplierItems: SupplierItem[];
  supplierOrders: SupplierOrder[];
  reservations: Reservation[];
  storeSales: StoreSale[];
  jobTypes: JobType[];
  handymanJobs: HandymanJob[];
  outbox: OutboundEmail[];
}
