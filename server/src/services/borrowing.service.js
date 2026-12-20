const db = require("../config/db");
const AppError = require("../utils/AppError");
const { PRISMA_TO_BORROW_STATUS } = require("../utils/enumMappers");
const { createNotification } = require("./notification.service");
const { recalculateUserReputation } = require("../utils/reputation");
const { serializeItem, attachImagesToItems } = require("./item.service");
const { generateId } = require("../utils/id");

const BLOCKING_BOOKING_STATUSES = ["APPROVED", "BORROWED", "RETURN_REQUESTED", "OVERDUE"];

function toUtcDateOnly(value) {
  const iso = new Date(value).toISOString().slice(0, 10);
  return new Date(`${iso}T00:00:00.000Z`);
}

function todayUtcDateOnly() {
  return toUtcDateOnly(new Date());
}

function formatDateOnly(date) {
  if (!date) return null;
  return new Date(date).toISOString().slice(0, 10);
}

function diffDays(start, end) {
  return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

function effectiveBorrowStatus(br) {
  const due = br.dueDate || br.expectedReturnDate;
  if (br.status === "BORROWED" && due && toUtcDateOnly(due) < todayUtcDateOnly()) {
    return "overdue";
  }
  return PRISMA_TO_BORROW_STATUS[br.status] || br.status.toLowerCase();
}

function serializeParty(user) {
  if (!user) return null;
  return {
    id: user.id,
    fullName: user.fullName,
    department: user.department,
    college: user.college,
    avatarUrl: user.avatarUrl || null,
    avatarColor: user.avatarColor,
    rating: Number(user.rating || 0),
    reliabilityScore: Number(user.reliabilityScore ?? 100)
  };
}

function serializeBorrowing(br) {
  const status = effectiveBorrowStatus(br);
  return {
    id: br.id,
    itemId: br.itemId,
    borrowerId: br.borrowerId,
    ownerId: br.ownerId,
    startDate: formatDateOnly(br.startDate),
    expectedReturnDate: formatDateOnly(br.expectedReturnDate),
    borrowDate: formatDateOnly(br.borrowDate),
    dueDate: formatDateOnly(br.dueDate || br.expectedReturnDate),
    actualReturnDate: formatDateOnly(br.actualReturnDate),
    message: br.message || "",
    rejectionReason: br.rejectionReason || "",
    borrowerReturnNote: br.borrowerReturnNote || "",
    returnConditionNote: br.returnConditionNote || "",
    status,
    rawStatus: br.status,
    hasBorrowerReviewed: Boolean(br.hasBorrowerReviewed),
    item: br.item ? serializeItem(br.item) : undefined,
    borrower: br.borrower ? serializeParty(br.borrower) : undefined,
    owner: br.owner ? serializeParty(br.owner) : undefined,
    createdAt: br.createdAt,
    updatedAt: br.updatedAt
  };
}

async function hydrateBorrowings(rows, client = db) {
  if (!rows.length) return [];

  const itemIds = [...new Set(rows.map((r) => r.itemId))];
  const userIds = [...new Set(rows.flatMap((r) => [r.borrowerId, r.ownerId]))];
  const borrowIds = rows.map((r) => r.id);

  const itemsRes = await client.query(`SELECT * FROM \`Item\` WHERE \`id\` IN (?)`, [itemIds]);
  const usersRes = await client.query(`SELECT * FROM \`User\` WHERE \`id\` IN (?)`, [userIds]);
  const reviewsRes = await client.query(
    `SELECT \`borrowRequestId\`, \`reviewerId\` FROM \`Review\` WHERE \`borrowRequestId\` IN (?)`,
    [borrowIds]
  );

  const userMap = new Map(usersRes.rows.map((u) => [u.id, u]));
  const itemsWithOwner = itemsRes.rows.map((it) => ({
    ...it,
    owner: userMap.get(it.ownerId)
  }));
  const hydratedItems = await attachImagesToItems(itemsWithOwner, client);
  const itemMap = new Map(hydratedItems.map((it) => [it.id, it]));

  const reviewerSetByBorrow = new Map();
  for (const rev of reviewsRes.rows) {
    if (!reviewerSetByBorrow.has(rev.borrowRequestId)) {
      reviewerSetByBorrow.set(rev.borrowRequestId, new Set());
    }
    reviewerSetByBorrow.get(rev.borrowRequestId).add(rev.reviewerId);
  }

  return rows.map((r) => ({
    ...r,
    item: itemMap.get(r.itemId),
    borrower: userMap.get(r.borrowerId),
    owner: userMap.get(r.ownerId),
    hasBorrowerReviewed: reviewerSetByBorrow.get(r.id)?.has(r.borrowerId) || false
  }));
}

async function hydrateBorrowingById(id, client = db) {
  const { rows } = await client.query(
    `SELECT * FROM \`BorrowRequest\` WHERE \`id\` = ? LIMIT 1`,
    [id]
  );
  if (!rows.length) return null;
  const hydrated = await hydrateBorrowings(rows, client);
  return hydrated[0];
}

async function findOverlappingBooking(client, itemId, startDate, endDate, excludeId = null) {
  const params = [itemId, BLOCKING_BOOKING_STATUSES, endDate, startDate];
  let excludeSQL = "";
  if (excludeId) {
    params.push(excludeId);
    excludeSQL = ` AND \`id\` <> ?`;
  }

  const { rows } = await client.query(
    `SELECT \`id\` FROM \`BorrowRequest\`
     WHERE \`itemId\` = ?
       AND \`status\` IN (?)
       AND \`startDate\` <= ?
       AND \`expectedReturnDate\` >= ?${excludeSQL}
     LIMIT 1`,
    params
  );
  return rows[0] || null;
}

async function createRequest(borrower, input) {
  const startDate = toUtcDateOnly(input.startDate);
  const expectedReturnDate = toUtcDateOnly(input.expectedReturnDate);
  const today = todayUtcDateOnly();

  if (startDate < today) {
    throw new AppError("Start date cannot be in the past.", 422, [
      { field: "startDate", message: "Start date must be today or in the future." }
    ]);
  }

  if (expectedReturnDate <= startDate) {
    throw new AppError("Expected return date must be after start date.", 422, [
      { field: "expectedReturnDate", message: "Expected return date must be after start date." }
    ]);
  }

  const itemRes = await db.query(
    `SELECT i.*, u.\`email\` AS ownerEmail, u.\`fullName\` AS ownerFullName
     FROM \`Item\` i
     JOIN \`User\` u ON u.\`id\` = i.\`ownerId\`
     WHERE i.\`id\` = ?
       AND i.\`deletedAt\` IS NULL
       AND u.\`deletedAt\` IS NULL
       AND u.\`isActive\` = 1
     LIMIT 1`,
    [input.itemId]
  );
  const item = itemRes.rows[0];

  if (!item) {
    throw new AppError("Item not found.", 404);
  }
  if (item.ownerId === borrower.id) {
    throw new AppError("You cannot borrow your own listed item.", 400);
  }
  if (item.availabilityStatus !== "AVAILABLE") {
    throw new AppError("This item is currently unavailable for borrowing.", 409);
  }

  const itemFrom = toUtcDateOnly(item.availableFrom);
  const itemUntil = toUtcDateOnly(item.availableUntil);
  if (startDate < itemFrom || expectedReturnDate > itemUntil) {
    throw new AppError(
      `Requested dates must fall within ${formatDateOnly(itemFrom)} to ${formatDateOnly(itemUntil)}.`,
      422,
      [
        {
          field: "startDate",
          message: `Dates must be between ${formatDateOnly(itemFrom)} and ${formatDateOnly(itemUntil)}.`
        }
      ]
    );
  }

  const requestedDays = diffDays(startDate, expectedReturnDate);
  if (requestedDays > item.maxBorrowDays) {
    throw new AppError(
      `Borrowing duration (${requestedDays} days) exceeds the maximum of ${item.maxBorrowDays} days.`,
      422,
      [
        {
          field: "expectedReturnDate",
          message: `Duration cannot exceed ${item.maxBorrowDays} days.`
        }
      ]
    );
  }

  const overlap = await findOverlappingBooking(db, item.id, startDate, expectedReturnDate);
  if (overlap) {
    throw new AppError(
      "These dates overlap with an approved or active borrowing. Please choose different dates.",
      409
    );
  }

  const borrowId = generateId("req");
  const created = await db.withTransaction(async (client) => {
    await client.query(
      `INSERT INTO \`BorrowRequest\` (
        \`id\`, \`itemId\`, \`borrowerId\`, \`ownerId\`, \`startDate\`, \`expectedReturnDate\`,
        \`message\`, \`status\`, \`updatedAt\`
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', CURRENT_TIMESTAMP(3))`,
      [borrowId, item.id, borrower.id, item.ownerId, startDate, expectedReturnDate, input.message || null]
    );

    await client.query(
      `INSERT INTO \`BorrowStatusHistory\` (\`id\`, \`borrowRequestId\`, \`fromStatus\`, \`toStatus\`, \`changedById\`, \`note\`)
       VALUES (?, ?, NULL, 'PENDING', ?, 'Borrow request submitted.')`,
      [generateId("bsh"), borrowId, borrower.id]
    );

    await client.query(
      `UPDATE \`Item\` SET \`requestCount\` = \`requestCount\` + 1, \`updatedAt\` = CURRENT_TIMESTAMP(3) WHERE \`id\` = ?`,
      [item.id]
    );

    return hydrateBorrowingById(borrowId, client);
  });

  await createNotification({
    userId: item.ownerId,
    type: "NEW_REQUEST",
    title: "New Borrow Request",
    message: `${borrower.fullName} requested to borrow "${item.title}" (${formatDateOnly(startDate)} to ${formatDateOnly(expectedReturnDate)}).`,
    link: `requests.html?item=${encodeURIComponent(item.id)}`,
    emailTo: item.ownerEmail
  });

  return { borrowing: serializeBorrowing(created) };
}

async function listIncomingRequests(ownerId, { itemId, status } = {}) {
  const conditions = [`\`ownerId\` = ?`];
  const params = [ownerId];

  if (itemId) {
    params.push(itemId);
    conditions.push(`\`itemId\` = ?`);
  }
  if (status) {
    params.push(status.toUpperCase());
    conditions.push(`\`status\` = ?`);
  }

  const { rows } = await db.query(
    `SELECT * FROM \`BorrowRequest\`
     WHERE ${conditions.join(" AND ")}
     ORDER BY \`createdAt\` DESC`,
    params
  );

  const hydrated = await hydrateBorrowings(rows);
  return { borrowings: hydrated.map(serializeBorrowing) };
}

async function listOutgoingRequests(borrowerId, { status } = {}) {
  const conditions = [`\`borrowerId\` = ?`];
  const params = [borrowerId];

  if (status) {
    params.push(status.toUpperCase());
    conditions.push(`\`status\` = ?`);
  }

  const { rows } = await db.query(
    `SELECT * FROM \`BorrowRequest\`
     WHERE ${conditions.join(" AND ")}
     ORDER BY \`createdAt\` DESC`,
    params
  );

  const hydrated = await hydrateBorrowings(rows);
  return { borrowings: hydrated.map(serializeBorrowing) };
}

async function listReturnsData(userId) {
  const [borrowerRes, ownerRes, historyRes] = await Promise.all([
    db.query(
      `SELECT * FROM \`BorrowRequest\`
       WHERE \`borrowerId\` = ? AND \`status\` IN ('BORROWED', 'OVERDUE', 'RETURN_REQUESTED')
       ORDER BY (\`dueDate\` IS NULL) ASC, \`dueDate\` ASC, \`expectedReturnDate\` ASC`,
      [userId]
    ),
    db.query(
      `SELECT * FROM \`BorrowRequest\`
       WHERE \`ownerId\` = ? AND \`status\` IN ('RETURN_REQUESTED', 'BORROWED', 'OVERDUE')
       ORDER BY \`updatedAt\` DESC`,
      [userId]
    ),
    db.query(
      `SELECT * FROM \`BorrowRequest\`
       WHERE (\`borrowerId\` = ? OR \`ownerId\` = ?) AND \`status\` = 'RETURNED'
       ORDER BY (\`actualReturnDate\` IS NULL) ASC, \`actualReturnDate\` DESC, \`updatedAt\` DESC`,
      [userId, userId]
    )
  ]);

  const [borrowerActive, ownerIncoming, history] = await Promise.all([
    hydrateBorrowings(borrowerRes.rows),
    hydrateBorrowings(ownerRes.rows),
    hydrateBorrowings(historyRes.rows)
  ]);

  return {
    borrowerActive: borrowerActive.map(serializeBorrowing),
    ownerIncoming: ownerIncoming.map(serializeBorrowing),
    history: history.map(serializeBorrowing)
  };
}

async function listHistory(userId, { filter = "all", page = 1, limit = 50 } = {}) {
  const conditions = [
    `\`status\` IN ('APPROVED', 'BORROWED', 'RETURN_REQUESTED', 'RETURNED', 'OVERDUE')`
  ];
  const params = [];

  if (filter === "borrowed") {
    params.push(userId);
    conditions.push(`\`borrowerId\` = ?`);
  } else if (filter === "lent") {
    params.push(userId);
    conditions.push(`\`ownerId\` = ?`);
  } else if (filter === "returned") {
    params.push(userId, userId);
    conditions.push(`(\`borrowerId\` = ? OR \`ownerId\` = ?)`);
    conditions.push(`\`status\` = 'RETURNED'`);
  } else {
    params.push(userId, userId);
    conditions.push(`(\`borrowerId\` = ? OR \`ownerId\` = ?)`);
  }

  const whereSQL = conditions.join(" AND ");
  const offset = (page - 1) * limit;

  const [countRes, rowsRes] = await Promise.all([
    db.query(`SELECT COUNT(*) AS total FROM \`BorrowRequest\` WHERE ${whereSQL}`, params),
    db.query(
      `SELECT * FROM \`BorrowRequest\`
       WHERE ${whereSQL}
       ORDER BY (\`borrowDate\` IS NULL) ASC, \`borrowDate\` DESC, \`createdAt\` DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    )
  ]);

  const total = Number(countRes.rows[0]?.total || 0);
  const hydrated = await hydrateBorrowings(rowsRes.rows);

  return {
    borrowings: hydrated.map(serializeBorrowing),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasMore: page * limit < total
    }
  };
}

async function getTimeline(requestId, userId) {
  const br = await hydrateBorrowingById(requestId);
  if (!br) {
    throw new AppError("Borrowing record not found.", 404);
  }
  if (br.borrowerId !== userId && br.ownerId !== userId) {
    throw new AppError("You do not have access to this borrowing timeline.", 403);
  }

  const { rows: historyRows } = await db.query(
    `SELECT h.*, u.\`id\` AS u_id, u.\`fullName\` AS u_fullName, u.\`role\` AS u_role
     FROM \`BorrowStatusHistory\` h
     LEFT JOIN \`User\` u ON u.\`id\` = h.\`changedById\`
     WHERE h.\`borrowRequestId\` = ?
     ORDER BY h.\`createdAt\` ASC`,
    [requestId]
  );

  return {
    borrowing: serializeBorrowing(br),
    history: historyRows.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus
        ? PRISMA_TO_BORROW_STATUS[h.fromStatus] || h.fromStatus.toLowerCase()
        : null,
      toStatus: PRISMA_TO_BORROW_STATUS[h.toStatus] || h.toStatus.toLowerCase(),
      note: h.note || "",
      changedBy: h.u_id
        ? { id: h.u_id, fullName: h.u_fullName, role: h.u_role }
        : { id: null, fullName: "System" },
      createdAt: h.createdAt
    }))
  };
}

