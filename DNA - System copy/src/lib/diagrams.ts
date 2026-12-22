/** Structured, faithful copies of the Part A ERD + Part B class/sequence/state
 *  diagrams — the data behind the interactive "Live Diagrams" screen. */

// ---- ERD -------------------------------------------------------------------
export interface ErdField {
  name: string;
  key?: "PK" | "FK";
}
export interface ErdTable {
  id: string;
  he: string;
  module: 1 | 2 | 3 | 4;
  fields: ErdField[];
}
export const ERD_TABLES: ErdTable[] = [
  { id: "Employees", he: "עובדים", module: 1, fields: [{ name: "EmployeeID", key: "PK" }, { name: "FirstName" }, { name: "LastName" }, { name: "Role" }, { name: "Username" }, { name: "Password" }, { name: "IsWorking" }] },
  { id: "Customers", he: "לקוחות", module: 1, fields: [{ name: "CustomerID", key: "PK" }, { name: "FirstName" }, { name: "Phone" }, { name: "Type" }, { name: "DiscountPercent" }] },
  { id: "Categories", he: "קטגוריות", module: 2, fields: [{ name: "CategoryID", key: "PK" }, { name: "CategoryName" }] },
  { id: "Products", he: "מוצרים", module: 2, fields: [{ name: "ProductID", key: "PK" }, { name: "CategoryID", key: "FK" }, { name: "ItemCode" }, { name: "Price" }, { name: "MinQuantity" }, { name: "QuantityInStore" }] },
  { id: "StockHistory", he: "תנועות מלאי", module: 2, fields: [{ name: "HistoryID", key: "PK" }, { name: "ProductID", key: "FK" }, { name: "EmployeeID", key: "FK" }, { name: "ActionType" }, { name: "Quantity" }] },
  { id: "Suppliers", he: "ספקים", module: 2, fields: [{ name: "SupplierID", key: "PK" }, { name: "CompanyName" }, { name: "PaymentTerms" }, { name: "BalanceDue" }] },
  { id: "SupplierItems", he: "פריטי ספק", module: 2, fields: [{ name: "SupplierID", key: "FK" }, { name: "ProductID", key: "FK" }, { name: "CostPrice" }] },
  { id: "SupplierOrders", he: "הזמנות רכש", module: 2, fields: [{ name: "OrderID", key: "PK" }, { name: "SupplierID", key: "FK" }, { name: "EmployeeID", key: "FK" }, { name: "Status" }, { name: "TotalCost" }] },
  { id: "SupplierOrderItems", he: "שורות הזמנת רכש", module: 2, fields: [{ name: "LineID", key: "PK" }, { name: "OrderID", key: "FK" }, { name: "ProductID", key: "FK" }, { name: "Quantity" }] },
  { id: "StoreSales", he: "מכירות", module: 3, fields: [{ name: "SaleID", key: "PK" }, { name: "CustomerID", key: "FK" }, { name: "EmployeeID", key: "FK" }, { name: "Total" }, { name: "PaymentMethod" }, { name: "Status" }] },
  { id: "StoreSaleItems", he: "שורות מכירה", module: 3, fields: [{ name: "LineID", key: "PK" }, { name: "SaleID", key: "FK" }, { name: "ProductID", key: "FK" }, { name: "Quantity" }, { name: "Price" }] },
  { id: "JobTypes", he: "סוגי עבודות", module: 4, fields: [{ name: "TypeID", key: "PK" }, { name: "TypeName" }, { name: "BasePrice" }, { name: "TimeInMinutes" }] },
  { id: "HandymanJobs", he: "עבודות שטח", module: 4, fields: [{ name: "JobID", key: "PK" }, { name: "CustomerID", key: "FK" }, { name: "JobTypeID", key: "FK" }, { name: "WorkerID", key: "FK" }, { name: "JobDate" }, { name: "Status" }, { name: "TotalPrice" }] },
  { id: "JobItems", he: "חומרי עבודה", module: 4, fields: [{ name: "JobItemID", key: "PK" }, { name: "JobID", key: "FK" }, { name: "ProductID", key: "FK" }, { name: "Quantity" }] },
];
export const ERD_RELATIONS: { from: string; to: string; label: string }[] = [
  { from: "Products", to: "Categories", label: "שייך ל" },
  { from: "StockHistory", to: "Products", label: "מתעד" },
  { from: "StockHistory", to: "Employees", label: "בוצע ע״י" },
  { from: "SupplierItems", to: "Suppliers", label: "" },
  { from: "SupplierItems", to: "Products", label: "" },
  { from: "SupplierOrders", to: "Suppliers", label: "מ" },
  { from: "SupplierOrders", to: "Employees", label: "הוזמן ע״י" },
  { from: "SupplierOrderItems", to: "SupplierOrders", label: "" },
  { from: "SupplierOrderItems", to: "Products", label: "" },
  { from: "StoreSales", to: "Customers", label: "ל" },
  { from: "StoreSales", to: "Employees", label: "קופאי" },
  { from: "StoreSaleItems", to: "StoreSales", label: "" },
  { from: "StoreSaleItems", to: "Products", label: "" },
  { from: "HandymanJobs", to: "Customers", label: "עבור" },
  { from: "HandymanJobs", to: "JobTypes", label: "סוג" },
  { from: "HandymanJobs", to: "Employees", label: "עובד" },
  { from: "JobItems", to: "HandymanJobs", label: "" },
  { from: "JobItems", to: "Products", label: "" },
];

