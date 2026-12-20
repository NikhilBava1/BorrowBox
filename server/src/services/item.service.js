const prisma = require("../config/db");
const AppError = require("../utils/AppError");
const storage = require("../utils/storage");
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
    rating: owner.rating,
    reviewCount: owner.reviewCount,
    reliabilityScore: owner.reliabilityScore
  };
}

function serializeItem(item) {
  const images = (item.images || [])
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((img) => ({
      id: img.id,
      url: img.url,
      isPrimary: img.isPrimary,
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
    maxBorrowDays: item.maxBorrowDays,
    instructions: item.instructions || "",
    depositNotes: item.depositNotes || "",
    college: item.college,
    viewCount: item.viewCount,
    requestCount: item.requestCount,
    rating: item.rating,
    reviewCount: item.reviewCount,
    primaryImage,
    images,
    owner: item.owner ? serializeOwnerSummary(item.owner) : undefined,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt
  };
}

async function listItems(query, currentUser = null) {
  const { q, category, availability, condition, sort, scope, page, limit } = query;

  const where = {
    deletedAt: null,
    owner: {
      deletedAt: null,
      isActive: true
    }
  };

  // Default to same college when logged in unless user explicitly asks for all
  const effectiveScope = scope || (currentUser ? "college" : "all");
  if (effectiveScope === "college" && currentUser?.college) {
    where.college = {
      equals: currentUser.college.trim(),
      mode: "insensitive"
    };
  }

  if (category && category !== "All" && CATEGORY_TO_PRISMA[category]) {
    where.category = CATEGORY_TO_PRISMA[category];
  }

  if (availability && availability !== "all" && ITEM_STATUS_TO_PRISMA[availability]) {
    where.availabilityStatus = ITEM_STATUS_TO_PRISMA[availability];
  }

  if (condition && condition !== "all" && CONDITION_TO_PRISMA[condition]) {
    where.condition = CONDITION_TO_PRISMA[condition];
  }

  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { college: { contains: q, mode: "insensitive" } },
      { owner: { fullName: { contains: q, mode: "insensitive" } } }
    ];
  }

  let orderBy;
  if (sort === "popular") {
    orderBy = [{ requestCount: "desc" }, { viewCount: "desc" }, { createdAt: "desc" }];
  } else if (sort === "name") {
    orderBy = [{ title: "asc" }];
  } else {
    orderBy = [{ createdAt: "desc" }];
  }

  const skip = (page - 1) * limit;

  const [total, rows] = await Promise.all([
    prisma.item.count({ where }),
    prisma.item.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      include: {
        images: true,
        owner: true
      }
    })
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items: rows.map(serializeItem),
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
  const rows = await prisma.item.findMany({
    where: {
      deletedAt: null,
      availabilityStatus: "AVAILABLE",
      owner: {
        deletedAt: null,
        isActive: true
      }
    },
    orderBy: [{ requestCount: "desc" }, { viewCount: "desc" }, { createdAt: "desc" }],
    take: safeLimit,
    include: {
      images: true,
      owner: true
    }
  });

  return {
    items: rows.map(serializeItem)
  };
}

