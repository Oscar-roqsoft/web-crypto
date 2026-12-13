const mongoose = require("mongoose");

const goldOrderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    userName: String,   // snapshot for admin display
    userEmail: String,  // snapshot for admin display

    /* ================= PURCHASE DETAILS ================= */
    grams: {
      type: Number,
      required: true,
      min: 0.01
    },

    pricePerGram: {
      type: Number,
      required: true,
      min: 0
    },

    totalUSD: {
      type: Number,
      required: true,
      min: 0
    },

    /* ================= STATUS ================= */
    status: {
      type: String,
      enum: ["Pending Admin Approval", "Approved", "Rejected"],
      default: "Pending Admin Approval",
      index: true
    },

    /* ================= TRACKING ================= */
    trackingId: {
      type: String,
      default: null,
      index: true
    },

    approvedAt: Date,
    rejectedAt: Date,
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },

    /* ================= ADMIN NOTES ================= */
    adminNote: String,

    /* ================= REFUND FLAG ================= */
    refunded: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("GoldOrder", goldOrderSchema);