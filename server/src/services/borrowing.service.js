const prisma = require("../config/db");
const AppError = require("../utils/AppError");
const { PRISMA_TO_BORROW_STATUS } = require("../utils/enumMappers");
const { createNotification } = require("./notification.service");
const { recalculateUserReputation } = require("../utils/reputation");
const { serializeItem } = require("./item.service");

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
    rating: user.rating,
    reliabilityScore: user.reliabilityScore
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
    hasBorrowerReviewed: Array.isArray(br.reviews)
      ? br.reviews.some((r) => r.reviewerId === br.borrowerId)
      : false,
    item: br.item ? serializeItem(br.item) : undefined,
    borrower: br.borrower ? serializeParty(br.borrower) : undefined,
    owner: br.owner ? serializeParty(br.owner) : undefined,
    createdAt: br.createdAt,
    updatedAt: br.updatedAt
  };
}

const BORROWING_INCLUDE = {
  item: {
    include: {
      images: true,
      owner: true
    }
  },
  borrower: true,
  owner: true,
  reviews: {
    select: { reviewerId: true }
  }
};

async function findOverlappingBooking(tx, itemId, startDate, endDate, excludeId = null) {
  return tx.borrowRequest.findFirst({
    where: {
      itemId,
      ...(excludeId ? { id: { not: excludeId } } : {}),
      status: { in: BLOCKING_BOOKING_STATUSES },
      startDate: { lte: endDate },
      expectedReturnDate: { gte: startDate }
    }
  });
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

  const item = await prisma.item.findFirst({
    where: {
      id: input.itemId,
      deletedAt: null,
      owner: { deletedAt: null, isActive: true }
    },
    include: { owner: true }
  });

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

  const overlap = await findOverlappingBooking(prisma, item.id, startDate, expectedReturnDate);
  if (overlap) {
    throw new AppError(
      "These dates overlap with an approved or active borrowing. Please choose different dates.",
      409
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    const br = await tx.borrowRequest.create({
      data: {
        itemId: item.id,
        borrowerId: borrower.id,
        ownerId: item.ownerId,
        startDate,
        expectedReturnDate,
        message: input.message || null,
        status: "PENDING",
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: "PENDING",
            changedById: borrower.id,
            note: "Borrow request submitted."
          }
        }
      },
      include: BORROWING_INCLUDE
    });

    await tx.item.update({
      where: { id: item.id },
      data: { requestCount: { increment: 1 } }
    });

    return br;
  });

  await createNotification({
    userId: item.ownerId,
    type: "NEW_REQUEST",
    title: "New Borrow Request",
    message: `${borrower.fullName} requested to borrow "${item.title}" (${formatDateOnly(startDate)} to ${formatDateOnly(expectedReturnDate)}).`,
    link: `requests.html?item=${encodeURIComponent(item.id)}`,
    emailTo: item.owner?.email
  });

  return { borrowing: serializeBorrowing(created) };
}

async function listIncomingRequests(ownerId, { itemId, status } = {}) {
  const where = { ownerId };
  if (itemId) where.itemId = itemId;
  if (status) where.status = status.toUpperCase();

  const rows = await prisma.borrowRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: BORROWING_INCLUDE
  });

  return { borrowings: rows.map(serializeBorrowing) };
}

async function listOutgoingRequests(borrowerId, { status } = {}) {
  const where = { borrowerId };
  if (status) where.status = status.toUpperCase();

  const rows = await prisma.borrowRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: BORROWING_INCLUDE
  });

  return { borrowings: rows.map(serializeBorrowing) };
}

async function listReturnsData(userId) {
  const [borrowerActiveRows, ownerIncomingRows, historyRows] = await Promise.all([
    prisma.borrowRequest.findMany({
      where: {
        borrowerId: userId,
        status: { in: ["BORROWED", "OVERDUE", "RETURN_REQUESTED"] }
      },
      orderBy: [{ dueDate: "asc" }, { expectedReturnDate: "asc" }],
      include: BORROWING_INCLUDE
    }),
    prisma.borrowRequest.findMany({
      where: {
        ownerId: userId,
        status: { in: ["RETURN_REQUESTED", "BORROWED", "OVERDUE"] }
      },
      orderBy: [{ updatedAt: "desc" }],
      include: BORROWING_INCLUDE
    }),
    prisma.borrowRequest.findMany({
      where: {
        OR: [{ borrowerId: userId }, { ownerId: userId }],
        status: "RETURNED"
      },
      orderBy: [{ actualReturnDate: "desc" }, { updatedAt: "desc" }],
      include: BORROWING_INCLUDE
    })
  ]);

  return {
    borrowerActive: borrowerActiveRows.map(serializeBorrowing),
    ownerIncoming: ownerIncomingRows.map(serializeBorrowing),
    history: historyRows.map(serializeBorrowing)
  };
}