async function approveRequest(requestId, owner) {
  const result = await db.withTransaction(async (client) => {
    const brRes = await client.query(
      `SELECT * FROM \`BorrowRequest\` WHERE \`id\` = ? LIMIT 1`,
      [requestId]
    );
    const br = brRes.rows[0];

    if (!br) {
      throw new AppError("Borrow request not found.", 404);
    }
    if (br.ownerId !== owner.id) {
      throw new AppError("Only the item owner can approve this request.", 403);
    }
    if (br.status !== "PENDING") {
      throw new AppError(`Cannot approve a request with status "${br.status.toLowerCase()}".`, 409);
    }

    const itemRes = await client.query(
      `SELECT * FROM \`Item\` WHERE \`id\` = ? FOR UPDATE`,
      [br.itemId]
    );
    const item = itemRes.rows[0];
    if (!item || item.deletedAt || item.availabilityStatus === "UNAVAILABLE") {
      throw new AppError("This item is no longer available.", 409);
    }

    const itemFrom = toUtcDateOnly(item.availableFrom);
    const itemUntil = toUtcDateOnly(item.availableUntil);
    if (toUtcDateOnly(br.startDate) < itemFrom || toUtcDateOnly(br.expectedReturnDate) > itemUntil) {
      throw new AppError("Requested dates are outside the item's available period.", 409);
    }

    const overlap = await findOverlappingBooking(
      client,
      br.itemId,
      br.startDate,
      br.expectedReturnDate,
      br.id
    );
    if (overlap) {
      throw new AppError(
        "Cannot approve: these dates overlap with another approved or active borrowing.",
        409
      );
    }

    await client.query(
      `UPDATE \`BorrowRequest\`
       SET \`status\` = 'APPROVED', \`borrowDate\` = ?, \`dueDate\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`id\` = ?`,
      [br.startDate, br.expectedReturnDate, br.id]
    );

    await client.query(
      `INSERT INTO \`BorrowStatusHistory\` (\`id\`, \`borrowRequestId\`, \`fromStatus\`, \`toStatus\`, \`changedById\`, \`note\`)
       VALUES (?, ?, 'PENDING', 'APPROVED', ?, 'Approved by owner. Ready for pickup.')`,
      [generateId("bsh"), br.id, owner.id]
    );

    return hydrateBorrowingById(br.id, client);
  });

  await createNotification({
    userId: result.borrowerId,
    type: "REQUEST_APPROVED",
    title: "Borrow Request Approved",
    message: `${owner.fullName} approved your request for "${result.item.title}". Arrange pickup with the owner.`,
    link: "my-borrowings.html",
    emailTo: result.borrower?.email
  });

  return { borrowing: serializeBorrowing(result) };
}

