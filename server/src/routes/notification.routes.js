const express = require("express");
const notificationController = require("../controllers/notification.controller");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();

router.use(authenticate);

/**
 * @openapi
 * /api/v1/notifications:
 *   get:
 *     tags: [Notifications]
 *     summary: List notifications and unread count for the authenticated user
 *     responses:
 *       200:
 *         description: Notifications list
 */
router.get("/", notificationController.listNotifications);

/**
 * @openapi
 * /api/v1/notifications/read-all:
 *   patch:
 *     tags: [Notifications]
 *     summary: Mark all notifications as read
 *     responses:
 *       200:
 *         description: All marked read
 */
router.patch("/read-all", notificationController.markAllRead);

/**
 * @openapi
 * /api/v1/notifications/{id}/read:
 *   patch:
 *     tags: [Notifications]
 *     summary: Mark a single notification as read
 *     responses:
 *       200:
 *         description: Marked read
 */
router.patch("/:id/read", notificationController.markRead);

module.exports = router;

