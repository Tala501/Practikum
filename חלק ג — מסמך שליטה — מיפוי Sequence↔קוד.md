# מסמך שליטה — מיפוי Sequence ↔ קוד (סעיף 8.1, 25%)
### מערכת Tambour DNA · אמיר שפירא · טל אמסלם · אופק רובינוביץ׳
**מטרת המסמך:** שליטה מוחלטת בהסבר *איפה בדיוק* בקוד יושבת כל הודעה בתרשים הרצף — שם המתודה, הקובץ והשורה, והמעבר בין מתודה למתודה ובין קלאס לקלאס לאורך ציר הזמן. שלושת הרצפים: **FR6** (מכירה), **FR12** (שיבוץ), **FR13** (תיעוד חומרים).

> **מוסכמה:** כל הפניה לקוד היא `קובץ:שורה` בתיקייה `DNA - System/src/domain/`. אומתו ידנית — כל המתודות קיימות, והסדר בקוד זהה לסדר בתרשים.

---

## חלק 0 — מנגנון אחד שמסביר את כל ההצגה (משפט הפתיחה)

ארבע שכבות, וזה כל ה"איך":

```
Actor            Boundary / GUI         Business classes          System (שמירה)
─────            ──────────────         ────────────────          ──────────────
Cashier   ──►    CashRegister    ──►    StoreSale · Product   ──► System.saveSale
Manager   ──►    Scheduler       ──►    HandymanJob           ──► System.saveJob
Handyman  ──►    FieldApp        ──►    HandymanJob · Product ──► System.saveJob
                                                                   ⤷ מאחורי הקלעים: Product.reduceStock (FR7)
```

**הטריק שאי אפשר לפספס:** הקובץ `boundary.ts` הוא **תמלול מילולי של תרשים הרצף**. בכל מתודה, כל הודעה כתובה פעמיים ברצף:
1. `step(ctx, "2.3", "StoreSale", "addItem", …)` — *מצהיר* שההודעה 2.3 נשלחה (זה מה שמוקלט ומוצג חי).
2. `this.sale.addItem(product, qty)` — *מבצע* בפועל את הקריאה למתודה האמיתית.

➡️ **לקרוא את `boundary.ts` מלמעלה למטה = לקרוא את התרשים מלמעלה למטה.** המנגנון `step()` יושב ב‑`runtime.ts:52` ושומר כל הודעה לפי הסדר; מסך `/mapping` (`Mapping.tsx`) מצייר את התרשים משמאל ואת הקוד מימין ומדגיש את גוף המתודה שמתאים להודעה שנבחרה.

**משפט פתיחה לכיתה:**
> "כל הודעה בתרשים הרצף היא קריאת מתודה אמיתית בקוד, באותו שם ובאותו סדר. ה‑boundary מצהיר על ההודעה ואז מפעיל אותה — אז מעבר על הקוד מלמעלה למטה הוא בדיוק מעבר על התרשים. אני אדגים את זה הודעה‑אחר‑הודעה."

---

## חלק 1 — תסריט דיבור מלא (הודעה‑אחר‑הודעה)

לכל הודעה: **בתרשים** (מאיפה לאן + סוג החץ) · **בקוד** (קובץ:שורה) · **אומרים** (משפט מוכן).
סוגי חצים: ◄── סינכרוני · ⇠⇠ return (מקווקו) · «create» יצירת אובייקט · ↺ self (פלט ל‑GUI).

### FR6 — ביצוע מכירה ותשלום  ·  אקטור: Cashier  ·  Boundary: CashRegister

**1 · open new sale** — `Cashier ──► CashRegister`, «create» StoreSale
- בקוד: `CashRegister.openNewSale` — `boundary.ts:28`. ה‑«create» בשורה 30: `new StoreSale(...)` → constructor `StoreSale.ts:62`.
- אומרים: "הקופאי פותח מכירה חדשה. ה‑boundary, CashRegister, יוצר אובייקט `StoreSale` — זה החץ ה‑«create» בתרשים, וזו בדיוק שורת `new StoreSale`."