// ---- Class diagram (modules 1–4) ------------------------------------------
export interface UmlClass {
  name: string;
  stereotype?: string;
  attrs: string[];
  methods: string[];
  added?: boolean; // marked blue in Part B (a Part C addition vs. original)
}
export interface UmlModule {
  id: number;
  title: string;
  classes: UmlClass[];
}
export const CLASS_MODULES: UmlModule[] = [
  {
    id: 1,
    title: "מודול 1 — אנשים והרשאות",
    classes: [
      { name: "Person", stereotype: "abstract", attrs: ["# firstName", "# lastName", "# phone"], methods: ["+ getFullName()"] },
      { name: "Employee", attrs: ["- employeeID", "- role: EmployeeRole", "- username", "- isWorking"], methods: ["+ login(user, pwd)", "+ logout()", "+ getRole()"] },
      { name: "Manager", attrs: [], methods: ["+ createSupplierOrder()", "+ viewReports()", "+ manageEmployees()"] },
      { name: "Cashier", attrs: [], methods: ["+ createSale(c)", "+ scanProduct(code)", "+ processPayment(s, m)"] },
      { name: "Handyman", attrs: [], methods: ["+ acceptJob(j)", "+ addMaterial(p, qty)", "+ getDailyJobs(date)", "+ notifyAssignment(j)"] },
      { name: "Customer", attrs: ["- customerID", "- type: CustomerType", "- discountPercent"], methods: ["+ applyDiscount(amount)", "+ getSalesHistory()"] },
    ],
  },
  {
    id: 2,
    title: "מודול 2 — מלאי ורכש",
    classes: [
      { name: "Category", attrs: ["- categoryID", "- categoryName"], methods: ["+ getProducts()"] },
      { name: "Product", attrs: ["- productID", "- itemCode", "- price {>0}", "/ quantityInStore"], methods: ["+ reduceStock(qty, by)", "+ addStock(qty, by)", "+ isLowStock()", "+ calculateMargin()"] },
      { name: "StockHistory", stereotype: "Mediating", attrs: ["- actionType: ActionType", "- quantity {>0}", "- date"], methods: ["+ recordAction()"] },
      { name: "Supplier", attrs: ["- supplierID", "- companyName", "- paymentTerms"], methods: ["+ getSuppliedProducts()", "+ createOrder()"] },
      { name: "SupplierItem", stereotype: "Association", attrs: ["- costPrice {>0}"], methods: ["+ getCostPrice()", "+ updateCost(price)"] },
      { name: "SupplierOrder", attrs: ["- status: OrderStatus", "/ totalCost"], methods: ["+ send()", "+ receive()", "+ cancel()"] },
      { name: "Reservation", attrs: ["- quantity {>0}", "- status: ReservationStatus", "- expiresAt"], methods: ["+ fulfill()", "+ cancel()", "+ isExpired()"] },
    ],
  },
  {
    id: 3,
    title: "מודול 3 — מכירות בחנות",
    classes: [
      { name: "StoreSale", attrs: ["- saleID", "/ total", "- status: SaleStatus", "- paymentMethod"], methods: ["+ addItem(p, qty)", "+ deleteItem(p, qty)", "+ processPayment(m)", "+ printReceipt()"] },
      { name: "StoreSaleItem", attrs: ["- quantity {>0}", "- price", "/ total"], methods: ["+ calculateLineTotal()"] },
      { name: "System", stereotype: "System", attrs: [], methods: ["+ saveSale(s)", "+ saveJob(j)"], added: true },
      { name: "InvoiceSystem", stereotype: "interface", attrs: [], methods: ["+ printReceipt()", "+ getReceiptNumber()"] },
      { name: "ReportGenerator", stereotype: "System", attrs: ["- generatedAt"], methods: ["+ generateAccountantReport()", "+ generateProfitByCategory()", "+ generateDeadStockReport()"] },
    ],
  },
  {
    id: 4,
    title: "מודול 4 — שירותי שטח (הנדי-מן)",
    classes: [
      { name: "HandymanJob", attrs: ["- jobDate", "- status: JobStatus", "- workPrice", "/ materialsPrice", "/ totalPrice"], methods: ["+ checkConflict()", "+ schedule()", "+ getJob(id) «static»", "+ addMaterial(p, qty)", "+ updateStatus(s)"], added: true },
      { name: "JobItem", attrs: ["- quantity {>0}", "- price", "/ total"], methods: ["+ calculateLineTotal()"] },
      { name: "JobType", attrs: ["- typeName", "- basePrice", "- timeInMinutes"], methods: ["+ getEstimatedDuration()"] },
    ],
  },
];

