const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const { getDb, saveDb } = require('./db');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'fnb_system_secret_2026';

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// ---- MIDDLEWARE XÁC THỰC JWT ----
function authMiddleware(req, res, next) {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Không có token' });
    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch {
        res.status(401).json({ error: 'Token không hợp lệ' });
    }
}

// Helper: run query returning rows
function query(db, sql, params = []) {
    try {
        const stmt = db.prepare(sql);
        const rows = stmt.getAsObject ? null : null;
        // sql.js approach
        const result = db.exec(sql.replace(/\?/g, () => {
            const val = params.shift();
            if (val === null || val === undefined) return 'NULL';
            if (typeof val === 'number') return val;
            return `'${String(val).replace(/'/g, "''")}'`;
        }));
        if (!result.length) return [];
        const cols = result[0].columns;
        return result[0].values.map(row => {
            const obj = {};
            cols.forEach((c, i) => obj[c] = row[i]);
            return obj;
        });
    } catch (e) {
        console.error('Query error:', e.message, sql);
        return [];
    }
}

function run(db, sql, params = []) {
    let s = sql;
    const p = [...params];
    s = s.replace(/\?/g, () => {
        const val = p.shift();
        if (val === null || val === undefined) return 'NULL';
        if (typeof val === 'number') return val;
        return `'${String(val).replace(/'/g, "''")}'`;
    });
    db.run(s);
    const idResult = db.exec('SELECT last_insert_rowid() as id');
    const changes = db.exec('SELECT changes() as c');
    return {
        lastID: idResult[0]?.values[0][0],
        changes: changes[0]?.values[0][0]
    };
}

// ================================================================
// AUTH ROUTES
// ================================================================
app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body;
    const db = await getDb();
    const rows = query(db, `SELECT TK.*, VT.TenVaiTro FROM TaiKhoan TK
        LEFT JOIN VaiTro VT ON TK.MaVaiTro = VT.MaVaiTro
        WHERE TK.TenDangNhap = '${username}'`);
    if (!rows.length) return res.status(401).json({ error: 'Tài khoản không tồn tại' });
    const user = rows[0];
    const valid = bcrypt.compareSync(password, user.MatKhau);
    if (!valid) return res.status(401).json({ error: 'Mật khẩu không đúng' });
    const token = jwt.sign({ id: user.MaTaiKhoan, username, role: user.TenVaiTro }, JWT_SECRET, { expiresIn: '8h' });
    res.json({ token, user: { id: user.MaTaiKhoan, username, hoTen: user.HoTen, role: user.TenVaiTro } });
});

app.post('/api/auth/register', async (req, res) => {
    const { username, password, email, phone } = req.body;
    const db = await getDb();
    const hash = bcrypt.hashSync(password, 10);
    try {
        const r = run(db, `INSERT INTO TaiKhoan (TenDangNhap, MatKhau, HoTen, MaVaiTro, Email, DienThoai) VALUES (?, ?, ?, 3, ?, ?)`,
            [username, hash, username, email, phone]);
        saveDb();
        res.json({ success: true, id: r.lastID });
    } catch (e) {
        res.status(400).json({ error: 'Tên đăng nhập đã tồn tại' });
    }
});

