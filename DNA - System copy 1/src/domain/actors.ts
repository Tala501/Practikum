/**
 * Employee actors — module 1 of the Class Diagram. Of the three flows only
 * Handyman appears as a Sequence lifeline (FR12 notifies the assigned worker),
 * so it is the one with live behaviour here. notifyAssignment also doubles as a
 * bonus tool (§8): it prepares a real assignment e-mail with a timestamp.
 */
import { type Ctx, now } from "./runtime";
import type { HandymanJob } from "./HandymanJob";
import type { OutboundEmail } from "@/lib/types";

export class Handyman {
  constructor(private ctx: Ctx, public employeeID: number) {}

  /** FR12 2.2 — notify the worker that a job was assigned to them. */
  // @seq fr12:2.2
  notifyAssignment(job: HandymanJob): OutboundEmail {
    const emp = this.ctx.db.employees.find((e) => e.employeeID === this.employeeID);
    const cust = this.ctx.db.customers.find((c) => c.customerID === job.customerID);
    const jt = this.ctx.db.jobTypes.find((t) => t.typeID === job.jobTypeID);
    const email: OutboundEmail = {
      to: emp?.email ?? "",
      subject: `שיבוץ עבודה חדשה — ${jt?.typeName ?? ""}`,
      body:
        `שלום ${emp?.firstName ?? ""},\n` +
        `שובצת לעבודה: ${jt?.typeName ?? ""}` +
        (cust ? ` אצל ${cust.firstName} ${cust.lastName}` : "") +
        `.\nכתובת: ${job.address}\nמועד: ${job.jobDate}\n\n— מערכת טמבור DNA`,
      at: now(),
    };
    this.ctx.db.outbox.push(email);
    return email;
  }
}
