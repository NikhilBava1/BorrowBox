const crypto = require("crypto");
const bcrypt = require("bcrypt");
const db = require("../config/db");
const env = require("../config/env");
const AppError = require("../utils/AppError");
const { generateId } = require("../utils/id");
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken
} = require("../utils/jwt");
const { sendPasswordResetEmail } = require("../utils/mailer");
const logger = require("../utils/logger");

const AVATAR_COLORS = ["#3B82F6", "#16A34A", "#F59E0B", "#DC2626", "#8B5CF6", "#0EA5E9"];
const BCRYPT_ROUNDS = 10;

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    fullName: user.fullName,
    studentId: user.studentId,
    email: user.email,
    college: user.college,
    department: user.department,
    year: user.year,
    mobile: user.mobile,
    state: user.state,
    district: user.district,
    city: user.city,
    avatarUrl: user.avatarUrl || null,
    avatarColor: user.avatarColor,
    role: user.role,
    isActive: Boolean(user.isActive),
    rating: Number(user.rating || 0),
    reviewCount: Number(user.reviewCount || 0),
    reliabilityScore: Number(user.reliabilityScore ?? 100),
    createdAt: user.createdAt
  };
}

async function issueTokenPair(
  user,
  { rememberMe = false, userAgent = null, ipAddress = null } = {},
  client = db
) {
  const refreshDays = rememberMe ? env.jwtRefreshRememberDays : env.jwtRefreshSessionDays;
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, refreshDays);
  const expiresAt = new Date(Date.now() + refreshDays * 24 * 60 * 60 * 1000);

  await client.query(
    `INSERT INTO \`RefreshToken\` (\`id\`, \`userId\`, \`tokenHash\`, \`expiresAt\`, \`userAgent\`, \`ipAddress\`)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      generateId("rt"),
      user.id,
      hashToken(refreshToken),
      expiresAt,
      userAgent ? String(userAgent).slice(0, 255) : null,
      ipAddress ? String(ipAddress).slice(0, 64) : null
    ]
  );

  return { accessToken, refreshToken, refreshDays };
}

async function register(input, metadata = {}) {
  const email = input.email.toLowerCase();
  const studentId = input.studentId.trim();

  const existingEmail = await db.query(
    `SELECT \`id\` FROM \`User\` WHERE \`email\` = ? LIMIT 1`,
    [email]
  );
  if (existingEmail.rows.length) {
    throw new AppError("An account with this email already exists.", 409, [
      { field: "email", message: "An account with this email already exists." }
    ]);
  }

  const existingSid = await db.query(
    `SELECT \`id\` FROM \`User\` WHERE \`studentId\` = ? LIMIT 1`,
    [studentId]
  );
  if (existingSid.rows.length) {
    throw new AppError("An account with this Student ID already exists.", 409, [
      { field: "studentId", message: "An account with this Student ID already exists." }
    ]);
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const countRes = await db.query(`SELECT COUNT(*) AS count FROM \`User\``);
  const avatarColor = AVATAR_COLORS[Number(countRes.rows[0]?.count || 0) % AVATAR_COLORS.length];

  const userId = generateId("user");
  await db.query(
    `INSERT INTO \`User\` (
      \`id\`, \`fullName\`, \`studentId\`, \`email\`, \`passwordHash\`, \`college\`,
      \`department\`, \`year\`, \`mobile\`, \`state\`, \`district\`, \`city\`,
      \`avatarColor\`, \`role\`, \`updatedAt\`
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'STUDENT', CURRENT_TIMESTAMP(3))`,
    [
      userId,
      input.fullName,
      studentId,
      email,
      passwordHash,
      input.college,
      input.department,
      input.year,
      input.mobile,
      input.state,
      input.district,
      input.city,
      avatarColor
    ]
  );

  const { rows } = await db.query(`SELECT * FROM \`User\` WHERE \`id\` = ? LIMIT 1`, [userId]);
  const user = rows[0];
  const tokens = await issueTokenPair(user, { ...metadata, rememberMe: false });
  return { user: sanitizeUser(user), ...tokens };
}