async function rejectRequest(requestId, owner, reason = "") {
  const result = await db.withTransaction(async (client) => {
    const brRes = await client.query(
      `SELECT * FROM \`BorrowRequest\` WHERE \`id\` = ? LIMIT 1`,
      [requestId]
    );
    const br = brRes.rows[0];

    if (!br) {
      throw new AppError("Borrow request not found.", 404);
    }
    if (br.ownerId !== owner.id) {
      throw new AppError("Only the item owner can reject this request.", 403);
    }
    if (br.status !== "PENDING") {
      throw new AppError(`Cannot reject a request with status "${br.status.toLowerCase()}".`, 409);
    }

    await client.query(
      `UPDATE \`BorrowRequest\`
       SET \`status\` = 'REJECTED', \`rejectionReason\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`id\` = ?`,
      [reason || null, br.id]
    );

    await client.query(
      `INSERT INTO \`BorrowStatusHistory\` (\`id\`, \`borrowRequestId\`, \`fromStatus\`, \`toStatus\`, \`changedById\`, \`note\`)
       VALUES (?, ?, 'PENDING', 'REJECTED', ?, ?)`,
      [generateId("bsh"), br.id, owner.id, reason || "Rejected by owner."]
    );

    return hydrateBorrowingById(br.id, client);
  });

  await createNotification({
    userId: result.borrowerId,
    type: "REQUEST_REJECTED",
    title: "Borrow Request Rejected",
    message: `${owner.fullName} rejected your request for "${result.item.title}"${reason ? `: ${reason}` : "."}`,
    link: "my-borrowings.html",
    emailTo: result.borrower?.email
  });

  return { borrowing: serializeBorrowing(result) };
}

