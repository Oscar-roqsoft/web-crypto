const crypto = require("crypto");

/**
 * Generates a unique-ish tracking ID for gold orders.
 * Format: GOLD-XXXXXXXX (8 hex chars, uppercase)
 */
const generateGoldTrackingId = () => {
  const random = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `GOLD-${random}`;
};

const normalizeGoldStatus = (status) => {
  switch (status) {
    case "approved":
      return "approved";
    case "Approved":
      return "approved";
    case "completed":
      return "completed";
    case "cancelled":
      return "cancelled";
    case "rejected":
      return "rejected";
    default:
      return "pending";
  }
};

/**
 * Fallback gold price if the external API fails.
 * Kept in one place so it's easy to adjust / move to config.
 */
const FALLBACK_GOLD_PRICE_USD_PER_GRAM = 75.0;

module.exports = {
  generateGoldTrackingId,
  FALLBACK_GOLD_PRICE_USD_PER_GRAM,
  normalizeGoldStatus
};