import { startJobs } from "@/lib/jobs/boss";
import { registerHandlers } from "@/lib/jobs/handlers";
import { scheduleDigestJob } from "@/lib/jobs/scheduler";

let started = false;

export async function ensureJobsStarted() {
  if (started) return;
  started = true;
  await startJobs();
  await registerHandlers();
  await scheduleDigestJob();
}