async function cancelRequest(requestId, borrower) {
  const result = await db.withTransaction(async (client) => {
    const brRes = await client.query(
      `SELECT * FROM \`BorrowRequest\` WHERE \`id\` = ? LIMIT 1`,
      [requestId]
    );
    const br = brRes.rows[0];

    if (!br) {
      throw new AppError("Borrow request not found.", 404);
    }
    if (br.borrowerId !== borrower.id) {
      throw new AppError("Only the borrower can cancel this request.", 403);
    }
    if (br.status !== "PENDING") {
      throw new AppError("Only pending requests can be cancelled.", 409);
    }

    await client.query(
      `UPDATE \`BorrowRequest\` SET \`status\` = 'CANCELLED', \`updatedAt\` = CURRENT_TIMESTAMP(3) WHERE \`id\` = ?`,
      [br.id]
    );

    await client.query(
      `INSERT INTO \`BorrowStatusHistory\` (\`id\`, \`borrowRequestId\`, \`fromStatus\`, \`toStatus\`, \`changedById\`, \`note\`)
       VALUES (?, ?, 'PENDING', 'CANCELLED', ?, 'Cancelled by borrower.')`,
      [generateId("bsh"), br.id, borrower.id]
    );

    return hydrateBorrowingById(br.id, client);
  });

  await createNotification({
    userId: result.ownerId,
    type: "REQUEST_CANCELLED",
    title: "Borrow Request Cancelled",
    message: `${borrower.fullName} cancelled their request for "${result.item.title}".`,
    link: "requests.html"
  });

  return { borrowing: serializeBorrowing(result) };
}

