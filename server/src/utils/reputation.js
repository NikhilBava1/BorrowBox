const prisma = require("../config/db");

async function recalculateUserReputation(userId, tx = prisma) {
  const [reviewAgg, returnedAsBorrower] = await Promise.all([
    tx.review.aggregate({
      where: { reviewedUserId: userId },
      _avg: { rating: true },
      _count: { id: true }
    }),
    tx.borrowRequest.findMany({
      where: {
        borrowerId: userId,
        status: "RETURNED"
      },
      select: {
        dueDate: true,
        expectedReturnDate: true,
        actualReturnDate: true
      }
    })
  ]);

  const reviewCount = reviewAgg._count.id || 0;
  const avgRating = reviewCount ? Math.round((reviewAgg._avg.rating || 0) * 10) / 10 : 0;

  let onTimeScore = 100;
  if (returnedAsBorrower.length > 0) {
    const onTimeCount = returnedAsBorrower.filter((r) => {
      const due = r.dueDate || r.expectedReturnDate;
      if (!r.actualReturnDate || !due) return true;
      const dueDay = new Date(due).toISOString().slice(0, 10);
      const returnDay = new Date(r.actualReturnDate).toISOString().slice(0, 10);
      return returnDay <= dueDay;
    }).length;
    onTimeScore = (onTimeCount / returnedAsBorrower.length) * 100;
  }

  const reviewScore = reviewCount > 0 ? (avgRating / 5) * 100 : 100;
  const reliabilityScore = Math.round((onTimeScore * 0.6 + reviewScore * 0.4) * 10) / 10;

  await tx.user.update({
    where: { id: userId },
    data: {
      rating: avgRating,
      reviewCount,
      reliabilityScore
    }
  });

  return { avgRating, reviewCount, reliabilityScore };
}

module.exports = {
  recalculateUserReputation
};

