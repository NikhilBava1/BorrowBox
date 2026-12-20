const db = require("../config/db");
const AppError = require("../utils/AppError");
const storage = require("../utils/storage");
const { generateId } = require("../utils/id");
const {
  CATEGORY_TO_PRISMA,
  PRISMA_TO_CATEGORY,
  CONDITION_TO_PRISMA,
  PRISMA_TO_CONDITION,
  ITEM_STATUS_TO_PRISMA,
  PRISMA_TO_ITEM_STATUS
} = require("../utils/enumMappers");

const ACTIVE_BORROW_STATUSES = ["APPROVED", "BORROWED", "RETURN_REQUESTED", "OVERDUE"];
const DEFAULT_PLACEHOLDER = "assets/images/item-placeholder.svg";

function formatDateOnly(date) {
  if (!date) return null;
  return new Date(date).toISOString().slice(0, 10);
}

function serializeOwnerSummary(owner) {
  if (!owner) return null;
  return {
    id: owner.id,
    fullName: owner.fullName,
    college: owner.college,
    department: owner.department,
    year: owner.year,
    avatarUrl: owner.avatarUrl || null,
    avatarColor: owner.avatarColor,
    rating: Number(owner.rating || 0),
    reviewCount: Number(owner.reviewCount || 0),
    reliabilityScore: Number(owner.reliabilityScore ?? 100)
  };
}

function serializeItem(item) {
  const images = (item.images || [])
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((img) => ({
      id: img.id,
      url: img.url,
      isPrimary: Boolean(img.isPrimary),
      sortOrder: img.sortOrder
    }));

  const primaryImage =
    images.find((img) => img.isPrimary)?.url ||
    images[0]?.url ||
    DEFAULT_PLACEHOLDER;

  return {
    id: item.id,
    ownerId: item.ownerId,
    title: item.title,
    category: PRISMA_TO_CATEGORY[item.category] || item.category,
    description: item.description,
    condition: PRISMA_TO_CONDITION[item.condition] || item.condition,
    availabilityStatus:
      PRISMA_TO_ITEM_STATUS[item.availabilityStatus] || item.availabilityStatus.toLowerCase(),
    availableFrom: formatDateOnly(item.availableFrom),
    availableUntil: formatDateOnly(item.availableUntil),
    preferredDuration: item.preferredDuration || `${item.maxBorrowDays} days`,
    maxBorrowDays: Number(item.maxBorrowDays || 7),
    instructions: item.instructions || "",
    depositNotes: item.depositNotes || "",
    college: item.college,
    viewCount: Number(item.viewCount || 0),
    requestCount: Number(item.requestCount || 0),
    rating: Number(item.rating || 0),
    reviewCount: Number(item.reviewCount || 0),
    primaryImage,
    images,
    owner: item.owner ? serializeOwnerSummary(item.owner) : undefined,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt
  };
}

async function attachImagesToItems(itemRows, client = db) {
  if (!itemRows.length) return [];
  const itemIds = itemRows.map((row) => row.id);
  const { rows: imageRows } = await client.query(
    `SELECT * FROM \`ItemImage\`
     WHERE \`itemId\` IN (?)
     ORDER BY \`sortOrder\` ASC`,
    [itemIds]
  );

  const imageMap = new Map();
  for (const img of imageRows) {
    if (!imageMap.has(img.itemId)) imageMap.set(img.itemId, []);
    imageMap.get(img.itemId).push(img);
  }

  return itemRows.map((row) => {
    const owner = row.owner_id
      ? {
          id: row.owner_id,
          fullName: row.owner_fullName,
          college: row.owner_college,
          department: row.owner_department,
          year: row.owner_year,
          avatarUrl: row.owner_avatarUrl,
          avatarColor: row.owner_avatarColor,
          rating: row.owner_rating,
          reviewCount: row.owner_reviewCount,
          reliabilityScore: row.owner_reliabilityScore
        }
      : row.owner;

    return {
      ...row,
      owner,
      images: imageMap.get(row.id) || []
    };
  });
}

const ITEM_OWNER_SELECT = `
  i.*,
  u.\`id\` AS owner_id,
  u.\`fullName\` AS owner_fullName,
  u.\`college\` AS owner_college,
  u.\`department\` AS owner_department,
  u.\`year\` AS owner_year,
  u.\`avatarUrl\` AS owner_avatarUrl,
  u.\`avatarColor\` AS owner_avatarColor,
  u.\`rating\` AS owner_rating,
  u.\`reviewCount\` AS owner_reviewCount,
  u.\`reliabilityScore\` AS owner_reliabilityScore
`;

