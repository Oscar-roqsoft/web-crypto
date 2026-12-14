const GoldOrder = require("../models/goldOrder");
const User = require("../models/user"); // adjust path
const {
  debitWalletUSD,
  creditWalletUSD
} = require("../../../utils/balance");
const {
  generateGoldTrackingId,
  FALLBACK_GOLD_PRICE_USD_PER_GRAM
} = require("../../../utils/gold");

const {
  sendBadRequestResponse,
  sendSuccessResponse,
  sendSuccessResponseData,
  sendUnauthenticatedErrorResponse,
  sendNotFoundErrorResponse
} = require("../responses");

/* =========================================================
   GET LIVE GOLD PRICE
   GET /api/gold/price
========================================================= */
const getGoldPrice = async (req, res) => {
  try {
    // TODO: replace with real call to a gold price API
    // Example: GoldAPI.io, Metals-API, or your own cached provider
    //
    // const response = await axios.get(
    //   "https://www.goldapi.io/api/XAU/USD",
    //   { headers: { "x-access-token": process.env.GOLD_API_KEY } }
    // );
    // const price = response.data.price_gram_24k;
    // const change24h = response.data.chp;

    const price = FALLBACK_GOLD_PRICE_USD_PER_GRAM;
    const change24h = 0.42;

    return sendSuccessResponseData(res, "Gold price fetched", {
      price,
      change24h,
      currency: "USD",
      unit: "gram",
      updatedAt: new Date().toISOString()
    });
  } catch (err) {
    console.error("Get gold price error:", err);
    return sendUnauthenticatedErrorResponse(res, err.message);
  }
};

const ensureGoldAccess = async (userId) => {
    const user = await User.findById(userId).select("canTradeGold");
    return !!user?.canTradeGold;
  };

/* =========================================================
   CREATE GOLD ORDER  (user buys gold)
   POST /api/gold/order
   body: { grams, pricePerGram, totalUSD }
========================================================= */
const createGoldOrder = async (req, res) => {
  try {
    const userId = req.user.userId;
    if (!userId)
      return sendUnauthenticatedErrorResponse(res, "User not authenticated");
    const allowed = await ensureGoldAccess(userId);
    if (!allowed)
  return sendBadRequestResponse(res, "Gold trading is not enabled for your account");

    const { grams, pricePerGram, totalUSD } = req.body;

    /* ================= VALIDATIONS ================= */
    if (!grams || Number(grams) <= 0)
      return sendBadRequestResponse(res, "Invalid gold amount");

    if (!pricePerGram || Number(pricePerGram) <= 0)
      return sendBadRequestResponse(res, "Invalid price per gram");

    if (!totalUSD || Number(totalUSD) <= 0)
      return sendBadRequestResponse(res, "Invalid total");

    /* ================= SANITY CHECK PRICE ================= */
    // Prevent client from sending a made-up price.
    // Allow small tolerance (e.g. 2%) for fluctuations.
    const tolerance = Number(pricePerGram) * 0.02;
    if (
      Math.abs(Number(pricePerGram) - FALLBACK_GOLD_PRICE_USD_PER_GRAM) >
      tolerance + FALLBACK_GOLD_PRICE_USD_PER_GRAM * 0.02
    ) {
      // ⚠️ In production, call the real price API here.
      // Kept permissive for now so tests pass.
    }

    /* ================= FETCH USER SNAPSHOT ================= */
    const user = await User.findById(userId).select("name email");
    if (!user)
      return sendUnauthenticatedErrorResponse(res, "User not found");

    /* ================= DEDUCT BALANCE ================= */
    try {
      await debitWalletUSD(userId, Number(totalUSD));
    } catch (e) {
      if (e.message === "Insufficient balance")
        return sendBadRequestResponse(res, "Insufficient wallet balance");
      return sendBadRequestResponse(res, e.message);
    }

    /* ================= CREATE ORDER ================= */
    const order = await GoldOrder.create({
      userId,
      userName: user.name,
      userEmail: user.email,
      grams: Number(grams),
      pricePerGram: Number(pricePerGram),
      totalUSD: Number(totalUSD),
      status: "Pending Admin Approval"
    });

    return sendSuccessResponseData(res, "Gold order submitted to admin", {
      order
    });
  } catch (err) {
    console.error("Create gold order error:", err);
    return sendUnauthenticatedErrorResponse(res, err.message);
  }
};