async function login({ email, password, rememberMe = false }, metadata = {}) {
  const { rows } = await db.query(
    `SELECT * FROM \`User\` WHERE \`email\` = ? AND \`deletedAt\` IS NULL LIMIT 1`,
    [email.toLowerCase()]
  );
  const user = rows[0];

  if (!user) {
    throw new AppError("Invalid email or password.", 401, [
      { field: "password", message: "Invalid email or password." }
    ]);
  }

  if (!user.isActive) {
    throw new AppError("Your account has been deactivated. Contact an administrator.", 403);
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError("Invalid email or password.", 401, [
      { field: "password", message: "Password does not match this account." }
    ]);
  }

  const tokens = await issueTokenPair(user, { ...metadata, rememberMe });
  return { user: sanitizeUser(user), ...tokens };
}

async function refreshSession(rawRefreshToken, metadata = {}) {
  if (!rawRefreshToken) {
    throw new AppError("Refresh token missing.", 401);
  }

  try {
    verifyRefreshToken(rawRefreshToken);
  } catch (_error) {
    throw new AppError("Invalid or expired refresh token.", 401);
  }

  const incomingHash = hashToken(rawRefreshToken);
  const tokenRes = await db.query(
    `SELECT rt.*,
            u.\`id\` AS u_id, u.\`fullName\` AS u_fullName, u.\`studentId\` AS u_studentId,
            u.\`email\` AS u_email, u.\`college\` AS u_college, u.\`department\` AS u_department,
            u.\`year\` AS u_year, u.\`mobile\` AS u_mobile, u.\`state\` AS u_state,
            u.\`district\` AS u_district, u.\`city\` AS u_city, u.\`avatarUrl\` AS u_avatarUrl,
            u.\`avatarColor\` AS u_avatarColor, u.\`role\` AS u_role, u.\`isActive\` AS u_isActive,
            u.\`rating\` AS u_rating, u.\`reviewCount\` AS u_reviewCount,
            u.\`reliabilityScore\` AS u_reliabilityScore, u.\`deletedAt\` AS u_deletedAt,
            u.\`createdAt\` AS u_createdAt
     FROM \`RefreshToken\` rt
     JOIN \`User\` u ON u.\`id\` = rt.\`userId\`
     WHERE rt.\`tokenHash\` = ?
     LIMIT 1`,
    [incomingHash]
  );

  const storedToken = tokenRes.rows[0];
  if (!storedToken) {
    throw new AppError("Session not recognized. Please log in again.", 401);
  }

  if (storedToken.revokedAt) {
    await db.query(
      `UPDATE \`RefreshToken\` SET \`revokedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`userId\` = ? AND \`revokedAt\` IS NULL`,
      [storedToken.userId]
    );
    throw new AppError("Refresh token reuse detected. Please log in again.", 401);
  }

  if (new Date(storedToken.expiresAt) < new Date()) {
    throw new AppError("Refresh token expired. Please log in again.", 401);
  }

  if (storedToken.u_deletedAt || !storedToken.u_isActive) {
    throw new AppError("Account unavailable.", 403);
  }

  const user = {
    id: storedToken.u_id,
    fullName: storedToken.u_fullName,
    studentId: storedToken.u_studentId,
    email: storedToken.u_email,
    college: storedToken.u_college,
    department: storedToken.u_department,
    year: storedToken.u_year,
    mobile: storedToken.u_mobile,
    state: storedToken.u_state,
    district: storedToken.u_district,
    city: storedToken.u_city,
    avatarUrl: storedToken.u_avatarUrl,
    avatarColor: storedToken.u_avatarColor,
    role: storedToken.u_role,
    isActive: Boolean(storedToken.u_isActive),
    rating: storedToken.u_rating,
    reviewCount: storedToken.u_reviewCount,
    reliabilityScore: storedToken.u_reliabilityScore,
    createdAt: storedToken.u_createdAt
  };

  const remainingDays = Math.max(
    1,
    Math.ceil((new Date(storedToken.expiresAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
  );
  const newAccessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user, remainingDays);
  const newRefreshHash = hashToken(newRefreshToken);
  const newExpiresAt = new Date(Date.now() + remainingDays * 24 * 60 * 60 * 1000);

  await db.withTransaction(async (client) => {
    await client.query(
      `UPDATE \`RefreshToken\`
       SET \`revokedAt\` = CURRENT_TIMESTAMP(3), \`replacedByTokenHash\` = ?
       WHERE \`id\` = ?`,
      [newRefreshHash, storedToken.id]
    );

    await client.query(
      `INSERT INTO \`RefreshToken\` (\`id\`, \`userId\`, \`tokenHash\`, \`expiresAt\`, \`userAgent\`, \`ipAddress\`)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        generateId("rt"),
        user.id,
        newRefreshHash,
        newExpiresAt,
        metadata.userAgent ? String(metadata.userAgent).slice(0, 255) : null,
        metadata.ipAddress ? String(metadata.ipAddress).slice(0, 64) : null
      ]
    );
  });

  return {
    user: sanitizeUser(user),
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    refreshDays: remainingDays
  };
}

async function logout(rawRefreshToken) {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await db.query(
    `UPDATE \`RefreshToken\` SET \`revokedAt\` = CURRENT_TIMESTAMP(3)
     WHERE \`tokenHash\` = ? AND \`revokedAt\` IS NULL`,
    [tokenHash]
  );
}

async function getMe(userId) {
  const { rows } = await db.query(
    `SELECT * FROM \`User\` WHERE \`id\` = ? AND \`deletedAt\` IS NULL LIMIT 1`,
    [userId]
  );
  if (!rows.length) {
    throw new AppError("User not found.", 404);
  }
  return sanitizeUser(rows[0]);
}

async function forgotPassword(email) {
  const { rows } = await db.query(
    `SELECT * FROM \`User\`
     WHERE \`email\` = ? AND \`deletedAt\` IS NULL AND \`isActive\` = 1
     LIMIT 1`,
    [email.toLowerCase()]
  );
  const user = rows[0];

  if (!user) {
    return { sent: true };
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await db.withTransaction(async (client) => {
    await client.query(
      `UPDATE \`PasswordResetToken\` SET \`usedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`userId\` = ? AND \`usedAt\` IS NULL`,
      [user.id]
    );
    await client.query(
      `INSERT INTO \`PasswordResetToken\` (\`id\`, \`userId\`, \`tokenHash\`, \`expiresAt\`)
       VALUES (?, ?, ?, ?)`,
      [generateId("prt"), user.id, tokenHash, expiresAt]
    );
  });

  const resetUrl = `${env.appUrl}/login.html?resetToken=${encodeURIComponent(rawToken)}`;
  await sendPasswordResetEmail(user, resetUrl);

  if (!env.isProd && !env.isTest) {
    logger.info("Password reset link generated (dev)", { email: user.email, resetUrl });
  }

  return { sent: true };
}

async function resetPassword({ token, password }) {
  const tokenHash = hashToken(token);
  const { rows } = await db.query(
    `SELECT * FROM \`PasswordResetToken\` WHERE \`tokenHash\` = ? LIMIT 1`,
    [tokenHash]
  );
  const record = rows[0];

  if (!record || record.usedAt || new Date(record.expiresAt) < new Date()) {
    throw new AppError("Reset token is invalid or has expired.", 400, [
      { field: "token", message: "Reset token is invalid or has expired." }
    ]);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  await db.withTransaction(async (client) => {
    await client.query(
      `UPDATE \`User\` SET \`passwordHash\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3) WHERE \`id\` = ?`,
      [passwordHash, record.userId]
    );
    await client.query(
      `UPDATE \`PasswordResetToken\` SET \`usedAt\` = CURRENT_TIMESTAMP(3) WHERE \`id\` = ?`,
      [record.id]
    );
    await client.query(
      `UPDATE \`RefreshToken\` SET \`revokedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`userId\` = ? AND \`revokedAt\` IS NULL`,
      [record.userId]
    );
  });
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const { rows } = await db.query(
    `SELECT * FROM \`User\` WHERE \`id\` = ? AND \`deletedAt\` IS NULL LIMIT 1`,
    [userId]
  );
  const user = rows[0];
  if (!user) {
    throw new AppError("Account not found.", 404);
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError("Current password is incorrect.", 400, [
      { field: "currentPassword", message: "Current password is incorrect." }
    ]);
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await db.query(
    `UPDATE \`User\` SET \`passwordHash\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3) WHERE \`id\` = ?`,
    [passwordHash, user.id]
  );
}

module.exports = {
  sanitizeUser,
  register,
  login,
  refreshSession,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
  changePassword
};