async function listHistory(userId, { filter = "all", page = 1, limit = 50 } = {}) {
  const where = {
    status: { in: ["APPROVED", "BORROWED", "RETURN_REQUESTED", "RETURNED", "OVERDUE"] }
  };

  if (filter === "borrowed") {
    where.borrowerId = userId;
  } else if (filter === "lent") {
    where.ownerId = userId;
  } else if (filter === "returned") {
    where.OR = [{ borrowerId: userId }, { ownerId: userId }];
    where.status = "RETURNED";
  } else {
    where.OR = [{ borrowerId: userId }, { ownerId: userId }];
  }

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.borrowRequest.count({ where }),
    prisma.borrowRequest.findMany({
      where,
      orderBy: [{ borrowDate: "desc" }, { createdAt: "desc" }],
      skip,
      take: limit,
      include: BORROWING_INCLUDE
    })
  ]);

  return {
    borrowings: rows.map(serializeBorrowing),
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
  const br = await prisma.borrowRequest.findUnique({
    where: { id: requestId },
    include: {
      ...BORROWING_INCLUDE,
      statusHistory: {
        orderBy: { createdAt: "asc" },
        include: {
          changedBy: {
            select: {
              id: true,
              fullName: true,
              role: true
            }
          }
        }
      }
    }
  });

  if (!br) {
    throw new AppError("Borrowing record not found.", 404);
  }
  if (br.borrowerId !== userId && br.ownerId !== userId) {
    throw new AppError("You do not have access to this borrowing timeline.", 403);
  }

  return {
    borrowing: serializeBorrowing(br),
    history: br.statusHistory.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus ? PRISMA_TO_BORROW_STATUS[h.fromStatus] || h.fromStatus.toLowerCase() : null,
      toStatus: PRISMA_TO_BORROW_STATUS[h.toStatus] || h.toStatus.toLowerCase(),
      note: h.note || "",
      changedBy: h.changedBy || { id: null, fullName: "System" },
      createdAt: h.createdAt
    }))
  };
}

