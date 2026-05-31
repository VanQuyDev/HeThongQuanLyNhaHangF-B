const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'restaurant.db');

let db = null;

async function getDb() {
    if (db) return db;
    
    const SQL = await initSqlJs();
    
    if (fs.existsSync(DB_PATH)) {
        const fileBuffer = fs.readFileSync(DB_PATH);
        db = new SQL.Database(fileBuffer);
    } else {
        db = new SQL.Database();
        initSchema();
        saveDb();
    }
    
    return db;
}

function saveDb() {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
}

function initSchema() {
    db.run(`PRAGMA foreign_keys = ON;`);

    // VaiTro (Roles)
    db.run(`CREATE TABLE IF NOT EXISTS VaiTro (
        MaVaiTro INTEGER PRIMARY KEY AUTOINCREMENT,
        TenVaiTro TEXT NOT NULL UNIQUE
    )`);

    // TaiKhoan (Accounts)
    db.run(`CREATE TABLE IF NOT EXISTS TaiKhoan (
        MaTaiKhoan INTEGER PRIMARY KEY AUTOINCREMENT,
        TenDangNhap TEXT NOT NULL UNIQUE,
        MatKhau TEXT NOT NULL,
        HoTen TEXT,
        MaVaiTro INTEGER,
        Email TEXT,
        DienThoai TEXT,
        TrangThai TEXT DEFAULT 'Active',
        NgayTao DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (MaVaiTro) REFERENCES VaiTro(MaVaiTro)
    )`);

    // NhanVien (Staff)
    db.run(`CREATE TABLE IF NOT EXISTS NhanVien (
        MaNV INTEGER PRIMARY KEY AUTOINCREMENT,
        MaTaiKhoan INTEGER,
        HoTen TEXT NOT NULL,
        NgaySinh DATE,
        DiaOi TEXT,
        DienThoai TEXT,
        Email TEXT,
        Luong REAL DEFAULT 0,
        MaTaiKhoan2 INTEGER,
        MaVaiTro INTEGER,
        TrangThai TEXT DEFAULT 'Active',
        FOREIGN KEY (MaTaiKhoan) REFERENCES TaiKhoan(MaTaiKhoan),
        FOREIGN KEY (MaVaiTro) REFERENCES VaiTro(MaVaiTro)
    )`);

    // CaLam (Shifts)
    db.run(`CREATE TABLE IF NOT EXISTS CaLam (
        MaCaLam INTEGER PRIMARY KEY AUTOINCREMENT,
        TenCa TEXT NOT NULL,
        GioBatDau TEXT NOT NULL,
        GioKetThuc TEXT NOT NULL,
        NgayLam DATE NOT NULL,
        GhiChu TEXT
    )`);

    // PhanCong (Shift Assignment)
    db.run(`CREATE TABLE IF NOT EXISTS PhanCong (
        MaPhanCong INTEGER PRIMARY KEY AUTOINCREMENT,
        MaNV INTEGER NOT NULL,
        MaCaLam INTEGER NOT NULL,
        FOREIGN KEY (MaNV) REFERENCES NhanVien(MaNV),
        FOREIGN KEY (MaCaLam) REFERENCES CaLam(MaCaLam)
    )`);

    // DanhMuc (Menu Categories)
    db.run(`CREATE TABLE IF NOT EXISTS DanhMuc (
        MaDanhMuc INTEGER PRIMARY KEY AUTOINCREMENT,
        TenDanhMuc TEXT NOT NULL,
        MoTa TEXT
    )`);

    // MonAn (Dishes)
    db.run(`CREATE TABLE IF NOT EXISTS MonAn (
        MaMon INTEGER PRIMARY KEY AUTOINCREMENT,
        TenMon TEXT NOT NULL,
        MaDanhMuc INTEGER,
        GiaBan REAL NOT NULL DEFAULT 0,
        MoTa TEXT,
        HinhAnh TEXT,
        TrangThai TEXT DEFAULT 'available',
        FOREIGN KEY (MaDanhMuc) REFERENCES DanhMuc(MaDanhMuc)
    )`);

    // NguonNguyenLieu / NhaCungCap (Suppliers)
    db.run(`CREATE TABLE IF NOT EXISTS NhaCungCap (
        MaNCC INTEGER PRIMARY KEY AUTOINCREMENT,
        TenNCC TEXT NOT NULL,
        DienThoai TEXT,
        DiaChi TEXT,
        Email TEXT
    )`);

    // NhapKho (Warehouse receipts)
    db.run(`CREATE TABLE IF NOT EXISTS NhapKho (
        MaNhapKho INTEGER PRIMARY KEY AUTOINCREMENT,
        MaNCC INTEGER,
        NgayNhap DATETIME DEFAULT CURRENT_TIMESTAMP,
        MaNV INTEGER,
        GhiChu TEXT,
        FOREIGN KEY (MaNCC) REFERENCES NhaCungCap(MaNCC),
        FOREIGN KEY (MaNV) REFERENCES NhanVien(MaNV)
    )`);

    // NguyenLieu (Ingredients)
    db.run(`CREATE TABLE IF NOT EXISTS NguyenLieu (
        MaNL INTEGER PRIMARY KEY AUTOINCREMENT,
        TenNL TEXT NOT NULL,
        DonVi TEXT NOT NULL,
        SoLuong REAL DEFAULT 0,
        SoLuongToiThieu REAL DEFAULT 0,
        Gia REAL DEFAULT 0,
        MaNCC INTEGER,
        FOREIGN KEY (MaNCC) REFERENCES NhaCungCap(MaNCC)
    )`);

    // CT_NhapKho (Warehouse receipt details)
    db.run(`CREATE TABLE IF NOT EXISTS CT_NhapKho (
        MaCTNhap INTEGER PRIMARY KEY AUTOINCREMENT,
        MaNhapKho INTEGER NOT NULL,
        MaNL INTEGER NOT NULL,
        SoLuong REAL NOT NULL,
        GiaNhap REAL NOT NULL,
        FOREIGN KEY (MaNhapKho) REFERENCES NhapKho(MaNhapKho),
        FOREIGN KEY (MaNL) REFERENCES NguyenLieu(MaNL)
    )`);

    // Ban (Tables)
    db.run(`CREATE TABLE IF NOT EXISTS Ban (
        MaBan INTEGER PRIMARY KEY AUTOINCREMENT,
        TenBan TEXT NOT NULL,
        SoChoNgoi INTEGER DEFAULT 4,
        TrangThai TEXT DEFAULT 'trong',
        GhiChu TEXT
    )`);

    // KhachHang (Customers)
    db.run(`CREATE TABLE IF NOT EXISTS KhachHang (
        MaKH INTEGER PRIMARY KEY AUTOINCREMENT,
        TenKH TEXT NOT NULL,
        SoDT TEXT,
        DiemTichLuy INTEGER DEFAULT 0,
        Email TEXT
    )`);

    // DatBan (Reservations)
    db.run(`CREATE TABLE IF NOT EXISTS DatBan (
        MaDatBan INTEGER PRIMARY KEY AUTOINCREMENT,
        MaKH INTEGER,
        MaBan INTEGER NOT NULL,
        SoLuong INTEGER DEFAULT 1,
        ThoiGianDat DATETIME DEFAULT CURRENT_TIMESTAMP,
        TrangThai TEXT DEFAULT 'cho_xac_nhan',
        FOREIGN KEY (MaKH) REFERENCES KhachHang(MaKH),
        FOREIGN KEY (MaBan) REFERENCES Ban(MaBan)
    )`);

    // DonHang (Orders)
    db.run(`CREATE TABLE IF NOT EXISTS DonHang (
        MaDonHang INTEGER PRIMARY KEY AUTOINCREMENT,
        MaBan INTEGER NOT NULL,
        MaNV INTEGER,
        MaKH INTEGER,
        ThoiGianTao DATETIME DEFAULT CURRENT_TIMESTAMP,
        ThoiGianXong DATETIME,
        TrangThai TEXT DEFAULT 'dang_xu_ly',
        GhiChu TEXT,
        FOREIGN KEY (MaBan) REFERENCES Ban(MaBan),
        FOREIGN KEY (MaNV) REFERENCES NhanVien(MaNV),
        FOREIGN KEY (MaKH) REFERENCES KhachHang(MaKH)
    )`);

    // ChiTietDonHang (Order Details)
    db.run(`CREATE TABLE IF NOT EXISTS ChiTietDonHang (
        MaCTDH INTEGER PRIMARY KEY AUTOINCREMENT,
        MaDonHang INTEGER NOT NULL,
        MaMon INTEGER NOT NULL,
        SoLuong INTEGER NOT NULL DEFAULT 1,
        GiaBan REAL NOT NULL,
        GhiChu TEXT,
        FOREIGN KEY (MaDonHang) REFERENCES DonHang(MaDonHang),
        FOREIGN KEY (MaMon) REFERENCES MonAn(MaMon)
    )`);

    // HoaDon (Invoices / Payment)
    db.run(`CREATE TABLE IF NOT EXISTS HoaDon (
        MaHoaDon INTEGER PRIMARY KEY AUTOINCREMENT,
        MaDonHang INTEGER NOT NULL UNIQUE,
        MaKH INTEGER,
        MaNhanDon TEXT,
        ThoiGianThanhToan DATETIME DEFAULT CURRENT_TIMESTAMP,
        SoTienNhan REAL,
        TongCong REAL NOT NULL DEFAULT 0,
        GiamGia REAL DEFAULT 0,
        ThanhToan TEXT DEFAULT 'tien_mat',
        TrangThai TEXT DEFAULT 'cho_thanh_toan',
        FOREIGN KEY (MaDonHang) REFERENCES DonHang(MaDonHang),
        FOREIGN KEY (MaKH) REFERENCES KhachHang(MaKH)
    )`);

    // ========================
    // TRIGGERS
    // ========================

    // Trigger: khi DonHang hoàn thành -> cập nhật trạng thái bàn về 'trong'
    db.run(`CREATE TRIGGER IF NOT EXISTS trg_DonHang_HoanThanh
        AFTER UPDATE ON DonHang
        WHEN NEW.TrangThai = 'hoan_thanh'
        BEGIN
            UPDATE Ban SET TrangThai = 'trong' WHERE MaBan = NEW.MaBan;
        END
    `);

    // Trigger: khi tạo DonHang mới -> set bàn thành 'co_khach'
    db.run(`CREATE TRIGGER IF NOT EXISTS trg_DonHang_TaoMoi
        AFTER INSERT ON DonHang
        BEGIN
            UPDATE Ban SET TrangThai = 'co_khach' WHERE MaBan = NEW.MaBan;
        END
    `);

    // Trigger: khi thêm ChiTietNhapKho -> cộng SoLuong vào NguyenLieu
    db.run(`CREATE TRIGGER IF NOT EXISTS trg_CTNhapKho_ThemSoLuong
        AFTER INSERT ON CT_NhapKho
        BEGIN
            UPDATE NguyenLieu SET SoLuong = SoLuong + NEW.SoLuong
            WHERE MaNL = NEW.MaNL;
        END
    `);

    // Trigger: khi xóa CT_NhapKho -> trừ SoLuong
    db.run(`CREATE TRIGGER IF NOT EXISTS trg_CTNhapKho_XoaSoLuong
        AFTER DELETE ON CT_NhapKho
        BEGIN
            UPDATE NguyenLieu SET SoLuong = SoLuong - OLD.SoLuong
            WHERE MaNL = OLD.MaNL;
        END
    `);

    // Trigger: Tự động tạo HoaDon khi DonHang được tạo
    db.run(`CREATE TRIGGER IF NOT EXISTS trg_TaoHoaDon
        AFTER INSERT ON DonHang
        BEGIN
            INSERT INTO HoaDon (MaDonHang, MaKH, TongCong, TrangThai)
            VALUES (NEW.MaDonHang, NEW.MaKH, 0, 'cho_thanh_toan');
        END
    `);

    // Trigger: Cập nhật TongCong HoaDon khi có ChiTietDonHang mới
    db.run(`CREATE TRIGGER IF NOT EXISTS trg_CapNhatHoaDon_Them
        AFTER INSERT ON ChiTietDonHang
        BEGIN
            UPDATE HoaDon 
            SET TongCong = (
                SELECT COALESCE(SUM(SoLuong * GiaBan), 0)
                FROM ChiTietDonHang
                WHERE MaDonHang = NEW.MaDonHang
            )
            WHERE MaDonHang = NEW.MaDonHang;
        END
    `);

    // Trigger: Cập nhật TongCong khi xóa hoặc sửa ChiTietDonHang
    db.run(`CREATE TRIGGER IF NOT EXISTS trg_CapNhatHoaDon_Xoa
        AFTER DELETE ON ChiTietDonHang
        BEGIN
            UPDATE HoaDon 
            SET TongCong = (
                SELECT COALESCE(SUM(SoLuong * GiaBan), 0)
                FROM ChiTietDonHang
                WHERE MaDonHang = OLD.MaDonHang
            )
            WHERE MaDonHang = OLD.MaDonHang;
        END
    `);

    db.run(`CREATE TRIGGER IF NOT EXISTS trg_CapNhatHoaDon_Sua
        AFTER UPDATE ON ChiTietDonHang
        BEGIN
            UPDATE HoaDon 
            SET TongCong = (
                SELECT COALESCE(SUM(SoLuong * GiaBan), 0)
                FROM ChiTietDonHang
                WHERE MaDonHang = NEW.MaDonHang
            )
            WHERE MaDonHang = NEW.MaDonHang;
        END
    `);

    // ========================
    // SEED DATA
    // ========================
    seedData();
}

