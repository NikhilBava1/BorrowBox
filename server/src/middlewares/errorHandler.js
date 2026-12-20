const { ZodError } = require("zod");
const { MulterError } = require("multer");
const env = require("../config/env");
const logger = require("../utils/logger");
const { sendError } = require("../utils/apiResponse");

function formatZodErrors(zodError) {
  return zodError.issues.map((issue) => ({
    field: issue.path.join(".") || "form",
    message: issue.message
  }));
}

function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return sendError(res, {
      statusCode: 422,
      message: "Validation failed. Please review the highlighted fields.",
      errors: formatZodErrors(err)
    });
  }

  if (err instanceof MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? `File size exceeds the ${env.maxUploadSizeMb}MB limit.`
        : err.message;
    return sendError(res, {
      statusCode: 400,
      message,
      errors: [{ field: err.field || "file", message }]
    });
  }

  if (err?.code === "P2002") {
    const targets = Array.isArray(err.meta?.target) ? err.meta.target : [];
    const field = targets[0] || "field";
    const message = `An account or record with this ${field} already exists.`;
    return sendError(res, {
      statusCode: 409,
      message,
      errors: [{ field, message }]
    });
  }

  if (err?.code === "P2025") {
    return sendError(res, {
      statusCode: 404,
      message: "Requested resource was not found.",
      errors: []
    });
  }

  if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError") {
    return sendError(res, {
      statusCode: 401,
      message: "Invalid or expired authentication token.",
      errors: []
    });
  }

  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    logger.error("Unhandled server error", {
      method: req.method,
      path: req.originalUrl,
      message: err.message,
      stack: env.isProd ? undefined : err.stack
    });
  }

  return sendError(res, {
    statusCode,
    message: statusCode >= 500 && env.isProd ? "Internal server error" : err.message || "Something went wrong",
    errors: Array.isArray(err.errors) ? err.errors : []
  });
}

module.exports = errorHandler;

