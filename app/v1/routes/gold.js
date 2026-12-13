const express = require("express");
const router = express.Router();

const {
  getGoldPrice,
  createGoldOrder,
  getUserGoldOrders,
  getAllGoldOrders,
  approveGoldOrder,
  rejectGoldOrder
} = require("../handlers/gold");

const { verifyToken, adminAuth } = require("../../../middlewares/authentication");

/* ================= PUBLIC / USER ================= */
router.get("/price", verifyToken, getGoldPrice);
router.post("/order", verifyToken, createGoldOrder);
router.get("/orders", verifyToken, getUserGoldOrders);

/* ================= ADMIN ================= */
router.get("/admin/orders", verifyToken, adminAuth, getAllGoldOrders);
router.patch("/admin/approve/:id", verifyToken, adminAuth, approveGoldOrder);
router.patch("/admin/reject/:id", verifyToken, adminAuth, rejectGoldOrder);

module.exports = router;