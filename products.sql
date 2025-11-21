-- Tạo database
CREATE DATABASE IF NOT EXISTS `products`;
USE `products`;

-- Bảng khách hàng
CREATE TABLE KHACHHANG (
    MaKH INT AUTO_INCREMENT PRIMARY KEY,
    HoTen VARCHAR(100),
    SDT VARCHAR(20) UNIQUE,
    DiaChi VARCHAR(255),
    Email VARCHAR(100)
);

-- Bảng loại sản phẩm
CREATE TABLE LOAISP (
    MaLoai INT AUTO_INCREMENT PRIMARY KEY,
    TenLoai VARCHAR(50)
);

-- Bảng sản phẩm (điện thoại)
CREATE TABLE SANPHAM (
    MaSP INT AUTO_INCREMENT PRIMARY KEY,
    TenSP VARCHAR(150),
    MaLoai INT,
    Gia DECIMAL(12,2),
    MoTa TEXT,
    HinhAnh VARCHAR(200),
    FOREIGN KEY (MaLoai) REFERENCES LOAISP(MaLoai)
);

-- Thêm dữ liệu mẫu: LOẠI SẢN PHẨM
INSERT INTO LOAISP (TenLoai) VALUES
('Android'),
('iPhone'),
('Flagship'),
('Tầm trung'),
('Giá rẻ');

-- Thêm dữ liệu mẫu: KHÁCH HÀNG (10 khách hàng)
INSERT INTO KHACHHANG (HoTen, SDT, DiaChi, Email) VALUES
('Nguyễn Văn A', '0900000001', 'Q1, TP.HCM', 'a1@gmail.com'),
('Trần Thị B', '0900000002', 'Q3, TP.HCM', 'b2@gmail.com'),
('Lê Văn C', '0900000003', 'Q10, TP.HCM', 'c3@gmail.com'),
('Phạm Thị D', '0900000004', 'Q5, TP.HCM', 'd4@gmail.com'),
('Hoàng Văn E', '0900000005', 'Q7, TP.HCM', 'e5@gmail.com'),
('Vũ Thị F', '0900000006', 'Q Bình Thạnh', 'f6@gmail.com'),
('Đỗ Văn G', '0900000007', 'Q Gò Vấp', 'g7@gmail.com'),
('Trịnh Thị H', '0900000008', 'Q Tân Bình', 'h8@gmail.com'),
('Bùi Văn I', '0900000009', 'Q Phú Nhuận', 'i9@gmail.com'),
('Ngô Thị J', '0900000010', 'Q1, TP.HCM', 'j10@gmail.com');

-- Thêm dữ liệu mẫu: SẢN PHẨM (15 điện thoại)
INSERT INTO SANPHAM (TenSP, MaLoai, Gia, MoTa, HinhAnh) VALUES
('iPhone 15 Pro Max 256GB', 2, 32990000, 'Flagship mạnh nhất của Apple', 'iphone15pm.jpg'),
('iPhone 14 128GB', 2, 18990000, 'Màn hình 6.1 inch, chip A15', 'iphone14.jpg'),
('Samsung Galaxy S24 Ultra', 1, 31990000, 'Flagship Android mới nhất', 's24u.jpg'),
('Samsung Galaxy A54', 4, 8990000, 'Điện thoại tầm trung hot', 'a54.jpg'),
('Xiaomi Redmi Note 13 Pro', 5, 5990000, 'Điện thoại giá rẻ mạnh mẽ', 'rn13pro.jpg'),
('Xiaomi 14 Ultra', 1, 28990000, 'Camera Leica xịn, hiệu năng mạnh', 'xiaomi14u.jpg'),
('Oppo Reno10', 4, 10990000, 'Sang trọng, camera chân dung đẹp', 'reno10.jpg'),
('Oppo A57', 5, 4590000, 'Máy rẻ pin trâu, đẹp', 'a57.jpg'),
('Vivo V27', 4, 8990000, 'Camera ổn, thiết kế đẹp', 'v27.jpg'),
('Realme 11 Pro+', 4, 9990000, 'Camera 200MP, hiệu năng tốt', 'r11p.jpg'),
('iPhone 13 128GB', 2, 14990000, 'Dòng iPhone giá mềm', 'ip13.jpg'),
('Samsung Galaxy Z Flip5', 1, 19990000, 'Điện thoại gập cao cấp', 'flip5.jpg'),
('Google Pixel 8 Pro', 1, 25990000, 'Camera top đầu, Android thuần', 'pixel8pro.jpg'),
('Nothing Phone 2', 1, 14990000, 'Thiết kế trong suốt, hiệu năng ổn', 'np2.jpg'),
('Poco X6 Pro', 5, 7990000, 'Giá rẻ cấu hình mạnh', 'pocox6p.jpg');
