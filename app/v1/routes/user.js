const express = require('express');
const {verifyToken,adminAuth} = require('../../../middlewares/authentication')

const router = express.Router();

const {
    updateProfile,
    updateUserPassword,getUsersWithBalances,rejectKYC,approveKYC,toggleGoldAccess,bulkToggleGoldAccess
} = require('../handlers/user');

router.route('/update').patch(verifyToken,updateProfile)
router.route('/getUser').get(verifyToken,adminAuth,getUsersWithBalances)
router.route('/updateUserPassword').put(verifyToken,updateUserPassword)
router.patch(
    "/:id/approve-kyc",
    verifyToken,
    adminAuth,
    approveKYC
  );
  
 router.patch(
    "/:id/reject-kyc",
    verifyToken,
    adminAuth,
    rejectKYC
  );

  router.patch("/admin/gold-access/:userId", verifyToken, adminAuth, toggleGoldAccess);
router.patch("/admin/gold-access/bulk", verifyToken, adminAuth, bulkToggleGoldAccess);
  
module.exports = router
