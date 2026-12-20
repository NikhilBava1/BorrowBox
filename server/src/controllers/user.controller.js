const userService = require("../services/user.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const getProfile = asyncHandler(async (req, res) => {
  const data = await userService.getUserProfile(req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "User profile retrieved.",
    data
  });
});

const updateMyProfile = asyncHandler(async (req, res) => {
  const data = await userService.updateMyProfile(
    req.user,
    req.body,
    req.file || null
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: "Profile updated successfully.",
    data
  });
});

module.exports = {
  getProfile,
  updateMyProfile
};

