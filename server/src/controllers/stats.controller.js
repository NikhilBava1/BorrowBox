const statsService = require("../services/stats.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const getPublicStats = asyncHandler(async (_req, res) => {
  const data = await statsService.getPublicStats();
  return sendSuccess(res, {
    statusCode: 200,
    message: "Public platform statistics retrieved.",
    data
  });
});

const getDashboardStats = asyncHandler(async (req, res) => {
  const data = await statsService.getDashboardStats(req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Dashboard statistics retrieved.",
    data
  });
});

const getImpactStats = asyncHandler(async (_req, res) => {
  const data = await statsService.getImpactStats();
  return sendSuccess(res, {
    statusCode: 200,
    message: "Sustainability impact statistics retrieved.",
    data
  });
});

module.exports = {
  getPublicStats,
  getDashboardStats,
  getImpactStats
};

