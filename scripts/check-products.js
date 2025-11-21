#!/usr/bin/env node
const mysql = require('mysql2/promise');

(async ()=>{
  const config = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '123456',
    port: Number(process.env.DB_PORT || 3306),
    database: 'products',
    multipleStatements: false,
    charset: 'utf8mb4'
  };
  let conn;
  try {
    conn = await mysql.createConnection(config);
  } catch (e){
    console.error('CONNECT_ERROR', e.message);
    process.exit(2);
  }
  try{
    const q = {
      total: 'SELECT COUNT(*) AS total_products FROM Products',
      count_1_20: 'SELECT COUNT(*) AS count_1_20 FROM Products WHERE ProductID BETWEEN 1 AND 20',
      list_1_20: 'SELECT ProductID, Name, Category, Quantity FROM Products WHERE ProductID BETWEEN 1 AND 20 ORDER BY ProductID',
      latest_30: 'SELECT ProductID, Name FROM Products ORDER BY ProductID DESC LIMIT 30'
    };
    const r1 = await conn.query(q.total);
    const r2 = await conn.query(q.count_1_20);
    const r3 = await conn.query(q.list_1_20);
    const r4 = await conn.query(q.latest_30);
    console.log('RESULT_TOTAL:', JSON.stringify(r1[0]));
    console.log('RESULT_COUNT_1_20:', JSON.stringify(r2[0]));
    console.log('RESULT_LIST_1_20:', JSON.stringify(r3[0]));
    console.log('RESULT_LATEST_30:', JSON.stringify(r4[0]));
  } catch (e){
    console.error('QUERY_ERROR', e.message);
    process.exit(3);
  } finally{
    if(conn) await conn.end();
  }
})();
