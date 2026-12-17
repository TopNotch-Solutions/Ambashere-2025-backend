const express = require("express");
const router = express.Router();
const contractsController = require("../controllers/contractsController");
const airtimeAdjustmentsController = require("../controllers/airtimeAdjustmentsController");
const adminCommentsController = require("../controllers/adminCommentsController");
const { tokenAuthMiddleware, checkAdmin, checkAllUsers, checkAdminUser } = require("../middlewares/authMiddleware");
const { blockIfSubmissionsClosed } = require("../utils/submissionClosure");

router.use(tokenAuthMiddleware);

router.get("/", checkAdmin, contractsController.getContracts);
router.get("/existing-data", checkAdmin, contractsController.getExisting);
router.get("/single/:id", checkAdmin, contractsController.getSingleContracts);
router.get("/createdPerMonth", checkAdmin, contractsController.getContractsCreatedPerMonth);
router.get("/endedPerMonth", checkAdmin, contractsController.getContractsEndedPerMonth);
router.get("/staffContracts", checkAdmin, contractsController.getStaffContracts);

// Airtime contract submissions (must be before /:employeeCode)
router.get(
  "/submissions/total",
  checkAdmin,
  contractsController.getAirtimeSubmissionsTotal
);
router.get(
  "/submissions/perMonth",
  checkAdmin,
  contractsController.getAirtimeSubmissionsPerMonth
);
router.get(
  "/submissions/analytics",
  checkAdmin,
  contractsController.getAirtimeSubmissionAnalytics
);
router.get(
  "/submissions/active",
  checkAdmin,
  contractsController.getActiveAirtimeSubmissions
);
router.get(
  "/submissions/:id/comments",
  checkAdmin,
  adminCommentsController.getAirtimeSubmissionComments
);
router.post(
  "/submissions/:id/comments",
  checkAdmin,
  adminCommentsController.createAirtimeSubmissionComment
);
router.put(
  "/submissions/:id/status",
  checkAdmin,
  contractsController.updateAirtimeSubmissionStatus
);
router.put(
  "/submissions/:id/received",
  checkAdminUser,
  contractsController.markAirtimeSubmissionReceived
);
router.put(
  "/submissions/:id/cancel",
  checkAdminUser,
  contractsController.cancelAirtimeSubmission
);
router.put(
  "/submissions/:id/admin-cancel",
  checkAdmin,
  contractsController.adminCancelAirtimeSubmission
);
router.put(
  "/submissions/:id",
  checkAdminUser,
  contractsController.updateAirtimeSubmission
);

// Airtime adjustments (expiring today + expired; OCS re-allocation)
router.get(
  "/adjustments",
  checkAdmin,
  airtimeAdjustmentsController.getAirtimeAdjustments
);
router.get(
  "/adjustments/analytics",
  checkAdmin,
  airtimeAdjustmentsController.getAirtimeAdjustmentAnalytics
);
router.put(
  "/adjustments/:contractId/submit",
  checkAdmin,
  airtimeAdjustmentsController.markAirtimeAdjustmentSubmitted
);

router.get("/:employeeCode", checkAllUsers, contractsController.getStaffContractById);
router.get("/Temp/:employeeCode", checkAllUsers, contractsController.getTempContractById);

router.post(
  "/createInitialContract",
  checkAdminUser,
  blockIfSubmissionsClosed,
  contractsController.createInitialContract
);
router.post("/existing-data", checkAdminUser, contractsController.createExistingData);

router.get("/latestPendingEmployeeContract/:employeeCode", checkAdminUser, contractsController.getPendingEmployeeContracts);
router.get("/latestPendingContracts", checkAdminUser, contractsController.getPendingContracts);
router.post(
  "/createContract",
  checkAdminUser,
  blockIfSubmissionsClosed,
  contractsController.createContract
);
router.post("/createFinalContract", checkAdminUser, contractsController.finalizeContract);

// router.get("/staffContracts/:contractNumber/:employeeCode", checkAdminUser, contractsController.getContractByNumberAndEmployee);
router.put("/existing-data/:id", checkAdminUser, contractsController.updateExistingData);
router.put("/updateContractWithDevice/:contractNumber", checkAdminUser, contractsController.updateContractWithDevice);
router.put("/update/:id", checkAdmin, contractsController.updateContracts);

router.get("/staffContracts/:contractNumber", checkAdminUser, contractsController.getContractById);
router.get("/staffContracts/approved/:contractNumber", checkAdminUser, contractsController.approveContract);
router.get("/staffContracts/rejected/:contractNumber", checkAdminUser, contractsController.rejectContract);

router.put("/updateContract/:contractNumber", checkAdminUser, contractsController.updateContract);
router.delete("/deletion/:id", checkAdminUser, contractsController.deleteContract);

module.exports = router;
