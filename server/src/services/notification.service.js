const db = require("../config/db");
const AppError = require("../utils/AppError");
const logger = require("../utils/logger");
const { sendMail } = require("../utils/mailer");
const { generateId } = require("../utils/id");

function serializeNotification(row) {
  if (!row) return null;
  return {
    ...row,
    isRead: Boolean(row.isRead)
  };
}

async function createNotification({
  userId,
  type,
  title,
  message,
  link = null,
  emailTo = null,
  client = db
}) {
  const id = generateId("notif");
  await client.query(
    `INSERT INTO \`Notification\` (\`id\`, \`userId\`, \`type\`, \`title\`, \`message\`, \`link\`)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, userId, type, title, message, link]
  );

  const { rows } = await client.query(
    `SELECT * FROM \`Notification\` WHERE \`id\` = ? LIMIT 1`,
    [id]
  );

  if (emailTo) {
    sendMail({
      to: emailTo,
      subject: `BorrowBox: ${title}`,
      text: `${message}\n\nOpen BorrowBox: ${link || ""}`.trim()
    }).catch((err) => {
      logger.warn("Notification email skipped", { error: err.message });
    });
  }

  return serializeNotification(rows[0]);
}

async function listNotifications(userId, { unreadOnly = false, limit = 20 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const whereExtra = unreadOnly ? ` AND \`isRead\` = 0` : "";

  const [listRes, unreadRes] = await Promise.all([
    db.query(
      `SELECT * FROM \`Notification\`
       WHERE \`userId\` = ?${whereExtra}
       ORDER BY \`createdAt\` DESC
       LIMIT ?`,
      [userId, safeLimit]
    ),
    db.query(
      `SELECT COUNT(*) AS count FROM \`Notification\`
       WHERE \`userId\` = ? AND \`isRead\` = 0`,
      [userId]
    )
  ]);

  return {
    notifications: listRes.rows.map(serializeNotification),
    unreadCount: Number(unreadRes.rows[0]?.count || 0)
  };
}

async function markNotificationRead(notificationId, userId) {
  const existing = await db.query(
    `SELECT * FROM \`Notification\` WHERE \`id\` = ? LIMIT 1`,
    [notificationId]
  );
  if (!existing.rows.length) {
    throw new AppError("Notification not found.", 404);
  }
  if (existing.rows[0].userId !== userId) {
    throw new AppError("You cannot modify another user's notification.", 403);
  }

  await db.query(
    `UPDATE \`Notification\` SET \`isRead\` = 1 WHERE \`id\` = ?`,
    [notificationId]
  );
  const updated = await db.query(
    `SELECT * FROM \`Notification\` WHERE \`id\` = ? LIMIT 1`,
    [notificationId]
  );

  return { notification: serializeNotification(updated.rows[0]) };
}

async function markAllNotificationsRead(userId) {
  await db.query(
    `UPDATE \`Notification\` SET \`isRead\` = 1 WHERE \`userId\` = ? AND \`isRead\` = 0`,
    [userId]
  );
}

module.exports = {
  createNotification,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead
};
