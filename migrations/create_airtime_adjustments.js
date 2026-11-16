/**
 * Creates airtime_adjustments table.
 * Tracks admin "mark as submitted" for expired / expiring-today airtime contracts
 * (OCS re-allocation workflow).
 */
const sequelize = require("../config/database");

async function up() {
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS airtime_adjustments (
      id INT NOT NULL AUTO_INCREMENT,
      contract_id INT NOT NULL,
      employee_code VARCHAR(50) NOT NULL,
      employee_name VARCHAR(255) NOT NULL,
      msisdn VARCHAR(64) NOT NULL,
      package VARCHAR(255) NOT NULL,
      device VARCHAR(255) NULL,
      serviceplan_monthly_price DECIMAL(15, 2) NULL DEFAULT 0.00,
      contract_end_date DATETIME NULL,
      status ENUM('pending', 'submitted') NOT NULL DEFAULT 'pending',
      submitted_by_code VARCHAR(50) NULL,
      submitted_by_name VARCHAR(255) NULL,
      submitted_at DATETIME NULL,
      createdAt DATETIME NOT NULL,
      updatedAt DATETIME NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY uq_airtime_adjustments_contract_id (contract_id),
      KEY idx_airtime_adjustments_status (status),
      KEY idx_airtime_adjustments_end_date (contract_end_date),
      KEY idx_airtime_adjustments_submitted_by (submitted_by_code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
  console.log("Created airtime_adjustments table (if not exists).");
}

async function down() {
  await sequelize.query(`DROP TABLE IF EXISTS airtime_adjustments;`);
  console.log("Dropped airtime_adjustments table.");
}

module.exports = { up, down };