function seedData() {
    const bcrypt = require('bcryptjs');
    const hash = bcrypt.hashSync('12345678', 10);

    db.run(`INSERT INTO VaiTro (TenVaiTro) VALUES ('Admin'), ('Quản lý'), ('Nhân viên'), ('Bếp trưởng'), ('Thu ngân')`);

    db.run(`INSERT INTO TaiKhoan (TenDangNhap, MatKhau, HoTen, MaVaiTro, Email, DienThoai, TrangThai) VALUES
        ('admin', '${hash}', 'Nguyễn Văn An', 1, 'admin@restaurant.com', '0901000001', 'Active'),
        ('nhanvien1', '${hash}', 'Trần Thị Bình', 3, 'binh@restaurant.com', '0901000002', 'Active'),
        ('beptrung', '${hash}', 'Phạm Văn Cường', 4, 'cuong@restaurant.com', '0901000003', 'Active'),
        ('nhanvien2', '${hash}', 'Lê Thị Dung', 3, 'dung@restaurant.com', '0901000004', 'Active'),
        ('nhanvien3', '${hash}', 'Hoàng Văn Em', 3, 'em@restaurant.com', '0901000005', 'Active')
    `);

    db.run(`INSERT INTO NhanVien (MaTaiKhoan, HoTen, DienThoai, Email, Luong, MaVaiTro, TrangThai) VALUES
        (1, 'Nguyễn Văn An', '0901000001', 'admin@restaurant.com', 12000000, 1, 'Active'),
        (2, 'Trần Thị Bình', '0901000002', 'binh@restaurant.com', 7500000, 3, 'Active'),
        (3, 'Phạm Văn Cường', '0901000003', 'cuong@restaurant.com', 12000000, 4, 'Active'),
        (4, 'Lê Thị Dung', '0901000004', 'dung@restaurant.com', 7000000, 3, 'Nghi'),
        (5, 'Hoàng Văn Em', '0901000005', 'em@restaurant.com', 7500000, 3, 'Active')
    `);

    db.run(`INSERT INTO NhaCungCap (TenNCC, DienThoai, DiaChi) VALUES
        ('Công ty A', '0281000001', 'HCM'),
        ('Công ty B', '0281000002', 'HCM'),
        ('Công ty C', '0281000003', 'Hà Nội'),
        ('Công ty D', '0281000004', 'Đà Nẵng')
    `);

    db.run(`INSERT INTO NguyenLieu (TenNL, DonVi, SoLuong, SoLuongToiThieu, Gia, MaNCC) VALUES
        ('Thịt bò', 'kg', 25, 10, 250000, 1),
        ('Rau cải', 'kg', 8, 15, 20000, 2),
        ('Gạo', 'kg', 150, 50, 18000, 3),
        ('Dầu ăn', 'lít', 12, 20, 45000, 1),
        ('Đường', 'kg', 30, 10, 22000, 4),
        ('Muối', 'kg', 20, 5, 8000, 3),
        ('Hành lá', 'kg', 5, 3, 25000, 2),
        ('Tôm', 'kg', 15, 8, 180000, 1)
    `);

    db.run(`INSERT INTO DanhMuc (TenDanhMuc, MoTa) VALUES
        ('Món chính', 'Các món ăn chính'),
        ('Khai vị', 'Món khai vị'),
        ('Đồ uống', 'Thức uống các loại'),
        ('Tráng miệng', 'Món tráng miệng')
    `);

    db.run(`INSERT INTO MonAn (TenMon, MaDanhMuc, GiaBan, MoTa, HinhAnh, TrangThai) VALUES
        ('Phở bò', 1, 65000, 'Phở bò truyền thống', 'img-pho', 'available'),
        ('Cơm sườn', 1, 55000, 'Cơm sườn nướng', 'img-com', 'available'),
        ('Bún bò', 1, 60000, 'Bún bò Huế đặc biệt', 'img-bun', 'available'),
        ('Gỏi cuốn', 2, 45000, 'Gỏi cuốn tôm thịt', 'img-goi', 'available'),
        ('Chả giò', 2, 50000, 'Chả giò giòn rụm', 'img-nem', 'available'),
        ('Trà đào', 3, 35000, 'Trà đào cam sả', 'img-tra', 'available'),
        ('Cà phê sữa', 3, 30000, 'Cà phê phin truyền thống', 'img-tra', 'available'),
        ('Nước ép cam', 3, 40000, 'Nước ép cam tươi', 'img-tra', 'available'),
        ('Bánh flan', 4, 25000, 'Bánh flan mềm mịn', 'img-com', 'available'),
        ('Chè thái', 4, 35000, 'Chè thái đặc biệt', 'img-com', 'available')
    `);

    db.run(`INSERT INTO Ban (TenBan, SoChoNgoi, TrangThai) VALUES
        ('Bàn 01', 4, 'co_khach'),
        ('Bàn 02', 4, 'trong'),
        ('Bàn 03', 6, 'co_khach'),
        ('Bàn 04', 2, 'trong'),
        ('Bàn 05', 8, 'dat_truoc'),
        ('Bàn 06', 4, 'trong'),
        ('Bàn 07', 4, 'co_khach'),
        ('Bàn 08', 6, 'trong'),
        ('Bàn 09', 4, 'trong'),
        ('Bàn 10', 2, 'trong')
    `);

    db.run(`INSERT INTO KhachHang (TenKH, SoDT, DiemTichLuy, Email) VALUES
        ('Nguyễn Thị Lan', '0911000001', 150, 'lan@gmail.com'),
        ('Trần Văn Bảo', '0911000002', 80, null),
        ('Lê Thị Cúc', '0911000003', 200, 'cuc@gmail.com')
    `);

    db.run(`INSERT INTO CaLam (TenCa, GioBatDau, GioKetThuc, NgayLam) VALUES
        ('Ca sáng', '06:00', '14:00', date('now')),
        ('Ca chiều', '14:00', '22:00', date('now')),
        ('Ca tối', '22:00', '06:00', date('now'))
    `);

    db.run(`INSERT INTO PhanCong (MaNV, MaCaLam) VALUES
        (1, 1), (2, 1), (3, 2), (4, 2), (5, 2), (1, 3)
    `);

    // Tạo một số đơn hàng mẫu (không dùng trigger để tránh loop)
    db.run(`INSERT INTO DonHang (MaBan, MaNV, TrangThai, ThoiGianTao) VALUES
        (1, 1, 'dang_xu_ly', datetime('now', '-2 hours')),
        (3, 2, 'hoan_thanh', datetime('now', '-3 hours')),
        (7, 1, 'dang_xu_ly', datetime('now', '-1 hour'))
    `);

    db.run(`INSERT INTO ChiTietDonHang (MaDonHang, MaMon, SoLuong, GiaBan) VALUES
        (1, 1, 2, 65000), (1, 6, 2, 35000),
        (2, 2, 1, 55000), (2, 4, 2, 45000), (2, 7, 2, 30000),
        (3, 3, 1, 60000), (3, 5, 1, 50000)
    `);

    // Trigger đã tự tạo HoaDon khi insert DonHang
    // Cập nhật trạng thái đơn đã hoàn thành
    db.run(`UPDATE DonHang SET TrangThai='hoan_thanh', ThoiGianXong=datetime('now') WHERE MaDonHang=2`);
    db.run(`UPDATE HoaDon SET TrangThai='da_thanh_toan', ThanhToan='chuyen_khoan', ThoiGianThanhToan=datetime('now') WHERE MaDonHang=2`);
    db.run(`UPDATE Ban SET TrangThai='trong' WHERE MaBan=3`);
}

module.exports = { getDb, saveDb };
