const express = require("express");
const reviewController = require("../controllers/review.controller");
const validate = require("../middlewares/validate");
const { authenticate } = require("../middlewares/auth");
const { createReviewSchema } = require("../validators/review.validator");

const router = express.Router();

router.use(authenticate);

/**
 * @openapi
 * /api/v1/reviews/mine:
 *   get:
 *     tags: [Reviews]
 *     summary: Get received reviews and completed borrowings pending review
 *     responses:
 *       200:
 *         description: Reviews data
 */
router.get("/mine", reviewController.getMyReviews);

/**
 * @openapi
 * /api/v1/reviews:
 *   post:
 *     tags: [Reviews]
 *     summary: Submit a 1-5 star review for a completed borrowing
 *     responses:
 *       201:
 *         description: Review created
 */
router.post("/", validate(createReviewSchema), reviewController.createReview);

module.exports = router;