async function confirmPickup(requestId, owner) {
  const result = await db.withTransaction(async (client) => {
    const brRes = await client.query(
      `SELECT * FROM \`BorrowRequest\` WHERE \`id\` = ? LIMIT 1`,
      [requestId]
    );
    const br = brRes.rows[0];

    if (!br) {
      throw new AppError("Borrow request not found.", 404);
    }
    if (br.ownerId !== owner.id) {
      throw new AppError("Only the item owner can confirm pickup.", 403);
    }
    if (br.status !== "APPROVED") {
      throw new AppError("Only approved requests can be marked as picked up.", 409);
    }

    const itemRes = await client.query(
      `SELECT * FROM \`Item\` WHERE \`id\` = ? FOR UPDATE`,
      [br.itemId]
    );
    const item = itemRes.rows[0];
    if (!item || item.deletedAt) {
      throw new AppError("Item is no longer available.", 409);
    }
    if (item.availabilityStatus === "BORROWED") {
      throw new AppError("Item is already marked as borrowed by another active transaction.", 409);
    }

    await client.query(
      `UPDATE \`Item\` SET \`availabilityStatus\` = 'BORROWED', \`updatedAt\` = CURRENT_TIMESTAMP(3) WHERE \`id\` = ?`,
      [item.id]
    );

    await client.query(
      `UPDATE \`BorrowRequest\`
       SET \`status\` = 'BORROWED', \`borrowDate\` = ?, \`dueDate\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`id\` = ?`,
      [todayUtcDateOnly(), br.expectedReturnDate, br.id]
    );

    await client.query(
      `INSERT INTO \`BorrowStatusHistory\` (\`id\`, \`borrowRequestId\`, \`fromStatus\`, \`toStatus\`, \`changedById\`, \`note\`)
       VALUES (?, ?, 'APPROVED', 'BORROWED', ?, 'Pickup confirmed by owner. Item handed over.')`,
      [generateId("bsh"), br.id, owner.id]
    );

    return hydrateBorrowingById(br.id, client);
  });

  await createNotification({
    userId: result.borrowerId,
    type: "PICKUP_CONFIRMED",
    title: "Item Pickup Confirmed",
    message: `Pickup confirmed for "${result.item.title}". Please return it by ${formatDateOnly(result.dueDate || result.expectedReturnDate)}.`,
    link: "returns.html"
  });

  return { borrowing: serializeBorrowing(result) };
}

