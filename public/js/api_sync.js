// api_sync.js
// Provides real-time synchronization with backend JSON server if available.
// Falls back to localStorage only when server unreachable.

(function(){
  const API_BASE = window.API_BASE || 'http://localhost:5170/api';
  const ONLINE_FLAG = '__api_online_v1';
  const pingUrl = API_BASE + '/history';

  async function isServerOnline(){
    try { const r = await fetch(pingUrl, { cache:'no-store' }); if(!r.ok) return false; const j = await r.json(); return Array.isArray(j); } catch { return false; }
  }

  async function ensureOnlineFlag(){
    const online = await isServerOnline();
    try { localStorage.setItem(ONLINE_FLAG, online ? '1':'0'); } catch {}
    return online;
  }

  function online(){ return localStorage.getItem(ONLINE_FLAG)==='1'; }

  // Mirror helpers
  function ls(key, def){ try { return JSON.parse(localStorage.getItem(key)||JSON.stringify(def)); } catch { return def; } }
  function setLS(key, val){ try { localStorage.setItem(key, JSON.stringify(val)); } catch {} }

  async function fetchJSON(url, opts){
    const r = await fetch(url, opts);
    if(!r.ok) throw new Error('HTTP '+r.status);
    return r.json();
  }

  // Sync primitives
  async function syncUsers(){
    if(!online()) return ls('users', []);
    const remote = await fetchJSON(API_BASE + '/users');
    setLS('users', remote.map(u => ({...u}))); // store password omitted version
    return remote;
  }
  async function registerUser(data){
    if(online()){
      try { const created = await fetchJSON(API_BASE + '/users/register', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(data) });
        // add back password locally for compatibility
        const users = ls('users', []); users.push({ ...created, password: data.password }); setLS('users', users); return created; } catch(e){ console.warn('Remote register failed, fallback local', e); }
    }
    // local fallback
    const users = ls('users', []);
    if(users.some(u => u.username && u.username.toLowerCase() === data.username.toLowerCase())) throw new Error('Tên đăng nhập đã tồn tại');
    if(users.some(u => u.email && u.email.toLowerCase() === data.email.toLowerCase())) throw new Error('Email đã tồn tại');
    const user = { id: Date.now(), ...data };
    users.push(user); setLS('users', users); return user;
  }
  async function loginUser({ account, password }){
    if(online()){
      try { const u = await fetchJSON(API_BASE + '/users/login', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ account, password }) });
        // mirror local with password for offline continuity
        const users = ls('users', []); const idx = users.findIndex(x => x.id === u.id);
        if(idx === -1) users.push({ ...u, password }); else users[idx] = { ...users[idx], ...u, password };
        setLS('users', users);
        return u;
      } catch(e){ console.warn('Remote login failed, fallback local', e); }
    }
    // local fallback
    const users = ls('users', []);
    const lower = String(account).toLowerCase();
    const found = users.find(u => u.username && u.username.toLowerCase() === lower && u.password === password);
    if(!found) throw new Error('Tên đăng nhập hoặc mật khẩu không đúng');
    return found;
  }

  // Carts
  async function getCart(userId){
    const key = 'cart_'+userId;
    if(online()){
      try { const remote = await fetchJSON(API_BASE + '/cart/'+userId); setLS(key, remote); return remote; } catch(e){ console.warn('Remote cart fail', e); }
    }
    return ls(key, []);
  }
  async function saveCart(userId, items){
    const key = 'cart_'+userId; setLS(key, items);
    if(online()){
      try { await fetchJSON(API_BASE + '/cart/'+userId, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(items) }); } catch(e){ console.warn('Remote cart save fallback', e); }
    }
  }

  // Orders
  async function getOrders(userId){
    const key = 'orders_'+userId;
    if(online()){
      try { const remote = await fetchJSON(API_BASE + '/orders/'+userId); setLS(key, remote); return remote; } catch(e){ console.warn('Remote orders fail', e); }
    }
    return ls(key, []);
  }
  async function saveOrders(userId, orders){
    const key = 'orders_'+userId; setLS(key, orders);
    if(online()){
      try { await fetchJSON(API_BASE + '/orders/'+userId, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(orders) }); } catch(e){ console.warn('Remote orders save fallback', e); }
    }
  }

  // Public API
  window.API_SYNC = { ensureOnlineFlag, online, syncUsers, registerUser, loginUser, getCart, saveCart, getOrders, saveOrders };

  // Initial ping
  ensureOnlineFlag().then(isOn => console.log('[api_sync] online?', isOn));
})();
