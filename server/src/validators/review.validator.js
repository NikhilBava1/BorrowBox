const { z } = require("zod");

const createReviewSchema = z.object({
  borrowRequestId: z
    .string({ required_error: "Borrowing ID is required." })
    .trim()
    .min(1, "Borrowing ID is required."),
  rating: z.coerce
    .number({ required_error: "Rating is required." })
    .int("Rating must be a whole number from 1 to 5.")
    .min(1, "Rating must be at least 1.")
    .max(5, "Rating cannot exceed 5."),
  comment: z
    .string({ required_error: "Review comment is required." })
    .trim()
    .min(3, "Review comment must be at least 3 characters.")
    .max(1000, "Review comment cannot exceed 1000 characters.")
});

module.exports = {
  createReviewSchema
};