**2 · scan product** `[loop for each product]` — `Cashier ──► CashRegister`
- בקוד: `CashRegister.scanProduct` — `boundary.ts:41`.
- אומרים: "מתחילה לולאה — לכל מוצר שנסרק. הקופאי סורק; נכנסים למתודה `scanProduct`."

**2.1 · getProduct(code)** — `CashRegister ──► Product`
- בקוד: הקריאה ב‑`boundary.ts:44` → מקבל `Product.getProduct` **static** — `Product.ts:15`.
- אומרים: "ה‑boundary שואל את מחלקת `Product` מי המוצר לפי הברקוד. זו מתודה **סטטית** — אנחנו מחפשים מוצר במאגר, עוד אין לנו אובייקט מוצר ביד."

**2.2 · product** ⇠⇠ (return) — `Product ──► CashRegister`
- בקוד: ערך ההחזרה של `getProduct`, `boundary.ts:45‑46`.
- אומרים: "המוצר חוזר. החץ מקווקו כי זו תשובה/return, לא קריאה חדשה."

**2.3 · addItem(product, qty)** — `CashRegister ──► StoreSale`
- בקוד: `boundary.ts:52` → מקבל `StoreSale.addItem` — `StoreSale.ts:80`.
- אומרים: "ה‑boundary מוסיף את המוצר למכירה. שימו לב — ההודעה נשלחת ל‑`StoreSale` (האובייקט הראשי), לא לשורת המכירה. ה‑StoreSale הוא שמנהל את השורות שלו."

**2.4 · showSubtotal()** ↺ self — `CashRegister ──► CashRegister`
- בקוד: `boundary.ts:54` → `showSubtotal` ב‑`boundary.ts:78` (קורא `StoreSale.calculateTotal` — `StoreSale.ts:100`).
- אומרים: "חץ עצמי = פלט למסך. ה‑GUI מציג סכום ביניים. סוף איטרציית הלולאה — חוזרים ל‑2 לעוד מוצר."

**3 · remove product** `[opt — cashier remove item]` — `Cashier ──► CashRegister`
- בקוד: `CashRegister.removeItem` — `boundary.ts:58`.
- אומרים: "קטע אופציונלי (`opt`) — רק אם הקופאי מסיר פריט."

**3.1 · deleteItem(product, qty)** — `CashRegister ──► StoreSale`
- בקוד: `boundary.ts:61` → `StoreSale.deleteItem` — `StoreSale.ts:92`.
- אומרים: "שוב — ההודעה ל‑`StoreSale`, והוא מסיר את השורה אצלו."

**3.2 · showSubtotal()** ↺ self — `boundary.ts:62‑63` — "מרעננים את הסכום על המסך."

**4 · pay** — `Cashier ──► CashRegister`
- בקוד: `CashRegister.pay` — `boundary.ts:67`.
- אומרים: "הקופאי לוחץ תשלום — יוצאים מהלולאה לשלב הסגירה."

**4.1 · processPayment(method)** — `CashRegister ──► StoreSale`
- בקוד: `boundary.ts:70` → `StoreSale.processPayment` — `StoreSale.ts:108`.
- אומרים: "ה‑StoreSale קולט אמצעי תשלום, מסמן שולם ומפיק מספר קבלה."

**4.2 · saveSale()** — `CashRegister ──► System`
- בקוד: `boundary.ts:72` → `System.saveSale` — `System.ts:16`. **מאחורי הקלעים (FR7):** ה‑System עובר על שורות המכירה וקורא `Product.reduceStock` — `Product.ts:26` — לכל שורה.
- אומרים: "כאן נכנס ה‑lifeline של `System` — שכבת השמירה. הוא שומר את המכירה, **ובאותה טרנזקציה מוריד מלאי אוטומטית** לכל מוצר — זה ה‑FR7 שמופיע בתרשים כהערה 'מאחורי הקלעים'."

