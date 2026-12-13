const CryptoBalance = require("../app/v1/models/balance"); // adjust path if needed

/**
 * Deduct from user's total USD balance.
 * Returns the updated balance doc.
 */
const debitWalletUSD = async (userId, amount) => {
  if (!amount || amount <= 0) throw new Error("Invalid debit amount");

  const balance = await CryptoBalance.findOne({ userId });

  if (!balance) throw new Error("Wallet balance not found");
  if (Number(balance.totalBalanceUSD) < Number(amount)) {
    throw new Error("Insufficient balance");
  }

  balance.totalBalanceUSD =
    Number(balance.totalBalanceUSD) - Number(amount);

  await balance.save();
  return balance;
};

/**
 * Credit user's total USD balance.
 */
const creditWalletUSD = async (userId, amount) => {
  if (!amount || amount <= 0) throw new Error("Invalid credit amount");

  let balance = await CryptoBalance.findOne({ userId });

  if (!balance) {
    balance = await CryptoBalance.create({
      userId,
      totalBalanceUSD: Number(amount),
      balances: []
    });
  } else {
    balance.totalBalanceUSD =
      Number(balance.totalBalanceUSD) + Number(amount);
    await balance.save();
  }

  return balance;
};

module.exports = { debitWalletUSD, creditWalletUSD };