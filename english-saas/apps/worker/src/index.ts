import "dotenv/config";
import { Worker } from "bullmq";
import IORedis from "ioredis";

const connection = new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

const worker = new Worker(
  "english-saas",
  async (job) => {
    switch (job.name) {
      case "billing.webhook.process":
      case "ai.tutor.response":
      case "speech.assessment":
      case "notifications.reminder":
        // TODO: implement idempotent handlers with JobLog persistence.
        console.log("Handling job", job.name, job.id);
        return { ok: true };
      default:
        console.warn("Unknown job", job.name);
        return { ok: false, reason: "unknown_job" };
    }
  },
  { connection },
);

worker.on("completed", (job) => console.log("Job completed", job.name, job.id));
worker.on("failed", (job, err) => console.error("Job failed", job?.name, job?.id, err.message));

console.log("Worker started");
