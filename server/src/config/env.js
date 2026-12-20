const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value).toLowerCase() === "true";
}

function parseNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const NODE_ENV = process.env.NODE_ENV || "development";
const PORT = parseNumber(process.env.PORT, 5000);
const APP_URL = process.env.APP_URL || `http://localhost:${PORT}`;

const env = {
  nodeEnv: NODE_ENV,
  isProd: NODE_ENV === "production",
  isTest: NODE_ENV === "test",
  port: PORT,
  appUrl: APP_URL,
  databaseUrl: process.env.DATABASE_URL || "",
  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || "dev-only-borrowbox-access-secret-change-in-prod",
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || "dev-only-borrowbox-refresh-secret-change-in-prod",
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  jwtRefreshSessionDays: parseNumber(process.env.JWT_REFRESH_SESSION_DAYS, 1),
  jwtRefreshRememberDays: parseNumber(process.env.JWT_REFRESH_REMEMBER_DAYS, 7),
  corsOrigins: (process.env.CORS_ORIGIN || APP_URL)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  cookieSecure: parseBoolean(process.env.COOKIE_SECURE, NODE_ENV === "production"),
  cookieSameSite: process.env.COOKIE_SAME_SITE || "lax",
  storageDriver: process.env.STORAGE_DRIVER || "local",
  uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR || "uploads"),
  maxUploadSizeMb: parseNumber(process.env.MAX_UPLOAD_SIZE_MB, 5),
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: parseNumber(process.env.SMTP_PORT, 587),
    secure: parseBoolean(process.env.SMTP_SECURE, false),
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "BorrowBox <no-reply@borrowbox.edu>"
  },
  rateLimitWindowMs: parseNumber(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  rateLimitMax: parseNumber(process.env.RATE_LIMIT_MAX, 300),
  authRateLimitMax: parseNumber(process.env.AUTH_RATE_LIMIT_MAX, 20),
  cronOverdueSchedule: process.env.CRON_OVERDUE_SCHEDULE || "0 8 * * *",
  enableCron: parseBoolean(process.env.ENABLE_CRON, true)
};

module.exports = env;

