const env = require("../config/env");

function format(level, message, meta) {
  const timestamp = new Date().toISOString();
  const metaString = meta ? ` ${JSON.stringify(meta)}` : "";
  return `[${timestamp}] [${level.toUpperCase()}] ${message}${metaString}`;
}

const logger = {
  info(message, meta) {
    if (!env.isTest) {
      console.log(format("info", message, meta));
    }
  },
  warn(message, meta) {
    if (!env.isTest) {
      console.warn(format("warn", message, meta));
    }
  },
  error(message, meta) {
    console.error(format("error", message, meta));
  },
  debug(message, meta) {
    if (!env.isProd && !env.isTest) {
      console.debug(format("debug", message, meta));
    }
  }
};

module.exports = logger;

