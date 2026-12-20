const prisma = require("../config/db");
const AppError = require("../utils/AppError");
const { createNotification } = require("./notification.service");
const { recalculateUserReputation } = require("../utils/reputation");
const { serializeItem } = require("./item.service");

async function recalculateItemRating(itemId, tx = prisma) {
  const agg = await tx.review.aggregate({
    where: { itemId },
    _avg: { rating: true },
    _count: { id: true }
  });

  const reviewCount = agg._count.id || 0;
  const rating = reviewCount ? Math.round((agg._avg.rating || 0) * 10) / 10 : 0;

  await tx.item.update({
    where: { id: itemId },
    data: { rating, reviewCount }
  });
}

async function getMyReviews(userId) {
  const [user, receivedRows, givenRows, returnedBorrowings] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { rating: true, reviewCount: true, reliabilityScore: true }
    }),
    prisma.review.findMany({
      where: { reviewedUserId: userId },
      orderBy: { createdAt: "desc" },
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
    }),
    prisma.review.findMany({
      where: { reviewerId: userId },
      orderBy: { createdAt: "desc" },
      include: {
        reviewedUser: {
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
    }),
    prisma.borrowRequest.findMany({
      where: {
        status: "RETURNED",
        borrowerId: userId,
        reviews: {
          none: { reviewerId: userId }
        }
      },
      orderBy: [{ actualReturnDate: "desc" }, { updatedAt: "desc" }],
      include: {
        item: {
          include: { images: true, owner: true }
        },
        borrower: {
          select: {
            id: true,
            fullName: true,
            avatarColor: true,
            avatarUrl: true
          }
        },
        owner: {
          select: {
            id: true,
            fullName: true,
            avatarColor: true,
            avatarUrl: true
          }
        }
      }
    })
  ]);

  return {
    averageRating: user?.rating || 0,
    reviewCount: user?.reviewCount || receivedRows.length,
    reliabilityScore: user?.reliabilityScore ?? 100,
    received: receivedRows.map((rev) => ({
      id: rev.id,
      borrowRequestId: rev.borrowRequestId,
      rating: rev.rating,
      comment: rev.comment,
      createdAt: rev.createdAt,
      reviewer: rev.reviewer,
      item: rev.item
    })),
    given: givenRows.map((rev) => ({
      id: rev.id,
      borrowRequestId: rev.borrowRequestId,
      rating: rev.rating,
      comment: rev.comment,
      createdAt: rev.createdAt,
      reviewedUser: rev.reviewedUser,
      item: rev.item
    })),
    pendingToReview: returnedBorrowings.map((br) => {
      const targetUser = br.borrowerId === userId ? br.owner : br.borrower;
      return {
        borrowRequestId: br.id,
        actualReturnDate: br.actualReturnDate,
        item: serializeItem(br.item),
        targetUser
      };
    })
  };
}

async function createReview(reviewer, { borrowRequestId, rating, comment }) {
  const result = await prisma.$transaction(async (tx) => {
    const br = await tx.borrowRequest.findUnique({
      where: { id: borrowRequestId },
      include: {
        item: true,
        borrower: true,
        owner: true
      }
    });

    if (!br) {
      throw new AppError("Borrowing record not found.", 404);
    }
    if (br.borrowerId !== reviewer.id) {
      throw new AppError("Only the student who borrowed this item can rate and review it.", 403);
    }
    if (br.status !== "RETURNED") {
      throw new AppError("You can only submit a review after the item is returned.", 409);
    }

    const existing = await tx.review.findUnique({
      where: {
        borrowRequestId_reviewerId: {
          borrowRequestId: br.id,
          reviewerId: reviewer.id
        }
      }
    });
    if (existing) {
      throw new AppError("You have already reviewed this borrowing.", 409);
    }

    const reviewedUserId = br.borrowerId === reviewer.id ? br.ownerId : br.borrowerId;
    const reviewedUser = br.borrowerId === reviewer.id ? br.owner : br.borrower;

    const review = await tx.review.create({
      data: {
        borrowRequestId: br.id,
        itemId: br.itemId,
        reviewerId: reviewer.id,
        reviewedUserId,
        rating,
        comment
      },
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

    await Promise.all([
      recalculateUserReputation(reviewedUserId, tx),
      recalculateItemRating(br.itemId, tx)
    ]);

    return { review, reviewedUser };
  });

  await createNotification({
    userId: result.review.reviewedUserId,
    type: "NEW_REVIEW",
    title: `New ${rating}-Star Review`,
    message: `${reviewer.fullName} rated you ${rating}/5 for "${result.review.item.title}".`,
    link: "reviews.html",
    emailTo: result.reviewedUser?.email
  });

  return { review: result.review };
}

module.exports = {
  getMyReviews,
  createReview,
  recalculateItemRating
};