**4.3 · showReceipt()** ↺ self — `boundary.ts:74` → `showReceipt` `boundary.ts:81` — "ה‑GUI מציג קבלה. סוף הרצף."

---

### FR12 — שיבוץ עבודת שטח  ·  אקטור: Manager  ·  Boundary: Scheduler

**1 · enter job details** — `Manager ──► Scheduler`, «create» HandymanJob
- בקוד: `Scheduler.enterJobDetails` — `boundary.ts:96`. ה‑«create» בשורה 98: `new HandymanJob(...)` → constructor `HandymanJob.ts:78`.
- אומרים: "המנהל מזין פרטי עבודה; ה‑Scheduler יוצר אובייקט `HandymanJob` חדש."

**1.2 · checkConflict()** — `Scheduler ──► HandymanJob`
- בקוד: `boundary.ts:100` → `HandymanJob.checkConflict` — `HandymanJob.ts:106`.
- אומרים: "ה‑Scheduler שואל את העבודה עצמה: האם יש לעובד הזה עבודה חופפת בזמן? הלוגיקה יושבת על `HandymanJob` כי זה המידע שלה."

**1.3 · hasConflict : boolean** ⇠⇠ (return) — `HandymanJob ──► Scheduler`
- בקוד: ערך ההחזרה, `boundary.ts:101‑102`.
- אומרים: "חוזר ערך בוליאני — יש/אין התנגשות. החץ מקווקו = return."

**2 · confirm** `[alt — no conflict]` — `Manager ──► Scheduler`
- בקוד: `Scheduler.confirm` — `boundary.ts:107`. ה‑`if (this.hasConflict)` בשורה 109 הוא ה‑`alt` של התרשים.
- אומרים: "כאן מתפצל ה‑`alt`. הענף הראשון — אין התנגשות — והמנהל מאשר."

**2.1 · schedule()** — `Scheduler ──► HandymanJob`
- בקוד: `boundary.ts:115` → `HandymanJob.schedule` — `HandymanJob.ts:127`.
- אומרים: "מאשרים את העבודה — הסטטוס עובר ל‑SCHEDULED ונחתמת חותמת זמן."

**2.2 · notifyAssignment(job)** — `Scheduler ──► Handyman`
- בקוד: `boundary.ts:117` → `Handyman.notifyAssignment` — `actors.ts:16`.
- אומרים: "מודיעים להנדי‑מן המשובץ. זה ה‑lifeline היחיד מבין האקטורים שמופיע גם כמקבל הודעה — כי שולחים לו הודעה (מייל שיבוץ)."

**2.3 · saveJob()** — `Scheduler ──► System`
- בקוד: `boundary.ts:119` → `System.saveJob` — `System.ts:30`.
- אומרים: "ה‑System שומר את העבודה המתוזמנת."

**2.4 · showSuccess()** ↺ self — `boundary.ts:121` → `showSuccess` `boundary.ts:126` — "ה‑GUI מציג הצלחה. סוף הענף החיובי."

**3 · showError()** `[alt — conflict]` ↺ self — `Scheduler ──► Scheduler`
- בקוד: הענף השני, `boundary.ts:110‑111` → `showError` `boundary.ts:129`.
- אומרים: "הענף השני של ה‑`alt` — יש התנגשות, מציגים שגיאה ולא שומרים כלום."

---

### FR13 — תיעוד חומרים בשטח  ·  אקטור: Handyman  ·  Boundary: FieldApp

**1 · open job (jobID)** — `Handyman ──► FieldApp`
- בקוד: `FieldApp.openJob` — `boundary.ts:143`.
- אומרים: "ההנדי‑מן פותח עבודה קיימת מהאפליקציה בשטח."

**1.1 · getJob(jobID)** — `FieldApp ──► HandymanJob`
- בקוד: `boundary.ts:146` → `HandymanJob.getJob` **static** — `HandymanJob.ts:99`.
- אומרים: "טוענים עבודה **שכבר שובצה** ב‑FR12. לכן `getJob` **סטטי** — אנחנו שולפים עבודה קיימת מהמאגר, לא יוצרים חדשה."

