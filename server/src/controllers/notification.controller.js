const notificationService = require("../services/notification.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const listNotifications = asyncHandler(async (req, res) => {
  const unreadOnly = String(req.query.unreadOnly || "").toLowerCase() === "true";
  const limit = Number(req.query.limit) || 20;
  const data = await notificationService.listNotifications(req.user.id, {
    unreadOnly,
    limit
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: "Notifications retrieved.",
    data
  });
});

const markRead = asyncHandler(async (req, res) => {
  const data = await notificationService.markNotificationRead(
    req.params.id,
    req.user.id
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: "Notification marked as read.",
    data
  });
});

const markAllRead = asyncHandler(async (req, res) => {
  await notificationService.markAllNotificationsRead(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: "All notifications marked as read.",
    data: {}
  });
});

module.exports = {
  listNotifications,
  markRead,
  markAllRead
};