// ---- Sequence diagrams (1:1 with sequencediagram1/2/3.png) ----------------
export type MsgKind = "call" | "return" | "create";
/** Where in the real domain source this message is implemented (for §8.1). */
export interface SeqCode {
  object: string;
  method: string;
  file: string;
}
export interface SeqFragment {
  kind: "loop" | "opt" | "alt";
  label: string;
}
export interface SeqMessage {
  seq: string;
  label: string;
  from: string;
  to: string;
  kind?: MsgKind; // default "call"; from===to renders as a self-call
  note?: string;
  frag?: SeqFragment;
  code: SeqCode;
}
export interface Sequence {
  id: "fr6" | "fr12" | "fr13";
  title: string;
  actor: string;
  lifelines: string[];
  messages: SeqMessage[];
}

const LOOP_PROD: SeqFragment = { kind: "loop", label: "for each product" };
const OPT_REMOVE: SeqFragment = { kind: "opt", label: "cashier remove item" };
const ALT_OK: SeqFragment = { kind: "alt", label: "no conflict" };
const ALT_BAD: SeqFragment = { kind: "alt", label: "conflict" };
const LOOP_MAT: SeqFragment = { kind: "loop", label: "for each material" };

export const SEQUENCES: Sequence[] = [
  {
    id: "fr6",
    title: "FR6 — ביצוע מכירה ותשלום",
    actor: "Cashier",
    lifelines: ["Cashier", "System", "CashRegister", "Product", "StoreSale"],
    messages: [
      { seq: "1", label: "open new sale", from: "Cashier", to: "CashRegister", note: "«create» StoreSale", code: { object: "CashRegister", method: "openNewSale", file: "boundary.ts" } },
      { seq: "2", label: "scan product", from: "Cashier", to: "CashRegister", frag: LOOP_PROD, code: { object: "CashRegister", method: "scanProduct", file: "boundary.ts" } },
      { seq: "2.1", label: "getProduct(code)", from: "CashRegister", to: "Product", frag: LOOP_PROD, code: { object: "Product", method: "getProduct", file: "Product.ts" } },
      { seq: "2.2", label: "product", from: "Product", to: "CashRegister", kind: "return", frag: LOOP_PROD, code: { object: "Product", method: "getProduct", file: "Product.ts" } },
      { seq: "2.3", label: "addItem(product, qty)", from: "CashRegister", to: "StoreSale", frag: LOOP_PROD, code: { object: "StoreSale", method: "addItem", file: "StoreSale.ts" } },
      { seq: "2.4", label: "showSubtotal()", from: "CashRegister", to: "CashRegister", frag: LOOP_PROD, code: { object: "CashRegister", method: "showSubtotal", file: "boundary.ts" } },
      { seq: "3", label: "remove product", from: "Cashier", to: "CashRegister", frag: OPT_REMOVE, code: { object: "CashRegister", method: "removeItem", file: "boundary.ts" } },
      { seq: "3.1", label: "deleteItem(product, qty)", from: "CashRegister", to: "StoreSale", frag: OPT_REMOVE, code: { object: "StoreSale", method: "deleteItem", file: "StoreSale.ts" } },
      { seq: "3.2", label: "showSubtotal()", from: "CashRegister", to: "CashRegister", frag: OPT_REMOVE, code: { object: "CashRegister", method: "showSubtotal", file: "boundary.ts" } },
      { seq: "4", label: "pay", from: "Cashier", to: "CashRegister", code: { object: "CashRegister", method: "pay", file: "boundary.ts" } },
      { seq: "4.1", label: "processPayment(method)", from: "CashRegister", to: "StoreSale", code: { object: "StoreSale", method: "processPayment", file: "StoreSale.ts" } },
      { seq: "4.2", label: "saveSale()", from: "CashRegister", to: "System", note: "FR7 · reduceStock() behind the scenes", code: { object: "System", method: "saveSale", file: "System.ts" } },
      { seq: "4.3", label: "showReceipt()", from: "CashRegister", to: "CashRegister", code: { object: "CashRegister", method: "showReceipt", file: "boundary.ts" } },
    ],
  },
  {
    id: "fr12",
    title: "FR12 — שיבוץ עבודת שטח",
    actor: "Manager",
    lifelines: ["Manager", "System", "Scheduler", "Handyman", "HandymanJob"],
    messages: [
      { seq: "1", label: "enter job details", from: "Manager", to: "Scheduler", note: "«create» HandymanJob", code: { object: "Scheduler", method: "enterJobDetails", file: "boundary.ts" } },
      { seq: "1.2", label: "checkConflict()", from: "Scheduler", to: "HandymanJob", code: { object: "HandymanJob", method: "checkConflict", file: "HandymanJob.ts" } },
      { seq: "1.3", label: "hasConflict : boolean", from: "HandymanJob", to: "Scheduler", kind: "return", code: { object: "HandymanJob", method: "checkConflict", file: "HandymanJob.ts" } },
      { seq: "2", label: "confirm", from: "Manager", to: "Scheduler", frag: ALT_OK, code: { object: "Scheduler", method: "confirm", file: "boundary.ts" } },
      { seq: "2.1", label: "schedule()", from: "Scheduler", to: "HandymanJob", frag: ALT_OK, code: { object: "HandymanJob", method: "schedule", file: "HandymanJob.ts" } },
      { seq: "2.2", label: "notifyAssignment(job)", from: "Scheduler", to: "Handyman", frag: ALT_OK, code: { object: "Handyman", method: "notifyAssignment", file: "actors.ts" } },
      { seq: "2.3", label: "saveJob()", from: "Scheduler", to: "System", frag: ALT_OK, code: { object: "System", method: "saveJob", file: "System.ts" } },
      { seq: "2.4", label: "showSuccess()", from: "Scheduler", to: "Scheduler", frag: ALT_OK, code: { object: "Scheduler", method: "showSuccess", file: "boundary.ts" } },
      { seq: "3", label: "showError()", from: "Scheduler", to: "Scheduler", frag: ALT_BAD, code: { object: "Scheduler", method: "showError", file: "boundary.ts" } },
    ],
  },
  {
    id: "fr13",
    title: "FR13 — תיעוד חומרים בשטח",
    actor: "Handyman",
    lifelines: ["Handyman", "System", "FieldApp", "HandymanJob", "Product", "JobItem"],
    messages: [
      { seq: "1", label: "open job (jobID)", from: "Handyman", to: "FieldApp", code: { object: "FieldApp", method: "openJob", file: "boundary.ts" } },
      { seq: "1.1", label: "getJob(jobID)", from: "FieldApp", to: "HandymanJob", code: { object: "HandymanJob", method: "getJob", file: "HandymanJob.ts" } },
      { seq: "1.2", label: "job details", from: "HandymanJob", to: "FieldApp", kind: "return", code: { object: "HandymanJob", method: "getJob", file: "HandymanJob.ts" } },
      { seq: "1.3", label: "showJob()", from: "FieldApp", to: "FieldApp", code: { object: "FieldApp", method: "showJob", file: "boundary.ts" } },
      { seq: "2", label: "add Material", from: "Handyman", to: "FieldApp", frag: LOOP_MAT, code: { object: "FieldApp", method: "addMaterialInput", file: "boundary.ts" } },
      { seq: "2.1", label: "getProduct(code)", from: "FieldApp", to: "Product", frag: LOOP_MAT, code: { object: "Product", method: "getProduct", file: "Product.ts" } },
      { seq: "2.2", label: "product", from: "Product", to: "FieldApp", kind: "return", frag: LOOP_MAT, code: { object: "Product", method: "getProduct", file: "Product.ts" } },
      { seq: "2.3", label: "addMaterial(product, qty)", from: "FieldApp", to: "HandymanJob", note: "«create» JobItem", frag: LOOP_MAT, code: { object: "HandymanJob", method: "addMaterial", file: "HandymanJob.ts" } },
      { seq: "2.4", label: "showUpdate()", from: "FieldApp", to: "FieldApp", frag: LOOP_MAT, code: { object: "FieldApp", method: "showUpdate", file: "boundary.ts" } },
      { seq: "3", label: "finish", from: "Handyman", to: "FieldApp", code: { object: "FieldApp", method: "finish", file: "boundary.ts" } },
      { seq: "3.1", label: "saveJob()", from: "FieldApp", to: "System", note: "reduceStock() — materials out", code: { object: "System", method: "saveJob", file: "System.ts" } },
      { seq: "3.2", label: "showConfirmation()", from: "FieldApp", to: "FieldApp", code: { object: "FieldApp", method: "showConfirmation", file: "boundary.ts" } },
    ],
  },
];