**1.2 · job details** ⇠⇠ (return) — `HandymanJob ──► FieldApp` — ערך ההחזרה, `boundary.ts:147`.

**1.3 · showJob()** ↺ self — `boundary.ts:149` → `showJob` `boundary.ts:181` — "ה‑GUI מציג את פרטי העבודה."

**2 · add Material** `[loop for each material]` — `Handyman ──► FieldApp`
- בקוד: `FieldApp.addMaterialInput` — `boundary.ts:155`.
- אומרים: "מתחילה לולאת חומרים — לכל חומר שנוסף לעבודה."

**2.1 · getProduct(code)** — `FieldApp ──► Product` — `boundary.ts:159` → `Product.getProduct` `Product.ts:15`.
- אומרים: "אותה מתודה בדיוק כמו ב‑FR6 — שימוש חוזר באותו `getProduct`."

**2.2 · product** ⇠⇠ (return) — `Product ──► FieldApp` — `boundary.ts:160`.

**2.3 · addMaterial(product, qty)** — `FieldApp ──► HandymanJob`, «create» JobItem
- בקוד: `boundary.ts:163` → `HandymanJob.addMaterial` — `HandymanJob.ts:134` (יוצר `JobItem` בפנים).
- אומרים: "ההודעה נשלחת ל‑`HandymanJob`, והוא יוצר בעצמו את שורת החומר `JobItem`. **זו נקודה חשובה:** האחריות על ה‑job, לא על שורת החומר — לכן `addMaterial` יושב על `HandymanJob`."

**2.4 · showUpdate()** ↺ self — `boundary.ts:165` → `showUpdate` `boundary.ts:184` — "מציגים סכום חומרים מעודכן. סוף איטרציה."

**3 · finish** — `Handyman ──► FieldApp` — `FieldApp.finish` `boundary.ts:170`.
- אומרים: "ההנדי‑מן מסיים את העבודה."

**3.1 · saveJob()** — `FieldApp ──► System`
- בקוד: `boundary.ts:174` → `System.saveJob(job, { deductMaterials: true })` — `System.ts:30`. כאן `reduceStock` (`Product.ts:26`) מורידה את החומרים מהמלאי.
- אומרים: "ה‑System שומר ובסיום **מוריד מהמלאי את כל החומרים שנוצלו** — אותו מנגנון ledger כמו במכירה."

**3.2 · showConfirmation()** ↺ self — `boundary.ts:176` → `showConfirmation` `boundary.ts:187` — "אישור על המסך. סוף הרצף."

---

## חלק 2 — טבלת Cheat‑Sheet (דף אחד להחזיק ביד)

### FR6 — מכירה ותשלום
| # | הודעה | class → class | קוד |
|---|---|---|---|
| 1 | open new sale «create» | Cashier → CashRegister | boundary.ts:28 · openNewSale |
| 2 | scan product [loop] | Cashier → CashRegister | boundary.ts:41 · scanProduct |
| 2.1 | getProduct(code) | CashRegister → Product | Product.ts:15 · getProduct «static» |
| 2.2 | product (return) | Product → CashRegister | boundary.ts:45 |
| 2.3 | addItem(product, qty) | CashRegister → StoreSale | StoreSale.ts:80 · addItem |
| 2.4 | showSubtotal() ↺ | CashRegister | boundary.ts:78 · showSubtotal |
| 3 | remove product [opt] | Cashier → CashRegister | boundary.ts:58 · removeItem |
| 3.1 | deleteItem(product, qty) | CashRegister → StoreSale | StoreSale.ts:92 · deleteItem |
| 3.2 | showSubtotal() ↺ | CashRegister | boundary.ts:78 |
| 4 | pay | Cashier → CashRegister | boundary.ts:67 · pay |
| 4.1 | processPayment(method) | CashRegister → StoreSale | StoreSale.ts:108 · processPayment |
| 4.2 | saveSale() → reduceStock (FR7) | CashRegister → System (→ Product) | System.ts:16 · saveSale · Product.ts:26 |
| 4.3 | showReceipt() ↺ | CashRegister | boundary.ts:81 · showReceipt |

