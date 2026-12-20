const express = require("express");
const adminController = require("../controllers/admin.controller");
const validate = require("../middlewares/validate");
const { authenticate, requireRole } = require("../middlewares/auth");
const {
  updateUserStatusSchema,
  removeItemSchema,
  adminListQuerySchema
} = require("../validators/admin.validator");

const router = express.Router();

router.use(authenticate, requireRole("ADMIN"));

/**
 * @openapi
 * /api/v1/admin/stats:
 *   get:
 *     tags: [Admin]
 *     summary: Get platform-wide admin analytics
 *     responses:
 *       200:
 *         description: Admin stats
 *       403:
 *         description: Admin role required
 */
router.get("/stats", adminController.getStats);

/**
 * @openapi
 * /api/v1/admin/users:
 *   get:
 *     tags: [Admin]
 *     summary: List and search all student/admin users
 *     responses:
 *       200:
 *         description: Users list
 */
router.get("/users", validate(adminListQuerySchema, "query"), adminController.listUsers);

/**
 * @openapi
 * /api/v1/admin/users/{id}/status:
 *   patch:
 *     tags: [Admin]
 *     summary: Activate or deactivate a user account
 *     responses:
 *       200:
 *         description: User status updated
 */
router.patch(
  "/users/:id/status",
  validate(updateUserStatusSchema),
  adminController.updateUserStatus
);

/**
 * @openapi
 * /api/v1/admin/items:
 *   get:
 *     tags: [Admin]
 *     summary: List all active items for admin moderation
 *     responses:
 *       200:
 *         description: Items list
 */
router.get("/items", validate(adminListQuerySchema, "query"), adminController.listItems);

/**
 * @openapi
 * /api/v1/admin/items/{id}:
 *   delete:
 *     tags: [Admin]
 *     summary: Remove an inappropriate item listing
 *     responses:
 *       200:
 *         description: Item removed
 */
router.delete("/items/:id", validate(removeItemSchema), adminController.removeItem);

/**
 * @openapi
 * /api/v1/admin/jobs/overdue:
 *   post:
 *     tags: [Admin]
 *     summary: Manually trigger overdue and due-soon check job
 *     responses:
 *       200:
 *         description: Job executed
 */
router.post("/jobs/overdue", adminController.triggerOverdueCheck);

module.exports = router;
