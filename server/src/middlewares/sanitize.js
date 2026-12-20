const PASSWORD_KEYS = new Set(["password", "confirmPassword", "currentPassword", "newPassword"]);

function sanitizeValue(value, key = "") {
  if (typeof value === "string") {
    if (PASSWORD_KEYS.has(key)) {
      return value.replace(/\0/g, "");
    }
    return value
      .replace(/\0/g, "")
      .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, "")
      .trim();
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, key));
  }

  if (value && typeof value === "object") {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      clean[k] = sanitizeValue(v, k);
    }
    return clean;
  }

  return value;
}

function sanitizeInput(req, _res, next) {
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === "object") {
    req.query = sanitizeValue(req.query);
  }
  if (req.params && typeof req.params === "object") {
    req.params = sanitizeValue(req.params);
  }
  next();
}

module.exports = sanitizeInput;

