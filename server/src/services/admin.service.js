const db = require("../config/db");
const AppError = require("../utils/AppError");
const { sanitizeUser } = require("./auth.service");
const { serializeItem, attachImagesToItems } = require("./item.service");
const { createNotification } = require("./notification.service");
const { PRISMA_TO_BORROW_STATUS } = require("../utils/enumMappers");
const { generateId } = require("../utils/id");

async function getPlatformStats() {
  const [
    totalUsersRes,
    activeUsersRes,
    totalItemsRes,
    availableItemsRes,
    borrowedItemsRes,
    statusCountsRes,
    overdueRes
  ] = await Promise.all([
    db.query(`SELECT COUNT(*) AS count FROM \`User\` WHERE \`deletedAt\` IS NULL`),
    db.query(`SELECT COUNT(*) AS count FROM \`User\` WHERE \`deletedAt\` IS NULL AND \`isActive\` = 1`),
    db.query(`SELECT COUNT(*) AS count FROM \`Item\` WHERE \`deletedAt\` IS NULL`),
    db.query(`SELECT COUNT(*) AS count FROM \`Item\` WHERE \`deletedAt\` IS NULL AND \`availabilityStatus\` = 'AVAILABLE'`),
    db.query(`SELECT COUNT(*) AS count FROM \`Item\` WHERE \`deletedAt\` IS NULL AND \`availabilityStatus\` = 'BORROWED'`),
    db.query(`SELECT \`status\`, COUNT(*) AS count FROM \`BorrowRequest\` GROUP BY \`status\``),
    db.query(
      `SELECT COUNT(*) AS count FROM \`BorrowRequest\`
       WHERE \`status\` = 'OVERDUE'
          OR (\`status\` = 'BORROWED' AND \`dueDate\` < ?)`,
      [new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z")]
    )
  ]);

  const borrowingsByStatus = {};
  for (const row of statusCountsRes.rows) {
    const key = PRISMA_TO_BORROW_STATUS[row.status] || row.status.toLowerCase();
    borrowingsByStatus[key] = Number(row.count);
  }

  const totalUsers = Number(totalUsersRes.rows[0]?.count || 0);
  const activeUsers = Number(activeUsersRes.rows[0]?.count || 0);

  return {
    totalUsers,
    activeUsers,
    inactiveUsers: totalUsers - activeUsers,
    totalItems: Number(totalItemsRes.rows[0]?.count || 0),
    availableItems: Number(availableItemsRes.rows[0]?.count || 0),
    borrowedItems: Number(borrowedItemsRes.rows[0]?.count || 0),
    overdueCount: Number(overdueRes.rows[0]?.count || 0),
    borrowingsByStatus
  };
}

async function listUsers({ q = "", isActive = "all", page = 1, limit = 20 }) {
  const conditions = [`u.\`deletedAt\` IS NULL`];
  const params = [];

  if (isActive === "true") conditions.push(`u.\`isActive\` = 1`);
  if (isActive === "false") conditions.push(`u.\`isActive\` = 0`);

  if (q) {
    const pattern = `%${q}%`;
    params.push(pattern, pattern, pattern, pattern);
    conditions.push(
      `(LOWER(u.\`fullName\`) LIKE LOWER(?) OR LOWER(u.\`email\`) LIKE LOWER(?) OR LOWER(u.\`studentId\`) LIKE LOWER(?) OR LOWER(u.\`college\`) LIKE LOWER(?))`
    );
  }

  const whereSQL = conditions.join(" AND ");
  const offset = (page - 1) * limit;

  const [countRes, rowsRes] = await Promise.all([
    db.query(`SELECT COUNT(*) AS total FROM \`User\` u WHERE ${whereSQL}`, params),
    db.query(
      `SELECT u.*,
              (SELECT COUNT(*) FROM \`Item\` i WHERE i.\`ownerId\` = u.\`id\` AND i.\`deletedAt\` IS NULL) AS itemsCount,
              (SELECT COUNT(*) FROM \`BorrowRequest\` br WHERE br.\`borrowerId\` = u.\`id\`) AS borrowingsCount
       FROM \`User\` u
       WHERE ${whereSQL}
       ORDER BY u.\`createdAt\` DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    )
  ]);

  const total = Number(countRes.rows[0]?.total || 0);
  return {
    users: rowsRes.rows.map((u) => ({
      ...sanitizeUser(u),
      itemsCount: Number(u.itemsCount || 0),
      borrowingsCount: Number(u.borrowingsCount || 0)
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasMore: page * limit < total
    }
  };
}

async function updateUserStatus(targetUserId, adminUser, isActive) {
  if (targetUserId === adminUser.id && !isActive) {
    throw new AppError("You cannot deactivate your own admin account.", 400);
  }

  const existingRes = await db.query(
    `SELECT * FROM \`User\` WHERE \`id\` = ? AND \`deletedAt\` IS NULL LIMIT 1`,
    [targetUserId]
  );
  if (!existingRes.rows.length) {
    throw new AppError("User not found.", 404);
  }

  const updated = await db.withTransaction(async (client) => {
    await client.query(
      `UPDATE \`User\`
       SET \`isActive\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`id\` = ?`,
      [isActive ? 1 : 0, targetUserId]
    );

    if (!isActive) {
      await client.query(
        `UPDATE \`RefreshToken\`
         SET \`revokedAt\` = CURRENT_TIMESTAMP(3)
         WHERE \`userId\` = ? AND \`revokedAt\` IS NULL`,
        [targetUserId]
      );
    }

    const userRes = await client.query(
      `SELECT * FROM \`User\` WHERE \`id\` = ? LIMIT 1`,
      [targetUserId]
    );
    return userRes.rows[0];
  });

  return { user: sanitizeUser(updated) };
}

async function listItemsForAdmin({ q = "", page = 1, limit = 20 }) {
  const conditions = [`i.\`deletedAt\` IS NULL`];
  const params = [];

  if (q) {
    const pattern = `%${q}%`;
    params.push(pattern, pattern, pattern);
    conditions.push(
      `(LOWER(i.\`title\`) LIKE LOWER(?) OR LOWER(i.\`college\`) LIKE LOWER(?) OR LOWER(u.\`fullName\`) LIKE LOWER(?))`
    );
  }

  const whereSQL = conditions.join(" AND ");
  const offset = (page - 1) * limit;

  const [countRes, rowsRes] = await Promise.all([
    db.query(
      `SELECT COUNT(*) AS total
       FROM \`Item\` i
       JOIN \`User\` u ON u.\`id\` = i.\`ownerId\`
       WHERE ${whereSQL}`,
      params
    ),
    db.query(
      `SELECT i.*,
              u.\`id\` AS owner_id, u.\`fullName\` AS owner_fullName,
              u.\`college\` AS owner_college, u.\`department\` AS owner_department,
              u.\`year\` AS owner_year, u.\`avatarUrl\` AS owner_avatarUrl,
              u.\`avatarColor\` AS owner_avatarColor, u.\`rating\` AS owner_rating,
              u.\`reviewCount\` AS owner_reviewCount, u.\`reliabilityScore\` AS owner_reliabilityScore
       FROM \`Item\` i
       JOIN \`User\` u ON u.\`id\` = i.\`ownerId\`
       WHERE ${whereSQL}
       ORDER BY i.\`createdAt\` DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    )
  ]);

  const total = Number(countRes.rows[0]?.total || 0);
  const enriched = await attachImagesToItems(rowsRes.rows);

  return {
    items: enriched.map(serializeItem),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasMore: page * limit < total
    }
  };
}

async function removeItemAsAdmin(itemId, adminUser, reason = "Removed by administrator.") {
  const existingRes = await db.query(
    `SELECT i.*, u.\`email\` AS ownerEmail
     FROM \`Item\` i
     JOIN \`User\` u ON u.\`id\` = i.\`ownerId\`
     WHERE i.\`id\` = ? AND i.\`deletedAt\` IS NULL
     LIMIT 1`,
    [itemId]
  );
  const existing = existingRes.rows[0];

  if (!existing) {
    throw new AppError("Item not found.", 404);
  }

  const activeRes = await db.query(
    `SELECT \`id\` FROM \`BorrowRequest\`
     WHERE \`itemId\` = ? AND \`status\` IN ('APPROVED', 'BORROWED', 'RETURN_REQUESTED', 'OVERDUE')
     LIMIT 1`,
    [existing.id]
  );
  if (activeRes.rows.length) {
    throw new AppError(
      "Cannot remove an item while it has an active or approved borrowing.",
      409
    );
  }

  await db.withTransaction(async (client) => {
    await client.query(
      `UPDATE \`Item\`
       SET \`deletedAt\` = CURRENT_TIMESTAMP(3), \`availabilityStatus\` = 'UNAVAILABLE', \`updatedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`id\` = ?`,
      [existing.id]
    );

    const pendingRes = await client.query(
      `SELECT \`id\` FROM \`BorrowRequest\` WHERE \`itemId\` = ? AND \`status\` = 'PENDING'`,
      [existing.id]
    );

    if (pendingRes.rows.length) {
      await client.query(
        `UPDATE \`BorrowRequest\`
         SET \`status\` = 'CANCELLED', \`rejectionReason\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3)
         WHERE \`itemId\` = ? AND \`status\` = 'PENDING'`,
        [reason, existing.id]
      );

      for (const req of pendingRes.rows) {
        await client.query(
          `INSERT INTO \`BorrowStatusHistory\` (\`id\`, \`borrowRequestId\`, \`fromStatus\`, \`toStatus\`, \`changedById\`, \`note\`)
           VALUES (?, ?, 'PENDING', 'CANCELLED', ?, ?)`,
          [generateId("bsh"), req.id, adminUser.id, `Cancelled by admin: ${reason}`]
        );
      }
    }
  });

  await createNotification({
    userId: existing.ownerId,
    type: "REQUEST_CANCELLED",
    title: "Item Removed by Admin",
    message: `Your item "${existing.title}" was removed by an administrator: ${reason}`,
    link: "my-items.html",
    emailTo: existing.ownerEmail
  });
}

module.exports = {
  getPlatformStats,
  listUsers,
  updateUserStatus,
  listItemsForAdmin,
  removeItemAsAdmin
};
