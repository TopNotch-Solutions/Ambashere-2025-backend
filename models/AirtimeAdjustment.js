const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const AirtimeAdjustment = sequelize.define(
  "airtime_adjustments",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    contract_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
    },
    employee_code: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    employee_name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    msisdn: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    package: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    device: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    serviceplan_monthly_price: {
      type: DataTypes.DECIMAL(15, 2),
      allowNull: true,
      defaultValue: 0,
    },
    contract_end_date: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM("pending", "submitted"),
      allowNull: false,
      defaultValue: "pending",
    },
    submitted_by_code: {
      type: DataTypes.STRING(50),
      allowNull: true,
    },
    submitted_by_name: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    submitted_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "airtime_adjustments",
    timestamps: true,
  }
);

module.exports = AirtimeAdjustment;
