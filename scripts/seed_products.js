const mysql = require('mysql2');

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '123456',
  database: 'products'
});

// Ensure the products table has at least TARGET_COUNT rows.
const TARGET_COUNT = 20;
const sampleProducts = [
  ['Điện thoại A1','Nhà sản xuất A',3999000,20,'Máy A1 cấu hình tốt','active'],
  ['Điện thoại B2','Nhà sản xuất B',5999000,15,'Máy B2 pin trâu','active'],
  ['Điện thoại C3','Nhà sản xuất C',8999000,8,'Máy C3 camera đẹp','inactive'],
  ['Điện thoại D4','Nhà sản xuất D',12999000,10,'Model D4 màn AMOLED','active'],
  ['Điện thoại E5','Nhà sản xuất E',7490000,18,'Model E5 camera kép','active'],
  ['Điện thoại F6','Nhà sản xuất F',4990000,25,'Model F6 pin lớn','active'],
  ['Điện thoại G7','Nhà sản xuất G',15990000,5,'Model G7 hiệu năng cao','active'],
  ['Điện thoại H8','Nhà sản xuất H',8990000,12,'Model H8 thiết kế mỏng','active'],
  ['Điện thoại I9','Nhà sản xuất I',10990000,9,'Model I9 sạc nhanh','active'],
  ['Điện thoại J10','Nhà sản xuất J',3990000,30,'Model J10 giá rẻ','active'],
  ['Điện thoại K11','Nhà sản xuất K',19990000,7,'Model K11 camera pro','active'],
  ['Điện thoại L12','Nhà sản xuất L',12990000,11,'Model L12 màn lớn','active'],
  ['Điện thoại M13','Nhà sản xuất M',8990000,14,'Model M13 pin & camera hợp lý','active'],
  ['Điện thoại N14','Nhà sản xuất N',6990000,16,'Model N14 thân nhôm','active'],
  ['Điện thoại O15','Nhà sản xuất O',5490000,19,'Model O15 cấu hình cân bằng','active'],
  ['Điện thoại P16','Nhà sản xuất P',4590000,22,'Model P16 phổ thông','active'],
  ['Điện thoại Q17','Nhà sản xuất Q',9990000,6,'Model Q17 flagship mini','active'],
  ['Điện thoại R18','Nhà sản xuất R',13990000,4,'Model R18 gaming','active'],
  ['Điện thoại S19','Nhà sản xuất S',7990000,13,'Model S19 camera đẹp','active'],
  ['Điện thoại T20','Nhà sản xuất T',2999000,40,'Model T20 giá mềm','active']
];

db.connect(err => {
  if (err) {
    console.error('DB connect error:', err);
    process.exit(1);
  }
  console.log('Connected to DB');

  // Count current rows and insert only the missing ones
  db.query('SELECT COUNT(*) AS cnt FROM products', (errCnt, rowsCnt) => {
    if (errCnt) { console.error('Count error:', errCnt); db.end(); process.exit(1); }
    const current = Number(rowsCnt[0].cnt || 0);
    const need = Math.max(0, TARGET_COUNT - current);
    if (need === 0) {
      console.log(`Products already >= ${TARGET_COUNT} (current=${current}), nothing to insert.`);
      db.end();
      return;
    }
    console.log(`Current products=${current}, inserting ${need} sample rows to reach ${TARGET_COUNT}...`);

    const toInsert = sampleProducts.slice(0, need);
    const placeholders = toInsert.map(() => '(?,?,?,?,?,?,?,?,?)').join(',');
    const values = [];
    toInsert.forEach(p => {
      const [Title, Author, Price, Stock, Description, Status] = p;
      values.push(Title, Author, null, null, Price, Stock, Description, null, Status);
    });

    const sql = 'INSERT INTO products (Title, Author, PublisherID, CategoryID, Price, Stock, Description, ISBN, Status) VALUES ' + placeholders;
    db.query(sql, values, (errIns, result) => {
      if (errIns) { console.error('Insert error:', errIns); db.end(); process.exit(1); }
      console.log('Inserted rows:', result.affectedRows);
      db.end();
    });
  });
});
