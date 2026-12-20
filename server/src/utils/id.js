const crypto = require("crypto");

function generateId(prefix = "id") {
  return `${prefix}_${crypto.randomBytes(10).toString("hex")}`;
}

module.exports = {
  generateId
};

