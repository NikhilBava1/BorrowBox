const rateLimit = require("express-rate-limit");
const env = require("../config/env");

const apiRateLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.isTest ? 10000 : env.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    data: null,
    message: "Too many requests. Please slow down and try again shortly.",
    errors: []
  }
});

const authRateLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.isTest ? 10000 : env.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    data: null,
    message: "Too many authentication attempts. Please try again after 15 minutes.",
    errors: []
  }
});

module.exports = {
  apiRateLimiter,
  authRateLimiter
};

