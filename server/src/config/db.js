const { PrismaClient } = require("@prisma/client");
const env = require("./env");

const globalForPrisma = global;

const prisma =
  globalForPrisma.__borrowboxPrisma ||
  new PrismaClient({
    log: env.isProd ? ["error"] : ["warn", "error"]
  });

if (!env.isProd) {
  globalForPrisma.__borrowboxPrisma = prisma;
}

module.exports = prisma;

