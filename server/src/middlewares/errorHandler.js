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

function extractMysqlUniqueField(err) {
  const msg = String(err.sqlMessage || err.message || "");
  if (msg.includes("User_email_key")) return "email";
  if (msg.includes("User_studentId_key")) return "studentId";
  if (msg.includes("Review_borrowRequestId_reviewerId_key")) return "borrowRequestId";
  const match = msg.match(/for key '([^']+)'/i);
  if (match && match[1]) {
    return match[1].split(".").pop().replace(/_key$/i, "");
  }
  return "field";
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

  // MySQL duplicate entry error
  if (err?.code === "ER_DUP_ENTRY" || err?.errno === 1062) {
    const field = extractMysqlUniqueField(err);
    const message = `An account or record with this ${field} already exists.`;
    return sendError(res, {
      statusCode: 409,
      message,
      errors: [{ field, message }]
    });
  }

  // MySQL foreign key constraint error
  if (err?.code === "ER_NO_REFERENCED_ROW_2" || err?.errno === 1452) {
    return sendError(res, {
      statusCode: 400,
      message: "Referenced record does not exist.",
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