// ---- State machines --------------------------------------------------------
export interface StateMachine {
  id: string;
  title: string;
  states: { id: string; label: string; muted?: boolean }[];
  transitions: { from: string; to: string; label: string }[];
}
export const STATE_MACHINES: StateMachine[] = [
  {
    id: "sale",
    title: "מכונת מצבים — מכירה (StoreSale)",
    states: [
      { id: "NEW", label: "חדשה / פתוחה" },
      { id: "COMPLETED", label: "הושלמה" },
      { id: "CANCELLED", label: "בוטלה", muted: true },
      { id: "REFUNDED", label: "זוכתה", muted: true },
    ],
    transitions: [
      { from: "NEW", to: "COMPLETED", label: "processPayment[valid] / saveSale" },
      { from: "NEW", to: "CANCELLED", label: "cancel" },
      { from: "COMPLETED", to: "REFUNDED", label: "refund" },
    ],
  },
  {
    id: "job",
    title: "מכונת מצבים — עבודת שטח (HandymanJob)",
    states: [
      { id: "SCHEDULED", label: "משובצת" },
      { id: "IN_PROGRESS", label: "בעבודה" },
      { id: "COMPLETED", label: "הושלמה" },
      { id: "CANCELLED", label: "בוטלה", muted: true },
    ],
    transitions: [
      { from: "SCHEDULED", to: "IN_PROGRESS", label: "addMaterial (ראשון)" },
      { from: "IN_PROGRESS", to: "COMPLETED", label: "finish / saveJob" },
      { from: "SCHEDULED", to: "CANCELLED", label: "cancel" },
    ],
  },
];