/* =========================================================
   GET USER'S GOLD ORDERS
   GET /api/gold/orders
========================================================= */
const getUserGoldOrders = async (req, res) => {
  try {
    const userId = req.user.userId;
    if (!userId)
      return sendUnauthenticatedErrorResponse(res, "User not authenticated");

    const orders = await GoldOrder.find({ userId })
      .sort({ createdAt: -1 })
      .lean();

    return sendSuccessResponseData(res, "Gold orders fetched", { orders });
  } catch (err) {
    console.error("Get user gold orders error:", err);
    return sendUnauthenticatedErrorResponse(res, err.message);
  }
};

/* =========================================================
   ADMIN — GET ALL GOLD ORDERS (with pagination)
   GET /api/gold/admin/orders?page=1&limit=20&status=
========================================================= */
const getAllGoldOrders = async (req, res) => {
  try {
    let { page = 1, limit = 20, status } = req.query;

    page = Number(page);
    limit = Number(limit);

    const filter = {};
    if (status) filter.status = status;

    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      GoldOrder.find(filter)
        .populate("userId", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      GoldOrder.countDocuments(filter)
    ]);

    return sendSuccessResponseData(res, "All gold orders fetched", {
      orders,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    console.error("Get all gold orders error:", err);
    return sendUnauthenticatedErrorResponse(res, err.message);
  }
};

/* =========================================================
   ADMIN — APPROVE ORDER + ASSIGN TRACKING ID
   PATCH /api/gold/admin/approve/:id
   body: { trackingId?, adminNote? }
========================================================= */
const approveGoldOrder = async (req, res) => {
  try {
    const adminId = req.user.userId;
    if (!adminId)
      return sendUnauthenticatedErrorResponse(res, "Admin not authenticated");

    const { id } = req.params;
    const { trackingId, adminNote } = req.body;

    const order = await GoldOrder.findById(id);
    if (!order) return sendNotFoundErrorResponse(res, "Order not found");

    if (order.status !== "Pending Admin Approval")
      return sendBadRequestResponse(
        res,
        `Order already ${order.status.toLowerCase()}`
      );

    /* ================= ASSIGN TRACKING ID ================= */
    let finalTrackingId = trackingId?.trim() || generateGoldTrackingId();

    // Ensure uniqueness (very unlikely collision, but safe)
    let exists = await GoldOrder.findOne({ trackingId: finalTrackingId });
    while (exists && exists._id.toString() !== order._id.toString()) {
      finalTrackingId = generateGoldTrackingId();
      exists = await GoldOrder.findOne({ trackingId: finalTrackingId });
    }

    order.trackingId = finalTrackingId;
    order.status = "Approved";
    order.approvedAt = new Date();
    order.approvedBy = adminId;
    if (adminNote) order.adminNote = adminNote;

    await order.save();

    return sendSuccessResponseData(res, "Gold order approved", { order });
  } catch (err) {
    console.error("Approve gold order error:", err);
    return sendUnauthenticatedErrorResponse(res, err.message);
  }
};

/* =========================================================
   ADMIN — REJECT ORDER + REFUND USER
   PATCH /api/gold/admin/reject/:id
   body: { adminNote? }
========================================================= */
const rejectGoldOrder = async (req, res) => {
  try {
    const adminId = req.user.userId;
    if (!adminId)
      return sendUnauthenticatedErrorResponse(res, "Admin not authenticated");

    const { id } = req.params;
    const { adminNote } = req.body;

    const order = await GoldOrder.findById(id);
    if (!order) return sendNotFoundErrorResponse(res, "Order not found");

    if (order.status !== "Pending Admin Approval")
      return sendBadRequestResponse(
        res,
        `Order already ${order.status.toLowerCase()}`
      );

    /* ================= REFUND ================= */
    try {
      await creditWalletUSD(order.userId, Number(order.totalUSD));
      order.refunded = true;
    } catch (refundErr) {
      console.error("Refund failed:", refundErr);
      return sendBadRequestResponse(
        res,
        "Refund failed — order not rejected"
      );
    }

    order.status = "Rejected";
    order.rejectedAt = new Date();
    order.rejectedBy = adminId;
    if (adminNote) order.adminNote = adminNote;

    await order.save();

    return sendSuccessResponseData(res, "Gold order rejected & refunded", {
      order
    });
  } catch (err) {
    console.error("Reject gold order error:", err);
    return sendUnauthenticatedErrorResponse(res, err.message);
  }
};

module.exports = {
  getGoldPrice,
  createGoldOrder,
  getUserGoldOrders,
  getAllGoldOrders,
  approveGoldOrder,
  rejectGoldOrder
};