// ================================================================
// DASHBOARD
// ================================================================
app.get('/api/dashboard', authMiddleware, async (req, res) => {
    const db = await getDb();
    const tongDoanhThu = query(db, `SELECT COALESCE(SUM(TongCong),0) as total FROM HoaDon WHERE TrangThai='da_thanh_toan'`)[0]?.total || 0;
    const tongDonHang = query(db, `SELECT COUNT(*) as cnt FROM DonHang WHERE date(ThoiGianTao)=date('now')`)[0]?.cnt || 0;
    const banDangDung = query(db, `SELECT COUNT(*) as cnt FROM Ban WHERE TrangThai='co_khach'`)[0]?.cnt || 0;
    const tongBan = query(db, `SELECT COUNT(*) as cnt FROM Ban`)[0]?.cnt || 0;
    const nlSapHet = query(db, `SELECT COUNT(*) as cnt FROM NguyenLieu WHERE SoLuong < SoLuongToiThieu`)[0]?.cnt || 0;
    const donHangGanDay = query(db, `SELECT DH.MaDonHang, B.TenBan, DH.TrangThai, DH.ThoiGianTao,
        COALESCE(HD.TongCong,0) as TongTien
        FROM DonHang DH
        LEFT JOIN Ban B ON DH.MaBan = B.MaBan
        LEFT JOIN HoaDon HD ON DH.MaDonHang = HD.MaDonHang
        ORDER BY DH.ThoiGianTao DESC LIMIT 5`);
    const doanhThuTheoNgay = query(db, `SELECT date(ThoiGianThanhToan) as ngay, SUM(TongCong) as tong
        FROM HoaDon WHERE TrangThai='da_thanh_toan'
        GROUP BY date(ThoiGianThanhToan) ORDER BY ngay DESC LIMIT 7`);
    res.json({ tongDoanhThu, tongDonHang, banDangDung, tongBan, nlSapHet, donHangGanDay, doanhThuTheoNgay });
});

// ================================================================
// BÀN (TABLES)
// ================================================================
app.get('/api/ban', authMiddleware, async (req, res) => {
    const db = await getDb();
    const rows = query(db, `SELECT B.*, 
        (SELECT COUNT(*) FROM DonHang DH WHERE DH.MaBan=B.MaBan AND DH.TrangThai='dang_xu_ly') as sodonhang
        FROM Ban B ORDER BY B.MaBan`);
    res.json(rows);
});

app.post('/api/ban', authMiddleware, async (req, res) => {
    const { tenBan, soChoNgoi } = req.body;
    const db = await getDb();
    const r = run(db, `INSERT INTO Ban (TenBan, SoChoNgoi, TrangThai) VALUES (?, ?, 'trong')`, [tenBan, soChoNgoi || 4]);
    saveDb();
    res.json({ success: true, id: r.lastID });
});

app.put('/api/ban/:id', authMiddleware, async (req, res) => {
    const { tenBan, soChoNgoi, trangThai } = req.body;
    const db = await getDb();
    run(db, `UPDATE Ban SET TenBan=?, SoChoNgoi=?, TrangThai=? WHERE MaBan=?`,
        [tenBan, soChoNgoi, trangThai, req.params.id]);
    saveDb();
    res.json({ success: true });
});

app.delete('/api/ban/:id', authMiddleware, async (req, res) => {
    const db = await getDb();
    run(db, `DELETE FROM Ban WHERE MaBan=?`, [req.params.id]);
    saveDb();
    res.json({ success: true });
});

// ================================================================
// MÓN ĂN & DANH MỤC
// ================================================================
app.get('/api/danhmuc', authMiddleware, async (req, res) => {
    const db = await getDb();
    res.json(query(db, `SELECT * FROM DanhMuc ORDER BY MaDanhMuc`));
});

app.get('/api/monan', authMiddleware, async (req, res) => {
    const db = await getDb();
    const rows = query(db, `SELECT MA.*, DM.TenDanhMuc FROM MonAn MA
        LEFT JOIN DanhMuc DM ON MA.MaDanhMuc = DM.MaDanhMuc ORDER BY MA.MaDanhMuc`);
    res.json(rows);
});

app.post('/api/monan', authMiddleware, async (req, res) => {
    const { tenMon, maDanhMuc, giaBan, moTa, hinhAnh } = req.body;
    const db = await getDb();
    const r = run(db, `INSERT INTO MonAn (TenMon, MaDanhMuc, GiaBan, MoTa, HinhAnh, TrangThai) VALUES (?, ?, ?, ?, ?, 'available')`,
        [tenMon, maDanhMuc, giaBan, moTa, hinhAnh || 'img-com']);
    saveDb();
    res.json({ success: true, id: r.lastID });
});

