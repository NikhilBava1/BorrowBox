const db = require("../config/db");
const AppError = require("../utils/AppError");
const { createNotification } = require("./notification.service");
const { recalculateUserReputation } = require("../utils/reputation");
const { serializeItem, attachImagesToItems } = require("./item.service");
const { generateId } = require("../utils/id");

async function recalculateItemRating(itemId, client = db) {
  const aggRes = await client.query(
    `SELECT COUNT(*) AS reviewCount, COALESCE(AVG(\`rating\`), 0) AS avgRating
     FROM \`Review\`
     WHERE \`itemId\` = ?`,
    [itemId]
  );

  const reviewCount = Number(aggRes.rows[0]?.reviewCount || 0);
  const rating = reviewCount
    ? Math.round((Number(aggRes.rows[0].avgRating) || 0) * 10) / 10
    : 0;

  await client.query(
    `UPDATE \`Item\`
     SET \`rating\` = ?, \`reviewCount\` = ?, \`updatedAt\` = CURRENT_TIMESTAMP(3)
     WHERE \`id\` = ?`,
    [rating, reviewCount, itemId]
  );
}

async function getMyReviews(userId) {
  const [userRes, receivedRes, givenRes, pendingRes] = await Promise.all([
    db.query(
      `SELECT \`rating\`, \`reviewCount\`, \`reliabilityScore\` FROM \`User\` WHERE \`id\` = ? LIMIT 1`,
      [userId]
    ),
    db.query(
      `SELECT r.*,
              u.\`id\` AS u_id, u.\`fullName\` AS u_fullName,
              u.\`avatarColor\` AS u_avatarColor, u.\`avatarUrl\` AS u_avatarUrl,
              i.\`id\` AS i_id, i.\`title\` AS i_title
       FROM \`Review\` r
       JOIN \`User\` u ON u.\`id\` = r.\`reviewerId\`
       JOIN \`Item\` i ON i.\`id\` = r.\`itemId\`
       WHERE r.\`reviewedUserId\` = ?
       ORDER BY r.\`createdAt\` DESC`,
      [userId]
    ),
    db.query(
      `SELECT r.*,
              u.\`id\` AS u_id, u.\`fullName\` AS u_fullName,
              u.\`avatarColor\` AS u_avatarColor, u.\`avatarUrl\` AS u_avatarUrl,
              i.\`id\` AS i_id, i.\`title\` AS i_title
       FROM \`Review\` r
       JOIN \`User\` u ON u.\`id\` = r.\`reviewedUserId\`
       JOIN \`Item\` i ON i.\`id\` = r.\`itemId\`
       WHERE r.\`reviewerId\` = ?
       ORDER BY r.\`createdAt\` DESC`,
      [userId]
    ),
    db.query(
      `SELECT br.*,
              i.\`id\` AS i_id, i.\`ownerId\` AS i_ownerId, i.\`title\` AS i_title,
              i.\`category\` AS i_category, i.\`description\` AS i_description,
              i.\`condition\` AS i_condition, i.\`availabilityStatus\` AS i_availabilityStatus,
              i.\`availableFrom\` AS i_availableFrom, i.\`availableUntil\` AS i_availableUntil,
              i.\`preferredDuration\` AS i_preferredDuration, i.\`maxBorrowDays\` AS i_maxBorrowDays,
              i.\`instructions\` AS i_instructions, i.\`depositNotes\` AS i_depositNotes,
              i.\`college\` AS i_college, i.\`viewCount\` AS i_viewCount,
              i.\`requestCount\` AS i_requestCount, i.\`rating\` AS i_rating,
              i.\`reviewCount\` AS i_reviewCount, i.\`createdAt\` AS i_createdAt,
              i.\`updatedAt\` AS i_updatedAt,
              o.\`id\` AS o_id, o.\`fullName\` AS o_fullName,
              o.\`avatarColor\` AS o_avatarColor, o.\`avatarUrl\` AS o_avatarUrl,
              o.\`college\` AS o_college, o.\`department\` AS o_department,
              o.\`year\` AS o_year, o.\`rating\` AS o_rating,
              o.\`reviewCount\` AS o_reviewCount, o.\`reliabilityScore\` AS o_reliabilityScore
       FROM \`BorrowRequest\` br
       JOIN \`Item\` i ON i.\`id\` = br.\`itemId\`
       JOIN \`User\` o ON o.\`id\` = br.\`ownerId\`
       WHERE br.\`status\` = 'RETURNED'
         AND br.\`borrowerId\` = ?
         AND NOT EXISTS (
           SELECT 1 FROM \`Review\` rv
           WHERE rv.\`borrowRequestId\` = br.\`id\` AND rv.\`reviewerId\` = ?
         )
       ORDER BY (br.\`actualReturnDate\` IS NULL) ASC, br.\`actualReturnDate\` DESC, br.\`updatedAt\` DESC`,
      [userId, userId]
    )
  ]);

  const user = userRes.rows[0];
  const pendingItemsRaw = pendingRes.rows.map((row) => ({
    id: row.i_id,
    ownerId: row.i_ownerId,
    title: row.i_title,
    category: row.i_category,
    description: row.i_description,
    condition: row.i_condition,
    availabilityStatus: row.i_availabilityStatus,
    availableFrom: row.i_availableFrom,
    availableUntil: row.i_availableUntil,
    preferredDuration: row.i_preferredDuration,
    maxBorrowDays: row.i_maxBorrowDays,
    instructions: row.i_instructions,
    depositNotes: row.i_depositNotes,
    college: row.i_college,
    viewCount: row.i_viewCount,
    requestCount: row.i_requestCount,
    rating: row.i_rating,
    reviewCount: row.i_reviewCount,
    createdAt: row.i_createdAt,
    updatedAt: row.i_updatedAt,
    owner: {
      id: row.o_id,
      fullName: row.o_fullName,
      avatarColor: row.o_avatarColor,
      avatarUrl: row.o_avatarUrl,
      college: row.o_college,
      department: row.o_department,
      year: row.o_year,
      rating: row.o_rating,
      reviewCount: row.o_reviewCount,
      reliabilityScore: row.o_reliabilityScore
    }
  }));

  const hydratedPendingItems = await attachImagesToItems(pendingItemsRaw);

  return {
    averageRating: Number(user?.rating || 0),
    reviewCount: Number(user?.reviewCount || receivedRes.rows.length),
    reliabilityScore: Number(user?.reliabilityScore ?? 100),
    received: receivedRes.rows.map((rev) => ({
      id: rev.id,
      borrowRequestId: rev.borrowRequestId,
      rating: rev.rating,
      comment: rev.comment,
      createdAt: rev.createdAt,
      reviewer: {
        id: rev.u_id,
        fullName: rev.u_fullName,
        avatarColor: rev.u_avatarColor,
        avatarUrl: rev.u_avatarUrl
      },
      item: {
        id: rev.i_id,
        title: rev.i_title
      }
    })),
    given: givenRes.rows.map((rev) => ({
      id: rev.id,
      borrowRequestId: rev.borrowRequestId,
      rating: rev.rating,
      comment: rev.comment,
      createdAt: rev.createdAt,
      reviewedUser: {
        id: rev.u_id,
        fullName: rev.u_fullName,
        avatarColor: rev.u_avatarColor,
        avatarUrl: rev.u_avatarUrl
      },
      item: {
        id: rev.i_id,
        title: rev.i_title
      }
    })),
    pendingToReview: pendingRes.rows.map((br, idx) => ({
      borrowRequestId: br.id,
      actualReturnDate: br.actualReturnDate,
      item: serializeItem(hydratedPendingItems[idx]),
      targetUser: {
        id: br.o_id,
        fullName: br.o_fullName,
        avatarColor: br.o_avatarColor,
        avatarUrl: br.o_avatarUrl
      }
    }))
  };
}

