import { boss } from "./boss";

export async function scheduleDigestJob() {
  await boss.schedule("digest:send", "0 9 * * *", {});
  console.log("[jobs] digest:send scheduled for 09:00 UTC daily");
}
