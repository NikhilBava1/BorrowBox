const crypto = require("crypto");
const bcrypt = require("bcrypt");
const prisma = require("../config/db");
const env = require("../config/env");
const AppError = require("../utils/AppError");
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
    isActive: user.isActive,
    rating: user.rating,
    reviewCount: user.reviewCount,
    reliabilityScore: user.reliabilityScore,
    createdAt: user.createdAt
  };
}

async function issueTokenPair(user, { rememberMe = false, userAgent = null, ipAddress = null } = {}) {
  const refreshDays = rememberMe ? env.jwtRefreshRememberDays : env.jwtRefreshSessionDays;
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, refreshDays);
  const expiresAt = new Date(Date.now() + refreshDays * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt,
      userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
      ipAddress: ipAddress ? String(ipAddress).slice(0, 64) : null
    }
  });

  return { accessToken, refreshToken, refreshDays };
}

async function register(input, metadata = {}) {
  const email = input.email.toLowerCase();
  const studentId = input.studentId.trim();

  const existingByEmail = await prisma.user.findUnique({ where: { email } });
  if (existingByEmail) {
    throw new AppError("An account with this email already exists.", 409, [
      { field: "email", message: "An account with this email already exists." }
    ]);
  }

  const existingByStudentId = await prisma.user.findUnique({ where: { studentId } });
  if (existingByStudentId) {
    throw new AppError("An account with this Student ID already exists.", 409, [
      { field: "studentId", message: "An account with this Student ID already exists." }
    ]);
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const userCount = await prisma.user.count();
  const avatarColor = AVATAR_COLORS[userCount % AVATAR_COLORS.length];

  const user = await prisma.user.create({
    data: {
      fullName: input.fullName,
      studentId,
      email,
      passwordHash,
      college: input.college,
      department: input.department,
      year: input.year,
      mobile: input.mobile,
      state: input.state,
      district: input.district,
      city: input.city,
      avatarColor,
      role: "STUDENT"
    }
  });

  const tokens = await issueTokenPair(user, { ...metadata, rememberMe: false });
  return { user: sanitizeUser(user), ...tokens };
}

async function login({ email, password, rememberMe = false }, metadata = {}) {
  const user = await prisma.user.findFirst({
    where: {
      email: email.toLowerCase(),
      deletedAt: null
    }
  });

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

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefreshToken);
  } catch (_error) {
    throw new AppError("Invalid or expired refresh token.", 401);
  }

  const incomingHash = hashToken(rawRefreshToken);
  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash: incomingHash },
    include: { user: true }
  });

  if (!storedToken) {
    throw new AppError("Session not recognized. Please log in again.", 401);
  }

  if (storedToken.revokedAt) {
    // Token reuse detected: revoke all active sessions for this user
    await prisma.refreshToken.updateMany({
      where: { userId: storedToken.userId, revokedAt: null },
      data: { revokedAt: new Date() }
    });
    throw new AppError("Refresh token reuse detected. Please log in again.", 401);
  }

  if (storedToken.expiresAt < new Date()) {
    throw new AppError("Refresh token expired. Please log in again.", 401);
  }

  const user = storedToken.user;
  if (!user || user.deletedAt || !user.isActive) {
    throw new AppError("Account unavailable.", 403);
  }

  const remainingDays = Math.max(
    1,
    Math.ceil((storedToken.expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
  );
  const newAccessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user, remainingDays);
  const newRefreshHash = hashToken(newRefreshToken);
  const newExpiresAt = new Date(Date.now() + remainingDays * 24 * 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: {
        revokedAt: new Date(),
        replacedByTokenHash: newRefreshHash
      }
    }),
    prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: newRefreshHash,
        expiresAt: newExpiresAt,
        userAgent: metadata.userAgent ? String(metadata.userAgent).slice(0, 255) : null,
        ipAddress: metadata.ipAddress ? String(metadata.ipAddress).slice(0, 64) : null
      }
    })
  ]);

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
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() }
  });
}

async function getMe(userId) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null }
  });
  if (!user) {
    throw new AppError("User not found.", 404);
  }
  return sanitizeUser(user);
}

async function forgotPassword(email) {
  const user = await prisma.user.findFirst({
    where: {
      email: email.toLowerCase(),
      deletedAt: null,
      isActive: true
    }
  });

  if (!user) {
    // Prevent email enumeration
    return { sent: true };
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

  await prisma.$transaction([
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() }
    }),
    prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt
      }
    })
  ]);

  const resetUrl = `${env.appUrl}/login.html?resetToken=${encodeURIComponent(rawToken)}`;
  await sendPasswordResetEmail(user, resetUrl);

  if (!env.isProd && !env.isTest) {
    logger.info("Password reset link generated (dev)", { email: user.email, resetUrl });
  }

  return { sent: true };
}

async function resetPassword({ token, password }) {
  const tokenHash = hashToken(token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash }
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new AppError("Reset token is invalid or has expired.", 400, [
      { field: "token", message: "Reset token is invalid or has expired." }
    ]);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash }
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() }
    }),
    prisma.refreshToken.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() }
    })
  ]);
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null }
  });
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
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash }
  });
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

