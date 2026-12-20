const express = require("express");
const itemController = require("../controllers/item.controller");
const validate = require("../middlewares/validate");
const upload = require("../middlewares/upload");
const sanitizeInput = require("../middlewares/sanitize");
const { authenticate, optionalAuth } = require("../middlewares/auth");
const {
  createItemSchema,
  updateItemSchema,
  toggleAvailabilitySchema,
  listItemsQuerySchema
} = require("../validators/item.validator");

const router = express.Router();

/**
 * @openapi
 * /api/v1/items:
 *   get:
 *     tags: [Items]
 *     summary: Browse items with search, filters, sorting, college scope, and pagination
 *     responses:
 *       200:
 *         description: Paginated list of items
 */
router.get("/", optionalAuth, validate(listItemsQuerySchema, "query"), itemController.listItems);

/**
 * @openapi
 * /api/v1/items/featured:
 *   get:
 *     tags: [Items]
 *     summary: Get featured available items for the landing page
 *     responses:
 *       200:
 *         description: Featured items list
 */
router.get("/featured", itemController.getFeaturedItems);

/**
 * @openapi
 * /api/v1/items/mine:
 *   get:
 *     tags: [Items]
 *     summary: List items owned by the authenticated user
 *     responses:
 *       200:
 *         description: Owner items with active borrowing & request counts
 */
router.get("/mine", authenticate, itemController.getMyItems);

/**
 * @openapi
 * /api/v1/items/{id}:
 *   get:
 *     tags: [Items]
 *     summary: Get item details (increments viewCount) with owner info and reviews
 *     responses:
 *       200:
 *         description: Item details
 *       404:
 *         description: Item not found
 */
router.get("/:id", optionalAuth, itemController.getItemDetails);

/**
 * @openapi
 * /api/v1/items:
 *   post:
 *     tags: [Items]
 *     summary: Create a new item listing with optional image uploads
 *     responses:
 *       201:
 *         description: Item created
 */
router.post(
  "/",
  authenticate,
  upload.array("images", 5),
  sanitizeInput,
  validate(createItemSchema),
  itemController.createItem
);

/**
 * @openapi
 * /api/v1/items/{id}:
 *   patch:
 *     tags: [Items]
 *     summary: Update an owned item listing
 *     responses:
 *       200:
 *         description: Item updated
 *       403:
 *         description: Not owner
 */
router.patch(
  "/:id",
  authenticate,
  upload.array("images", 5),
  sanitizeInput,
  validate(updateItemSchema),
  itemController.updateItem
);

/**
 * @openapi
 * /api/v1/items/{id}/availability:
 *   patch:
 *     tags: [Items]
 *     summary: Toggle item availability between available and unavailable
 *     responses:
 *       200:
 *         description: Availability updated
 */
router.patch(
  "/:id/availability",
  authenticate,
  validate(toggleAvailabilitySchema),
  itemController.toggleAvailability
);

/**
 * @openapi
 * /api/v1/items/{id}:
 *   delete:
 *     tags: [Items]
 *     summary: Soft-delete an owned item (blocked if an active borrowing exists)
 *     responses:
 *       200:
 *         description: Item deleted
 *       409:
 *         description: Active borrowing exists
 */
router.delete("/:id", authenticate, itemController.deleteItem);

module.exports = router;

