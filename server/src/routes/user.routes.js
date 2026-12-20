const express = require("express");
const userController = require("../controllers/user.controller");
const validate = require("../middlewares/validate");
const upload = require("../middlewares/upload");
const sanitizeInput = require("../middlewares/sanitize");
const { authenticate } = require("../middlewares/auth");
const { updateProfileSchema } = require("../validators/user.validator");

const router = express.Router();

router.use(authenticate);

/**
 * @openapi
 * /api/v1/users/me:
 *   patch:
 *     tags: [Users]
 *     summary: Update current student profile and optional avatar image
 *     responses:
 *       200:
 *         description: Profile updated
 */
router.patch(
  "/me",
  upload.single("avatar"),
  sanitizeInput,
  validate(updateProfileSchema),
  userController.updateMyProfile
);

/**
 * @openapi
 * /api/v1/users/{id}:
 *   get:
 *     tags: [Users]
 *     summary: Get student profile and activity stats
 *     responses:
 *       200:
 *         description: User profile
 */
router.get("/:id", userController.getProfile);

module.exports = router;

