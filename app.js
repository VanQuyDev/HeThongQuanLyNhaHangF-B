// ================================================================
// F&B SYSTEM - app.js - Kết nối backend đầy đủ
// ================================================================

const API = 'http://localhost:3000/api';
let TOKEN = localStorage.getItem('fnb_token');
let currentUser = JSON.parse(localStorage.getItem('fnb_user') || 'null');
let cartItems = []; // Giỏ món cho tab gọi món
let selectedBanForOrder = null;
let currentDonHangId = null;

// ---- HELPER HTTP ----
async function apiGet(endpoint) {
    const res = await fetch(API + endpoint, { headers: { 'Authorization': 'Bearer ' + TOKEN } });
    if (res.status === 401) { doLogout(); return null; }
    return res.json();
}

async function apiPost(endpoint, data) {
    const res = await fetch(API + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + TOKEN },
        body: JSON.stringify(data)
    });
    return res.json();
}

async function apiPut(endpoint, data) {
    const res = await fetch(API + endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + TOKEN },
        body: JSON.stringify(data)
    });
    return res.json();
}

async function apiDelete(endpoint) {
    const res = await fetch(API + endpoint, {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer ' + TOKEN }
    });
    return res.json();
}

function toast(msg, type = 'success') {
    const t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 3000);
}

function formatVND(n) {
    return new Intl.NumberFormat('vi-VN').format(n || 0) + 'đ';
}

function formatDate(str) {
    if (!str) return '-';
    return new Date(str).toLocaleString('vi-VN');
}

// ================================================================
// KHỞI TẠO
// ================================================================
document.addEventListener('DOMContentLoaded', () => {
    const authContainer = document.getElementById('auth-container');
    const mainApp = document.getElementById('main-app');

    // Nếu đã đăng nhập thì show app luôn
    if (TOKEN && currentUser) {
        showMainApp();
    } else {
        authContainer.classList.remove('hidden');
        mainApp.style.display = 'none';
    }

    // ---- AUTH FLOWS ----
    const loginCard = document.getElementById('login-card');
    const registerCard = document.getElementById('register-card');
    document.getElementById('go-to-register').addEventListener('click', (e) => {
        e.preventDefault();
        loginCard.classList.add('hidden');
        registerCard.classList.remove('hidden');
    });
    document.getElementById('go-to-login').addEventListener('click', (e) => {
        e.preventDefault();
        registerCard.classList.add('hidden');
        loginCard.classList.remove('hidden');
    });

    // LOGIN
    document.getElementById('login-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const inputs = e.target.querySelectorAll('input');
        const username = inputs[0].value;
        const password = inputs[1].value;
        const btn = e.target.querySelector('button[type=submit]');
        btn.textContent = 'Đang đăng nhập...';
        btn.disabled = true;
        try {
            const data = await fetch(API + '/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            }).then(r => r.json());
            if (data.token) {
                TOKEN = data.token;
                currentUser = data.user;
                localStorage.setItem('fnb_token', TOKEN);
                localStorage.setItem('fnb_user', JSON.stringify(currentUser));
                authContainer.classList.add('hidden');
                showMainApp();
            } else {
                toast(data.error || 'Đăng nhập thất bại', 'error');
            }
        } catch {
            toast('Không kết nối được server', 'error');
        }
        btn.textContent = 'Đăng nhập →';
        btn.disabled = false;
    });

    // REGISTER
    document.getElementById('register-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const inputs = e.target.querySelectorAll('input');
        const [username, email, phone, password, confirm] = [...inputs].map(i => i.value);
        if (password !== confirm) { toast('Mật khẩu xác nhận không khớp', 'error'); return; }
        const data = await fetch(API + '/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, phone, password })
        }).then(r => r.json());
        if (data.success) {
            toast('Đăng ký thành công! Mời đăng nhập.');
            registerCard.classList.add('hidden');
            loginCard.classList.remove('hidden');
        } else {
            toast(data.error || 'Đăng ký thất bại', 'error');
        }
    });

    // LOGOUT
    document.getElementById('btn-logout').addEventListener('click', doLogout);

    // SIDEBAR NAV
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            item.classList.add('active');
            document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
            const tab = document.getElementById('tab-' + item.getAttribute('data-tab'));
            if (tab) {
                tab.classList.add('active');
                loadTab(item.getAttribute('data-tab'));
            }
        });
    });

    // PAYMENT METHOD SELECTION
    document.querySelectorAll('.method-card').forEach(card => {
        card.addEventListener('click', () => {
            document.querySelectorAll('.method-card').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
        });
    });
});

function doLogout() {
    TOKEN = null; currentUser = null;
    localStorage.removeItem('fnb_token');
    localStorage.removeItem('fnb_user');
    document.getElementById('main-app').style.display = 'none';
    document.getElementById('auth-container').classList.remove('hidden');
    document.getElementById('register-card').classList.add('hidden');
    document.getElementById('login-card').classList.remove('hidden');
}

function showMainApp() {
    document.getElementById('auth-container').classList.add('hidden');
    document.getElementById('main-app').style.display = 'flex';
    // Cập nhật user info sidebar
    if (currentUser) {
        const avatarEl = document.querySelector('.sidebar-footer .avatar');
        const nameEl = document.querySelector('.sidebar-footer h4');
        const roleEl = document.querySelector('.sidebar-footer small');
        if (avatarEl) avatarEl.textContent = currentUser.hoTen?.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase() || 'AD';
        if (nameEl) nameEl.textContent = currentUser.hoTen || currentUser.username;
        if (roleEl) roleEl.textContent = currentUser.role || 'Nhân viên';
    }
    loadTab('dashboard');
}

// ================================================================
// LOAD TAB
// ================================================================
function loadTab(tab) {
    switch(tab) {
        case 'dashboard': loadDashboard(); break;
        case 'quan-ly-ban': loadBan(); break;
        case 'quan-ly-thuc-don': loadThucDon(); break;
        case 'goi-mon': loadGoiMon(); break;
        case 'thanh-toan': loadThanhToan(); break;
        case 'kho-nguyen-lieu': loadKho(); break;
        case 'bao-cao': loadBaoCao(); break;
        case 'nhan-vien': loadNhanVien(); break;
        case 'ca-lam': loadCaLam(); break;
    }
}

