const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const swaggerUi = require("swagger-ui-express");

const env = require("./src/config/env");
const swaggerSpec = require("./src/config/swagger");
const apiRoutes = require("./src/routes");
const sanitizeInput = require("./src/middlewares/sanitize");
const { apiRateLimiter } = require("./src/middlewares/rateLimiter");
const errorHandler = require("./src/middlewares/errorHandler");
const { sendError } = require("./src/utils/apiResponse");

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "https://cdn.jsdelivr.net"],
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://cdn.jsdelivr.net",
          "https://fonts.googleapis.com"
        ],
        fontSrc: [
          "'self'",
          "https://cdn.jsdelivr.net",
          "https://fonts.gstatic.com",
          "data:"
        ],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        connectSrc: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false
  })
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true
  })
);

if (!env.isTest) {
  app.use(morgan(env.isProd ? "combined" : "dev"));
}

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());
app.use(sanitizeInput);

app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use("/api/v1", apiRateLimiter, apiRoutes);

app.use("/uploads", express.static(env.uploadDir));
app.use(express.static(path.resolve(__dirname, "../public")));

app.use("/api", (_req, res) => {
  return sendError(res, {
    statusCode: 404,
    message: "API endpoint not found.",
    errors: []
  });
});

app.use(errorHandler);

module.exports = app;

