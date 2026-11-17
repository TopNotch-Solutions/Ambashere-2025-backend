const { Op } = require("sequelize");
const { logError } = require("../middlewares/errorLogger");
const AirtimeAdjustment = require("../models/AirtimeAdjustment");
const CdrLiveEmployeeContractDetails = require("../models/crdliveEmployeeContractDetail");
const { excludedPackageWhere } = require("../models/crdliveEmployeeContractDetail");
const Staff = require("../models/Staff");
const Notifications = require("../models/Notifications");
const { getSocketIo } = require("../config/socket");
const {
  normalizeEmployeeCode,
  findStaffByEmployeeCode,
} = require("../utils/employeeCode");

const ADMIN_AIRTIME_ADJUSTMENT_TYPE =
  "Airtime Adjustment: OCS re-allocation required";

function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function toDateOnlyString(value) {
  if (!value) return "";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function classifyExpiry(contractEndDate, todayStart, todayEnd) {
  if (!contractEndDate) return "expired";
  const end = new Date(contractEndDate);
  if (Number.isNaN(end.getTime())) return "expired";
  if (end >= todayStart && end <= todayEnd) return "expiring_today";
  return "expired";
}

async function listEligibleContracts() {
  const todayStart = startOfDay();
  const todayEnd = endOfDay();
  return CdrLiveEmployeeContractDetails.findAll({
    where: {
      ...excludedPackageWhere,
      contract_end_date: { [Op.between]: [todayStart, todayEnd] },
      subscription_status: {
        [Op.notIn]: ["cancelled", "canceled", "Cancelled", "Canceled"],
      },
    },
    order: [["contract_end_date", "DESC"]],
  });
}

function mapRow(contract, adjustment, todayStart, todayEnd) {
  const expiryType = classifyExpiry(
    contract.contract_end_date,
    todayStart,
    todayEnd
  );
  const status = adjustment?.status || "pending";
  return {
    id: adjustment?.id || `contract-${contract.id}`,
    contractId: contract.id,
    employeeCode: contract.employee_code,
    FullName: adjustment?.employee_name || null,
    employee_name: adjustment?.employee_name || null,
    msisdn: contract.msisdn || contract.staff_msisdn || "",
    package: contract.package || "",
    device: contract.device || "",
    serviceplan_monthly_price:
      parseFloat(contract.serviceplan_monthly_price) || 0,
    device_monthly_price: parseFloat(contract.device_monthly_price) || 0,
    contract_end_date: contract.contract_end_date,
    subscription_status: contract.subscription_status || "-",
    expiryType,
    status,
    submitted_by_code: adjustment?.submitted_by_code || null,
    submitted_by_name: adjustment?.submitted_by_name || null,
    submitted_at: adjustment?.submitted_at || null,
    adjustmentId: adjustment?.id || null,
  };
}

exports.getAirtimeAdjustments = async (req, res) => {
  try {
    const todayStart = startOfDay();
    const todayEnd = endOfDay();
    const contracts = await listEligibleContracts();
    const contractIds = contracts.map((c) => c.id);

    const adjustments = contractIds.length
      ? await AirtimeAdjustment.findAll({
          where: { contract_id: { [Op.in]: contractIds } },
        })
      : [];
    const adjustmentByContract = new Map(
      adjustments.map((row) => [row.contract_id, row])
    );

    const employeeCodes = [
      ...new Set(contracts.map((c) => normalizeEmployeeCode(c.employee_code))),
    ].filter(Boolean);
    const employees = employeeCodes.length
      ? await Staff.findAll({
          attributes: ["EmployeeCode", "FullName"],
        })
      : [];
    const employeeMap = Object.fromEntries(
      employees.map((e) => [normalizeEmployeeCode(e.EmployeeCode), e])
    );

    const rows = contracts.map((contract) => {
      const mapped = mapRow(
        contract,
        adjustmentByContract.get(contract.id),
        todayStart,
        todayEnd
      );
      const employee = employeeMap[normalizeEmployeeCode(contract.employee_code)];
      return {
        ...mapped,
        FullName: employee?.FullName || mapped.employee_name || "-",
        employee_name: employee?.FullName || mapped.employee_name || "-",
      };
    });

    res.status(200).json({ adjustments: rows });
  } catch (error) {
    logError("Error fetching airtime adjustments:", error);
    res.status(500).json({ message: "Failed to fetch airtime adjustments." });
  }
};

exports.getAirtimeAdjustmentAnalytics = async (req, res) => {
  try {
    const contracts = await listEligibleContracts();
    const contractIds = contracts.map((c) => c.id);

    const adjustments = contractIds.length
      ? await AirtimeAdjustment.findAll({
          where: { contract_id: { [Op.in]: contractIds } },
        })
      : [];
    const adjustmentByContract = new Map(
      adjustments.map((row) => [row.contract_id, row])
    );

    let pending = 0;
    let submitted = 0;
    const byAssigneeMap = new Map();

    for (const contract of contracts) {
      const adjustment = adjustmentByContract.get(contract.id);
      const status = adjustment?.status || "pending";
      if (status === "submitted") {
        submitted += 1;
        const code = adjustment.submitted_by_code || "unknown";
        const existing = byAssigneeMap.get(code) || {
          submittedByCode: code,
          submittedByName: adjustment.submitted_by_name || code,
          submittedCount: 0,
        };
        existing.submittedCount += 1;
        byAssigneeMap.set(code, existing);
      } else {
        pending += 1;
      }
    }

    res.status(200).json({
      total: contracts.length,
      expiringToday: contracts.length,
      pending,
      submitted,
      byAssignee: Array.from(byAssigneeMap.values()).sort(
        (a, b) => b.submittedCount - a.submittedCount
      ),
    });
  } catch (error) {
    logError("Error fetching airtime adjustment analytics:", error);
    res
      .status(500)
      .json({ message: "Failed to fetch airtime adjustment analytics." });
  }
};

exports.markAirtimeAdjustmentSubmitted = async (req, res) => {
  try {
    const contractId = parseInt(req.params.contractId, 10);
    if (!contractId || Number.isNaN(contractId)) {
      return res.status(400).json({ message: "Invalid contract id." });
    }

    const actingAdminCode = normalizeEmployeeCode(req.user?.EmployeeCode);
    if (!actingAdminCode) {
      return res.status(401).json({ message: "Admin identity required." });
    }

    const admin = await findStaffByEmployeeCode(actingAdminCode);
    const submittedByName = admin?.FullName || actingAdminCode;
    const submittedByCode = admin?.EmployeeCode || actingAdminCode;

    const contract = await CdrLiveEmployeeContractDetails.findByPk(contractId);
    if (!contract) {
      return res.status(404).json({ message: "Contract not found." });
    }

    const todayStart = startOfDay();
    const todayEnd = endOfDay();
    const endDate = contract.contract_end_date
      ? new Date(contract.contract_end_date)
      : null;
    if (
      !endDate ||
      Number.isNaN(endDate.getTime()) ||
      endDate < todayStart ||
      endDate > todayEnd
    ) {
      return res.status(400).json({
        message: "Only contracts expiring today can be marked as submitted.",
      });
    }

    const employee = await findStaffByEmployeeCode(contract.employee_code);
    const employeeName =
      employee?.FullName || contract.employee_code || "Unknown";

    const now = new Date();
    const [adjustment] = await AirtimeAdjustment.findOrCreate({
      where: { contract_id: contract.id },
      defaults: {
        contract_id: contract.id,
        employee_code: contract.employee_code,
        employee_name: employeeName,
        msisdn: contract.msisdn || contract.staff_msisdn || "",
        package: contract.package || "",
        device: contract.device || "",
        serviceplan_monthly_price:
          parseFloat(contract.serviceplan_monthly_price) || 0,
        contract_end_date: contract.contract_end_date,
        status: "submitted",
        submitted_by_code: submittedByCode,
        submitted_by_name: submittedByName,
        submitted_at: now,
      },
    });

    if (adjustment.status === "submitted" && adjustment.submitted_by_code) {
      if (
        normalizeEmployeeCode(adjustment.submitted_by_code) !==
        normalizeEmployeeCode(submittedByCode)
      ) {
        return res.status(400).json({
          message: `Already marked as submitted by ${
            adjustment.submitted_by_name || adjustment.submitted_by_code
          }.`,
        });
      }
      return res.status(200).json({
        message: "Already marked as submitted.",
        adjustment,
      });
    }

    await adjustment.update({
      employee_code: contract.employee_code,
      employee_name: employeeName,
      msisdn: contract.msisdn || contract.staff_msisdn || "",
      package: contract.package || "",
      device: contract.device || "",
      serviceplan_monthly_price:
        parseFloat(contract.serviceplan_monthly_price) || 0,
      contract_end_date: contract.contract_end_date,
      status: "submitted",
      submitted_by_code: submittedByCode,
      submitted_by_name: submittedByName,
      submitted_at: now,
    });

    res.status(200).json({
      message: "Contract marked as submitted for OCS airtime re-allocation.",
      adjustment,
    });
  } catch (error) {
    logError("Error marking airtime adjustment submitted:", error);
    res.status(500).json({
      message: "Failed to mark airtime adjustment as submitted.",
    });
  }
};

/**
 * Notify admins about contracts expiring today so they can instruct OCS
 * to re-allocate airtime. Safe to call from the daily cron.
 */
exports.notifyAdminsOfExpiringTodayContracts = async () => {
  const todayStart = startOfDay();
  const todayEnd = endOfDay();

  const dueToday = await CdrLiveEmployeeContractDetails.findAll({
    where: {
      ...excludedPackageWhere,
      contract_end_date: { [Op.between]: [todayStart, todayEnd] },
      subscription_status: {
        [Op.notIn]: ["cancelled", "canceled", "Cancelled", "Canceled"],
      },
    },
  });

  if (!dueToday.length) {
    return { notified: 0, contracts: 0 };
  }

  const alreadySent = await Notifications.count({
    where: {
      Type: ADMIN_AIRTIME_ADJUSTMENT_TYPE,
      Created_At: { [Op.gte]: todayStart },
    },
  });
  if (alreadySent > 0) {
    return { notified: 0, contracts: dueToday.length, skipped: true };
  }

  const lines = dueToday
    .slice(0, 40)
    .map((c) => {
      const end = toDateOnlyString(c.contract_end_date);
      return `- ${c.employee_code} | ${c.msisdn || "-"} | ${c.package || "-"} | ends ${end}`;
    })
    .join("\n");
  const more =
    dueToday.length > 40
      ? `\n…and ${dueToday.length - 40} more.`
      : "";

  const message =
    `Airtime contracts expiring today require OCS airtime re-allocation instructions.\n\n` +
    `${dueToday.length} contract(s) expire today:\n${lines}${more}\n\n` +
    `Open Airtime Adjustments in Ambasphere to review and mark each contract as submitted once OCS has been instructed.`;

  const adminUsers = await Staff.findAll({
    where: { RoleID: 1 },
    attributes: ["EmployeeCode", "FullName"],
  });
  const io = getSocketIo();
  let notified = 0;

  for (const admin of adminUsers) {
    const notification = await Notifications.create({
      EmployeeCode: admin.EmployeeCode,
      Type: ADMIN_AIRTIME_ADJUSTMENT_TYPE,
      Message: message,
      Viewed: false,
      Created_At: new Date(),
      RecipientEmployeeCode: admin.EmployeeCode,
      EmailSent: false,
    });
    if (io) {
      io.emit("notification", notification);
    }
    notified += 1;
  }

  return { notified, contracts: dueToday.length };
};

exports.ADMIN_AIRTIME_ADJUSTMENT_TYPE = ADMIN_AIRTIME_ADJUSTMENT_TYPE;