// ---- §2 corrections: code↔diagram mismatches we fixed (marked in colour) ---
// The decision principle (DIAGRAM_COMPLIANCE): the Sequence Diagram is the
// implementation contract, so the code follows it and the class diagram is the
// one corrected. These are the changes submitted marked in a different colour.
export interface DiagramFix {
  diagram: string;
  change: string;
  why: string;
  kind: "rename" | "add" | "remove";
}
export const DIAGRAM_FIXES: DiagramFix[] = [
  { diagram: "מודול 4 · HandymanJob", change: "checkScheduleConflict() → checkConflict()", why: "שם זהה להודעה 1.2 ב-Sequence של FR12", kind: "rename" },
  { diagram: "מודול 4 · HandymanJob", change: "+ schedule()", why: "הודעת Sequence 2.1 (FR12) חייבת מתודה בקוד", kind: "add" },
  { diagram: "מודול 4 · HandymanJob", change: "+ getJob(jobID) «static»", why: "הודעת FR13 1.1 — טעינת עבודה שכבר שובצה", kind: "add" },
  { diagram: "מודול 4 · HandymanJob", change: "+ addMaterial(p, qty) — הוחזר מ-JobItem", why: "ה-job יוצר את ה-JobItem בעצמו (FR13 2.3)", kind: "add" },
  { diagram: "מודול 4 · JobItem", change: "− addMaterial / removeMaterial", why: "האחריות על ה-job, לא על שורת החומר", kind: "remove" },
  { diagram: "מודול 3 · StoreSale", change: "removeMaterial → deleteItem(p, qty)", why: "שם ההודעה 3.1 ב-Sequence של FR6", kind: "rename" },
  { diagram: "מודול 3 · StoreSaleItem", change: "− addItem / deleteItem", why: "ההודעה נשלחת ל-sale, לא לשורה", kind: "remove" },
  { diagram: "מודול 3 · Cashier", change: "− printRecipt()", why: "ההדפסה באחריות StoreSale; כפילות + שגיאת כתיב", kind: "remove" },
  { diagram: "מודול 3/4 · System", change: "+ מחלקת System «System» (saveSale / saveJob)", why: "lifeline ה-System מופיע בכל שלושת ה-Sequence", kind: "add" },
  { diagram: "תרשים מצבים 1", change: "removeMaterial → deleteItem", why: "התאמה ל-Sequence של FR6", kind: "rename" },
  { diagram: "תרשים מצבים 2", change: "checkScheduleConflict → checkConflict · notifyWorker → notifyAssignment", why: "התאמה ל-Sequence של FR12", kind: "rename" },
  { diagram: "ERD", change: "+ עמודות CreatedAt / UpdatedAt", why: "סעיף 8 — חותמת זמן מדויקת לרמת השנייה", kind: "add" },
];