async function getMyItems(ownerId, page = 1, limit = 50) {
  const skip = (page - 1) * limit;
  const where = {
    ownerId,
    deletedAt: null
  };

  const [total, rows] = await Promise.all([
    prisma.item.count({ where }),
    prisma.item.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        images: true,
        owner: true,
        borrowRequests: {
          where: {
            status: { in: ["PENDING", ...ACTIVE_BORROW_STATUSES] }
          },
          include: {
            borrower: {
              select: {
                id: true,
                fullName: true,
                department: true,
                avatarColor: true
              }
            }
          },
          orderBy: { createdAt: "desc" }
        }
      }
    })
  ]);

  const items = rows.map((row) => {
    const pendingRequestsCount = row.borrowRequests.filter(
      (req) => req.status === "PENDING"
    ).length;
    const activeBorrowing =
      row.borrowRequests.find((req) => ACTIVE_BORROW_STATUSES.includes(req.status)) || null;

    return {
      ...serializeItem(row),
      pendingRequestsCount,
      canDelete: !activeBorrowing,
      activeBorrowing: activeBorrowing
        ? {
            id: activeBorrowing.id,
            status: activeBorrowing.status.toLowerCase(),
            dueDate: formatDateOnly(activeBorrowing.dueDate || activeBorrowing.expectedReturnDate),
            borrower: activeBorrowing.borrower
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
  const existing = await prisma.item.findFirst({
    where: {
      id: itemId,
      deletedAt: null,
      owner: {
        deletedAt: null,
        isActive: true
      }
    }
  });

  if (!existing) {
    throw new AppError("Item not found.", 404);
  }

  const updated = await prisma.item.update({
    where: { id: existing.id },
    data: { viewCount: { increment: 1 } },
    include: {
      images: true,
      owner: true,
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          reviewer: {
            select: {
              id: true,
              fullName: true,
              avatarColor: true,
              avatarUrl: true
            }
          }
        }
      }
    }
  });

  const ownerReviews = await prisma.review.findMany({
    where: { reviewedUserId: updated.ownerId },
    orderBy: { createdAt: "desc" },
    take: 10,
    include: {
      reviewer: {
        select: {
          id: true,
          fullName: true,
          avatarColor: true,
          avatarUrl: true
        }
      },
      item: {
        select: {
          id: true,
          title: true
        }
      }
    }
  });

  const itemDto = serializeItem(updated);

  return {
    item: itemDto,
    owner: serializeOwnerSummary(updated.owner),
    reviews: updated.reviews.map((rev) => ({
      id: rev.id,
      rating: rev.rating,
      comment: rev.comment,
      createdAt: rev.createdAt,
      reviewer: rev.reviewer
    })),
    ownerReviews: ownerReviews.map((rev) => ({
      id: rev.id,
      rating: rev.rating,
      comment: rev.comment,
      itemTitle: rev.item?.title || null,
      createdAt: rev.createdAt,
      reviewer: rev.reviewer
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

  const item = await prisma.item.create({
    data: {
      ownerId: user.id,
      title: input.title,
      category: CATEGORY_TO_PRISMA[input.category],
      description: input.description,
      condition: CONDITION_TO_PRISMA[input.condition],
      availabilityStatus: "AVAILABLE",
      availableFrom: new Date(input.availableFrom),
      availableUntil: new Date(input.availableUntil),
      preferredDuration: input.preferredDuration || `${input.maxBorrowDays} days`,
      maxBorrowDays: input.maxBorrowDays || 7,
      instructions: input.instructions || null,
      depositNotes: input.depositNotes || null,
      college: user.college,
      images: {
        create: imagesToCreate
      }
    },
    include: {
      images: true,
      owner: true
    }
  });

  return { item: serializeItem(item) };
}

async function updateItem(itemId, user, input, files = []) {
  const existing = await prisma.item.findFirst({
    where: { id: itemId, deletedAt: null },
    include: { images: true }
  });

  if (!existing) {
    throw new AppError("Item not found.", 404);
  }
  if (existing.ownerId !== user.id) {
    throw new AppError("Only the item owner can edit this item.", 403);
  }

  const nextAvailableFrom = input.availableFrom
    ? new Date(input.availableFrom)
    : existing.availableFrom;
  const nextAvailableUntil = input.availableUntil
    ? new Date(input.availableUntil)
    : existing.availableUntil;

  if (nextAvailableUntil < nextAvailableFrom) {
    throw new AppError("Available until must be on or after available from.", 422, [
      { field: "availableUntil", message: "Available until must be on or after available from." }
    ]);
  }

  const uploadedImages = await saveUploadedImages(files);

  const updated = await prisma.$transaction(async (tx) => {
    if (uploadedImages.length) {
      await tx.itemImage.deleteMany({ where: { itemId: existing.id } });
    }

    return tx.item.update({
      where: { id: existing.id },
      data: {
        title: input.title ?? existing.title,
        category: input.category ? CATEGORY_TO_PRISMA[input.category] : existing.category,
        description: input.description ?? existing.description,
        condition: input.condition ? CONDITION_TO_PRISMA[input.condition] : existing.condition,
        availableFrom: nextAvailableFrom,
        availableUntil: nextAvailableUntil,
        preferredDuration:
          input.preferredDuration !== undefined
            ? input.preferredDuration || `${input.maxBorrowDays ?? existing.maxBorrowDays} days`
            : existing.preferredDuration,
        maxBorrowDays: input.maxBorrowDays ?? existing.maxBorrowDays,
        instructions:
          input.instructions !== undefined ? input.instructions || null : existing.instructions,
        depositNotes:
          input.depositNotes !== undefined ? input.depositNotes || null : existing.depositNotes,
        images: uploadedImages.length ? { create: uploadedImages } : undefined
      },
      include: {
        images: true,
        owner: true
      }
    });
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
  const existing = await prisma.item.findFirst({
    where: { id: itemId, deletedAt: null },
    include: { images: true, owner: true }
  });

  if (!existing) {
    throw new AppError("Item not found.", 404);
  }
  if (existing.ownerId !== user.id) {
    throw new AppError("Only the item owner can update availability.", 403);
  }

  if (existing.availabilityStatus === "BORROWED") {
    throw new AppError("Cannot change availability while the item is borrowed.", 409);
  }

  const activeBorrow = await prisma.borrowRequest.findFirst({
    where: {
      itemId: existing.id,
      status: { in: ACTIVE_BORROW_STATUSES }
    }
  });
  if (activeBorrow) {
    throw new AppError("Cannot change availability while an active borrowing exists.", 409);
  }

  const updated = await prisma.item.update({
    where: { id: existing.id },
    data: {
      availabilityStatus: ITEM_STATUS_TO_PRISMA[availabilityStatus]
    },
    include: {
      images: true,
      owner: true
    }
  });

  return { item: serializeItem(updated) };
}

async function deleteItem(itemId, user) {
  const existing = await prisma.item.findFirst({
    where: { id: itemId, deletedAt: null }
  });

  if (!existing) {
    throw new AppError("Item not found.", 404);
  }
  if (existing.ownerId !== user.id && user.role !== "ADMIN") {
    throw new AppError("Only the item owner can delete this item.", 403);
  }

  const activeBorrowing = await prisma.borrowRequest.findFirst({
    where: {
      itemId: existing.id,
      status: { in: ACTIVE_BORROW_STATUSES }
    }
  });

  if (activeBorrowing) {
    throw new AppError(
      "Cannot delete this item while it has an approved or active borrowing.",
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

    const pendingRequests = await tx.borrowRequest.findMany({
      where: {
        itemId: existing.id,
        status: "PENDING"
      }
    });

    if (pendingRequests.length) {
      await tx.borrowRequest.updateMany({
        where: {
          itemId: existing.id,
          status: "PENDING"
        },
        data: {
          status: "CANCELLED",
          rejectionReason: "Item was removed by owner."
        }
      });

      await tx.borrowStatusHistory.createMany({
        data: pendingRequests.map((req) => ({
          borrowRequestId: req.id,
          fromStatus: "PENDING",
          toStatus: "CANCELLED",
          changedById: user.id,
          note: "Cancelled because item was removed."
        }))
      });
    }
  });
}

module.exports = {
  serializeItem,
  serializeOwnerSummary,
  listItems,
  getFeaturedItems,
  getMyItems,
  getItemDetails,
  createItem,
  updateItem,
  toggleAvailability,
  deleteItem
};