// ================================================================
// DASHBOARD
// ================================================================
async function loadDashboard() {
    const data = await apiGet('/dashboard');
    if (!data) return;

    // Metrics
    document.querySelector('#tab-dashboard .metrics-grid').innerHTML = `
        <div class="metric-card">
            <div class="card-icon icon-blue"><i class="fa-solid fa-dollar-sign"></i></div>
            <div class="card-info"><small>Tổng doanh thu hôm nay</small><h2>${formatVND(data.tongDoanhThu)}</h2></div>
        </div>
        <div class="metric-card">
            <div class="card-icon icon-orange"><i class="fa-solid fa-receipt"></i></div>
            <div class="card-info"><small>Đơn hàng hôm nay</small><h2>${data.tongDonHang}</h2></div>
        </div>
        <div class="metric-card">
            <div class="card-icon icon-green"><i class="fa-solid fa-chair"></i></div>
            <div class="card-info"><small>Bàn đang có khách</small><h2>${data.banDangDung}/${data.tongBan}</h2></div>
        </div>
        <div class="metric-card">
            <div class="card-icon icon-pink"><i class="fa-solid fa-triangle-exclamation"></i></div>
            <div class="card-info"><small>Nguyên liệu sắp hết</small><h2>${data.nlSapHet} loại</h2></div>
        </div>
    `;

    // Đơn hàng gần đây
    const tableBox = document.querySelector('#tab-dashboard .table-box');
    if (tableBox) {
        tableBox.innerHTML = `<h3><i class="fa-solid fa-clock-rotate-left"></i> Đơn hàng gần đây</h3>
        <table class="custom-table">
            <thead><tr><th>Mã ĐH</th><th>Bàn</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead>
            <tbody>
                ${data.donHangGanDay.map(d => `
                    <tr>
                        <td>#${d.MaDonHang}</td>
                        <td>${d.TenBan}</td>
                        <td>${formatVND(d.TongTien)}</td>
                        <td>${badgeTrangThai(d.TrangThai)}</td>
                    </tr>`).join('')}
            </tbody>
        </table>`;
    }
}

function badgeTrangThai(tt) {
    const map = {
        'dang_xu_ly': '<span class="badge badge-orange">Đang xử lý</span>',
        'hoan_thanh': '<span class="badge badge-success">Hoàn thành</span>',
        'huy': '<span class="badge badge-disabled">Đã hủy</span>',
        'cho_thanh_toan': '<span class="badge badge-orange">Chờ TT</span>',
        'da_thanh_toan': '<span class="badge badge-success">Đã TT</span>',
        'trong': '<span class="badge badge-success">Trống</span>',
        'co_khach': '<span class="badge badge-orange">Có khách</span>',
        'dat_truoc': '<span class="badge badge-pink">Đặt trước</span>',
        'Active': '<span class="badge badge-success">Active</span>',
        'Nghi': '<span class="badge badge-disabled">Nghỉ</span>',
    };
    return map[tt] || `<span class="badge">${tt}</span>`;
}

// ================================================================
// QUẢN LÝ BÀN
// ================================================================
async function loadBan() {
    const data = await apiGet('/ban');
    if (!data) return;
    const container = document.querySelector('#tab-quan-ly-ban .tables-grid');
    if (!container) return;
    container.innerHTML = data.map(b => {
        const cls = b.TrangThai === 'trong' ? 'item-green' : b.TrangThai === 'dat_truoc' ? 'item-pink' : 'item-orange';
        const tt = b.TrangThai === 'trong' ? 'Trống' : b.TrangThai === 'dat_truoc' ? 'Đặt trước' : 'Có khách';
        return `<div class="table-item ${cls}" data-id="${b.MaBan}" onclick="openBanMenu(${b.MaBan}, '${b.TrangThai}', '${b.TenBan}')">
            <h4>${b.TenBan}</h4>
            <p>${tt}</p>
            <small>${b.SoChoNgoi} chỗ ngồi</small>
            ${b.sodonhang > 0 ? `<br><small style="color:#b45309">${b.sodonhang} đơn đang xử lý</small>` : ''}
        </div>`;
    }).join('');

    // Add table button
    const header = document.querySelector('#tab-quan-ly-ban .flex-header');
    if (header && !header.querySelector('.btn-add-table')) {
        const btn = document.createElement('button');
        btn.className = 'btn btn-primary btn-add-table';
        btn.innerHTML = '<i class="fa-solid fa-plus"></i> Thêm bàn';
        btn.onclick = () => showModalThemBan();
        header.appendChild(btn);
    }
}

function openBanMenu(maBan, trangThai, tenBan) {
    const modal = createModal(`
        <h3 style="margin-bottom:16px">${tenBan}</h3>
        <p style="color:#64748b;margin-bottom:20px">Trạng thái: ${trangThai === 'trong' ? 'Trống' : 'Có khách'}</p>
        <div style="display:flex;flex-direction:column;gap:10px">
            ${trangThai === 'trong' ? `
            <button class="btn btn-primary" onclick="taoMoiDonHang(${maBan});closeModal()">
                <i class="fa-solid fa-plus"></i> Tạo đơn hàng mới
            </button>` : `
            <button class="btn btn-blue" onclick="xemDonHangCuaBan(${maBan});closeModal()">
                <i class="fa-solid fa-eye"></i> Xem đơn hàng
            </button>`}
            <button class="btn" style="border:1px solid #e2e8f0" onclick="suaBan(${maBan},'${tenBan}');closeModal()">
                <i class="fa-regular fa-pen-to-square"></i> Sửa thông tin bàn
            </button>
            <button class="btn" style="background:#fee2e2;color:#dc2626" onclick="xoaBan(${maBan});closeModal()">
                <i class="fa-regular fa-trash-can"></i> Xóa bàn
            </button>
        </div>
    `);
}

async function taoMoiDonHang(maBan) {
    const data = await apiPost('/donhang', { maBan });
    if (data.success) {
        toast(`Đã tạo đơn hàng cho bàn #${maBan}`);
        currentDonHangId = data.id;
        selectedBanForOrder = maBan;
        // Chuyển sang tab Gọi món
        document.querySelector('[data-tab="goi-mon"]').click();
    } else {
        toast(data.error || 'Lỗi tạo đơn hàng', 'error');
    }
}