async function fetchItemWithOwnerAndImages(itemId, client = db) {
  const { rows } = await client.query(
    `SELECT ${ITEM_OWNER_SELECT}
     FROM \`Item\` i
     JOIN \`User\` u ON u.\`id\` = i.\`ownerId\`
     WHERE i.\`id\` = ?
     LIMIT 1`,
    [itemId]
  );
  if (!rows.length) return null;
  const enriched = await attachImagesToItems(rows, client);
  return enriched[0];
}

async function listItems(query, currentUser = null) {
  const { q, category, availability, condition, sort, scope, page, limit } = query;

  const conditions = [
    `i.\`deletedAt\` IS NULL`,
    `u.\`deletedAt\` IS NULL`,
    `u.\`isActive\` = 1`
  ];
  const params = [];

  const effectiveScope = scope || (currentUser ? "college" : "all");
  if (effectiveScope === "college" && currentUser?.college) {
    params.push(currentUser.college.trim());
    conditions.push(`LOWER(TRIM(i.\`college\`)) = LOWER(?)`);
  }

  if (category && category !== "All" && CATEGORY_TO_PRISMA[category]) {
    params.push(CATEGORY_TO_PRISMA[category]);
    conditions.push(`i.\`category\` = ?`);
  }

  if (availability && availability !== "all" && ITEM_STATUS_TO_PRISMA[availability]) {
    params.push(ITEM_STATUS_TO_PRISMA[availability]);
    conditions.push(`i.\`availabilityStatus\` = ?`);
  }

  if (condition && condition !== "all" && CONDITION_TO_PRISMA[condition]) {
    params.push(CONDITION_TO_PRISMA[condition]);
    conditions.push(`i.\`condition\` = ?`);
  }

  if (q) {
    const pattern = `%${q}%`;
    params.push(pattern, pattern, pattern, pattern);
    conditions.push(
      `(LOWER(i.\`title\`) LIKE LOWER(?) OR LOWER(i.\`description\`) LIKE LOWER(?) OR LOWER(i.\`college\`) LIKE LOWER(?) OR LOWER(u.\`fullName\`) LIKE LOWER(?))`
    );
  }

  const whereSQL = conditions.join(" AND ");

  let orderSQL = `i.\`createdAt\` DESC`;
  if (sort === "popular") {
    orderSQL = `i.\`requestCount\` DESC, i.\`viewCount\` DESC, i.\`createdAt\` DESC`;
  } else if (sort === "name") {
    orderSQL = `i.\`title\` ASC`;
  }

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
      `SELECT ${ITEM_OWNER_SELECT}
       FROM \`Item\` i
       JOIN \`User\` u ON u.\`id\` = i.\`ownerId\`
       WHERE ${whereSQL}
       ORDER BY ${orderSQL}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    )
  ]);

  const total = Number(countRes.rows[0]?.total || 0);
  const enriched = await attachImagesToItems(rowsRes.rows);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items: enriched.map(serializeItem),
    scope: effectiveScope,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasMore: page * limit < total
    }
  };
}

async function getFeaturedItems(limit = 6) {
  const safeLimit = Math.min(Math.max(Number(limit) || 6, 1), 12);
  const { rows } = await db.query(
    `SELECT ${ITEM_OWNER_SELECT}
     FROM \`Item\` i
     JOIN \`User\` u ON u.\`id\` = i.\`ownerId\`
     WHERE i.\`deletedAt\` IS NULL
       AND i.\`availabilityStatus\` = 'AVAILABLE'
       AND u.\`deletedAt\` IS NULL
       AND u.\`isActive\` = 1
     ORDER BY i.\`requestCount\` DESC, i.\`viewCount\` DESC, i.\`createdAt\` DESC
     LIMIT ?`,
    [safeLimit]
  );

  const enriched = await attachImagesToItems(rows);
  return {
    items: enriched.map(serializeItem)
  };
}

