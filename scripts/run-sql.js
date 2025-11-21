#!/usr/bin/env node
/**
 * Run a .sql script against local MySQL using mysql2.
 * Defaults to productstore.sql at repo root. Credentials mirror server.js.
 * Usage:
 *   node scripts/run-sql.js [path-to-sql]
 *
 * Env overrides (optional):
 *   DB_HOST, DB_USER, DB_PASS, DB_PORT
 */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

(async () => {
  const repoRoot = path.resolve(__dirname, '..');
  const defaultSql = path.join(repoRoot, 'products.sql');
  const sqlPath = process.argv[2] ? path.resolve(process.argv[2]) : defaultSql;

  if (!fs.existsSync(sqlPath)) {
    console.error(`SQL file not found: ${sqlPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(sqlPath, 'utf8');
  // Normalize SQL for MySQL: replace SQL Server style N'...' with standard '...'
  // Keep NVARCHAR in DDL (MySQL treats as alias for VARCHAR with national charset),
  // but literals with N'..' are not accepted in MySQL.
  const sql = raw.replace(/\bN'/g, "'");
  console.log(`Running SQL script: ${sqlPath}`);

  const config = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '123456',
    port: Number(process.env.DB_PORT || 3306),
    multipleStatements: true,
    charset: 'utf8mb4',
    // No database specified here because the script creates/uses it
  };

  let conn;
  try {
    conn = await mysql.createConnection(config);
  } catch (e) {
    console.error('Failed to connect to MySQL:', e.message);
    process.exit(2);
  }

  try {
    const start = Date.now();
    await conn.query(sql);
    const ms = Date.now() - start;
    console.log(`SQL executed successfully in ${ms} ms.`);
  } catch (e) {
    console.error('Error executing SQL script:');
    console.error(e.sqlMessage || e.message);
    if (e.sql) {
      // show snippet around the error if possible
      const idx = sql.indexOf(e.sql);
      if (idx >= 0) {
        const context = sql.substring(Math.max(0, idx - 200), Math.min(sql.length, idx + e.sql.length + 200));
        console.error('--- Context around error ---');
        console.error(context);
        console.error('----------------------------');
      }
    }
    process.exit(3);
  } finally {
    if (conn) await conn.end();
  }
})();