### FR12 — שיבוץ עבודת שטח
| # | הודעה | class → class | קוד |
|---|---|---|---|
| 1 | enter job details «create» | Manager → Scheduler | boundary.ts:96 · enterJobDetails |
| 1.2 | checkConflict() | Scheduler → HandymanJob | HandymanJob.ts:106 · checkConflict |
| 1.3 | hasConflict : boolean (return) | HandymanJob → Scheduler | boundary.ts:101 |
| 2 | confirm [alt no‑conflict] | Manager → Scheduler | boundary.ts:107 · confirm |
| 2.1 | schedule() | Scheduler → HandymanJob | HandymanJob.ts:127 · schedule |
| 2.2 | notifyAssignment(job) | Scheduler → Handyman | actors.ts:16 · notifyAssignment |
| 2.3 | saveJob() | Scheduler → System | System.ts:30 · saveJob |
| 2.4 | showSuccess() ↺ | Scheduler | boundary.ts:126 · showSuccess |
| 3 | showError() [alt conflict] ↺ | Scheduler | boundary.ts:129 · showError |

### FR13 — תיעוד חומרים בשטח
| # | הודעה | class → class | קוד |
|---|---|---|---|
| 1 | open job (jobID) | Handyman → FieldApp | boundary.ts:143 · openJob |
| 1.1 | getJob(jobID) | FieldApp → HandymanJob | HandymanJob.ts:99 · getJob «static» |
| 1.2 | job details (return) | HandymanJob → FieldApp | boundary.ts:147 |
| 1.3 | showJob() ↺ | FieldApp | boundary.ts:181 · showJob |
| 2 | add Material [loop] | Handyman → FieldApp | boundary.ts:155 · addMaterialInput |
| 2.1 | getProduct(code) | FieldApp → Product | Product.ts:15 · getProduct |
| 2.2 | product (return) | Product → FieldApp | boundary.ts:160 |
| 2.3 | addMaterial «create» JobItem | FieldApp → HandymanJob | HandymanJob.ts:134 · addMaterial |
| 2.4 | showUpdate() ↺ | FieldApp | boundary.ts:184 · showUpdate |
| 3 | finish | Handyman → FieldApp | boundary.ts:170 · finish |
| 3.1 | saveJob() → reduceStock | FieldApp → System (→ Product) | System.ts:30 · saveJob · Product.ts:26 |
| 3.2 | showConfirmation() ↺ | FieldApp | boundary.ts:187 · showConfirmation |

---

## חלק 3 — תרגול שו״ת עם המרצה (שאלות שצפויות ליפול)

**ש: למה החץ של ההודעה מקווקו?**
ת: זה חץ של **return / אחזור נתונים**. למשל `2.2 product` ב‑FR6 — תשובה חוזרת מ‑`getProduct`, לא קריאה חדשה.

**ש: מה זה החץ העצמי (לולאה קטנה על אותו אובייקט)?**
ת: זה **self‑message** — קריאה של ה‑GUI לעצמו, בדרך כלל **הצגת פלט** (`showSubtotal`, `showReceipt`, `showJob`). בקוד זו קריאה כמו `this.showSubtotal()`.

**ש: למה `getProduct` ו‑`getJob` הן static?**
ת: כי בנקודה הזו **עוד אין לנו את האובייקט ביד** — אנחנו מחפשים/טוענים אותו מהמאגר. `getProduct` שולף מוצר לפי ברקוד; `getJob` טוען עבודה שכבר שובצה ב‑FR12. אובייקט שלא קיים עדיין לא יכול לקבל הודעת מופע. הקוד: `Product.ts:15`, `HandymanJob.ts:99`.

