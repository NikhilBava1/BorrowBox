const db = require("../config/db");
const AppError = require("../utils/AppError");
const { ACCESS_COOKIE_NAME } = require("../utils/cookies");
const { verifyAccessToken } = require("../utils/jwt");

function extractAccessToken(req) {
  if (req.cookies && req.cookies[ACCESS_COOKIE_NAME]) {
    return req.cookies[ACCESS_COOKIE_NAME];
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return null;
}

async function resolveUserFromToken(token) {
  const payload = verifyAccessToken(token);
  const { rows } = await db.query(
    `SELECT * FROM \`User\` WHERE \`id\` = ? AND \`deletedAt\` IS NULL LIMIT 1`,
    [payload.sub]
  );
  const user = rows[0];
  if (!user) {
    throw new AppError("Account not found.", 401);
  }
  if (!user.isActive) {
    throw new AppError("Your account has been deactivated. Contact an administrator.", 403);
  }
  return {
    ...user,
    isActive: Boolean(user.isActive)
  };
}

async function authenticate(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      throw new AppError("Authentication required. Please log in.", 401);
    }
    req.user = await resolveUserFromToken(token);
    return next();
  } catch (error) {
    if (error instanceof AppError) return next(error);
    return next(new AppError("Session expired or invalid. Please log in again.", 401));
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (token) {
      req.user = await resolveUserFromToken(token);
    }
  } catch (_error) {
    req.user = null;
  }
  return next();
}

function requireRole(...roles) {
  return function roleMiddleware(req, _res, next) {
    if (!req.user) {
      return next(new AppError("Authentication required.", 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError("You do not have permission to perform this action.", 403));
    }
    return next();
  };
}

module.exports = {
  authenticate,
  optionalAuth,
  requireRole
};
