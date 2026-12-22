/**
 * Seed data. The canonical employees / customers / categories / products /
 * job types / two live jobs are taken verbatim from the Part C `db/seed.py`.
 * On top of that we deterministically generate ~45 days of completed sales and
 * field jobs so the dashboards, charts and ledger are alive — while keeping the
 * StockHistory ledger invariant exact (quantityInStore = ΣIn − ΣOut), including
 * the planted low-stock item (שפכטל, 6) and out-of-stock item (דבק אפוקסי, 0).
 */
import type {
  Customer,
  Database,
  Employee,
  HandymanJob,
  JobItem,
  Product,
  StockMovement,
  StoreSale,
  StoreSaleItem,
  Supplier,
  SupplierItem,
  SupplierOrder,
} from "./types";

// ---- deterministic PRNG (mulberry32) --------------------------------------
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20260615);
const rand = () => rng();
const randInt = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function stamp(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
function dayAt(daysBack: number, hour: number, min = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() - daysBack);
  d.setHours(hour, min, randInt(0, 59), 0);
  return d;
}
function r2(n: number) {
  return Math.round(n * 100) / 100;
}

// ---- canonical data (from db/seed.py) -------------------------------------
const EMPLOYEES: Employee[] = [
  { employeeID: 1, firstName: "דנה", lastName: "לוי", phone: "050-7301122", email: "dana@tambour-dna.co.il", role: "manager", username: "dana", password: "1234", isWorking: true, startDate: "2022-03-01" },
  { employeeID: 2, firstName: "יוסי", lastName: "כהן", phone: "052-8841456", email: "yossi@tambour-dna.co.il", role: "cashier", username: "yossi", password: "1234", isWorking: true, startDate: "2023-01-15" },
  { employeeID: 3, firstName: "אבי", lastName: "מזרחי", phone: "054-6678901", email: "avi@tambour-dna.co.il", role: "handyman", username: "avi", password: "1234", isWorking: true, startDate: "2021-09-20" },
  { employeeID: 4, firstName: "רוני", lastName: "שטרן", phone: "053-2214789", email: "roni@tambour-dna.co.il", role: "handyman", username: "roni", password: "1234", isWorking: true, startDate: "2024-02-04" },
];

const CUSTOMERS: Customer[] = [
  { customerID: 1, firstName: "משה", lastName: "פרץ", phone: "050-1112233", email: "moshe.p@gmail.com", address: "הרצל 12, נתניה", type: "private", discountPercent: 0, joinDate: "2024-05-04", notes: "" },
  { customerID: 2, firstName: "רם בנייה", lastName: 'בע"מ', phone: "09-8832145", email: "office@ram-bniya.co.il", address: "אזור תעשייה פולג, נתניה", type: "business", discountPercent: 10, joinDate: "2023-02-18", notes: "קבלן שיפוצים — לקוח קבוע" },
  { customerID: 3, firstName: "שרה", lastName: "גולן", phone: "052-9988776", email: "sara.golan@walla.co.il", address: "ויצמן 8, נתניה", type: "private", discountPercent: 0, joinDate: "2025-01-22", notes: "" },
  { customerID: 4, firstName: "יעל", lastName: "אברהם", phone: "058-4451200", email: "yael.av@gmail.com", address: "סוקולוב 41, נתניה", type: "private", discountPercent: 5, joinDate: "2024-11-03", notes: "" },
  { customerID: 5, firstName: "מוסך הצפון", lastName: 'בע"מ', phone: "09-8650032", email: "info@tzafon-garage.co.il", address: "הסדנה 3, נתניה", type: "business", discountPercent: 12, joinDate: "2022-08-30", notes: "מזמין צבעים בכמויות" },
];

const CATEGORIES = [
  { categoryID: 1, categoryName: "צבעים", description: "צבעי פנים, חוץ ועץ" },
  { categoryID: 2, categoryName: "כלי עבודה", description: "כלי יד ואביזרי צביעה" },
  { categoryID: 3, categoryName: "אינסטלציה", description: "ברזים, צנרת ואיטום" },
  { categoryID: 4, categoryName: "חומרי עזר", description: "דבקים, איטום וחומרים מתכלים" },
];