async function approveRequest(requestId, owner) {
  const result = await prisma.$transaction(async (tx) => {
    const br = await tx.borrowRequest.findUnique({
      where: { id: requestId },
      include: { borrower: true, item: true }
    });

    if (!br) {
      throw new AppError("Borrow request not found.", 404);
    }
    if (br.ownerId !== owner.id) {
      throw new AppError("Only the item owner can approve this request.", 403);
    }
    if (br.status !== "PENDING") {
      throw new AppError(`Cannot approve a request with status "${br.status.toLowerCase()}".`, 409);
    }

    // Lock the item row inside PostgreSQL transaction to prevent concurrent double-booking
    await tx.$executeRaw`SELECT id FROM "Item" WHERE id = ${br.itemId} FOR UPDATE`;

    const item = await tx.item.findFirst({
      where: { id: br.itemId, deletedAt: null }
    });
    if (!item || item.availabilityStatus === "UNAVAILABLE") {
      throw new AppError("This item is no longer available.", 409);
    }

    const itemFrom = toUtcDateOnly(item.availableFrom);
    const itemUntil = toUtcDateOnly(item.availableUntil);
    if (toUtcDateOnly(br.startDate) < itemFrom || toUtcDateOnly(br.expectedReturnDate) > itemUntil) {
      throw new AppError("Requested dates are outside the item's available period.", 409);
    }

    const overlap = await findOverlappingBooking(
      tx,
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

    const updated = await tx.borrowRequest.update({
      where: { id: br.id },
      data: {
        status: "APPROVED",
        borrowDate: br.startDate,
        dueDate: br.expectedReturnDate,
        statusHistory: {
          create: {
            fromStatus: "PENDING",
            toStatus: "APPROVED",
            changedById: owner.id,
            note: "Approved by owner. Ready for pickup."
          }
        }
      },
      include: BORROWING_INCLUDE
    });

    return updated;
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
  const result = await prisma.$transaction(async (tx) => {
    const br = await tx.borrowRequest.findUnique({
      where: { id: requestId },
      include: { borrower: true, item: true }
    });

    if (!br) {
      throw new AppError("Borrow request not found.", 404);
    }
    if (br.ownerId !== owner.id) {
      throw new AppError("Only the item owner can reject this request.", 403);
    }
    if (br.status !== "PENDING") {
      throw new AppError(`Cannot reject a request with status "${br.status.toLowerCase()}".`, 409);
    }

    return tx.borrowRequest.update({
      where: { id: br.id },
      data: {
        status: "REJECTED",
        rejectionReason: reason || null,
        statusHistory: {
          create: {
            fromStatus: "PENDING",
            toStatus: "REJECTED",
            changedById: owner.id,
            note: reason || "Rejected by owner."
          }
        }
      },
      include: BORROWING_INCLUDE
    });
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
  const result = await prisma.$transaction(async (tx) => {
    const br = await tx.borrowRequest.findUnique({
      where: { id: requestId },
      include: { item: true, owner: true }
    });

    if (!br) {
      throw new AppError("Borrow request not found.", 404);
    }
    if (br.borrowerId !== borrower.id) {
      throw new AppError("Only the borrower can cancel this request.", 403);
    }
    if (br.status !== "PENDING") {
      throw new AppError("Only pending requests can be cancelled.", 409);
    }

    return tx.borrowRequest.update({
      where: { id: br.id },
      data: {
        status: "CANCELLED",
        statusHistory: {
          create: {
            fromStatus: "PENDING",
            toStatus: "CANCELLED",
            changedById: borrower.id,
            note: "Cancelled by borrower."
          }
        }
      },
      include: BORROWING_INCLUDE
    });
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
  const result = await prisma.$transaction(async (tx) => {
    const br = await tx.borrowRequest.findUnique({
      where: { id: requestId },
      include: { item: true, borrower: true }
    });

    if (!br) {
      throw new AppError("Borrow request not found.", 404);
    }
    if (br.ownerId !== owner.id) {
      throw new AppError("Only the item owner can confirm pickup.", 403);
    }
    if (br.status !== "APPROVED") {
      throw new AppError("Only approved requests can be marked as picked up.", 409);
    }

    await tx.$executeRaw`SELECT id FROM "Item" WHERE id = ${br.itemId} FOR UPDATE`;

    const item = await tx.item.findUnique({ where: { id: br.itemId } });
    if (!item || item.deletedAt) {
      throw new AppError("Item is no longer available.", 409);
    }
    if (item.availabilityStatus === "BORROWED") {
      throw new AppError("Item is already marked as borrowed by another active transaction.", 409);
    }

    await tx.item.update({
      where: { id: item.id },
      data: { availabilityStatus: "BORROWED" }
    });

    return tx.borrowRequest.update({
      where: { id: br.id },
      data: {
        status: "BORROWED",
        borrowDate: todayUtcDateOnly(),
        dueDate: br.expectedReturnDate,
        statusHistory: {
          create: {
            fromStatus: "APPROVED",
            toStatus: "BORROWED",
            changedById: owner.id,
            note: "Pickup confirmed by owner. Item handed over."
          }
        }
      },
      include: BORROWING_INCLUDE
    });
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
  const result = await prisma.$transaction(async (tx) => {
    const br = await tx.borrowRequest.findUnique({
      where: { id: requestId },
      include: { item: true, owner: true }
    });

    if (!br) {
      throw new AppError("Borrowing record not found.", 404);
    }
    if (br.borrowerId !== borrower.id) {
      throw new AppError("Only the borrower can initiate return for this item.", 403);
    }
    if (!["BORROWED", "OVERDUE"].includes(br.status)) {
      throw new AppError("Return can only be initiated for a borrowed or overdue item.", 409);
    }

    return tx.borrowRequest.update({
      where: { id: br.id },
      data: {
        status: "RETURN_REQUESTED",
        borrowerReturnNote: note || null,
        statusHistory: {
          create: {
            fromStatus: br.status,
            toStatus: "RETURN_REQUESTED",
            changedById: borrower.id,
            note: note || "Borrower initiated item return."
          }
        }
      },
      include: BORROWING_INCLUDE
    });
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
  const result = await prisma.$transaction(async (tx) => {
    const br = await tx.borrowRequest.findUnique({
      where: { id: requestId },
      include: { item: true, borrower: true }
    });

    if (!br) {
      throw new AppError("Borrowing record not found.", 404);
    }
    if (br.ownerId !== owner.id) {
      throw new AppError("Only the item owner can confirm item return.", 403);
    }
    if (!["RETURN_REQUESTED", "BORROWED", "OVERDUE"].includes(br.status)) {
      throw new AppError("This borrowing cannot be confirmed as returned.", 409);
    }

    await tx.$executeRaw`SELECT id FROM "Item" WHERE id = ${br.itemId} FOR UPDATE`;
    const item = await tx.item.findUnique({ where: { id: br.itemId } });

    const today = todayUtcDateOnly();
    const stillValid = item && !item.deletedAt && toUtcDateOnly(item.availableUntil) >= today;
    const nextItemStatus = stillValid ? "AVAILABLE" : "UNAVAILABLE";

    if (item) {
      await tx.item.update({
        where: { id: item.id },
        data: { availabilityStatus: nextItemStatus }
      });
    }

    const updated = await tx.borrowRequest.update({
      where: { id: br.id },
      data: {
        status: "RETURNED",
        actualReturnDate: today,
        returnConditionNote: returnConditionNote || null,
        statusHistory: {
          create: {
            fromStatus: br.status,
            toStatus: "RETURNED",
            changedById: owner.id,
            note: returnConditionNote || "Return confirmed by owner."
          }
        }
      },
      include: BORROWING_INCLUDE
    });

    await recalculateUserReputation(br.borrowerId, tx);

    return updated;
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