**ש: למה `addItem`/`deleteItem` נשלחות ל‑`StoreSale` ולא ל‑`StoreSaleItem`? ולמה `addMaterial` ל‑`HandymanJob` ולא ל‑`JobItem`?**
ת: עיקרון **אחריות** — האובייקט המצרף (aggregate root) מנהל את השורות שלו. ה‑`StoreSale` יוצר ומנהל את שורות המכירה; ה‑`HandymanJob` יוצר את ה‑`JobItem` בעצמו (`HandymanJob.ts:134`). זה אחד התיקונים שסימנו בתרשים המחלקות — העברנו את `addMaterial` מ‑`JobItem` ל‑`HandymanJob`.

**ש: מאיפה הגיעה מחלקת `System`? היא לא הייתה בתרשים המקורי.**
ת: ה‑lifeline של `System` מופיע **בשלושת תרשימי הרצף** (ההודעות `saveSale`/`saveJob`). אם יש lifeline בתרשים — חייבת להיות מחלקה בקוד. לכן הוספנו את המחלקה `«System»` (`System.ts`) וסימנו אותה בצבע כתוספת בתרשים המחלקות.

**ש: איפה ה‑FR7 (הורדת מלאי)? הוא לא רצף נפרד.**
ת: הוא קורה **מאחורי הקלעים** בתוך `System.saveSale` (`System.ts:16`) ו‑`System.saveJob` (`System.ts:30`), שקוראים ל‑`Product.reduceStock` (`Product.ts:26`). בתרשים זו ההערה ליד 4.2 / 3.1. ההורדה היא תנועה ב‑ledger אחד (`StockHistory`) — מקור אמת יחיד למלאי.

**ש: התרשים מראה הודעה אחת `scan product` עם תת‑הודעות — בקוד זה שתי מתודות (`scanProduct` ואז `addItem`). למה?**
ת: ה‑boundary מפצל לשתי מתודות לנוחות ה‑UI (קודם סורקים ומציגים, אז מוסיפים), אבל ה‑`step()` פולט את ההודעות **בסדר המדויק של התרשים**: 2 → 2.1 → 2.2 → 2.3 → 2.4. הסדר נשמר.

**ש: איפה ה‑`loop` / `alt` / `opt` של התרשים נמצאים בקוד?**
ת: `loop` = לולאת ה‑UI שקוראת ל‑`scanProduct`/`addMaterialInput` שוב ושוב. `alt` של FR12 = ה‑`if (this.hasConflict)` ב‑`boundary.ts:109`. `opt` של FR6 = המתודה `removeItem` שנקראת רק אם הקופאי בוחר להסיר.

**ש: תוכיח שזה רץ באמת ולא סטטי.**
ת: במסך `/mapping` לוחצים "המרצה בוחר דרישה", צועדים הודעה‑הודעה, וכל הודעה מדגישה את גוף המתודה האמיתי בקובץ. בנוסף, מסך ה‑DB‑proof מראה אילו שורות התעדכנו בפועל אחרי הרצה, עם חותמת זמן לרמת השנייה.

---

## חלק 4 — איך לפרק את זה לשקופיות PowerPoint

1. **שקופית מנגנון (חלק 0):** דיאגרמת 4 השכבות + "boundary = תמלול התרשים" + צילום מסך של `/mapping`.
2. **3× שקופית רצף (אחת לכל FR):** משמאל תמונת תרשים הרצף, מימין טבלת ה‑cheat‑sheet של אותו FR (חלק 2). זו שקופית ה"מיפוי" המרכזית.
3. **שקופית "מאחורי הקלעים" (FR7):** `saveSale/saveJob → reduceStock → StockHistory ledger`.
4. **שקופית שו״ת (חלק 3):** 4–5 השאלות החזקות, כהכנה לשאלות המרצה.
5. **הדגמה חיה:** מעבר למערכת — `/mapping` + הרצת flow אמיתי + DB‑proof.

> בזמן ההדגמה החיה אומרים את משפט הפתיחה מחלק 0, ואז נותנים למרצה לבחור FR ב‑"המרצה בוחר דרישה" וצועדים הודעה‑הודעה לפי התסריט בחלק 1.