// (categoryID, code, name, unit, price, minQty, currentTarget)
const PRODUCT_DEFS: [number, string, string, string, number, number, number][] = [
  [1, "7290000001011", "סופרקריל מט לבן 5 ל׳", "פח", 189.9, 5, 24],
  [1, "7290000001028", "פולידור לבן 0.75 ל׳", "יח׳", 45.5, 10, 40],
  [2, "7290000001035", 'רולר 23 ס"מ + מגש', "סט", 32.9, 4, 18],
  [2, "7290000001042", "מברשת 2 אינץ׳", "יח׳", 12.0, 8, 35],
  [2, "7290000001059", 'שפכטל יפני 80 מ"מ', "יח׳", 9.9, 5, 4], // low-stock demo (below min 5)
  [3, "7290000001066", "סיליקון לבן אנטי-עובש", "שפופרת", 28.9, 3, 12],
  [3, "7290000001073", "ברז מטבח נשלף", "יח׳", 249.0, 2, 2], // low-stock demo (at min 2)
  [4, "7290000001080", "דבק אפוקסי דו-רכיבי", "יח׳", 21.5, 2, 0], // out-of-stock demo
  [4, "7290000001097", "מסקנטייפ 50 מ׳", "גליל", 14.9, 6, 25],
  [4, "7290000001103", "נייר לטש P120", "גיליון", 6.5, 10, 50],
];

const PRODUCTS: Product[] = PRODUCT_DEFS.map((p, i) => ({
  productID: i + 1,
  categoryID: p[0],
  itemCode: p[1],
  name: p[2],
  description: "",
  measureUnit: p[3],
  price: p[4],
  minQuantity: p[5],
  quantityInStore: 0, // recomputed below
  isAvailable: p[6] > 0,
}));
const CURRENT_TARGET: Record<number, number> = {};
PRODUCT_DEFS.forEach((p, i) => (CURRENT_TARGET[i + 1] = p[6]));

const JOB_TYPES = [
  { typeID: 1, typeName: "תיקון ברז", description: "החלפה או תיקון ברז/מיקסר", basePrice: 150, timeInMinutes: 60 },
  { typeID: 2, typeName: "צביעת חדר", description: 'צביעת חדר סטנדרטי עד 12 מ"ר', basePrice: 800, timeInMinutes: 240 },
  { typeID: 3, typeName: "הרכבת ריהוט", description: "הרכבת ריהוט/מדפים בבית הלקוח", basePrice: 200, timeInMinutes: 90 },
  { typeID: 4, typeName: "תיקון נזילה", description: "איתור ותיקון נזילה", basePrice: 220, timeInMinutes: 75 },
];

const SUPPLIERS: Supplier[] = [
  { supplierID: 1, companyName: "טמבור מרכז הפצה", contactPerson: "גלית נחום", phone: "03-9011200", email: "orders@tambour-dist.co.il", address: "המלאכה 7, חולון", paymentTerms: "שוטף+30", balanceDue: 4280.5 },
  { supplierID: 2, companyName: "חומרי בניין שגב", contactPerson: "עופר שגב", phone: "09-8123344", email: "sagiv@build-mat.co.il", address: "אזה״ת ספיר, נתניה", paymentTerms: "שוטף+60", balanceDue: 0 },
  { supplierID: 3, companyName: "אבזרי אינסטלציה בע״מ", contactPerson: "רונן ביטון", phone: "04-6622110", email: "ronen@plumbing-parts.co.il", address: "הברזל 19, חיפה", paymentTerms: "מזומן", balanceDue: 1190 },
];

const SUPPLIER_ITEMS: SupplierItem[] = PRODUCTS.map((p) => ({
  supplierID: p.categoryID === 3 ? 3 : p.categoryID === 1 ? 1 : 2,
  productID: p.productID,
  costPrice: r2(p.price * (0.55 + rand() * 0.1)),
}));

