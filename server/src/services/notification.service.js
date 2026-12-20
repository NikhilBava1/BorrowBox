const prisma = require("../config/db");
const AppError = require("../utils/AppError");
const logger = require("../utils/logger");
const { sendMail } = require("../utils/mailer");

async function createNotification({
  userId,
  type,
  title,
  message,
  link = null,
  emailTo = null,
  tx = prisma
}) {
  const notification = await tx.notification.create({
    data: {
      userId,
      type,
      title,
      message,
      link
    }
  });

  if (emailTo) {
    sendMail({
      to: emailTo,
      subject: `BorrowBox: ${title}`,
      text: `${message}\n\nOpen BorrowBox: ${link || ""}`.trim()
    }).catch((err) => {
      logger.warn("Notification email skipped", { error: err.message });
    });
  }

  return notification;
}

async function listNotifications(userId, { unreadOnly = false, limit = 20 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const where = {
    userId,
    ...(unreadOnly ? { isRead: false } : {})
  };

  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: safeLimit
    }),
    prisma.notification.count({
      where: { userId, isRead: false }
    })
  ]);

  return { notifications, unreadCount };
}

async function markNotificationRead(notificationId, userId) {
  const existing = await prisma.notification.findUnique({
    where: { id: notificationId }
  });
  if (!existing) {
    throw new AppError("Notification not found.", 404);
  }
  if (existing.userId !== userId) {
    throw new AppError("You cannot modify another user's notification.", 403);
  }

  const notification = await prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true }
  });

  return { notification };
}

async function markAllNotificationsRead(userId) {
  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true }
  });
}

module.exports = {
  createNotification,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead
};
