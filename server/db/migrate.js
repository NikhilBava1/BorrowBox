require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const env = require("../src/config/env");
const db = require("../src/config/db");

async function migrate() {
  const cfg = db.parseMysqlConfig(env.databaseUrl);
  const { database, ...serverOnlyCfg } = cfg;

  const bootstrapConn = await mysql.createConnection({
    ...serverOnlyCfg,
    multipleStatements: true
  });

  try {
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await bootstrapConn.query(`USE \`${database}\``);

    const schemaPath = path.join(__dirname, "schema.sql");
    const sql = fs.readFileSync(schemaPath, "utf8");
    await bootstrapConn.query(sql);
    console.log(`BorrowBox MySQL schema applied successfully (database: ${database}).`);
  } finally {
    await bootstrapConn.end();
  }
}

migrate().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
