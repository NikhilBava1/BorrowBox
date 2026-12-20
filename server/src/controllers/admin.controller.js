const adminService = require("../services/admin.service");
const { runOverdueAndDueSoonCheck } = require("../jobs/overdue.job");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const getStats = asyncHandler(async (_req, res) => {
  const data = await adminService.getPlatformStats();
  return sendSuccess(res, {
    statusCode: 200,
    message: "Admin platform statistics retrieved.",
    data
  });
});

const listUsers = asyncHandler(async (req, res) => {
  const data = await adminService.listUsers(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Users retrieved.",
    data
  });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const data = await adminService.updateUserStatus(
    req.params.id,
    req.user,
    req.body.isActive
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: `User ${data.user.isActive ? "activated" : "deactivated"} successfully.`,
    data
  });
});

const listItems = asyncHandler(async (req, res) => {
  const data = await adminService.listItemsForAdmin(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Items retrieved for moderation.",
    data
  });
});

const removeItem = asyncHandler(async (req, res) => {
  await adminService.removeItemAsAdmin(req.params.id, req.user, req.body?.reason);
  return sendSuccess(res, {
    statusCode: 200,
    message: "Item removed successfully.",
    data: {}
  });
});

const triggerOverdueCheck = asyncHandler(async (_req, res) => {
  const result = await runOverdueAndDueSoonCheck();
  return sendSuccess(res, {
    statusCode: 200,
    message: "Overdue check executed.",
    data: result
  });
});

module.exports = {
  getStats,
  listUsers,
  updateUserStatus,
  listItems,
  removeItem,
  triggerOverdueCheck
};