app.put('/api/monan/:id', authMiddleware, async (req, res) => {
    const { tenMon, maDanhMuc, giaBan, moTa, trangThai } = req.body;
    const db = await getDb();
    run(db, `UPDATE MonAn SET TenMon=?, MaDanhMuc=?, GiaBan=?, MoTa=?, TrangThai=? WHERE MaMon=?`,
        [tenMon, maDanhMuc, giaBan, moTa, trangThai, req.params.id]);
    saveDb();
    res.json({ success: true });
});

app.delete('/api/monan/:id', authMiddleware, async (req, res) => {
    const db = await getDb();
    run(db, `UPDATE MonAn SET TrangThai='unavailable' WHERE MaMon=?`, [req.params.id]);
    saveDb();
    res.json({ success: true });
});

// ================================================================
// ĐƠN HÀNG (ORDERS)
// ================================================================
app.get('/api/donhang', authMiddleware, async (req, res) => {
    const db = await getDb();
    const rows = query(db, `SELECT DH.*, B.TenBan, NV.HoTen as TenNV,
        COALESCE(HD.TongCong,0) as TongTien, HD.TrangThai as TrangThaiHD, HD.MaHoaDon
        FROM DonHang DH
        LEFT JOIN Ban B ON DH.MaBan = B.MaBan
        LEFT JOIN NhanVien NV ON DH.MaNV = NV.MaNV
        LEFT JOIN HoaDon HD ON DH.MaDonHang = HD.MaDonHang
        ORDER BY DH.ThoiGianTao DESC`);
    res.json(rows);
});

app.get('/api/donhang/:id', authMiddleware, async (req, res) => {
    const db = await getDb();
    const dh = query(db, `SELECT DH.*, B.TenBan, NV.HoTen as TenNV,
        HD.TongCong, HD.TrangThai as TrangThaiHD, HD.ThanhToan, HD.MaHoaDon
        FROM DonHang DH
        LEFT JOIN Ban B ON DH.MaBan=B.MaBan
        LEFT JOIN NhanVien NV ON DH.MaNV=NV.MaNV
        LEFT JOIN HoaDon HD ON DH.MaDonHang=HD.MaDonHang
        WHERE DH.MaDonHang=${req.params.id}`)[0];
    const chitiet = query(db, `SELECT CTDH.*, MA.TenMon, MA.HinhAnh FROM ChiTietDonHang CTDH
        LEFT JOIN MonAn MA ON CTDH.MaMon=MA.MaMon
        WHERE CTDH.MaDonHang=${req.params.id}`);
    res.json({ ...dh, chiTiet: chitiet });
});

app.post('/api/donhang', authMiddleware, async (req, res) => {
    const { maBan, maNV, maKH, ghiChu } = req.body;
    const db = await getDb();
    // Kiểm tra bàn còn trống không
    const ban = query(db, `SELECT * FROM Ban WHERE MaBan=${maBan}`)[0];
    if (!ban) return res.status(404).json({ error: 'Bàn không tồn tại' });
    const r = run(db, `INSERT INTO DonHang (MaBan, MaNV, MaKH, GhiChu, TrangThai) VALUES (?, ?, ?, ?, 'dang_xu_ly')`,
        [maBan, maNV || req.user.id, maKH || null, ghiChu || null]);
    // Trigger sẽ tự cập nhật trạng thái bàn và tạo HoaDon
    saveDb();
    res.json({ success: true, id: r.lastID });
});

