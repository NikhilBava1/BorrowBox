const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const env = require("../config/env");

function ensureUploadDir(subdir = "") {
  const targetDir = subdir ? path.join(env.uploadDir, subdir) : env.uploadDir;
  fs.mkdirSync(targetDir, { recursive: true });
  return targetDir;
}

class LocalStorageAdapter {
  async saveBuffer({ buffer, originalName, subdir = "items" }) {
    const dir = ensureUploadDir(subdir);
    const ext = path.extname(originalName || ".png").toLowerCase() || ".png";
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    const fullPath = path.join(dir, filename);
    await fs.promises.writeFile(fullPath, buffer);
    const storageKey = `${subdir}/${filename}`;
    return {
      storageKey,
      url: `/uploads/${storageKey}`
    };
  }

  async deleteFile(storageKey) {
    if (!storageKey) return;
    const normalized = storageKey.replace(/^\/+uploads\/+/, "");
    const targetPath = path.resolve(env.uploadDir, normalized);
    if (!targetPath.startsWith(env.uploadDir)) return;
    try {
      await fs.promises.unlink(targetPath);
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }
  }
}

function createStorageAdapter() {
  // Pluggable storage abstraction: local disk by default; S3/Cloudinary adapters can be swapped here via STORAGE_DRIVER.
  if (env.storageDriver === "local") {
    return new LocalStorageAdapter();
  }
  return new LocalStorageAdapter();
}

module.exports = createStorageAdapter();

