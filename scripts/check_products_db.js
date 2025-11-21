const mysql = require('mysql2');

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '123456',
  database: 'products'
});

db.connect(err => {
  if (err) {
    console.error('DB connect error:', err);
    process.exit(1);
  }
  console.log('Connected to DB');
  db.query('SELECT COUNT(*) AS cnt FROM products', (err, rows) => {
    if (err) { console.error('Count error:', err); process.exit(1); }
    console.log('products count =', rows[0].cnt);
    db.query('SELECT * FROM products LIMIT 5', (err2, rows2) => {
      if (err2) { console.error('Select error:', err2); process.exit(1); }
      console.log('sample rows:', rows2);
      db.end();
    });
  });
});
