const reviewService = require("../services/review.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const getMyReviews = asyncHandler(async (req, res) => {
  const data = await reviewService.getMyReviews(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Reviews retrieved successfully.",
    data
  });
});

const createReview = asyncHandler(async (req, res) => {
  const data = await reviewService.createReview(req.user, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: "Review submitted. Thank you!",
    data
  });
});

module.exports = {
  getMyReviews,
  createReview
};

