import PgBoss from "pg-boss";

const boss = new PgBoss(process.env.DATABASE_URL!);

export async function startJobs() {
  await boss.start();
  console.log("[jobs] pg-boss started");
}

export async function stopJobs() {
  await boss.stop();
}

export { boss };