async function getMyItems(ownerId, page = 1, limit = 50) {
  const offset = (page - 1) * limit;

  const [countRes, rowsRes] = await Promise.all([
    db.query(
      `SELECT COUNT(*) AS total FROM \`Item\` WHERE \`ownerId\` = ? AND \`deletedAt\` IS NULL`,
      [ownerId]
    ),
    db.query(
      `SELECT ${ITEM_OWNER_SELECT}
       FROM \`Item\` i
       JOIN \`User\` u ON u.\`id\` = i.\`ownerId\`
       WHERE i.\`ownerId\` = ? AND i.\`deletedAt\` IS NULL
       ORDER BY i.\`createdAt\` DESC
       LIMIT ? OFFSET ?`,
      [ownerId, limit, offset]
    )
  ]);

  const total = Number(countRes.rows[0]?.total || 0);
  const enriched = await attachImagesToItems(rowsRes.rows);
  const itemIds = enriched.map((i) => i.id);

  let reqRows = [];
  if (itemIds.length) {
    const reqRes = await db.query(
      `SELECT br.*,
              b.\`id\` AS b_id, b.\`fullName\` AS b_fullName,
              b.\`department\` AS b_department, b.\`avatarColor\` AS b_avatarColor
       FROM \`BorrowRequest\` br
       JOIN \`User\` b ON b.\`id\` = br.\`borrowerId\`
       WHERE br.\`itemId\` IN (?)
         AND br.\`status\` IN ('PENDING', 'APPROVED', 'BORROWED', 'RETURN_REQUESTED', 'OVERDUE')
       ORDER BY br.\`createdAt\` DESC`,
      [itemIds]
    );
    reqRows = reqRes.rows;
  }

  const reqByItem = new Map();
  for (const r of reqRows) {
    if (!reqByItem.has(r.itemId)) reqByItem.set(r.itemId, []);
    reqByItem.get(r.itemId).push(r);
  }

  const items = enriched.map((row) => {
    const itemReqs = reqByItem.get(row.id) || [];
    const pendingRequestsCount = itemReqs.filter((r) => r.status === "PENDING").length;
    const activeBorrowing = itemReqs.find((r) => ACTIVE_BORROW_STATUSES.includes(r.status)) || null;

    return {
      ...serializeItem(row),
      pendingRequestsCount,
      canDelete: !activeBorrowing,
      activeBorrowing: activeBorrowing
        ? {
            id: activeBorrowing.id,
            status: activeBorrowing.status.toLowerCase(),
            dueDate: formatDateOnly(activeBorrowing.dueDate || activeBorrowing.expectedReturnDate),
            borrower: {
              id: activeBorrowing.b_id,
              fullName: activeBorrowing.b_fullName,
              department: activeBorrowing.b_department,
              avatarColor: activeBorrowing.b_avatarColor
            }
          }
        : null
    };
  });

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasMore: page * limit < total
    }
  };
}

async function getItemDetails(itemId) {
  const checkRes = await db.query(
    `SELECT i.\`id\`
     FROM \`Item\` i
     JOIN \`User\` u ON u.\`id\` = i.\`ownerId\`
     WHERE i.\`id\` = ?
       AND i.\`deletedAt\` IS NULL
       AND u.\`deletedAt\` IS NULL
       AND u.\`isActive\` = 1
     LIMIT 1`,
    [itemId]
  );

  if (!checkRes.rows.length) {
    throw new AppError("Item not found.", 404);
  }

  await db.query(
    `UPDATE \`Item\` SET \`viewCount\` = \`viewCount\` + 1, \`updatedAt\` = CURRENT_TIMESTAMP(3) WHERE \`id\` = ?`,
    [itemId]
  );

  const updated = await fetchItemWithOwnerAndImages(itemId);

  const [itemReviewsRes, ownerReviewsRes] = await Promise.all([
    db.query(
      `SELECT r.\`id\`, r.\`rating\`, r.\`comment\`, r.\`createdAt\`,
              u.\`id\` AS rev_id, u.\`fullName\` AS rev_fullName,
              u.\`avatarColor\` AS rev_avatarColor, u.\`avatarUrl\` AS rev_avatarUrl
       FROM \`Review\` r
       JOIN \`User\` u ON u.\`id\` = r.\`reviewerId\`
       WHERE r.\`itemId\` = ?
       ORDER BY r.\`createdAt\` DESC
       LIMIT 20`,
      [itemId]
    ),
    db.query(
      `SELECT r.\`id\`, r.\`rating\`, r.\`comment\`, r.\`createdAt\`,
              u.\`id\` AS rev_id, u.\`fullName\` AS rev_fullName,
              u.\`avatarColor\` AS rev_avatarColor, u.\`avatarUrl\` AS rev_avatarUrl,
              it.\`title\` AS itemTitle
       FROM \`Review\` r
       JOIN \`User\` u ON u.\`id\` = r.\`reviewerId\`
       LEFT JOIN \`Item\` it ON it.\`id\` = r.\`itemId\`
       WHERE r.\`reviewedUserId\` = ?
       ORDER BY r.\`createdAt\` DESC
       LIMIT 10`,
      [updated.ownerId]
    )
  ]);

  return {
    item: serializeItem(updated),
    owner: serializeOwnerSummary(updated.owner),
    reviews: itemReviewsRes.rows.map((rev) => ({
      id: rev.id,
      rating: rev.rating,
      comment: rev.comment,
      createdAt: rev.createdAt,
      reviewer: {
        id: rev.rev_id,
        fullName: rev.rev_fullName,
        avatarColor: rev.rev_avatarColor,
        avatarUrl: rev.rev_avatarUrl
      }
    })),
    ownerReviews: ownerReviewsRes.rows.map((rev) => ({
      id: rev.id,
      rating: rev.rating,
      comment: rev.comment,
      itemTitle: rev.itemTitle || null,
      createdAt: rev.createdAt,
      reviewer: {
        id: rev.rev_id,
        fullName: rev.rev_fullName,
        avatarColor: rev.rev_avatarColor,
        avatarUrl: rev.rev_avatarUrl
      }
    }))
  };
}

