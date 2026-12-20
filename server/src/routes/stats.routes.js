const express = require("express");
const statsController = require("../controllers/stats.controller");
const { authenticate } = require("../middlewares/auth");

const router = express.Router();

/**
 * @openapi
 * /api/v1/stats/public:
 *   get:
 *     tags: [Stats]
 *     summary: Get live platform-wide statistics for the homepage
 *     responses:
 *       200:
 *         description: Public stats
 */
router.get("/public", statsController.getPublicStats);

/**
 * @openapi
 * /api/v1/stats/dashboard:
 *   get:
 *     tags: [Stats]
 *     summary: Get dashboard overview metrics for the authenticated student
 *     responses:
 *       200:
 *         description: Dashboard stats
 */
router.get("/dashboard", authenticate, statsController.getDashboardStats);

/**
 * @openapi
 * /api/v1/stats/impact:
 *   get:
 *     tags: [Stats]
 *     summary: Get campus sustainability impact metrics and documented formula
 *     responses:
 *       200:
 *         description: Impact stats
 */
router.get("/impact", authenticate, statsController.getImpactStats);

module.exports = router;

