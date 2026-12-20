const prisma = require("../config/db");
const AppError = require("../utils/AppError");
const { sanitizeUser } = require("./auth.service");
const { serializeItem } = require("./item.service");
const { createNotification } = require("./notification.service");
const { PRISMA_TO_BORROW_STATUS } = require("../utils/enumMappers");

async function getPlatformStats() {
  const [
    totalUsers,
    activeUsers,
    totalItems,
    availableItems,
    borrowedItems,
    statusCounts,
    overdueCount
  ] = await Promise.all([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null, isActive: true } }),
    prisma.item.count({ where: { deletedAt: null } }),
    prisma.item.count({ where: { deletedAt: null, availabilityStatus: "AVAILABLE" } }),
    prisma.item.count({ where: { deletedAt: null, availabilityStatus: "BORROWED" } }),
    prisma.borrowRequest.groupBy({
      by: ["status"],
      _count: { id: true }
    }),
    prisma.borrowRequest.count({
      where: {
        OR: [
          { status: "OVERDUE" },
          {
            status: "BORROWED",
            dueDate: { lt: new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z") }
          }
        ]
      }
    })
  ]);

  const borrowingsByStatus = {};
  for (const row of statusCounts) {
    const key = PRISMA_TO_BORROW_STATUS[row.status] || row.status.toLowerCase();
    borrowingsByStatus[key] = row._count.id;
  }

  return {
    totalUsers,
    activeUsers,
    inactiveUsers: totalUsers - activeUsers,
    totalItems,
    availableItems,
    borrowedItems,
    overdueCount,
    borrowingsByStatus
  };
}

async function listUsers({ q = "", isActive = "all", page = 1, limit = 20 }) {
  const where = { deletedAt: null };
  if (isActive === "true") where.isActive = true;
  if (isActive === "false") where.isActive = false;

  if (q) {
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { studentId: { contains: q, mode: "insensitive" } },
      { college: { contains: q, mode: "insensitive" } }
    ];
  }

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        _count: {
          select: {
            items: { where: { deletedAt: null } },
            borrowedRequests: true
          }
        }
      }
    })
  ]);

  return {
    users: rows.map((u) => ({
      ...sanitizeUser(u),
      itemsCount: u._count.items,
      borrowingsCount: u._count.borrowedRequests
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

  const existing = await prisma.user.findFirst({
    where: { id: targetUserId, deletedAt: null }
  });
  if (!existing) {
    throw new AppError("User not found.", 404);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: targetUserId },
      data: { isActive }
    });

    if (!isActive) {
      await tx.refreshToken.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() }
      });
    }

    return user;
  });

  return { user: sanitizeUser(updated) };
}

async function listItemsForAdmin({ q = "", page = 1, limit = 20 }) {
  const where = { deletedAt: null };
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { college: { contains: q, mode: "insensitive" } },
      { owner: { fullName: { contains: q, mode: "insensitive" } } }
    ];
  }

  const skip = (page - 1) * limit;
  const [total, rows] = await Promise.all([
    prisma.item.count({ where }),
    prisma.item.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        images: true,
        owner: true
      }
    })
  ]);

  return {
    items: rows.map(serializeItem),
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
  const existing = await prisma.item.findFirst({
    where: { id: itemId, deletedAt: null },
    include: { owner: true }
  });

  if (!existing) {
    throw new AppError("Item not found.", 404);
  }

  const activeBorrowing = await prisma.borrowRequest.findFirst({
    where: {
      itemId: existing.id,
      status: { in: ["APPROVED", "BORROWED", "RETURN_REQUESTED", "OVERDUE"] }
    }
  });
  if (activeBorrowing) {
    throw new AppError(
      "Cannot remove an item while it has an active or approved borrowing.",
      409
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.item.update({
      where: { id: existing.id },
      data: {
        deletedAt: new Date(),
        availabilityStatus: "UNAVAILABLE"
      }
    });

    const pending = await tx.borrowRequest.findMany({
      where: { itemId: existing.id, status: "PENDING" }
    });

    if (pending.length) {
      await tx.borrowRequest.updateMany({
        where: { itemId: existing.id, status: "PENDING" },
        data: {
          status: "CANCELLED",
          rejectionReason: reason
        }
      });
      await tx.borrowStatusHistory.createMany({
        data: pending.map((req) => ({
          borrowRequestId: req.id,
          fromStatus: "PENDING",
          toStatus: "CANCELLED",
          changedById: adminUser.id,
          note: `Cancelled by admin: ${reason}`
        }))
      });
    }
  });

  await createNotification({
    userId: existing.ownerId,
    type: "REQUEST_CANCELLED",
    title: "Item Removed by Admin",
    message: `Your item "${existing.title}" was removed by an administrator: ${reason}`,
    link: "my-items.html",
    emailTo: existing.owner?.email
  });
}

module.exports = {
  getPlatformStats,
  listUsers,
  updateUserStatus,
  listItemsForAdmin,
  removeItemAsAdmin
};