async function xemDonHangCuaBan(maBan) {
    document.querySelector('[data-tab="thanh-toan"]').click();
}

async function xoaBan(id) {
    if (!confirm('Xóa bàn này?')) return;
    await apiDelete('/ban/' + id);
    toast('Đã xóa bàn');
    loadBan();
}

function showModalThemBan() {
    createModal(`
        <h3 style="margin-bottom:16px">Thêm bàn mới</h3>
        <div class="form-group"><label>Tên bàn</label><input id="m-tenban" class="form-control-modal" placeholder="Bàn 11" value="Bàn ${Date.now()%100}"></div>
        <div class="form-group"><label>Số chỗ ngồi</label><input id="m-socho" type="number" class="form-control-modal" value="4"></div>
        <button class="btn btn-primary btn-block" onclick="submitThemBan()">Thêm bàn</button>
    `);
}

async function submitThemBan() {
    const tenBan = document.getElementById('m-tenban').value;
    const soChoNgoi = document.getElementById('m-socho').value;
    const r = await apiPost('/ban', { tenBan, soChoNgoi });
    if (r.success) { toast('Đã thêm bàn'); closeModal(); loadBan(); }
    else toast(r.error || 'Lỗi', 'error');
}

// ================================================================
// QUẢN LÝ THỰC ĐƠN
// ================================================================
async function loadThucDon() {
    const [monan, danhmuc] = await Promise.all([apiGet('/monan'), apiGet('/danhmuc')]);
    if (!monan) return;

    const container = document.querySelector('#tab-quan-ly-thuc-don');
    // Render filter tabs by category + grid
    const categories = ['Tất cả', ...(danhmuc || []).map(d => d.TenDanhMuc)];
    
    let html = `
        <div class="content-header flex-header">
            <div><h1>Quản lý thực đơn</h1><p>Danh sách món ăn</p></div>
            <button class="btn btn-primary" onclick="showModalThemMon()"><i class="fa-solid fa-plus"></i> Thêm món</button>
        </div>
        <div class="filter-tabs" id="thucdon-filter">
            ${categories.map((c,i) => `<button class="filter-btn${i===0?' active':''}" onclick="filterMonAn('${c}',this)">${c}</button>`).join('')}
        </div>
        <div class="menu-items-grid" id="monan-grid">
            ${renderMonAnCards(monan)}
        </div>
    `;
    container.innerHTML = html;
    window._allMonAn = monan;
    window._allDanhMuc = danhmuc;
}

function renderMonAnCards(list) {
    return list.filter(m => m.TrangThai === 'available').map(m => `
        <div class="menu-card">
            <div class="dish-img ${m.HinhAnh || 'img-com'}"></div>
            <div class="p-10">
                <h4>${m.TenMon}</h4>
                <small>${m.TenDanhMuc || 'Chưa phân loại'}</small>
                <div class="price">${formatVND(m.GiaBan)}</div>
                <div style="display:flex;gap:6px;margin-top:8px">
                    <button class="btn" style="flex:1;padding:6px;font-size:12px;border:1px solid #e2e8f0" onclick="suaMon(${m.MaMon})"><i class="fa-regular fa-pen-to-square"></i></button>
                    <button class="btn" style="flex:1;padding:6px;font-size:12px;background:#fee2e2;color:#dc2626" onclick="xoaMon(${m.MaMon})"><i class="fa-regular fa-trash-can"></i></button>
                </div>
            </div>
        </div>
    `).join('');
}