async function saveUploadedImages(files = []) {
  if (!files || !files.length) return [];
  const uploaded = [];
  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const saved = await storage.saveBuffer({
      buffer: file.buffer,
      originalName: file.originalname,
      subdir: "items"
    });
    uploaded.push({
      url: saved.url,
      storageKey: saved.storageKey,
      isPrimary: i === 0,
      sortOrder: i
    });
  }
  return uploaded;
}

async function createItem(user, input, files = []) {
  const uploadedImages = await saveUploadedImages(files);
  const imagesToCreate = uploadedImages.length
    ? uploadedImages
    : [{ url: DEFAULT_PLACEHOLDER, storageKey: null, isPrimary: true, sortOrder: 0 }];

  const itemId = generateId("item");

  const created = await db.withTransaction(async (client) => {
    await client.query(
      `INSERT INTO \`Item\` (
        \`id\`, \`ownerId\`, \`title\`, \`category\`, \`description\`, \`condition\`,
        \`availabilityStatus\`, \`availableFrom\`, \`availableUntil\`, \`preferredDuration\`,
        \`maxBorrowDays\`, \`instructions\`, \`depositNotes\`, \`college\`, \`updatedAt\`
      ) VALUES (?, ?, ?, ?, ?, ?, 'AVAILABLE', ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(3))`,
      [
        itemId,
        user.id,
        input.title,
        CATEGORY_TO_PRISMA[input.category],
        input.description,
        CONDITION_TO_PRISMA[input.condition],
        new Date(input.availableFrom),
        new Date(input.availableUntil),
        input.preferredDuration || `${input.maxBorrowDays} days`,
        input.maxBorrowDays || 7,
        input.instructions || null,
        input.depositNotes || null,
        user.college
      ]
    );

    for (const img of imagesToCreate) {
      await client.query(
        `INSERT INTO \`ItemImage\` (\`id\`, \`itemId\`, \`url\`, \`storageKey\`, \`isPrimary\`, \`sortOrder\`)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [generateId("img"), itemId, img.url, img.storageKey, img.isPrimary ? 1 : 0, img.sortOrder]
      );
    }

    return fetchItemWithOwnerAndImages(itemId, client);
  });

  return { item: serializeItem(created) };
}

async function updateItem(itemId, user, input, files = []) {
  const existing = await fetchItemWithOwnerAndImages(itemId);
  if (!existing || existing.deletedAt) {
    throw new AppError("Item not found.", 404);
  }
  if (existing.ownerId !== user.id) {
    throw new AppError("Only the item owner can edit this item.", 403);
  }

  const nextAvailableFrom = input.availableFrom
    ? new Date(input.availableFrom)
    : new Date(existing.availableFrom);
  const nextAvailableUntil = input.availableUntil
    ? new Date(input.availableUntil)
    : new Date(existing.availableUntil);

  if (nextAvailableUntil < nextAvailableFrom) {
    throw new AppError("Available until must be on or after available from.", 422, [
      { field: "availableUntil", message: "Available until must be on or after available from." }
    ]);
  }

  const uploadedImages = await saveUploadedImages(files);
  const nextMaxDays = input.maxBorrowDays ?? existing.maxBorrowDays;
  const nextPreferred =
    input.preferredDuration !== undefined
      ? input.preferredDuration || `${nextMaxDays} days`
      : existing.preferredDuration;

  const updated = await db.withTransaction(async (client) => {
    if (uploadedImages.length) {
      await client.query(`DELETE FROM \`ItemImage\` WHERE \`itemId\` = ?`, [existing.id]);
      for (const img of uploadedImages) {
        await client.query(
          `INSERT INTO \`ItemImage\` (\`id\`, \`itemId\`, \`url\`, \`storageKey\`, \`isPrimary\`, \`sortOrder\`)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [generateId("img"), existing.id, img.url, img.storageKey, img.isPrimary ? 1 : 0, img.sortOrder]
        );
      }
    }

    await client.query(
      `UPDATE \`Item\`
       SET \`title\` = ?,
           \`category\` = ?,
           \`description\` = ?,
           \`condition\` = ?,
           \`availableFrom\` = ?,
           \`availableUntil\` = ?,
           \`preferredDuration\` = ?,
           \`maxBorrowDays\` = ?,
           \`instructions\` = ?,
           \`depositNotes\` = ?,
           \`updatedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`id\` = ?`,
      [
        input.title ?? existing.title,
        input.category ? CATEGORY_TO_PRISMA[input.category] : existing.category,
        input.description ?? existing.description,
        input.condition ? CONDITION_TO_PRISMA[input.condition] : existing.condition,
        nextAvailableFrom,
        nextAvailableUntil,
        nextPreferred,
        nextMaxDays,
        input.instructions !== undefined ? input.instructions || null : existing.instructions,
        input.depositNotes !== undefined ? input.depositNotes || null : existing.depositNotes,
        existing.id
      ]
    );

    return fetchItemWithOwnerAndImages(existing.id, client);
  });

  if (uploadedImages.length) {
    await Promise.allSettled(
      existing.images
        .filter((img) => img.storageKey)
        .map((img) => storage.deleteFile(img.storageKey))
    );
  }

  return { item: serializeItem(updated) };
}

async function toggleAvailability(itemId, user, availabilityStatus) {
  const existing = await fetchItemWithOwnerAndImages(itemId);
  if (!existing || existing.deletedAt) {
    throw new AppError("Item not found.", 404);
  }
  if (existing.ownerId !== user.id) {
    throw new AppError("Only the item owner can update availability.", 403);
  }
  if (existing.availabilityStatus === "BORROWED") {
    throw new AppError("Cannot change availability while the item is borrowed.", 409);
  }

  const activeBorrow = await db.query(
    `SELECT \`id\` FROM \`BorrowRequest\`
     WHERE \`itemId\` = ? AND \`status\` IN ('APPROVED', 'BORROWED', 'RETURN_REQUESTED', 'OVERDUE')
     LIMIT 1`,
    [existing.id]
  );
  if (activeBorrow.rows.length) {
    throw new AppError("Cannot change availability while an active borrowing exists.", 409);
  }

  await db.query(
    `UPDATE \`Item\`
     SET \`availabilityStatus\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3)
     WHERE \`id\` = ?`,
    [ITEM_STATUS_TO_PRISMA[availabilityStatus], existing.id]
  );

  const updated = await fetchItemWithOwnerAndImages(existing.id);
  return { item: serializeItem(updated) };
}

async function deleteItem(itemId, user) {
  const existingRes = await db.query(
    `SELECT * FROM \`Item\` WHERE \`id\` = ? AND \`deletedAt\` IS NULL LIMIT 1`,
    [itemId]
  );
  const existing = existingRes.rows[0];

  if (!existing) {
    throw new AppError("Item not found.", 404);
  }
  if (existing.ownerId !== user.id && user.role !== "ADMIN") {
    throw new AppError("Only the item owner can delete this item.", 403);
  }

  const activeRes = await db.query(
    `SELECT \`id\` FROM \`BorrowRequest\`
     WHERE \`itemId\` = ? AND \`status\` IN ('APPROVED', 'BORROWED', 'RETURN_REQUESTED', 'OVERDUE')
     LIMIT 1`,
    [existing.id]
  );
  if (activeRes.rows.length) {
    throw new AppError(
      "Cannot delete this item while it has an approved or active borrowing.",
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
         SET \`status\` = 'CANCELLED', \`rejectionReason\` = 'Item was removed by owner.', \`updatedAt\` = CURRENT_TIMESTAMP(3)
         WHERE \`itemId\` = ? AND \`status\` = 'PENDING'`,
        [existing.id]
      );

      for (const req of pendingRes.rows) {
        await client.query(
          `INSERT INTO \`BorrowStatusHistory\` (\`id\`, \`borrowRequestId\`, \`fromStatus\`, \`toStatus\`, \`changedById\`, \`note\`)
           VALUES (?, ?, 'PENDING', 'CANCELLED', ?, 'Cancelled because item was removed.')`,
          [generateId("bsh"), req.id, user.id]
        );
      }
    }
  });
}

module.exports = {
  serializeItem,
  serializeOwnerSummary,
  attachImagesToItems,
  fetchItemWithOwnerAndImages,
  listItems,
  getFeaturedItems,
  getMyItems,
  getItemDetails,
  createItem,
  updateItem,
  toggleAvailability,
  deleteItem
};