// ---- generation ------------------------------------------------------------
export function buildSeed(): Database {
  const products = PRODUCTS.map((p) => ({ ...p }));
  const stockHistory: StockMovement[] = [];
  const storeSales: StoreSale[] = [];
  const handymanJobs: HandymanJob[] = [];
  const supplierOrders: SupplierOrder[] = [];

  let hid = 1;
  let saleId = 1;
  let lineId = 1;
  let jobId = 1;
  let jobItemId = 1;

  const sellable = products.filter((p) => CURRENT_TARGET[p.productID] > 0);
  const out: StockMovement[] = []; // OUT movements (sales + job materials)

  const receipt = (d: Date, n: number) =>
    `R-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${String(n).padStart(4, "0")}`;

  // ---- completed store sales over the last 45 days ----
  for (let back = 45; back >= 0; back--) {
    const perDay = back === 0 ? randInt(3, 6) : randInt(1, 4);
    for (let s = 0; s < perDay; s++) {
      const when = dayAt(back, randInt(9, 19), randInt(0, 59));
      const cashier = pick(EMPLOYEES.filter((e) => e.role === "cashier" || e.role === "manager"));
      const useCustomer = rand() < 0.35;
      const customer = useCustomer ? pick(CUSTOMERS) : null;
      const nLines = randInt(1, 4);
      const items: StoreSaleItem[] = [];
      const chosen = new Set<number>();
      for (let l = 0; l < nLines; l++) {
        const prod = pick(sellable);
        if (chosen.has(prod.productID)) continue;
        chosen.add(prod.productID);
        const qty = randInt(1, prod.price > 150 ? 2 : 5);
        const discountPercent = customer?.discountPercent ?? 0;
        const total = r2((qty * prod.price * (100 - discountPercent)) / 100);
        items.push({ lineID: lineId++, productID: prod.productID, name: prod.name, quantity: qty, price: prod.price, discountPercent, total });
        out.push({ historyID: 0, productID: prod.productID, employeeID: cashier.employeeID, actionType: "Out", quantity: qty, date: stamp(when), notes: `מכירה #${saleId}` });
      }
      if (!items.length) continue;
      const total = r2(items.reduce((a, i) => a + i.total, 0));
      const method = pick<StoreSale["paymentMethod"]>(["CASH", "CREDIT", "CREDIT", "TRANSFER"]);
      storeSales.push({
        saleID: saleId, customerID: customer?.customerID ?? null, employeeID: cashier.employeeID,
        date: stamp(when), discount: 0, total, status: "completed",
        receiptNumber: receipt(when, saleId), paymentMethod: method, isPaid: true, items,
      });
      saleId++;
    }
  }

  // ---- completed handyman jobs over the last 30 days (with materials) ----
  const handymen = EMPLOYEES.filter((e) => e.role === "handyman");
  for (let back = 30; back >= 2; back -= randInt(2, 4)) {
    const worker = pick(handymen);
    const jt = pick(JOB_TYPES);
    const cust = pick(CUSTOMERS);
    const when = dayAt(back, randInt(8, 15), pick([0, 30]));
    const items: JobItem[] = [];
    const nMat = randInt(0, 3);
    let materials = 0;
    const chosen = new Set<number>();
    for (let m = 0; m < nMat; m++) {
      const prod = pick(sellable);
      if (chosen.has(prod.productID)) continue;
      chosen.add(prod.productID);
      const qty = randInt(1, 3);
      const tot = r2(qty * prod.price);
      materials += tot;
      items.push({ jobItemID: jobItemId++, productID: prod.productID, name: prod.name, quantity: qty, price: prod.price, total: tot });
      out.push({ historyID: 0, productID: prod.productID, employeeID: worker.employeeID, actionType: "Out", quantity: qty, date: stamp(when), notes: `עבודה #${jobId}` });
    }
    handymanJobs.push({
      jobID: jobId, customerID: cust.customerID, jobTypeID: jt.typeID, workerID: worker.employeeID,
      jobDate: stamp(when), address: cust.address, description: jt.description, status: "COMPLETED",
      workPrice: jt.basePrice, materialsPrice: r2(materials), totalPrice: r2(jt.basePrice + materials),
      paymentMethod: pick<HandymanJob["paymentMethod"]>(["CASH", "CREDIT", "TRANSFER"]), isPaid: true,
      receiptNumber: receipt(when, 9000 + jobId), notes: "", items,
    });
    jobId++;
  }

  // ---- live jobs (the FR12/FR13 demo set, like seed.py + a lively calendar) ----
  const liveJobs: Omit<HandymanJob, "jobID">[] = [
    { customerID: 1, jobTypeID: 1, workerID: 3, jobDate: stamp(dayAt(0, 9, 0)), address: "הרצל 12, נתניה", description: "ברז מטפטף במטבח", status: "SCHEDULED", workPrice: 150, materialsPrice: 0, totalPrice: 150, paymentMethod: null, isPaid: false, receiptNumber: null, notes: "", items: [] },
    { customerID: 5, jobTypeID: 2, workerID: 4, jobDate: stamp(dayAt(0, 11, 30)), address: "הסדנה 3, נתניה", description: "צביעת משרד", status: "IN_PROGRESS", workPrice: 800, materialsPrice: 0, totalPrice: 800, paymentMethod: null, isPaid: false, receiptNumber: null, notes: "", items: [] },
    { customerID: 2, jobTypeID: 2, workerID: 3, jobDate: stamp(dayAt(-3, 10, 0)), address: "אזור תעשייה פולג, נתניה", description: "צביעת משרד מנהל האתר", status: "SCHEDULED", workPrice: 800, materialsPrice: 0, totalPrice: 800, paymentMethod: null, isPaid: false, receiptNumber: null, notes: "", items: [] },
    { customerID: 3, jobTypeID: 3, workerID: 4, jobDate: stamp(dayAt(-1, 14, 0)), address: "ויצמן 8, נתניה", description: "הרכבת ארון אמבטיה", status: "SCHEDULED", workPrice: 200, materialsPrice: 0, totalPrice: 200, paymentMethod: null, isPaid: false, receiptNumber: null, notes: "", items: [] },
    { customerID: 4, jobTypeID: 4, workerID: 3, jobDate: stamp(dayAt(-2, 12, 30)), address: "סוקולוב 41, נתניה", description: "נזילה מתחת לכיור", status: "SCHEDULED", workPrice: 220, materialsPrice: 0, totalPrice: 220, paymentMethod: null, isPaid: false, receiptNumber: null, notes: "", items: [] },
  ];
  liveJobs.forEach((j) => handymanJobs.push({ ...j, jobID: jobId++ }));

  // ---- a received purchase order (adds IN) + a pending one ----
  const recDate = dayAt(20, 8, 0);
  const recItems = [
    { lineID: 1, productID: 1, quantity: 12, itemCost: 110, totalLineCost: 1320 },
    { lineID: 2, productID: 2, quantity: 24, itemCost: 26, totalLineCost: 624 },
  ];
  recItems.forEach((it) =>
    out.push({ historyID: 0, productID: it.productID, employeeID: 1, actionType: "In", quantity: it.quantity, date: stamp(recDate), notes: "קבלת הזמנת רכש #1" })
  );
  supplierOrders.push({
    orderID: 1, supplierID: 1, employeeID: 1, orderDate: stamp(recDate), deliveryDate: stamp(dayAt(18, 9, 0)),
    status: "RECEIVED", totalCost: 1944, notes: "חידוש מלאי צבעים", items: recItems,
  });
  supplierOrders.push({
    orderID: 2, supplierID: 3, employeeID: 1, orderDate: stamp(dayAt(2, 10, 0)), deliveryDate: null,
    status: "SENT", totalCost: 747, notes: "ברזים + סיליקון",
    items: [
      { lineID: 1, productID: 7, quantity: 3, itemCost: 149, totalLineCost: 447 },
      { lineID: 2, productID: 6, quantity: 10, itemCost: 17, totalLineCost: 170 },
    ],
  });

  // ---- opening 'In' so that ΣIn − ΣOut === CURRENT_TARGET exactly ----
  const net: Record<number, number> = {};
  out.forEach((m) => {
    net[m.productID] = (net[m.productID] ?? 0) + (m.actionType === "In" ? m.quantity : -m.quantity);
  });
  const opening = dayAt(50, 8, 0);
  products.forEach((p) => {
    const need = CURRENT_TARGET[p.productID] - (net[p.productID] ?? 0);
    if (need > 0) {
      stockHistory.push({ historyID: hid++, productID: p.productID, employeeID: 1, actionType: "In", quantity: need, date: stamp(opening), notes: "ספירת פתיחה" });
    }
  });
  // append the generated movements (sorted by date) with real ids
  out
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((m) => stockHistory.push({ ...m, historyID: hid++ }));

  // ---- recompute derived quantityInStore from the ledger ----
  recompute(products, stockHistory);

  return {
    employees: EMPLOYEES.map((e) => ({ ...e })),
    customers: CUSTOMERS.map((c) => ({ ...c })),
    categories: CATEGORIES.map((c) => ({ ...c })),
    products,
    stockHistory,
    suppliers: SUPPLIERS.map((s) => ({ ...s })),
    supplierItems: SUPPLIER_ITEMS.map((s) => ({ ...s })),
    supplierOrders,
    reservations: [
      { reservationID: 1, productID: 7, customerID: 2, quantity: 2, reservedAt: stamp(dayAt(1, 12, 0)), expiresAt: stamp(dayAt(-3, 12, 0)), status: "ACTIVE", notes: "שמור לפרויקט שיפוץ" },
      { reservationID: 2, productID: 1, customerID: 5, quantity: 4, reservedAt: stamp(dayAt(0, 10, 0)), expiresAt: stamp(dayAt(-2, 10, 0)), status: "ACTIVE", notes: "" },
    ],
    storeSales,
    jobTypes: JOB_TYPES.map((j) => ({ ...j })),
    handymanJobs,
    outbox: [],
  };
}

/** The ledger is the single source of truth — recompute every product. */
export function recompute(products: Product[], ledger: StockMovement[]) {
  const byProd: Record<number, number> = {};
  for (const m of ledger) {
    byProd[m.productID] = (byProd[m.productID] ?? 0) + (m.actionType === "In" ? m.quantity : -m.quantity);
  }
  for (const p of products) {
    p.quantityInStore = byProd[p.productID] ?? 0;
    p.isAvailable = p.quantityInStore > 0;
  }
}