app.post('/api/donhang/:id/them-mon', authMiddleware, async (req, res) => {
    const { maMon, soLuong, ghiChu } = req.body;
    const db = await getDb();
    const mon = query(db, `SELECT * FROM MonAn WHERE MaMon=${maMon}`)[0];
    if (!mon) return res.status(404).json({ error: 'Món không tồn tại' });
    // Kiểm tra nếu đã có trong đơn thì cộng thêm
    const existing = query(db, `SELECT * FROM ChiTietDonHang WHERE MaDonHang=${req.params.id} AND MaMon=${maMon}`)[0];
    if (existing) {
        run(db, `UPDATE ChiTietDonHang SET SoLuong=SoLuong+${soLuong || 1} WHERE MaCTDH=${existing.MaCTDH}`);
    } else {
        run(db, `INSERT INTO ChiTietDonHang (MaDonHang, MaMon, SoLuong, GiaBan, GhiChu) VALUES (?, ?, ?, ?, ?)`,
            [req.params.id, maMon, soLuong || 1, mon.GiaBan, ghiChu || null]);
    }
    saveDb();
    res.json({ success: true });
});

app.delete('/api/donhang/:id/mon/:ctId', authMiddleware, async (req, res) => {
    const db = await getDb();
    run(db, `DELETE FROM ChiTietDonHang WHERE MaCTDH=${req.params.ctId}`);
    saveDb();
    res.json({ success: true });
});

app.put('/api/donhang/:id/trang-thai', authMiddleware, async (req, res) => {
    const { trangThai } = req.body;
    const db = await getDb();
    if (trangThai === 'hoan_thanh') {
        run(db, `UPDATE DonHang SET TrangThai='hoan_thanh', ThoiGianXong=datetime('now') WHERE MaDonHang=${req.params.id}`);
    } else {
        run(db, `UPDATE DonHang SET TrangThai='${trangThai}' WHERE MaDonHang=${req.params.id}`);
    }
    saveDb();
    res.json({ success: true });
});

// ================================================================
// THANH TOÁN (INVOICES)
// ================================================================
app.get('/api/hoadon', authMiddleware, async (req, res) => {
    const db = await getDb();
    const rows = query(db, `SELECT HD.*, B.TenBan, DH.ThoiGianTao, DH.TrangThai as TrangThaiDH
        FROM HoaDon HD
        LEFT JOIN DonHang DH ON HD.MaDonHang=DH.MaDonHang
        LEFT JOIN Ban B ON DH.MaBan=B.MaBan
        ORDER BY HD.ThoiGianThanhToan DESC`);
    res.json(rows);
});

app.post('/api/hoadon/:id/thanh-toan', authMiddleware, async (req, res) => {
    const { phuongThuc, soTienNhan, giamGia } = req.body;
    const db = await getDb();
    const hd = query(db, `SELECT * FROM HoaDon WHERE MaHoaDon=${req.params.id}`)[0];
    if (!hd) return res.status(404).json({ error: 'Không tìm thấy hóa đơn' });
    const tongCuoi = hd.TongCong - (giamGia || 0);
    run(db, `UPDATE HoaDon SET ThanhToan='${phuongThuc}', SoTienNhan=${soTienNhan || tongCuoi},
        GiamGia=${giamGia || 0}, TrangThai='da_thanh_toan', ThoiGianThanhToan=datetime('now')
        WHERE MaHoaDon=${req.params.id}`);
    // Cập nhật đơn hàng sang hoàn thành
    const dh = query(db, `SELECT MaDonHang FROM HoaDon WHERE MaHoaDon=${req.params.id}`)[0];
    run(db, `UPDATE DonHang SET TrangThai='hoan_thanh', ThoiGianXong=datetime('now') WHERE MaDonHang=${dh.MaDonHang}`);
    saveDb();
    res.json({ success: true, tienThua: (soTienNhan || tongCuoi) - tongCuoi });
});

// ================================================================
// KHO NGUYÊN LIỆU
// ================================================================
app.get('/api/nguyenlieu', authMiddleware, async (req, res) => {
    const db = await getDb();
    const rows = query(db, `SELECT NL.*, NCC.TenNCC FROM NguyenLieu NL
        LEFT JOIN NhaCungCap NCC ON NL.MaNCC=NCC.MaNCC ORDER BY NL.MaNL`);
    res.json(rows);
});

