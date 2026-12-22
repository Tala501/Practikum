/**
 * Read-only helper for the scheduler's live conflict preview. It runs the very
 * same HandymanJob.checkConflict() the FR12 flow uses, but against the real DB
 * without mutating or committing — so the modal can warn the manager before
 * they press confirm.
 */
import type { Database } from "@/lib/types";
import { makeCtx, nextId } from "./runtime";
import { HandymanJob, type JobInit } from "./HandymanJob";

export function previewConflict(db: Database, input: Omit<JobInit, "jobID">): HandymanJob | null {
  const ctx = makeCtx(db, "fr12");
  const job = new HandymanJob(ctx, { jobID: nextId(db.handymanJobs, "jobID"), ...input });
  return job.checkConflict() ? findClash(db, job) : null;
}

function findClash(db: Database, job: HandymanJob): HandymanJob | null {
  const ctx = makeCtx(db, "fr12");
  const start = new Date(job.jobDate.replace(" ", "T")).getTime();
  const end = start + job.duration() * 60000;
  const row =
    db.handymanJobs.find((j) => {
      if (j.workerID !== job.workerID) return false;
      if (j.status === "COMPLETED" || j.status === "CANCELLED") return false;
      const s = new Date(j.jobDate.replace(" ", "T")).getTime();
      const d = db.jobTypes.find((t) => t.typeID === j.jobTypeID)?.timeInMinutes ?? 60;
      return start < s + d * 60000 && s < end;
    }) ?? null;
  return row ? new HandymanJob(ctx, row) : null;
}