function filterMonAn(cat, btn) {
    document.querySelectorAll('#thucdon-filter .filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const filtered = cat === 'Tất cả' ? window._allMonAn : window._allMonAn.filter(m => m.TenDanhMuc === cat);
    document.getElementById('monan-grid').innerHTML = renderMonAnCards(filtered);
}

function showModalThemMon() {
    const dm = (window._allDanhMuc || []).map(d => `<option value="${d.MaDanhMuc}">${d.TenDanhMuc}</option>`).join('');
    createModal(`
        <h3 style="margin-bottom:16px">Thêm món mới</h3>
        <div class="form-group"><label>Tên món</label><input id="m-tenmon" class="form-control-modal" placeholder="Tên món ăn"></div>
        <div class="form-group"><label>Danh mục</label><select id="m-danhmuc" class="form-control-modal">${dm}</select></div>
        <div class="form-group"><label>Giá bán (VND)</label><input id="m-gia" type="number" class="form-control-modal" placeholder="50000"></div>
        <div class="form-group"><label>Mô tả</label><input id="m-mota" class="form-control-modal" placeholder="Mô tả ngắn"></div>
        <button class="btn btn-primary btn-block" onclick="submitThemMon()">Thêm món</button>
    `);
}

async function submitThemMon() {
    const r = await apiPost('/monan', {
        tenMon: document.getElementById('m-tenmon').value,
        maDanhMuc: document.getElementById('m-danhmuc').value,
        giaBan: document.getElementById('m-gia').value,
        moTa: document.getElementById('m-mota').value,
    });
    if (r.success) { toast('Đã thêm món'); closeModal(); loadThucDon(); }
    else toast(r.error || 'Lỗi', 'error');
}

async function xoaMon(id) {
    if (!confirm('Ẩn món này khỏi thực đơn?')) return;
    await apiDelete('/monan/' + id);
    toast('Đã ẩn món');
    loadThucDon();
}

// ================================================================
// GỌI MÓN (POS)
// ================================================================
async function loadGoiMon() {
    const [monan, danhmuc, donhang, ban] = await Promise.all([
        apiGet('/monan'), apiGet('/danhmuc'), apiGet('/donhang'), apiGet('/ban')
    ]);
    if (!monan) return;

    const container = document.querySelector('#tab-goi-mon');
    const dongXuLy = (donhang || []).filter(d => d.TrangThai === 'dang_xu_ly');
    const categories = ['Tất cả', ...(danhmuc || []).map(d => d.TenDanhMuc)];

    // Nếu chưa chọn đơn hàng, show danh sách đơn đang xử lý hoặc nút tạo mới
    const donHangSelect = dongXuLy.length > 0
        ? `<select id="pos-chon-don" class="form-control-modal" style="margin-bottom:12px" onchange="changePOSDon(this.value)">
            <option value="">-- Chọn đơn hàng --</option>
            ${dongXuLy.map(d => `<option value="${d.MaDonHang}" ${d.MaDonHang == currentDonHangId ? 'selected':''}>
                #${d.MaDonHang} - ${d.TenBan}
            </option>`).join('')}
           </select>`
        : `<p style="color:#64748b;font-size:13px;margin-bottom:12px">Chưa có đơn nào. Hãy tạo đơn từ Quản lý bàn.</p>`;

    container.querySelector('.pos-layout').innerHTML = `
        <div class="pos-menu-side">
            <div class="filter-tabs" id="pos-filter">
                ${categories.map((c,i) => `<button class="filter-btn${i===0?' active':''}" onclick="filterPOS('${c}',this)">${c}</button>`).join('')}
            </div>
            <div class="menu-items-grid" id="pos-grid">
                ${renderPOSCards(monan)}
            </div>
        </div>
        <div class="pos-cart-side">
            <div class="cart-box-wrapper">
                <div class="cart-header">
                    🛒 Đơn hiện tại
                    <br>${donHangSelect}
                </div>
                <div id="pos-cart-list" style="flex-grow:1;overflow-y:auto;padding:12px">
                    <div class="cart-empty"><i class="fa-solid fa-cart-shopping"></i><p>Chưa có món nào</p></div>
                </div>
                <div class="cart-footer" id="pos-cart-footer">
                    <div class="bill-line"><span>Tạm tính</span><span id="pos-subtotal">0đ</span></div>
                    <div class="bill-line total-large"><span>Tổng cộng</span><span id="pos-total">0đ</span></div>
                    <button class="btn btn-primary btn-block" style="margin-top:12px" onclick="submitGoiMon()">Xác nhận gọi món</button>
                </div>
            </div>
        </div>
    `;

    window._allMonAnPOS = monan;
    cartItems = [];

    if (currentDonHangId) {
        loadCartFromDon(currentDonHangId);
    }
}

function renderPOSCards(list) {
    return list.filter(m => m.TrangThai === 'available').map(m => `
        <div class="menu-card" style="cursor:pointer" onclick="addToCart(${m.MaMon},'${m.TenMon}',${m.GiaBan},'${m.HinhAnh}')">
            <div class="dish-img ${m.HinhAnh || 'img-com'}"></div>
            <div class="p-10">
                <h4>${m.TenMon}</h4>
                <small>${m.TenDanhMuc || ''}</small>
                <div class="price">${formatVND(m.GiaBan)}</div>
            </div>
        </div>
    `).join('');
}

function filterPOS(cat, btn) {
    document.querySelectorAll('#pos-filter .filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const filtered = cat === 'Tất cả' ? window._allMonAnPOS : window._allMonAnPOS.filter(m => m.TenDanhMuc === cat);
    document.getElementById('pos-grid').innerHTML = renderPOSCards(filtered);
}

function changePOSDon(id) {
    currentDonHangId = id || null;
    if (id) loadCartFromDon(id);
    else { cartItems = []; renderCart(); }
}

async function loadCartFromDon(donId) {
    const data = await apiGet('/donhang/' + donId);
    if (!data || !data.chiTiet) return;
    cartItems = data.chiTiet.map(ct => ({
        ctId: ct.MaCTDH, maMon: ct.MaMon, tenMon: ct.TenMon,
        gia: ct.GiaBan, soLuong: ct.SoLuong, hinhAnh: ct.HinhAnh
    }));
    renderCart();
}

function addToCart(maMon, tenMon, gia, hinhAnh) {
    if (!currentDonHangId) {
        toast('Chưa chọn đơn hàng! Hãy tạo đơn từ Quản lý bàn.', 'error');
        return;
    }
    const existing = cartItems.find(i => i.maMon === maMon);
    if (existing) { existing.soLuong++; }
    else { cartItems.push({ maMon, tenMon, gia, soLuong: 1, hinhAnh, _new: true }); }
    renderCart();
}

function renderCart() {
    const cartList = document.getElementById('pos-cart-list');
    if (!cartList) return;
    if (!cartItems.length) {
        cartList.innerHTML = '<div class="cart-empty"><i class="fa-solid fa-cart-shopping"></i><p>Chưa có món nào</p></div>';
        document.getElementById('pos-subtotal').textContent = '0đ';
        document.getElementById('pos-total').textContent = '0đ';
        return;
    }
    const total = cartItems.reduce((s, i) => s + i.gia * i.soLuong, 0);
    cartList.innerHTML = cartItems.map((item, idx) => `
        <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #f1f5f9">
            <div class="dish-img ${item.hinhAnh || 'img-com'}" style="width:44px;height:44px;border-radius:8px;flex-shrink:0"></div>
            <div style="flex:1">
                <div style="font-weight:600;font-size:13px">${item.tenMon}</div>
                <div style="color:#4f46e5;font-size:12px">${formatVND(item.gia)}</div>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
                <button onclick="changeQty(${idx},-1)" style="border:1px solid #e2e8f0;background:#f1f5f9;border-radius:6px;width:26px;height:26px;cursor:pointer">-</button>
                <span style="font-weight:bold;min-width:20px;text-align:center">${item.soLuong}</span>
                <button onclick="changeQty(${idx},1)" style="border:1px solid #e2e8f0;background:#f1f5f9;border-radius:6px;width:26px;height:26px;cursor:pointer">+</button>
                <button onclick="removeFromCart(${idx})" style="border:none;background:#fee2e2;color:#dc2626;border-radius:6px;width:26px;height:26px;cursor:pointer"><i class="fa-solid fa-xmark"></i></button>
            </div>
        </div>
    `).join('');
    document.getElementById('pos-subtotal').textContent = formatVND(total);
    document.getElementById('pos-total').textContent = formatVND(total);
}

function changeQty(idx, delta) {
    cartItems[idx].soLuong += delta;
    if (cartItems[idx].soLuong <= 0) cartItems.splice(idx, 1);
    renderCart();
}

async function removeFromCart(idx) {
    const item = cartItems[idx];
    if (item.ctId) {
        await apiDelete(`/donhang/${currentDonHangId}/mon/${item.ctId}`);
    }
    cartItems.splice(idx, 1);
    renderCart();
    toast('Đã xóa món');
}

async function submitGoiMon() {
    if (!currentDonHangId) { toast('Chưa chọn đơn hàng!', 'error'); return; }
    const newItems = cartItems.filter(i => i._new || !i.ctId);
    if (!newItems.length) { toast('Không có món mới để thêm'); return; }
    for (const item of newItems) {
        await apiPost(`/donhang/${currentDonHangId}/them-mon`, {
            maMon: item.maMon, soLuong: item.soLuong
        });
    }
    toast('✅ Đã gọi món thành công!');
    loadCartFromDon(currentDonHangId);
}

// ================================================================
// THANH TOÁN
// ================================================================
async function loadThanhToan() {
    const [hoadon, donhang] = await Promise.all([apiGet('/hoadon'), apiGet('/donhang')]);
    if (!hoadon) return;

    const choTT = hoadon.filter(h => h.TrangThai === 'cho_thanh_toan');
    const container = document.querySelector('#tab-thanh-toan .billing-container');
    if (!container) return;

    container.innerHTML = `
        <div class="bill-list-side">
            <h3>Chờ thanh toán (${choTT.length})</h3>
            <div class="bill-queue">
                ${choTT.length === 0 ? '<p style="color:#94a3b8;text-align:center;padding:20px">Không có hóa đơn chờ</p>' :
                    choTT.map((h, i) => `
                    <div class="queue-item ${i===0?'active':''}" onclick="showHoaDon(${h.MaHoaDon})" id="qi-${h.MaHoaDon}">
                        <div><b>${h.TenBan}</b><br><small>#HD${h.MaHoaDon}</small></div>
                        <div style="text-align:right"><b style="color:#4f46e5">${formatVND(h.TongCong)}</b></div>
                    </div>`).join('')
                }
            </div>
        </div>
        <div class="bill-detail-side" id="bill-detail">
            <div class="detail-card">
                <div style="padding:40px;text-align:center;color:#94a3b8">
                    <i class="fa-solid fa-file-invoice" style="font-size:40px;margin-bottom:10px"></i>
                    <p>Chọn hóa đơn để thanh toán</p>
                </div>
            </div>
        </div>
    `;

    if (choTT.length > 0) showHoaDon(choTT[0].MaHoaDon);
}

async function showHoaDon(maHD) {
    document.querySelectorAll('.queue-item').forEach(q => q.classList.remove('active'));
    const qi = document.getElementById('qi-' + maHD);
    if (qi) qi.classList.add('active');

    const hoadon = await apiGet('/hoadon');
    const hd = (hoadon || []).find(h => h.MaHoaDon === maHD);
    if (!hd) return;

    const donhang = await apiGet('/donhang/' + hd.MaDonHang);
    const chiTiet = donhang?.chiTiet || [];

    const detail = document.getElementById('bill-detail');
    detail.innerHTML = `
        <div class="detail-card">
            <div class="detail-header">Hóa đơn #HD${maHD} - ${hd.TenBan}</div>
            <div style="padding:20px">
                <table class="custom-table" style="margin-bottom:20px">
                    <thead><tr><th>Món</th><th>SL</th><th>Đơn giá</th><th>Thành tiền</th></tr></thead>
                    <tbody>
                        ${chiTiet.map(ct => `<tr>
                            <td>${ct.TenMon}</td>
                            <td>${ct.SoLuong}</td>
                            <td>${formatVND(ct.GiaBan)}</td>
                            <td>${formatVND(ct.GiaBan * ct.SoLuong)}</td>
                        </tr>`).join('')}
                    </tbody>
                </table>
                
                <div style="background:#f8fafc;border-radius:12px;padding:16px;margin-bottom:16px">
                    <div class="bill-line"><span>Tổng tiền món</span><span>${formatVND(hd.TongCong)}</span></div>
                    <div class="bill-line"><span>Giảm giá</span><input type="number" id="tt-giamgia" placeholder="0" style="width:100px;text-align:right;border:1px solid #e2e8f0;border-radius:6px;padding:4px"></div>
                    <div class="bill-line total-large"><span>Thành tiền</span><span id="tt-thanhtien">${formatVND(hd.TongCong)}</span></div>
                </div>

                <p style="font-weight:600;margin-bottom:10px">Phương thức thanh toán</p>
                <div class="payment-methods-grid">
                    <div class="method-card active" id="pm-tien_mat" onclick="selectPM('tien_mat')"><i class="fa-solid fa-money-bill-wave" style="color:#10b981"></i>Tiền mặt</div>
                    <div class="method-card" id="pm-chuyen_khoan" onclick="selectPM('chuyen_khoan')"><i class="fa-solid fa-building-columns" style="color:#3b82f6"></i>Chuyển khoản</div>
                    <div class="method-card" id="pm-the" onclick="selectPM('the')"><i class="fa-solid fa-credit-card" style="color:#8b5cf6"></i>Thẻ</div>
                </div>

                <div style="margin-top:16px;margin-bottom:8px">
                    <label style="font-weight:600;font-size:13px">Tiền khách đưa</label>
                    <input type="number" id="tt-sotien" placeholder="${hd.TongCong}" style="width:100%;margin-top:6px;padding:10px;border:1px solid #e2e8f0;border-radius:10px">
                </div>

                <div class="change-return-box" id="tt-tienthua" style="display:none">
                    <span>Tiền thừa trả lại</span><span id="tt-tienthua-val">0đ</span>
                </div>

                <button class="btn btn-primary btn-block" style="margin-top:16px" onclick="doThanhToan(${maHD}, ${hd.TongCong})">
                    <i class="fa-solid fa-check"></i> Xác nhận thanh toán
                </button>
            </div>
        </div>
    `;

    let selectedPM = 'tien_mat';
    window.selectPM = (pm) => {
        selectedPM = pm;
        document.querySelectorAll('.method-card').forEach(c => c.classList.remove('active'));
        document.getElementById('pm-' + pm)?.classList.add('active');
    };

    document.getElementById('tt-giamgia').addEventListener('input', () => {
        const giam = Number(document.getElementById('tt-giamgia').value) || 0;
        document.getElementById('tt-thanhtien').textContent = formatVND(hd.TongCong - giam);
    });

    document.getElementById('tt-sotien').addEventListener('input', () => {
        const giam = Number(document.getElementById('tt-giamgia').value) || 0;
        const thua = Number(document.getElementById('tt-sotien').value) - (hd.TongCong - giam);
        const box = document.getElementById('tt-tienthua');
        if (thua >= 0) {
            box.style.display = 'flex';
            document.getElementById('tt-tienthua-val').textContent = formatVND(thua);
        } else {
            box.style.display = 'none';
        }
    });

    window.doThanhToan = async (hdId, tongCong) => {
        const giamGia = Number(document.getElementById('tt-giamgia').value) || 0;
        const soTienNhan = Number(document.getElementById('tt-sotien').value) || (tongCong - giamGia);
        const r = await apiPost('/hoadon/' + hdId + '/thanh-toan', {
            phuongThuc: selectedPM, soTienNhan, giamGia
        });
        if (r.success) {
            toast('✅ Thanh toán thành công! Tiền thừa: ' + formatVND(r.tienThua));
            loadThanhToan();
        } else toast(r.error || 'Lỗi', 'error');
    };
}

// ================================================================
// KHO NGUYÊN LIỆU
// ================================================================
async function loadKho() {
    const [nlData, nccData] = await Promise.all([apiGet('/nguyenlieu'), apiGet('/nhacungcap')]);
    if (!nlData) return;

    const sapHet = nlData.filter(n => n.SoLuong < n.SoLuongToiThieu);
    const container = document.querySelector('#tab-kho-nguyen-lieu');

    let headerExtra = '';
    const existingHeader = container.querySelector('.flex-header');
    if (existingHeader && !existingHeader.querySelector('.btn-add-nl')) {
        const btn = document.createElement('button');
        btn.className = 'btn btn-primary btn-add-nl';
        btn.innerHTML = '<i class="fa-solid fa-plus"></i> Nhập kho';
        btn.onclick = () => showModalThemNL(nccData);
        existingHeader.appendChild(btn);
    }

    const alertEl = container.querySelector('.alert-box-warning');
    if (alertEl) {
        alertEl.innerHTML = sapHet.length > 0
            ? `<i class="fa-solid fa-triangle-exclamation"></i><div><b>Cảnh báo nguyên liệu sắp hết</b><br><small>${sapHet.length} nguyên liệu dưới mức tối thiểu: ${sapHet.map(n=>n.TenNL).join(', ')}</small></div>`
            : `<i class="fa-solid fa-circle-check" style="color:#10b981"></i><div><b>Kho đầy đủ</b><br><small>Tất cả nguyên liệu đều đủ mức tối thiểu</small></div>`;
        alertEl.style.background = sapHet.length > 0 ? '#fffbeb' : '#ecfdf5';
        alertEl.style.borderColor = sapHet.length > 0 ? '#fef3c7' : '#a7f3d0';
        alertEl.style.color = sapHet.length > 0 ? '#b45309' : '#064e3b';
    }

    const tbody = container.querySelector('tbody');
    if (tbody) {
        tbody.innerHTML = nlData.map(n => `
            <tr class="${n.SoLuong < n.SoLuongToiThieu ? 'row-warning' : ''}">
                <td>${n.TenNL}</td>
                <td>${n.DonVi}</td>
                <td class="${n.SoLuong < n.SoLuongToiThieu ? 'text-orange' : ''}"><b>${n.SoLuong}</b></td>
                <td>${n.SoLuongToiThieu}</td>
                <td>${formatVND(n.Gia)}</td>
                <td>${n.TenNCC || '-'}</td>
                <td>
                    <i class="fa-regular fa-pen-to-square action-edit" style="cursor:pointer" onclick="suaNL(${n.MaNL},${JSON.stringify(n).replace(/"/g,"'")})" title="Sửa"></i>
                    <i class="fa-regular fa-trash-can action-delete" style="cursor:pointer;margin-left:8px" onclick="xoaNL(${n.MaNL})" title="Xóa"></i>
                </td>
            </tr>
        `).join('');
    }

    window._allNCC = nccData;
}

function showModalThemNL(nccData) {
    const nccOpts = (nccData || []).map(n => `<option value="${n.MaNCC}">${n.TenNCC}</option>`).join('');
    createModal(`
        <h3 style="margin-bottom:16px">Nhập kho nguyên liệu</h3>
        <div class="form-group"><label>Tên nguyên liệu</label><input id="m-tennl" class="form-control-modal" placeholder="Thịt bò"></div>
        <div class="form-group"><label>Đơn vị</label><input id="m-donvi" class="form-control-modal" placeholder="kg, lít, cái..."></div>
        <div class="form-group"><label>Số lượng</label><input id="m-sl" type="number" class="form-control-modal" value="0"></div>
        <div class="form-group"><label>Tối thiểu</label><input id="m-sltoisieu" type="number" class="form-control-modal" value="10"></div>
        <div class="form-group"><label>Giá (VND)</label><input id="m-gia-nl" type="number" class="form-control-modal" value="0"></div>
        <div class="form-group"><label>Nhà cung cấp</label><select id="m-ncc" class="form-control-modal"><option value="">-- Chọn NCC --</option>${nccOpts}</select></div>
        <button class="btn btn-primary btn-block" onclick="submitThemNL()">Thêm nguyên liệu</button>
    `);
}

async function submitThemNL() {
    const r = await apiPost('/nguyenlieu', {
        tenNL: document.getElementById('m-tennl').value,
        donVi: document.getElementById('m-donvi').value,
        soLuong: document.getElementById('m-sl').value,
        soLuongToiThieu: document.getElementById('m-sltoisieu').value,
        gia: document.getElementById('m-gia-nl').value,
        maNCC: document.getElementById('m-ncc').value || null,
    });
    if (r.success) { toast('Đã thêm nguyên liệu'); closeModal(); loadKho(); }
    else toast(r.error || 'Lỗi', 'error');
}

async function xoaNL(id) {
    if (!confirm('Xóa nguyên liệu này?')) return;
    await apiDelete('/nguyenlieu/' + id);
    toast('Đã xóa');
    loadKho();
}

// ================================================================
// BÁO CÁO
// ================================================================
async function loadBaoCao() {
    const data = await apiGet('/baocao');
    if (!data) return;

    const tlHoanThanh = data.tongDonHang > 0 ? Math.round((data.hoanThanh / data.tongDonHang) * 100) : 0;
    const metricsEl = document.querySelector('#tab-bao-cao .metrics-grid');
    if (metricsEl) {
        metricsEl.innerHTML = `
            <div class="metric-card">
                <div class="card-icon icon-blue"><i class="fa-solid fa-dollar-sign"></i></div>
                <div class="card-info"><small>Tổng doanh thu</small><h2>${formatVND(data.tongDoanhThu)}</h2></div>
            </div>
            <div class="metric-card">
                <div class="card-icon icon-green"><i class="fa-solid fa-box"></i></div>
                <div class="card-info"><small>Tổng đơn hàng</small><h2>${data.tongDonHang}</h2></div>
            </div>
            <div class="metric-card">
                <div class="card-icon icon-pink"><i class="fa-solid fa-chart-line"></i></div>
                <div class="card-info"><small>Tỷ lệ hoàn thành</small><h2>${tlHoanThanh}%</h2></div>
            </div>
        `;
    }

    const tbody = document.querySelector('#tab-bao-cao tbody');
    if (tbody) {
        tbody.innerHTML = (data.danhSachHD || []).map(h => `
            <tr>
                <td>#HD${h.MaHoaDon}</td>
                <td>${h.TenBan}</td>
                <td>${new Date(h.ThoiGianTao).toLocaleDateString('vi-VN')}</td>
                <td>${new Date(h.ThoiGianTao).toLocaleTimeString('vi-VN', {hour:'2-digit',minute:'2-digit'})}</td>
                <td>${h.SoMon}</td>
                <td>${formatVND(h.TongCong)}</td>
                <td>${h.ThanhToan === 'tien_mat' ? 'Tiền mặt' : h.ThanhToan === 'chuyen_khoan' ? 'Chuyển khoản' : 'Thẻ'}</td>
                <td>${badgeTrangThai(h.TrangThai)}</td>
            </tr>
        `).join('') || '<tr><td colspan="8" style="text-align:center;color:#94a3b8">Không có dữ liệu</td></tr>';
    }
}

// ================================================================
// NHÂN VIÊN
// ================================================================
async function loadNhanVien() {
    const data = await apiGet('/nhanvien');
    if (!data) return;

    // Ensure add button exists
    const header = document.querySelector('#tab-nhan-vien .flex-header');
    if (header && !header.querySelector('.btn-add-nv')) {
        const btn = document.createElement('button');
        btn.className = 'btn btn-purple btn-add-nv';
        btn.innerHTML = '<i class="fa-solid fa-plus"></i> Thêm nhân viên';
        btn.onclick = showModalThemNV;
        // replace existing button
        const oldBtn = header.querySelector('.btn-purple');
        if (oldBtn) oldBtn.replaceWith(btn);
        else header.appendChild(btn);
    }

    const tbody = document.querySelector('#tab-nhan-vien tbody');
    if (!tbody) return;
    const initials = name => name?.split(' ').slice(-2).map(w=>w[0]).join('').toUpperCase() || '??';
    tbody.innerHTML = data.map(nv => `
        <tr>
            <td><div class="row-user">
                <div class="avatar-small ${nv.TrangThai === 'Active' ? 'bg-purple' : 'bg-gray'}">${initials(nv.HoTen)}</div>
                ${nv.HoTen}
            </div></td>
            <td>${nv.DienThoai || '-'}</td>
            <td>${nv.TenVaiTro || 'Nhân viên'}</td>
            <td>${formatVND(nv.Luong)}</td>
            <td>${badgeTrangThai(nv.TrangThai)}</td>
            <td>
                <i class="fa-regular fa-pen-to-square action-edit" style="cursor:pointer" onclick="suaNV(${nv.MaNV})" title="Sửa"></i>
                <i class="fa-regular fa-trash-can action-delete" style="cursor:pointer;margin-left:8px" onclick="xoaNV(${nv.MaNV})" title="Nghỉ việc"></i>
            </td>
        </tr>
    `).join('');
}

function showModalThemNV() {
    createModal(`
        <h3 style="margin-bottom:16px">Thêm nhân viên</h3>
        <div class="form-group"><label>Họ tên</label><input id="m-hoten" class="form-control-modal" placeholder="Nguyễn Văn A"></div>
        <div class="form-group"><label>Điện thoại</label><input id="m-dt" class="form-control-modal" placeholder="0901000000"></div>
        <div class="form-group"><label>Email</label><input id="m-email" type="email" class="form-control-modal" placeholder="email@example.com"></div>
        <div class="form-group"><label>Lương (VND)</label><input id="m-luong" type="number" class="form-control-modal" value="7000000"></div>
        <div class="form-group"><label>Vai trò</label>
            <select id="m-vaitro" class="form-control-modal">
                <option value="3">Nhân viên</option>
                <option value="4">Bếp trưởng</option>
                <option value="5">Thu ngân</option>
                <option value="2">Quản lý</option>
            </select>
        </div>
        <button class="btn btn-primary btn-block" onclick="submitThemNV()">Thêm nhân viên</button>
    `);
}

async function submitThemNV() {
    const r = await apiPost('/nhanvien', {
        hoTen: document.getElementById('m-hoten').value,
        dienThoai: document.getElementById('m-dt').value,
        email: document.getElementById('m-email').value,
        luong: document.getElementById('m-luong').value,
        maVaiTro: document.getElementById('m-vaitro').value,
    });
    if (r.success) { toast('Đã thêm nhân viên'); closeModal(); loadNhanVien(); }
    else toast(r.error || 'Lỗi', 'error');
}

async function xoaNV(id) {
    if (!confirm('Đánh dấu nhân viên này đã nghỉ?')) return;
    await apiDelete('/nhanvien/' + id);
    toast('Đã cập nhật trạng thái');
    loadNhanVien();
}

// ================================================================
// CA LÀM
// ================================================================
async function loadCaLam() {
    const [data, nhanVien] = await Promise.all([apiGet('/calam'), apiGet('/nhanvien')]);
    if (!data) return;

    const header = document.querySelector('#tab-ca-lam .flex-header');
    if (header) {
        const oldBtn = header.querySelector('.btn-purple');
        if (oldBtn) {
            const btn = document.createElement('button');
            btn.className = 'btn btn-purple';
            btn.innerHTML = '<i class="fa-solid fa-plus"></i> Thêm ca làm';
            btn.onclick = () => showModalThemCaLam(nhanVien);
            oldBtn.replaceWith(btn);
        }
    }

    const container = document.querySelector('#tab-ca-lam .shifts-container');
    if (!container) return;
    container.innerHTML = data.map(ca => `
        <div class="shift-card">
            <div class="shift-card-header">
                <span class="shift-icon"><i class="fa-regular fa-clock"></i></span>
                <div><b>${ca.TenCa}</b><br><small>${ca.GioBatDau} - ${ca.GioKetThuc}</small></div>
                <div class="shift-actions" style="margin-left:auto">
                    <i class="fa-regular fa-trash-can action-delete" style="cursor:pointer" onclick="xoaCaLam(${ca.MaCaLam})"></i>
                </div>
            </div>
            <div class="shift-card-body">
                <p><i class="fa-regular fa-calendar"></i> ${ca.NgayLam}</p>
                <p><i class="fa-solid fa-users"></i> ${ca.nhanVien?.length || 0} nhân viên</p>
                ${(ca.nhanVien || []).map(nv => `<div class="shift-tag">${nv.HoTen}</div>`).join('')}
            </div>
        </div>
    `).join('');
}

function showModalThemCaLam(nhanVienList) {
    const today = new Date().toISOString().split('T')[0];
    const nvOpts = (nhanVienList || []).filter(nv => nv.TrangThai === 'Active').map(nv =>
        `<label style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid #f1f5f9;cursor:pointer">
            <input type="checkbox" name="nv-ca" value="${nv.MaNV}"> ${nv.HoTen}
        </label>`
    ).join('');

    createModal(`
        <h3 style="margin-bottom:16px">Thêm ca làm</h3>
        <div class="form-group"><label>Tên ca</label><input id="m-tenca" class="form-control-modal" placeholder="Ca sáng"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div class="form-group"><label>Giờ bắt đầu</label><input id="m-giobatdau" type="time" class="form-control-modal" value="06:00"></div>
            <div class="form-group"><label>Giờ kết thúc</label><input id="m-gioketthu" type="time" class="form-control-modal" value="14:00"></div>
        </div>
        <div class="form-group"><label>Ngày làm</label><input id="m-ngaylam" type="date" class="form-control-modal" value="${today}"></div>
        <div class="form-group"><label>Phân công nhân viên</label>
            <div style="max-height:160px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:10px;padding:8px">${nvOpts}</div>
        </div>
        <button class="btn btn-primary btn-block" onclick="submitThemCaLam()">Tạo ca làm</button>
    `);
}

async function submitThemCaLam() {
    const danhSachNV = [...document.querySelectorAll('input[name=nv-ca]:checked')].map(cb => Number(cb.value));
    const r = await apiPost('/calam', {
        tenCa: document.getElementById('m-tenca').value,
        gioBatDau: document.getElementById('m-giobatdau').value,
        gioKetThuc: document.getElementById('m-gioketthu').value,
        ngayLam: document.getElementById('m-ngaylam').value,
        danhSachNV
    });
    if (r.success) { toast('Đã tạo ca làm'); closeModal(); loadCaLam(); }
    else toast(r.error || 'Lỗi', 'error');
}

async function xoaCaLam(id) {
    if (!confirm('Xóa ca làm này?')) return;
    await apiDelete('/calam/' + id);
    toast('Đã xóa ca làm');
    loadCaLam();
}

// ================================================================
// MODAL UTILITY
// ================================================================
function createModal(htmlContent) {
    closeModal();
    const overlay = document.createElement('div');
    overlay.id = 'modal-overlay';
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(0,0,0,0.5);z-index:9999;display:flex;align-items:center;justify-content:center';
    overlay.onclick = (e) => { if (e.target === overlay) closeModal(); };

    const modal = document.createElement('div');
    modal.style.cssText = 'background:white;border-radius:20px;padding:28px;width:460px;max-width:90vw;max-height:85vh;overflow-y:auto;position:relative';
    modal.innerHTML = `
        <button onclick="closeModal()" style="position:absolute;top:16px;right:16px;border:none;background:none;font-size:20px;cursor:pointer;color:#94a3b8">&times;</button>
        ${htmlContent}
    `;
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    // Style for inputs inside modal
    modal.querySelectorAll('.form-control-modal').forEach(el => {
        el.style.cssText = 'width:100%;padding:10px 12px;border:1px solid #e2e8f0;border-radius:10px;outline:none;font-size:14px;margin-top:4px';
    });
}

function closeModal() {
    document.getElementById('modal-overlay')?.remove();
}

// Add toast CSS dynamically
const toastCSS = document.createElement('style');
toastCSS.textContent = `
.toast { position:fixed;bottom:24px;right:24px;background:#1e293b;color:white;padding:14px 20px;border-radius:12px;font-size:14px;font-weight:500;z-index:99999;transform:translateY(80px);opacity:0;transition:all 0.3s;max-width:300px; }
.toast.show { transform:translateY(0);opacity:1; }
.toast.toast-error { background:#dc2626; }
.toast.toast-success { background:#059669; }
.badge { padding:4px 10px;border-radius:20px;font-size:12px;font-weight:600; }
.badge-success { background:#d1fae5;color:#065f46; }
.badge-orange { background:#fef3c7;color:#92400e; }
.badge-disabled { background:#f1f5f9;color:#94a3b8; }
.badge-pink { background:#fce7f3;color:#9d174d; }
.bg-orange { background: #f97316; }
`;
document.head.appendChild(toastCSS);