app.post('/api/nguyenlieu', authMiddleware, async (req, res) => {
    const { tenNL, donVi, soLuong, soLuongToiThieu, gia, maNCC } = req.body;
    const db = await getDb();
    const r = run(db, `INSERT INTO NguyenLieu (TenNL, DonVi, SoLuong, SoLuongToiThieu, Gia, MaNCC) VALUES (?, ?, ?, ?, ?, ?)`,
        [tenNL, donVi, soLuong || 0, soLuongToiThieu || 0, gia || 0, maNCC]);
    saveDb();
    res.json({ success: true, id: r.lastID });
});

app.put('/api/nguyenlieu/:id', authMiddleware, async (req, res) => {
    const { tenNL, donVi, soLuong, soLuongToiThieu, gia, maNCC } = req.body;
    const db = await getDb();
    run(db, `UPDATE NguyenLieu SET TenNL=?, DonVi=?, SoLuong=?, SoLuongToiThieu=?, Gia=?, MaNCC=? WHERE MaNL=?`,
        [tenNL, donVi, soLuong, soLuongToiThieu, gia, maNCC, req.params.id]);
    saveDb();
    res.json({ success: true });
});

app.delete('/api/nguyenlieu/:id', authMiddleware, async (req, res) => {
    const db = await getDb();
    run(db, `DELETE FROM NguyenLieu WHERE MaNL=${req.params.id}`);
    saveDb();
    res.json({ success: true });
});

app.get('/api/nhacungcap', authMiddleware, async (req, res) => {
    const db = await getDb();
    res.json(query(db, `SELECT * FROM NhaCungCap ORDER BY MaNCC`));
});

// ================================================================
// NHÂN VIÊN
// ================================================================
app.get('/api/nhanvien', authMiddleware, async (req, res) => {
    const db = await getDb();
    const rows = query(db, `SELECT NV.*, VT.TenVaiTro FROM NhanVien NV
        LEFT JOIN VaiTro VT ON NV.MaVaiTro=VT.MaVaiTro ORDER BY NV.MaNV`);
    res.json(rows);
});

app.post('/api/nhanvien', authMiddleware, async (req, res) => {
    const { hoTen, dienThoai, email, luong, maVaiTro } = req.body;
    const db = await getDb();
    const r = run(db, `INSERT INTO NhanVien (HoTen, DienThoai, Email, Luong, MaVaiTro, TrangThai) VALUES (?, ?, ?, ?, ?, 'Active')`,
        [hoTen, dienThoai, email, luong || 0, maVaiTro || 3]);
    saveDb();
    res.json({ success: true, id: r.lastID });
});

app.put('/api/nhanvien/:id', authMiddleware, async (req, res) => {
    const { hoTen, dienThoai, email, luong, maVaiTro, trangThai } = req.body;
    const db = await getDb();
    run(db, `UPDATE NhanVien SET HoTen=?, DienThoai=?, Email=?, Luong=?, MaVaiTro=?, TrangThai=? WHERE MaNV=?`,
        [hoTen, dienThoai, email, luong, maVaiTro, trangThai, req.params.id]);
    saveDb();
    res.json({ success: true });
});

app.delete('/api/nhanvien/:id', authMiddleware, async (req, res) => {
    const db = await getDb();
    run(db, `UPDATE NhanVien SET TrangThai='Nghi' WHERE MaNV=${req.params.id}`);
    saveDb();
    res.json({ success: true });
});

// ================================================================
// CA LÀM
// ================================================================
app.get('/api/calam', authMiddleware, async (req, res) => {
    const db = await getDb();
    const caLam = query(db, `SELECT * FROM CaLam ORDER BY NgayLam DESC, MaCaLam`);
    for (const ca of caLam) {
        ca.nhanVien = query(db, `SELECT NV.MaNV, NV.HoTen, PC.MaPhanCong FROM PhanCong PC
            JOIN NhanVien NV ON PC.MaNV=NV.MaNV WHERE PC.MaCaLam=${ca.MaCaLam}`);
    }
    res.json(caLam);
});

