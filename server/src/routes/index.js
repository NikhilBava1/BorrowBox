const express = require("express");
const authRoutes = require("./auth.routes");
const itemRoutes = require("./item.routes");
const borrowingRoutes = require("./borrowing.routes");
const reviewRoutes = require("./review.routes");
const notificationRoutes = require("./notification.routes");
const userRoutes = require("./user.routes");
const statsRoutes = require("./stats.routes");
const adminRoutes = require("./admin.routes");
const { sendSuccess } = require("../utils/apiResponse");

const router = express.Router();

router.get("/health", (_req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: "BorrowBox API is running.",
    data: {
      status: "ok",
      timestamp: new Date().toISOString()
    }
  });
});

router.use("/auth", authRoutes);
router.use("/items", itemRoutes);
router.use("/borrowings", borrowingRoutes);
router.use("/reviews", reviewRoutes);
router.use("/notifications", notificationRoutes);
router.use("/users", userRoutes);
router.use("/stats", statsRoutes);
router.use("/admin", adminRoutes);

module.exports = router;
