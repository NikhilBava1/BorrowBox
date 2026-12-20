const db = require("../config/db");
const AppError = require("../utils/AppError");
const storage = require("../utils/storage");
const { sanitizeUser } = require("./auth.service");

async function getUserProfile(targetUserId) {
  const userRes = await db.query(
    `SELECT * FROM \`User\`
     WHERE \`id\` = ? AND \`deletedAt\` IS NULL AND \`isActive\` = 1
     LIMIT 1`,
    [targetUserId]
  );
  const user = userRes.rows[0];

  if (!user) {
    throw new AppError("User profile not found.", 404);
  }

  const [itemsListedRes, itemsBorrowedRes, itemsLentRes, reviewsRes] = await Promise.all([
    db.query(
      `SELECT COUNT(*) AS count FROM \`Item\`
       WHERE \`ownerId\` = ? AND \`deletedAt\` IS NULL`,
      [user.id]
    ),
    db.query(
      `SELECT COUNT(*) AS count FROM \`BorrowRequest\`
       WHERE \`borrowerId\` = ? AND \`status\` IN ('BORROWED', 'RETURN_REQUESTED', 'RETURNED', 'OVERDUE')`,
      [user.id]
    ),
    db.query(
      `SELECT COUNT(*) AS count FROM \`BorrowRequest\`
       WHERE \`ownerId\` = ? AND \`status\` IN ('BORROWED', 'RETURN_REQUESTED', 'RETURNED', 'OVERDUE')`,
      [user.id]
    ),
    db.query(
      `SELECT r.*,
              rev.\`id\` AS rev_id, rev.\`fullName\` AS rev_fullName,
              rev.\`avatarColor\` AS rev_avatarColor, rev.\`avatarUrl\` AS rev_avatarUrl,
              i.\`id\` AS item_id, i.\`title\` AS item_title
       FROM \`Review\` r
       JOIN \`User\` rev ON rev.\`id\` = r.\`reviewerId\`
       JOIN \`Item\` i ON i.\`id\` = r.\`itemId\`
       WHERE r.\`reviewedUserId\` = ?
       ORDER BY r.\`createdAt\` DESC
       LIMIT 10`,
      [user.id]
    )
  ]);

  const reviews = reviewsRes.rows.map((r) => ({
    id: r.id,
    borrowRequestId: r.borrowRequestId,
    itemId: r.itemId,
    reviewerId: r.reviewerId,
    reviewedUserId: r.reviewedUserId,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt,
    reviewer: {
      id: r.rev_id,
      fullName: r.rev_fullName,
      avatarColor: r.rev_avatarColor,
      avatarUrl: r.rev_avatarUrl
    },
    item: {
      id: r.item_id,
      title: r.item_title
    }
  }));

  return {
    user: sanitizeUser(user),
    stats: {
      itemsListed: Number(itemsListedRes.rows[0]?.count || 0),
      itemsBorrowed: Number(itemsBorrowedRes.rows[0]?.count || 0),
      itemsLent: Number(itemsLentRes.rows[0]?.count || 0),
      reviewsReceived: Number(user.reviewCount || reviews.length)
    },
    reviews
  };
}

async function updateMyProfile(currentUser, input, avatarFile = null) {
  const normalizedEmail = input.email.toLowerCase();
  const normalizedStudentId = input.studentId.trim();

  if (normalizedEmail !== currentUser.email) {
    const emailRes = await db.query(
      `SELECT \`id\` FROM \`User\` WHERE \`email\` = ? LIMIT 1`,
      [normalizedEmail]
    );
    if (emailRes.rows.length && emailRes.rows[0].id !== currentUser.id) {
      throw new AppError("This email is already used by another account.", 409, [
        { field: "email", message: "This email is already used by another account." }
      ]);
    }
  }

  if (normalizedStudentId !== currentUser.studentId) {
    const sidRes = await db.query(
      `SELECT \`id\` FROM \`User\` WHERE \`studentId\` = ? LIMIT 1`,
      [normalizedStudentId]
    );
    if (sidRes.rows.length && sidRes.rows[0].id !== currentUser.id) {
      throw new AppError("This Student ID is already used by another account.", 409, [
        { field: "studentId", message: "This Student ID is already used by another account." }
      ]);
    }
  }

  let nextAvatarUrl = currentUser.avatarUrl;
  if (avatarFile) {
    const saved = await storage.saveBuffer({
      buffer: avatarFile.buffer,
      originalName: avatarFile.originalname,
      subdir: "avatars"
    });
    nextAvatarUrl = saved.url;
  }

  await db.query(
    `UPDATE \`User\`
     SET \`fullName\` = ?,
         \`email\` = ?,
         \`studentId\` = ?,
         \`college\` = ?,
         \`department\` = ?,
         \`year\` = ?,
         \`mobile\` = ?,
         \`state\` = ?,
         \`district\` = ?,
         \`city\` = ?,
         \`avatarColor\` = ?,
         \`avatarUrl\` = ?,
         \`updatedAt\` = CURRENT_TIMESTAMP(3)
     WHERE \`id\` = ?`,
    [
      input.fullName,
      normalizedEmail,
      normalizedStudentId,
      input.college,
      input.department,
      input.year,
      input.mobile,
      input.state || currentUser.state,
      input.district || currentUser.district,
      input.city || currentUser.city,
      input.avatarColor || currentUser.avatarColor,
      nextAvatarUrl,
      currentUser.id
    ]
  );

  const { rows } = await db.query(`SELECT * FROM \`User\` WHERE \`id\` = ? LIMIT 1`, [currentUser.id]);

  if (avatarFile && currentUser.avatarUrl && currentUser.avatarUrl.startsWith("/uploads/")) {
    storage.deleteFile(currentUser.avatarUrl).catch(() => {});
  }

  return { user: sanitizeUser(rows[0]) };
}

module.exports = {
  getUserProfile,
  updateMyProfile
};
