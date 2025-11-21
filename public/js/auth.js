(function () {
  const LS_USERS = 'users';
  const LS_USER = 'user';

  const getUsers = () => JSON.parse(localStorage.getItem(LS_USERS) || '[]');
  const setUsers = (arr) => localStorage.setItem(LS_USERS, JSON.stringify(arr));

  // Embedded fallback seed (handles early login before header mock loader runs)
  (function embeddedSeed(){
    try {
      const already = localStorage.getItem('__embedded_seed_v1');
      const existing = JSON.parse(localStorage.getItem(LS_USERS) || '[]');
      if (already || (existing && existing.length)) return; // do not overwrite if users exist or seeded
      const USERS = [
        {
          id: 10001,
          username: 'khachhang1',
          fullname: 'Nguyễn Văn A',
          email: 'khachhang1@gmail.com',
          password: '123456',
          number_phone: '0901234567',
          address: '123, Phường 1, Quận 3, TP HCM',
          address_parts: { house: '123', ward: 'Phường 1', district: 'Quận 3', province: 'TP HCM' }
        },
        {
          id: 10002,
          username: 'khachhang2',
          fullname: 'Trần Thị B',
          email: 'khachhang2@gmail.com',
          password: '123456',
          number_phone: '0912345678',
          address: '45/6, Phường 7, Quận Phú Nhuận, TP HCM',
          address_parts: { house: '45/6', ward: 'Phường 7', district: 'Phú Nhuận', province: 'TP HCM' }
        }
      ];
      setUsers(USERS);
      // Seed orders & carts minimal if not present
      const seedOrders = (uid, orders) => { try { localStorage.setItem('orders_'+uid, JSON.stringify(orders)); } catch {} };
      const seedCart = (uid, cart) => { try { localStorage.setItem('cart_'+uid, JSON.stringify(cart)); } catch {} };
      seedCart(10001, [{ productId: 12, qty: 1 }, { productId: 1, qty: 2 }]);
      seedCart(10002, [{ productId: 33, qty: 1 }, { productId: 22, qty: 2 }]);
      // A couple of sample orders (shorter than full mock to keep auth.js lean)
      seedOrders(10001, [
        { id: 'ORD-1-A', createdAt: '2024-12-24T19:30:00.000Z', paymentMethod: 'cod', items: [ { productId: 12, qty: 1, price: 98000 }, { productId: 1, qty: 2, price: 52000 } ] },
        { id: 'ORD-1-B', createdAt: '2025-01-05T08:20:00.000Z', paymentMethod: 'bank', items: [ { productId: 55, qty: 1, price: 152000 } ] }
      ]);
      seedOrders(10002, [
        { id: 'ORD-2-A', createdAt: '2024-12-20T16:20:00.000Z', paymentMethod: 'cod', items: [ { productId: 33, qty: 1, price: 99000 }, { productId: 22, qty: 1, price: 65000 } ] },
        { id: 'ORD-2-B', createdAt: '2025-01-03T09:15:00.000Z', paymentMethod: 'bank', items: [ { productId: 5, qty: 1, price: 55000 }, { productId: 12, qty: 1, price: 98000 } ] }
      ]);
      localStorage.setItem('__embedded_seed_v1','1');
    } catch {/* ignore */}
  })();

  // Trả về object user an toàn để lưu ở LS_USER (không chứa password)
  const publicUser = (u) => ({
    id: u.id,
    username: u.username || '',
    fullname: u.fullname,
    email: u.email,
    number_phone: u.number_phone || u.phone || '',
    address: u.address || '',
    address_parts: u.address_parts || null
  });

  const setCurrentUser = (user) => {
    localStorage.setItem(LS_USER, JSON.stringify(publicUser(user)));
    window.dispatchEvent(new CustomEvent('authChanged', { detail: { user } }));
  };
  const getCurrentUser = () => JSON.parse(localStorage.getItem(LS_USER) || 'null');

  const register = ({ username = '', fullname, email, password, number_phone = '', address = '', address_parts = null }) => {
    const uname = String(username || '').trim();
    if (!uname) throw new Error('Vui lòng nhập tên đăng nhập');
    // Prefer backend persistence if available
    if (window.API_SYNC && typeof API_SYNC.registerUser === 'function') {
      return API_SYNC.registerUser({ username: uname, fullname, email, password, number_phone, address, address_parts })
        .then(created => {
          // Mirror local users with password for offline mode
          const users = getUsers();
          const idx = users.findIndex(u => u.id === created.id);
          const merged = { ...created, password };
          if (idx === -1) users.push(merged); else users[idx] = merged;
          setUsers(users);
          setCurrentUser(merged);
          return merged;
        });
    }
    // Local fallback
    const users = getUsers();
    if (users.some(u => u.username && String(u.username).toLowerCase() === uname.toLowerCase())) {
      throw new Error('Tên đăng nhập đã tồn tại');
    }
    if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
      throw new Error('Email đã tồn tại');
    }
    const user = { id: Date.now(), username: uname, fullname, email, password, number_phone, address, address_parts };
    users.push(user);
    setUsers(users);
    setCurrentUser(user);
    return user;
  };

  const login = ({ email, username, account, password }) => {
    const users = getUsers();
    const ident = String(account ?? username ?? '').trim();
    if (!ident) throw new Error('Vui lòng nhập tên đăng nhập');
    const lower = ident.toLowerCase();
    // Bắt buộc dùng tên đăng nhập, KHÔNG chấp nhận email
    if (ident.includes('@')) {
      throw new Error('Vui lòng đăng nhập bằng Tên đăng nhập (không dùng email)');
    }
    // Prefer backend login (and mirror locally)
    if (window.API_SYNC && typeof API_SYNC.loginUser === 'function') {
      try {
        const result = API_SYNC.loginUser({ account: ident, password });
        // result is a Promise; but login is used synchronously in some pages
        // We'll make this function capable of both: if a Promise is returned, caller will await implicitly by using .then in login page; otherwise we fall through
        if (result && typeof result.then === 'function') {
          return result.then(u => { setCurrentUser(u); return u; }).catch(()=>{
            // ignore and continue to local/demo fallback
            throw '__fallback__';
          });
        }
      } catch {}
    }
    // Hỗ trợ tài khoản cũ chưa có username: so sánh với phần trước '@' của email
    let idx = users.findIndex(u => (u.username && String(u.username).toLowerCase() === lower) && u.password === password);
    if (idx === -1) {
      idx = users.findIndex(u => (!u.username && u.email && String(u.email).toLowerCase().split('@')[0] === lower) && u.password === password);
      if (idx !== -1) {
        // Di trú: gán username = phần trước '@' và lưu lại
        users[idx].username = ident;
        setUsers(users);
      }
    }
    if (idx !== -1) { setCurrentUser(users[idx]); return users[idx]; }

    // Fallback: Demo users (khachhang1, khachhang2) to ensure login works even if seeding hasn't run yet
    const DEMOS = [
      { id: 10001, username: 'khachhang1', fullname: 'Nguyễn Văn A', email: 'khachhang1@gmail.com' },
      { id: 10002, username: 'khachhang2', fullname: 'Trần Thị B', email: 'khachhang2@gmail.com' }
    ];
    if (String(password) === '123456' && DEMOS.some(d => d.username === lower)) {
      const base = DEMOS.find(d => d.username === lower);
      const demoUser = {
        id: base.id,
        username: base.username,
        fullname: base.fullname,
        email: base.email,
        password: '123456',
        number_phone: '',
        address: '',
        address_parts: { house: '', ward: '', province: '' }
      };
      setCurrentUser(demoUser);
      return demoUser;
    }

    throw new Error('Tên đăng nhập hoặc mật khẩu không đúng');
  };

  // Cập nhật mật khẩu theo email; ném lỗi nếu không tìm thấy
  const updatePassword = ({ email, newPassword }) => {
    const users = getUsers();
    const idx = users.findIndex(u => u.email.toLowerCase() === String(email).toLowerCase());
    if (idx === -1) throw new Error('Email không tồn tại');
    users[idx].password = newPassword;
    setUsers(users);
    // Nếu người dùng hiện tại cùng email, giữ đăng nhập nhưng không rò mật khẩu
    const current = getCurrentUser();
    if (current && current.email && current.email.toLowerCase() === String(email).toLowerCase()) {
      // setCurrentUser cần object đầy đủ; tái tạo từ users[idx]
      setCurrentUser(users[idx]);
    }
    return true;
  };

  const logout = () => {
    localStorage.removeItem(LS_USER);
    window.dispatchEvent(new CustomEvent('authChanged', { detail: { user: null } }));
  };

  window.Auth = { register, login, logout, getUsers, getCurrentUser, updatePassword };
  
  // Global: đồng bộ hành vi Đăng xuất trên mọi trang (bắt click vào [data-logout])
  document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest && e.target.closest('[data-logout]');
    if (!a) return;
    e.preventDefault();
    try { logout(); } catch { localStorage.removeItem(LS_USER); }
    // Chuyển về trang chủ sau khi đăng xuất
    location.href = 'index.html';
  });
})();