const db = require("../config/db");

async function recalculateUserReputation(userId, client = db) {
  const reviewRes = await client.query(
    `SELECT COUNT(*) AS reviewCount, COALESCE(AVG(\`rating\`), 0) AS avgRating
     FROM \`Review\`
     WHERE \`reviewedUserId\` = ?`,
    [userId]
  );
  const returnedRes = await client.query(
    `SELECT \`dueDate\`, \`expectedReturnDate\`, \`actualReturnDate\`
     FROM \`BorrowRequest\`
     WHERE \`borrowerId\` = ? AND \`status\` = 'RETURNED'`,
    [userId]
  );

  const reviewCount = Number(reviewRes.rows[0]?.reviewCount || 0);
  const avgRating = reviewCount
    ? Math.round((Number(reviewRes.rows[0].avgRating) || 0) * 10) / 10
    : 0;

  const returnedRows = returnedRes.rows;
  let onTimeScore = 100;
  if (returnedRows.length > 0) {
    const onTimeCount = returnedRows.filter((r) => {
      const due = r.dueDate || r.expectedReturnDate;
      if (!r.actualReturnDate || !due) return true;
      const dueDay = new Date(due).toISOString().slice(0, 10);
      const returnDay = new Date(r.actualReturnDate).toISOString().slice(0, 10);
      return returnDay <= dueDay;
    }).length;
    onTimeScore = (onTimeCount / returnedRows.length) * 100;
  }

  const reviewScore = reviewCount > 0 ? (avgRating / 5) * 100 : 100;
  const reliabilityScore = Math.round((onTimeScore * 0.6 + reviewScore * 0.4) * 10) / 10;

  await client.query(
    `UPDATE \`User\`
     SET \`rating\` = ?, \`reviewCount\` = ?, \`reliabilityScore\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3)
     WHERE \`id\` = ?`,
    [avgRating, reviewCount, reliabilityScore, userId]
  );

  return { avgRating, reviewCount, reliabilityScore };
}

module.exports = {
  recalculateUserReputation
};
