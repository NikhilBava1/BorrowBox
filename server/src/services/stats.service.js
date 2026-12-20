const db = require("../config/db");
const { PRISMA_TO_CATEGORY } = require("../utils/enumMappers");
const { serializeItem, attachImagesToItems } = require("./item.service");
const { serializeBorrowing, hydrateBorrowings } = require("./borrowing.service");

const COMPLETED_OR_ACTIVE_STATUSES = [
  "BORROWED",
  "RETURN_REQUESTED",
  "RETURNED",
  "OVERDUE"
];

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
  const [itemsRes, usersRes, borrowingsRes, returnedRes] = await Promise.all([
    db.query(`SELECT COUNT(*) AS count FROM \`Item\` WHERE \`deletedAt\` IS NULL`),
    db.query(`SELECT COUNT(*) AS count FROM \`User\` WHERE \`deletedAt\` IS NULL AND \`isActive\` = 1`),
    db.query(
      `SELECT COUNT(*) AS count FROM \`BorrowRequest\` WHERE \`status\` IN (?)`,
      [COMPLETED_OR_ACTIVE_STATUSES]
    ),
    db.query(`SELECT COUNT(*) AS count FROM \`BorrowRequest\` WHERE \`status\` = 'RETURNED'`)
  ]);

  const itemsShared = Number(itemsRes.rows[0]?.count || 0);
  const activeStudents = Number(usersRes.rows[0]?.count || 0);
  const successfulBorrowings = Number(borrowingsRes.rows[0]?.count || 0);
  const returnedCount = Number(returnedRes.rows[0]?.count || 0);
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
    itemsListedRes,
    activeBorrowingsRes,
    pendingRequestsRes,
    itemsSharedRes,
    recentItemsRes,
    categoryGroupsRes
  ] = await Promise.all([
    db.query(
      `SELECT COUNT(*) AS count FROM \`Item\` WHERE \`ownerId\` = ? AND \`deletedAt\` IS NULL`,
      [user.id]
    ),
    db.query(
      `SELECT * FROM \`BorrowRequest\`
       WHERE \`borrowerId\` = ? AND \`status\` IN ('BORROWED', 'RETURN_REQUESTED', 'OVERDUE')
       ORDER BY (\`dueDate\` IS NULL) ASC, \`dueDate\` ASC, \`expectedReturnDate\` ASC`,
      [user.id]
    ),
    db.query(
      `SELECT * FROM \`BorrowRequest\`
       WHERE \`ownerId\` = ? AND \`status\` = 'PENDING'
       ORDER BY \`createdAt\` DESC`,
      [user.id]
    ),
    db.query(
      `SELECT COUNT(*) AS count FROM \`BorrowRequest\`
       WHERE \`ownerId\` = ? AND \`status\` IN (?)`,
      [user.id, COMPLETED_OR_ACTIVE_STATUSES]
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
       WHERE i.\`deletedAt\` IS NULL AND u.\`deletedAt\` IS NULL AND u.\`isActive\` = 1
       ORDER BY i.\`createdAt\` DESC
       LIMIT 5`
    ),
    db.query(
      `SELECT \`category\`, COUNT(*) AS count
       FROM \`Item\`
       WHERE \`deletedAt\` IS NULL
       GROUP BY \`category\``
    )
  ]);

  const [hydratedActive, hydratedPending, hydratedRecent] = await Promise.all([
    hydrateBorrowings(activeBorrowingsRes.rows),
    hydrateBorrowings(pendingRequestsRes.rows.slice(0, 4)),
    attachImagesToItems(recentItemsRes.rows)
  ]);

  const activeBorrowings = hydratedActive.map(serializeBorrowing);
  const dueSoon = activeBorrowings.filter((b) => {
    if (!b.dueDate) return false;
    return new Date(`${b.dueDate}T00:00:00.000Z`) <= inTwoDays;
  });

  const groupMap = Object.fromEntries(categoryGroupsRes.rows.map((g) => [g.category, Number(g.count)]));
  const categoryBreakdown = ALL_CATEGORIES_ENUM.map((catEnum) => ({
    category: PRISMA_TO_CATEGORY[catEnum],
    count: groupMap[catEnum] || 0
  }));

  return {
    counts: {
      itemsListed: Number(itemsListedRes.rows[0]?.count || 0),
      activeBorrowings: activeBorrowings.length,
      pendingRequests: pendingRequestsRes.rows.length,
      itemsShared: Number(itemsSharedRes.rows[0]?.count || 0),
      dueSoonCount: dueSoon.length,
      rating: Number(user.rating || 0),
      reliabilityScore: Number(user.reliabilityScore ?? 100)
    },
    recentItems: hydratedRecent.map(serializeItem),
    activeBorrowings: activeBorrowings.slice(0, 4),
    pendingRequests: hydratedPending.map(serializeBorrowing),
    dueSoon,
    categoryBreakdown
  };
}

async function getImpactStats() {
  const [
    itemsSharedRes,
    successfulRes,
    returnedRes,
    activeUsersRes,
    categoryGroupsRes
  ] = await Promise.all([
    db.query(`SELECT COUNT(*) AS count FROM \`Item\` WHERE \`deletedAt\` IS NULL`),
    db.query(
      `SELECT COUNT(*) AS count FROM \`BorrowRequest\` WHERE \`status\` IN (?)`,
      [COMPLETED_OR_ACTIVE_STATUSES]
    ),
    db.query(
      `SELECT i.\`category\`
       FROM \`BorrowRequest\` br
       JOIN \`Item\` i ON i.\`id\` = br.\`itemId\`
       WHERE br.\`status\` = 'RETURNED'`
    ),
    db.query(`SELECT COUNT(*) AS count FROM \`User\` WHERE \`deletedAt\` IS NULL AND \`isActive\` = 1`),
    db.query(
      `SELECT \`category\`, COUNT(*) AS count
       FROM \`Item\`
       WHERE \`deletedAt\` IS NULL
       GROUP BY \`category\``
    )
  ]);

  let estimatedMoneySavedInr = 0;
  let estimatedCo2AvoidedKg = 0;
  let estimatedWasteAvoidedKg = 0;

  for (const row of returnedRes.rows) {
    const cat = row.category || "OTHER_ESSENTIALS";
    const factor = IMPACT_FACTORS[cat] || IMPACT_FACTORS.OTHER_ESSENTIALS;
    estimatedMoneySavedInr += factor.moneyInr;
    estimatedCo2AvoidedKg += factor.co2Kg;
    estimatedWasteAvoidedKg += factor.wasteKg;
  }

  const itemsShared = Number(itemsSharedRes.rows[0]?.count || 0);
  const successfulBorrowings = Number(successfulRes.rows[0]?.count || 0);
  const completedReturns = returnedRes.rows.length;
  const activeUsers = Number(activeUsersRes.rows[0]?.count || 0);
  const returnRatePercent =
    successfulBorrowings > 0
      ? Math.round((completedReturns / successfulBorrowings) * 100)
      : 100;

  const groupMap = Object.fromEntries(categoryGroupsRes.rows.map((g) => [g.category, Number(g.count)]));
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
