const express = require("express");
const borrowingController = require("../controllers/borrowing.controller");
const validate = require("../middlewares/validate");
const { authenticate } = require("../middlewares/auth");
const {
  createBorrowingSchema,
  rejectBorrowingSchema,
  initiateReturnSchema,
  confirmReturnSchema,
  historyQuerySchema
} = require("../validators/borrowing.validator");

const router = express.Router();

router.use(authenticate);

/**
 * @openapi
 * /api/v1/borrowings:
 *   post:
 *     tags: [Borrowings]
 *     summary: Submit a borrow request for an available item
 *     responses:
 *       201:
 *         description: Borrow request created
 */
router.post("/", validate(createBorrowingSchema), borrowingController.createRequest);

/**
 * @openapi
 * /api/v1/borrowings/incoming:
 *   get:
 *     tags: [Borrowings]
 *     summary: List incoming borrow requests for items owned by current user
 *     responses:
 *       200:
 *         description: Incoming requests
 */
router.get("/incoming", borrowingController.listIncoming);

/**
 * @openapi
 * /api/v1/borrowings/outgoing:
 *   get:
 *     tags: [Borrowings]
 *     summary: List borrow requests sent by current user
 *     responses:
 *       200:
 *         description: Outgoing requests
 */
router.get("/outgoing", borrowingController.listOutgoing);

/**
 * @openapi
 * /api/v1/borrowings/returns:
 *   get:
 *     tags: [Borrowings]
 *     summary: List active borrowings to return, incoming owner return confirmations, and return history
 *     responses:
 *       200:
 *         description: Returns data
 */
router.get("/returns", borrowingController.listReturns);

/**
 * @openapi
 * /api/v1/borrowings/history:
 *   get:
 *     tags: [Borrowings]
 *     summary: List borrowing and lending transaction history
 *     responses:
 *       200:
 *         description: Paginated history
 */
router.get("/history", validate(historyQuerySchema, "query"), borrowingController.listHistory);

/**
 * @openapi
 * /api/v1/borrowings/{id}/timeline:
 *   get:
 *     tags: [Borrowings]
 *     summary: Get full status transition history for a borrowing
 *     responses:
 *       200:
 *         description: Status timeline
 */
router.get("/:id/timeline", borrowingController.getTimeline);

/**
 * @openapi
 * /api/v1/borrowings/{id}/approve:
 *   patch:
 *     tags: [Borrowings]
 *     summary: Approve a pending borrow request (owner only, transactional overlap check)
 *     responses:
 *       200:
 *         description: Approved
 */
router.patch("/:id/approve", borrowingController.approveRequest);

/**
 * @openapi
 * /api/v1/borrowings/{id}/reject:
 *   patch:
 *     tags: [Borrowings]
 *     summary: Reject a pending borrow request with optional reason (owner only)
 *     responses:
 *       200:
 *         description: Rejected
 */
router.patch("/:id/reject", validate(rejectBorrowingSchema), borrowingController.rejectRequest);

/**
 * @openapi
 * /api/v1/borrowings/{id}/cancel:
 *   patch:
 *     tags: [Borrowings]
 *     summary: Cancel a pending borrow request (borrower only)
 *     responses:
 *       200:
 *         description: Cancelled
 */
router.patch("/:id/cancel", borrowingController.cancelRequest);

/**
 * @openapi
 * /api/v1/borrowings/{id}/pickup:
 *   patch:
 *     tags: [Borrowings]
 *     summary: Confirm item handover/pickup (owner only; transitions APPROVED -> BORROWED)
 *     responses:
 *       200:
 *         description: Pickup confirmed
 */
router.patch("/:id/pickup", borrowingController.confirmPickup);

/**
 * @openapi
 * /api/v1/borrowings/{id}/initiate-return:
 *   patch:
 *     tags: [Borrowings]
 *     summary: Borrower marks item return as initiated (BORROWED/OVERDUE -> RETURN_REQUESTED)
 *     responses:
 *       200:
 *         description: Return initiated
 */
router.patch(
  "/:id/initiate-return",
  validate(initiateReturnSchema),
  borrowingController.initiateReturn
);

/**
 * @openapi
 * /api/v1/borrowings/{id}/confirm-return:
 *   patch:
 *     tags: [Borrowings]
 *     summary: Owner confirms item return with optional condition note (RETURNED)
 *     responses:
 *       200:
 *         description: Return confirmed
 */
router.patch(
  "/:id/confirm-return",
  validate(confirmReturnSchema),
  borrowingController.confirmReturn
);

module.exports = router;

