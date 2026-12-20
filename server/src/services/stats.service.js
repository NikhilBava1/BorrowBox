const prisma = require("../config/db");
const { PRISMA_TO_CATEGORY } = require("../utils/enumMappers");
const { serializeItem } = require("./item.service");
const { serializeBorrowing } = require("./borrowing.service");

const COMPLETED_OR_ACTIVE_STATUSES = [
  "BORROWED",
  "RETURN_REQUESTED",
  "RETURNED",
  "OVERDUE"
];

// Documented sustainability & savings factors per completed reuse transaction by category
const IMPACT_FACTORS = {
  BOOKS_AND_NOTES: { moneyInr: 450, co2Kg: 1.2, wasteKg: 0.5 },
  ELECTRONICS: { moneyInr: 2500, co2Kg: 12.0, wasteKg: 1.8 },
  SPORTS_EQUIPMENT: { moneyInr: 900, co2Kg: 3.5, wasteKg: 1.0 },
  ACADEMIC_TOOLS: { moneyInr: 650, co2Kg: 2.5, wasteKg: 0.4 },
  PROJECT_MATERIALS: { moneyInr: 800, co2Kg: 4.0, wasteKg: 0.8 },
  OTHER_ESSENTIALS: { moneyInr: 350, co2Kg: 1.5, wasteKg: 0.3 }
};

const ALL_CATEGORIES_ENUM = Object.keys(IMPACT_FACTORS);

async function getPublicStats() {
  const [itemsShared, activeStudents, successfulBorrowings, returnedCount] = await Promise.all([
    prisma.item.count({ where: { deletedAt: null } }),
    prisma.user.count({ where: { deletedAt: null, isActive: true } }),
    prisma.borrowRequest.count({ where: { status: { in: COMPLETED_OR_ACTIVE_STATUSES } } }),
    prisma.borrowRequest.count({ where: { status: "RETURNED" } })
  ]);

  const returnRatePercent =
    successfulBorrowings > 0
      ? Math.round((returnedCount / successfulBorrowings) * 100)
      : 100;

  return {
    itemsShared,
    activeStudents,
    successfulBorrowings,
    returnedCount,
    returnRatePercent
  };
}

async function getDashboardStats(user) {
  const now = new Date();
  const inTwoDays = new Date(now);
  inTwoDays.setUTCDate(inTwoDays.getUTCDate() + 2);
  inTwoDays.setUTCHours(23, 59, 59, 999);

  const [
    itemsListed,
    activeBorrowingsRows,
    pendingRequestsRows,
    itemsSharedCount,
    recentItemsRows,
    categoryGroups
  ] = await Promise.all([
    prisma.item.count({ where: { ownerId: user.id, deletedAt: null } }),
    prisma.borrowRequest.findMany({
      where: {
        borrowerId: user.id,
        status: { in: ["BORROWED", "RETURN_REQUESTED", "OVERDUE"] }
      },
      orderBy: [{ dueDate: "asc" }, { expectedReturnDate: "asc" }],
      include: {
        item: { include: { images: true, owner: true } },
        owner: true,
        borrower: true
      }
    }),
    prisma.borrowRequest.findMany({
      where: {
        ownerId: user.id,
        status: "PENDING"
      },
      orderBy: { createdAt: "desc" },
      include: {
        item: { include: { images: true, owner: true } },
        borrower: true,
        owner: true
      }
    }),
    prisma.borrowRequest.count({
      where: {
        ownerId: user.id,
        status: { in: COMPLETED_OR_ACTIVE_STATUSES }
      }
    }),
    prisma.item.findMany({
      where: {
        deletedAt: null,
        owner: { deletedAt: null, isActive: true }
      },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { images: true, owner: true }
    }),
    prisma.item.groupBy({
      by: ["category"],
      where: { deletedAt: null },
      _count: { id: true }
    })
  ]);

  const activeBorrowings = activeBorrowingsRows.map(serializeBorrowing);
  const dueSoon = activeBorrowings.filter((b) => {
    if (!b.dueDate) return false;
    return new Date(`${b.dueDate}T00:00:00.000Z`) <= inTwoDays;
  });

  const groupMap = Object.fromEntries(categoryGroups.map((g) => [g.category, g._count.id]));
  const categoryBreakdown = ALL_CATEGORIES_ENUM.map((catEnum) => ({
    category: PRISMA_TO_CATEGORY[catEnum],
    count: groupMap[catEnum] || 0
  }));

  return {
    counts: {
      itemsListed,
      activeBorrowings: activeBorrowings.length,
      pendingRequests: pendingRequestsRows.length,
      itemsShared: itemsSharedCount,
      dueSoonCount: dueSoon.length,
      rating: user.rating,
      reliabilityScore: user.reliabilityScore
    },
    recentItems: recentItemsRows.map(serializeItem),
    activeBorrowings: activeBorrowings.slice(0, 4),
    pendingRequests: pendingRequestsRows.slice(0, 4).map(serializeBorrowing),
    dueSoon,
    categoryBreakdown
  };
}

async function getImpactStats() {
  const [
    itemsShared,
    successfulBorrowings,
    returnedBorrowings,
    activeUsers,
    categoryGroups
  ] = await Promise.all([
    prisma.item.count({ where: { deletedAt: null } }),
    prisma.borrowRequest.count({ where: { status: { in: COMPLETED_OR_ACTIVE_STATUSES } } }),
    prisma.borrowRequest.findMany({
      where: { status: "RETURNED" },
      select: {
        item: { select: { category: true } }
      }
    }),
    prisma.user.count({ where: { deletedAt: null, isActive: true } }),
    prisma.item.groupBy({
      by: ["category"],
      where: { deletedAt: null },
      _count: { id: true }
    })
  ]);

  let estimatedMoneySavedInr = 0;
  let estimatedCo2AvoidedKg = 0;
  let estimatedWasteAvoidedKg = 0;

  for (const row of returnedBorrowings) {
    const cat = row.item?.category || "OTHER_ESSENTIALS";
    const factor = IMPACT_FACTORS[cat] || IMPACT_FACTORS.OTHER_ESSENTIALS;
    estimatedMoneySavedInr += factor.moneyInr;
    estimatedCo2AvoidedKg += factor.co2Kg;
    estimatedWasteAvoidedKg += factor.wasteKg;
  }

  const completedReturns = returnedBorrowings.length;
  const returnRatePercent =
    successfulBorrowings > 0
      ? Math.round((completedReturns / successfulBorrowings) * 100)
      : 100;

  const groupMap = Object.fromEntries(categoryGroups.map((g) => [g.category, g._count.id]));
  const categoryBreakdown = ALL_CATEGORIES_ENUM.map((catEnum) => ({
    category: PRISMA_TO_CATEGORY[catEnum],
    count: groupMap[catEnum] || 0
  }));

  return {
    itemsShared,
    successfulBorrowings,
    completedReturns,
    returnRatePercent,
    activeUsers,
    estimatedMoneySavedInr: Math.round(estimatedMoneySavedInr),
    estimatedCo2AvoidedKg: Math.round(estimatedCo2AvoidedKg * 10) / 10,
    estimatedWasteAvoidedKg: Math.round(estimatedWasteAvoidedKg * 10) / 10,
    categoryBreakdown,
    formulaDoc:
      "Estimates sum category-specific avoided purchase cost (₹350–₹2,500), lifecycle CO2e (1.2–12.0 kg), and physical waste (0.3–1.8 kg) across all completed (RETURNED) reuse transactions."
  };
}

module.exports = {
  getPublicStats,
  getDashboardStats,
  getImpactStats
};