async function initiateReturn(requestId, borrower, note = "") {
  const result = await db.withTransaction(async (client) => {
    const brRes = await client.query(
      `SELECT * FROM \`BorrowRequest\` WHERE \`id\` = ? LIMIT 1`,
      [requestId]
    );
    const br = brRes.rows[0];

    if (!br) {
      throw new AppError("Borrowing record not found.", 404);
    }
    if (br.borrowerId !== borrower.id) {
      throw new AppError("Only the borrower can initiate return for this item.", 403);
    }
    if (!["BORROWED", "OVERDUE"].includes(br.status)) {
      throw new AppError("Return can only be initiated for a borrowed or overdue item.", 409);
    }

    await client.query(
      `UPDATE \`BorrowRequest\`
       SET \`status\` = 'RETURN_REQUESTED', \`borrowerReturnNote\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`id\` = ?`,
      [note || null, br.id]
    );

    await client.query(
      `INSERT INTO \`BorrowStatusHistory\` (\`id\`, \`borrowRequestId\`, \`fromStatus\`, \`toStatus\`, \`changedById\`, \`note\`)
       VALUES (?, ?, ?, 'RETURN_REQUESTED', ?, ?)`,
      [generateId("bsh"), br.id, br.status, borrower.id, note || "Borrower initiated item return."]
    );

    return hydrateBorrowingById(br.id, client);
  });

  await createNotification({
    userId: result.ownerId,
    type: "RETURN_REQUESTED",
    title: "Return Initiated",
    message: `${borrower.fullName} marked "${result.item.title}" as returned. Please inspect and confirm receipt.`,
    link: "returns.html",
    emailTo: result.owner?.email
  });

  return { borrowing: serializeBorrowing(result) };
}

