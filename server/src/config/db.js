const mysql = require("mysql2/promise");
const env = require("./env");

function parseMysqlConfig(connectionString) {
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set.");
  }
  const url = new URL(connectionString);
  return {
    host: url.hostname || "localhost",
    port: Number(url.port) || 3306,
    user: decodeURIComponent(url.username || "root"),
    password: decodeURIComponent(url.password || ""),
    database: url.pathname ? url.pathname.replace(/^\/+/, "") : "borrowbox",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: "Z",
    dateStrings: false
  };
}

const globalForMysql = global;

let pool = globalForMysql.__borrowboxMysqlPool || null;

function getPool() {
  if (!pool) {
    pool = mysql.createPool(parseMysqlConfig(env.databaseUrl));
    if (!env.isProd) {
      globalForMysql.__borrowboxMysqlPool = pool;
    }
  }
  return pool;
}

async function query(sql, params = []) {
  const [rows] = await getPool().query(sql, params);
  return { rows };
}

async function withTransaction(callback) {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const txClient = {
      async query(sql, params = []) {
        const [rows] = await conn.query(sql, params);
        return { rows };
      }
    };
    const result = await callback(txClient);
    await conn.commit();
    return result;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

async function connect() {
  const conn = await getPool().getConnection();
  try {
    await conn.query("SELECT 1");
  } finally {
    conn.release();
  }
}

async function disconnect() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (globalForMysql.__borrowboxMysqlPool) {
    delete globalForMysql.__borrowboxMysqlPool;
  }
}

module.exports = {
  getPool,
  parseMysqlConfig,
  query,
  withTransaction,
  connect,
  disconnect
};