app.post('/api/calam', authMiddleware, async (req, res) => {
    const { tenCa, gioBatDau, gioKetThuc, ngayLam, danhSachNV } = req.body;
    const db = await getDb();
    const r = run(db, `INSERT INTO CaLam (TenCa, GioBatDau, GioKetThuc, NgayLam) VALUES (?, ?, ?, ?)`,
        [tenCa, gioBatDau, gioKetThuc, ngayLam]);
    const caId = r.lastID;
    if (danhSachNV && danhSachNV.length > 0) {
        for (const nvId of danhSachNV) {
            run(db, `INSERT INTO PhanCong (MaNV, MaCaLam) VALUES (${nvId}, ${caId})`);
        }
    }
    saveDb();
    res.json({ success: true, id: caId });
});

app.delete('/api/calam/:id', authMiddleware, async (req, res) => {
    const db = await getDb();
    run(db, `DELETE FROM PhanCong WHERE MaCaLam=${req.params.id}`);
    run(db, `DELETE FROM CaLam WHERE MaCaLam=${req.params.id}`);
    saveDb();
    res.json({ success: true });
});

// ================================================================
// BÁO CÁO THỐNG KÊ
// ================================================================
app.get('/api/baocao', authMiddleware, async (req, res) => {
    const { tu, den } = req.query;
    const db = await getDb();
    const filterTu = tu || "date('now', '-30 days')";
    const filterDen = den || "date('now')";

    const tongDT = query(db, `SELECT COALESCE(SUM(TongCong),0) as total FROM HoaDon
        WHERE TrangThai='da_thanh_toan' AND date(ThoiGianThanhToan) BETWEEN '${tu || '2020-01-01'}' AND '${den || '2099-12-31'}'`)[0]?.total;
    const tongDon = query(db, `SELECT COUNT(*) as cnt FROM DonHang
        WHERE date(ThoiGianTao) BETWEEN '${tu || '2020-01-01'}' AND '${den || '2099-12-31'}'`)[0]?.cnt;
    const hoanThanh = query(db, `SELECT COUNT(*) as cnt FROM DonHang WHERE TrangThai='hoan_thanh'
        AND date(ThoiGianTao) BETWEEN '${tu || '2020-01-01'}' AND '${den || '2099-12-31'}'`)[0]?.cnt;
    const monBanChay = query(db, `SELECT MA.TenMon, SUM(CTDH.SoLuong) as SoLuong
        FROM ChiTietDonHang CTDH JOIN MonAn MA ON CTDH.MaMon=MA.MaMon
        JOIN DonHang DH ON CTDH.MaDonHang=DH.MaDonHang
        WHERE date(DH.ThoiGianTao) BETWEEN '${tu || '2020-01-01'}' AND '${den || '2099-12-31'}'
        GROUP BY MA.MaMon ORDER BY SoLuong DESC LIMIT 5`);
    const danhSachHD = query(db, `SELECT HD.MaHoaDon, B.TenBan, DH.ThoiGianTao, 
        (SELECT COUNT(*) FROM ChiTietDonHang WHERE MaDonHang=DH.MaDonHang) as SoMon,
        HD.TongCong, HD.ThanhToan, DH.TrangThai
        FROM HoaDon HD JOIN DonHang DH ON HD.MaDonHang=DH.MaDonHang
        JOIN Ban B ON DH.MaBan=B.MaBan
        WHERE date(DH.ThoiGianTao) BETWEEN '${tu || '2020-01-01'}' AND '${den || '2099-12-31'}'
        ORDER BY DH.ThoiGianTao DESC`);
    res.json({ tongDoanhThu: tongDT, tongDonHang: tongDon, hoanThanh, monBanChay, danhSachHD });
});

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, async () => {
    await getDb(); // init db
    console.log(`🍜 F&B System running at http://localhost:${PORT}`);
});