async function createReview(reviewer, { borrowRequestId, rating, comment }) {
  const result = await db.withTransaction(async (client) => {
    const brRes = await client.query(
      `SELECT br.*,
              i.\`title\` AS itemTitle,
              o.\`email\` AS ownerEmail
       FROM \`BorrowRequest\` br
       JOIN \`Item\` i ON i.\`id\` = br.\`itemId\`
       JOIN \`User\` o ON o.\`id\` = br.\`ownerId\`
       WHERE br.\`id\` = ?
       LIMIT 1`,
      [borrowRequestId]
    );
    const br = brRes.rows[0];

    if (!br) {
      throw new AppError("Borrowing record not found.", 404);
    }
    if (br.borrowerId !== reviewer.id) {
      throw new AppError("Only the student who borrowed this item can rate and review it.", 403);
    }
    if (br.status !== "RETURNED") {
      throw new AppError("You can only submit a review after the item is returned.", 409);
    }

    const existingRes = await client.query(
      `SELECT \`id\` FROM \`Review\`
       WHERE \`borrowRequestId\` = ? AND \`reviewerId\` = ?
       LIMIT 1`,
      [br.id, reviewer.id]
    );
    if (existingRes.rows.length) {
      throw new AppError("You have already reviewed this borrowing.", 409);
    }

    const reviewedUserId = br.ownerId;
    const reviewId = generateId("rev");

    await client.query(
      `INSERT INTO \`Review\` (\`id\`, \`borrowRequestId\`, \`itemId\`, \`reviewerId\`, \`reviewedUserId\`, \`rating\`, \`comment\`, \`updatedAt\`)
       VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP(3))`,
      [reviewId, br.id, br.itemId, reviewer.id, reviewedUserId, rating, comment]
    );

    const insertedRes = await client.query(
      `SELECT * FROM \`Review\` WHERE \`id\` = ? LIMIT 1`,
      [reviewId]
    );

    await recalculateUserReputation(reviewedUserId, client);
    await recalculateItemRating(br.itemId, client);

    return {
      review: {
        ...insertedRes.rows[0],
        reviewer: {
          id: reviewer.id,
          fullName: reviewer.fullName,
          avatarColor: reviewer.avatarColor,
          avatarUrl: reviewer.avatarUrl || null
        },
        item: {
          id: br.itemId,
          title: br.itemTitle
        }
      },
      ownerEmail: br.ownerEmail
    };
  });

  await createNotification({
    userId: result.review.reviewedUserId,
    type: "NEW_REVIEW",
    title: `New ${rating}-Star Review`,
    message: `${reviewer.fullName} rated you ${rating}/5 for "${result.review.item.title}".`,
    link: "reviews.html",
    emailTo: result.ownerEmail
  });

  return { review: result.review };
}

module.exports = {
  getMyReviews,
  createReview,
  recalculateItemRating
};
