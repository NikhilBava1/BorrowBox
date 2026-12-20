const app = require("./app");
const env = require("./src/config/env");
const prisma = require("./src/config/db");
const logger = require("./src/utils/logger");
const { startOverdueCronJob } = require("./src/jobs/overdue.job");

let server;
let cronTask = null;

async function start() {
  try {
    await prisma.$connect();
    logger.info("Connected to PostgreSQL via Prisma");
  } catch (error) {
    logger.error("Failed to connect to PostgreSQL", { error: error.message });
    process.exit(1);
  }

  cronTask = startOverdueCronJob();

  server = app.listen(env.port, () => {
    logger.info(`BorrowBox server listening on ${env.appUrl}`, {
      env: env.nodeEnv,
      docs: `${env.appUrl}/api/docs`
    });
  });
}

async function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down gracefully...`);
  if (cronTask && typeof cronTask.stop === "function") {
    cronTask.stop();
  }
  if (server) {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  } else {
    await prisma.$disconnect();
    process.exit(0);
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

start();