async function confirmReturn(requestId, owner, returnConditionNote = "") {
  const result = await db.withTransaction(async (client) => {
    const brRes = await client.query(
      `SELECT * FROM \`BorrowRequest\` WHERE \`id\` = ? LIMIT 1`,
      [requestId]
    );
    const br = brRes.rows[0];

    if (!br) {
      throw new AppError("Borrowing record not found.", 404);
    }
    if (br.ownerId !== owner.id) {
      throw new AppError("Only the item owner can confirm item return.", 403);
    }
    if (!["RETURN_REQUESTED", "BORROWED", "OVERDUE"].includes(br.status)) {
      throw new AppError("This borrowing cannot be confirmed as returned.", 409);
    }

    const itemRes = await client.query(
      `SELECT * FROM \`Item\` WHERE \`id\` = ? FOR UPDATE`,
      [br.itemId]
    );
    const item = itemRes.rows[0];

    const today = todayUtcDateOnly();
    const stillValid = item && !item.deletedAt && toUtcDateOnly(item.availableUntil) >= today;
    const nextItemStatus = stillValid ? "AVAILABLE" : "UNAVAILABLE";

    if (item) {
      await client.query(
        `UPDATE \`Item\`
         SET \`availabilityStatus\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3)
         WHERE \`id\` = ?`,
        [nextItemStatus, item.id]
      );
    }

    await client.query(
      `UPDATE \`BorrowRequest\`
       SET \`status\` = 'RETURNED', \`actualReturnDate\` = ?, \`returnConditionNote\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3)
       WHERE \`id\` = ?`,
      [today, returnConditionNote || null, br.id]
    );

    await client.query(
      `INSERT INTO \`BorrowStatusHistory\` (\`id\`, \`borrowRequestId\`, \`fromStatus\`, \`toStatus\`, \`changedById\`, \`note\`)
       VALUES (?, ?, ?, 'RETURNED', ?, ?)`,
      [
        generateId("bsh"),
        br.id,
        br.status,
        owner.id,
        returnConditionNote || "Return confirmed by owner."
      ]
    );

    await recalculateUserReputation(br.borrowerId, client);

    return hydrateBorrowingById(br.id, client);
  });

  await createNotification({
    userId: result.borrowerId,
    type: "RETURN_CONFIRMED",
    title: "Return Confirmed",
    message: `${owner.fullName} confirmed the return of "${result.item.title}". You can now leave a review.`,
    link: "reviews.html",
    emailTo: result.borrower?.email
  });

  return { borrowing: serializeBorrowing(result) };
}

module.exports = {
  serializeBorrowing,
  hydrateBorrowings,
  createRequest,
  listIncomingRequests,
  listOutgoingRequests,
  listReturnsData,
  listHistory,
  getTimeline,
  approveRequest,
  rejectRequest,
  cancelRequest,
  confirmPickup,
  initiateReturn,
  confirmReturn
};
