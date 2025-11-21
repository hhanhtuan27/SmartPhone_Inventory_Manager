(function(){
  // Seed mock users, carts, and orders into localStorage on first run
  const LS_USERS = 'users';
  const SEEDED_FLAG = '__mock_seed_v1';
  const MERGE_FLAG = '__mock_merge_v1';
  const CANDIDATES = [
    'database/mock_users.json',
    './database/mock_users.json',
    '../database/mock_users.json'
  ];

  function hasSeeded() {
    try { return !!localStorage.getItem(SEEDED_FLAG); } catch { return true; }
  }
  function markSeeded() {
    try { localStorage.setItem(SEEDED_FLAG, '1'); } catch {}
  }

  function getUsers() {
    try { return JSON.parse(localStorage.getItem(LS_USERS) || '[]'); } catch { return []; }
  }
  function setUsers(users) {
    try { localStorage.setItem(LS_USERS, JSON.stringify(users || [])); } catch {}
  }

  function saveOrders(userId, orders) {
    try { localStorage.setItem(`orders_${userId}`, JSON.stringify(orders || [])); } catch {}
  }
  function saveCart(userId, cart) {
    try { localStorage.setItem(`cart_${userId}`, JSON.stringify(cart || [])); } catch {}
  }
  function saveSecurity(userId, security) {
    try { localStorage.setItem(`user_security_${userId}`, JSON.stringify(security || {})); } catch {}
  }

  async function fetchMock() {
    for (const url of CANDIDATES) {
      try {
        const r = await fetch(url, { cache: 'no-store' });
        if (!r.ok) continue;
        const j = await r.json();
        if (j && Array.isArray(j.users)) return j.users;
      } catch { /* try next */ }
    }
    return null;
  }

  async function seed() {
    if (hasSeeded()) return;
    const existing = getUsers();
    if (existing && existing.length) { markSeeded(); return; }
    const users = await fetchMock();
    if (!users || !users.length) { markSeeded(); return; }

    // Persist: users array (only auth-related fields), and per-user orders/cart
    const slimUsers = users.map(u => ({
      id: u.id,
      username: u.username,
      fullname: u.fullname,
      email: u.email,
      password: u.password,
      number_phone: u.number_phone,
      address: u.address,
      address_parts: u.address_parts
    }));
    setUsers(slimUsers);

    users.forEach(u => {
      if (Array.isArray(u.orders)) saveOrders(u.id, u.orders);
      if (Array.isArray(u.cart)) saveCart(u.id, u.cart);
      if (u.security) saveSecurity(u.id, u.security);
    });

    markSeeded();
  }

  async function ensureDemoUsers() {
    try {
      const alreadyMerged = localStorage.getItem(MERGE_FLAG);
      const existing = getUsers();
      const hasKH1 = existing.some(u => u.username && String(u.username).toLowerCase() === 'khachhang1');
      const hasKH2 = existing.some(u => u.username && String(u.username).toLowerCase() === 'khachhang2');
      const ordersKH1 = localStorage.getItem('orders_10001');
      const ordersKH2 = localStorage.getItem('orders_10002');
      if (alreadyMerged && hasKH1 && hasKH2 && ordersKH1 && ordersKH2) return;

      // Try to get full dataset
      let dataset = await fetchMock();
      if (!dataset) {
        // Fallback minimal embedded data
        dataset = [
          { id: 10001, username: 'khachhang1', fullname: 'Nguyễn Văn A', email: 'khachhang1@gmail.com', password: '123456', number_phone: '0901234567', address: '123, Phường 1, Quận 3, TP HCM', address_parts: { house: '123', ward: 'Phường 1', district: 'Quận 3', province: 'TP HCM' },
            cart: [ { productId: 12, qty: 1 }, { productId: 1, qty: 2 } ],
            orders: [
              { id: 'ORD-1-20241015', createdAt: '2024-10-15T10:05:00.000Z', paymentMethod: 'cod', status: 'completed', items: [ { productId: 1, qty: 1, price: 52000 }, { productId: 12, qty: 1, price: 98000 } ] },
              { id: 'ORD-1-20241224', createdAt: '2024-12-24T19:30:00.000Z', paymentMethod: 'cod', status: 'completed', items: [ { productId: 12, qty: 1, price: 98000 }, { productId: 5, qty: 2, price: 55000 } ] }
            ] },
          { id: 10002, username: 'khachhang2', fullname: 'Trần Thị B', email: 'khachhang2@gmail.com', password: '123456', number_phone: '0912345678', address: '45/6, Phường 7, Quận Phú Nhuận, TP HCM', address_parts: { house: '45/6', ward: 'Phường 7', district: 'Phú Nhuận', province: 'TP HCM' },
            cart: [ { productId: 33, qty: 1 }, { productId: 22, qty: 2 } ],
            orders: [
              { id: 'ORD-2-20241010', createdAt: '2024-10-10T09:00:00.000Z', paymentMethod: 'cod', status: 'completed', items: [ { productId: 2, qty: 1, price: 58000 }, { productId: 3, qty: 1, price: 56000 } ] },
              { id: 'ORD-2-20250103', createdAt: '2025-01-03T09:15:00.000Z', paymentMethod: 'cod', status: 'pending', items: [ { productId: 5, qty: 1, price: 55000 }, { productId: 12, qty: 1, price: 98000 } ] }
            ] }
        ];
      }

      const byUser = Object.create(null);
      for (const u of dataset) byUser[String(u.username).toLowerCase()] = u;

      const ensureOne = (uname) => {
        const lower = uname.toLowerCase();
        if (!existing.some(u => u.username && String(u.username).toLowerCase() === lower)) {
          const u = byUser[lower];
          if (u) existing.push({ id: u.id, username: u.username, fullname: u.fullname, email: u.email, password: u.password, number_phone: u.number_phone, address: u.address, address_parts: u.address_parts });
        }
        const uref = byUser[lower];
        if (uref) {
          if (!localStorage.getItem('orders_'+uref.id) && Array.isArray(uref.orders)) saveOrders(uref.id, uref.orders);
          if (!localStorage.getItem('cart_'+uref.id) && Array.isArray(uref.cart)) saveCart(uref.id, uref.cart);
          if (!localStorage.getItem('user_security_'+uref.id) && uref.security) saveSecurity(uref.id, uref.security);
        }
      };

      ensureOne('khachhang1');
      ensureOne('khachhang2');
      setUsers(existing);
      try { localStorage.setItem(MERGE_FLAG, '1'); } catch {}
    } catch { /* ignore */ }
  }

  // Run ASAP
  (async () => {
    try { await seed(); } catch {}
    try { await ensureDemoUsers(); } catch {}
  })();
})();
