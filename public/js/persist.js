// persist.js
// Pure front-end JSON persistence (no Node). Provides:
// - Export/Import JSON manually
// - Optional auto-save to a chosen JSON file using the File System Access API (Chrome/Edge)
// Data includes: users, user, cart_*, orders_*, user_security_*.

(function(){
  const STYLE = `
  .persist-fab { position: fixed; bottom: 16px; right: 16px; z-index: 99999; }
  .persist-fab button { background:#0d6efd;color:#fff;border:none;border-radius:22px;padding:10px 14px;font-weight:700;box-shadow:0 6px 16px rgba(13,110,253,.4);cursor:pointer }
  .persist-panel { position: fixed; bottom: 62px; right: 16px; z-index: 99999; width: 280px; background:#fff; border:1px solid #dbeafe; border-radius: 14px; box-shadow: 0 10px 26px rgba(0,0,0,.15); padding: 10px; display:none; }
  .persist-panel h4 { margin: 6px 8px 8px; font-size: 14px; color:#0b5ed7 }
  .persist-panel .row { display:flex; gap:8px; flex-wrap:wrap; padding: 4px 8px 10px }
  .persist-panel .row button { flex:1; background:#f5f9ff; border:1px solid #e6efff; color:#0a58ca; border-radius:10px; padding:8px 10px; font-weight:700; cursor:pointer }
  .persist-panel .row button:hover { background:#eaf2ff }
  .persist-note { font-size: 12px; color:#555; padding: 0 8px 6px }
  .persist-badge { display:inline-block; background:#eaf2ff; color:#0a58ca; border:1px solid #dbeafe; border-radius:8px; padding:2px 6px; font-size:11px; margin-left:6px }
  .persist-field { display:flex; align-items:center; gap:6px; padding: 0 8px 8px }
  .persist-field label { font-size:12px; color:#333 }
  .persist-field select { flex:1; padding:6px 8px; border:1px solid #dbeafe; border-radius:8px; background:#f8fbff; color:#0a58ca; font-weight:600 }
  `;

  function injectStyle(){ if(document.getElementById('persist-style')) return; const s=document.createElement('style'); s.id='persist-style'; s.textContent=STYLE; document.head.appendChild(s); }

  // Snapshot LS to a single JSON object
  function snapshot(){
    const out = { users: [], currentUser: null, carts:{}, orders:{}, security:{}, ts: new Date().toISOString(), version: 1 };
    try { out.users = JSON.parse(localStorage.getItem('users')||'[]'); } catch{ out.users = [] }
    try { out.currentUser = JSON.parse(localStorage.getItem('user')||'null'); } catch { out.currentUser = null }
    for (let i=0;i<localStorage.length;i++){
      const k = localStorage.key(i);
      if (!k) continue;
      try {
        if (k.startsWith('cart_')) out.carts[k] = JSON.parse(localStorage.getItem(k)||'[]');
        else if (k.startsWith('orders_')) out.orders[k] = JSON.parse(localStorage.getItem(k)||'[]');
        else if (k.startsWith('user_security_')) out.security[k] = JSON.parse(localStorage.getItem(k)||'{}');
      } catch {}
    }
    return out;
  }

  function applySnapshot(db){
    if (!db || typeof db !== 'object') return false;
    try {
      if (Array.isArray(db.users)) localStorage.setItem('users', JSON.stringify(db.users));
      if (db.currentUser) localStorage.setItem('user', JSON.stringify(db.currentUser));
      Object.entries(db.carts||{}).forEach(([k,v])=> localStorage.setItem(k, JSON.stringify(v)) );
      Object.entries(db.orders||{}).forEach(([k,v])=> localStorage.setItem(k, JSON.stringify(v)) );
      Object.entries(db.security||{}).forEach(([k,v])=> localStorage.setItem(k, JSON.stringify(v)) );
      window.dispatchEvent(new CustomEvent('authChanged'));
      window.dispatchEvent(new CustomEvent('cartUpdated'));
      return true;
    } catch { return false; }
  }

  function keyOfUser(u){
    if (!u) return '';
    if (u.id != null) return String(u.id);
    if (u.username) return 'u:'+String(u.username).toLowerCase();
    if (u.email) return 'e:'+String(u.email).toLowerCase();
    return Math.random().toString(36).slice(2);
  }
  function mergeCarts(a = [], b = []){
    const map = new Map();
    [...a, ...b].forEach(it => {
      const id = Number(it.productId ?? it.ProductId ?? it.id);
      const qty = Number(it.qty ?? it.quantity ?? 1);
      if (!map.has(id)) map.set(id, { productId: id, qty: 0 });
      map.get(id).qty += qty;
    });
    return [...map.values()];
  }
  function mergeOrders(a = [], b = []){
    const seen = new Set();
    const out = [];
    const push = (o)=>{ const k = String(o.id ?? o.orderId ?? JSON.stringify(o)); if (seen.has(k)) return; seen.add(k); out.push(o); };
    a.forEach(push); b.forEach(push);
    return out;
  }
  function mergeSnapshots(base, inc, strategy = 'merge'){
    if (strategy === 'overwrite') return inc;
    const out = JSON.parse(JSON.stringify(base||{}));
    // users
    const map = new Map();
    (out.users||[]).forEach(u => map.set(keyOfUser(u), u));
    (inc.users||[]).forEach(u => {
      const k = keyOfUser(u);
      if (map.has(k)) Object.assign(map.get(k), u);
      else map.set(k, u);
    });
    out.users = [...map.values()];
    // current user
    out.currentUser = inc.currentUser || out.currentUser || null;
    // carts
    out.carts = out.carts || {}; const inC = inc.carts || {};
    Object.keys(inC).forEach(k => { out.carts[k] = mergeCarts(out.carts[k], inC[k]); });
    // orders
    out.orders = out.orders || {}; const inO = inc.orders || {};
    Object.keys(inO).forEach(k => { out.orders[k] = mergeOrders(out.orders[k], inO[k]); });
    // security (shallow merge)
    out.security = out.security || {}; const inS = inc.security || {};
    Object.keys(inS).forEach(k => { out.security[k] = Object.assign({}, out.security[k]||{}, inS[k]); });
    // meta
    out.ts = new Date().toISOString();
    out.version = Math.max(Number(out.version||1), Number(inc.version||1));
    return out;
  }

  // Download helper
  function download(filename, obj){
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type:'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    setTimeout(()=> URL.revokeObjectURL(a.href), 1000);
  }

  // File System Access API with IndexedDB to persist handle
  const idb = {
    db: null,
    async open(){ if(this.db) return this.db; return new Promise((res,rej)=>{ const r = indexedDB.open('persist-db', 1); r.onupgradeneeded = ()=>{ r.result.createObjectStore('kvs'); }; r.onsuccess=()=>res(this.db=r.result); r.onerror=()=>rej(r.error); }); },
    async get(key){ const db = await this.open(); return new Promise((res,rej)=>{ const tx=db.transaction('kvs'); const st=tx.objectStore('kvs'); const rq=st.get(key); rq.onsuccess=()=>res(rq.result); rq.onerror=()=>rej(rq.error); }); },
    async set(key, val){ const db = await this.open(); return new Promise((res,rej)=>{ const tx=db.transaction('kvs','readwrite'); const st=tx.objectStore('kvs'); const rq=st.put(val,key); rq.onsuccess=()=>res(true); rq.onerror=()=>rej(rq.error); }); },
    async del(key){ const db = await this.open(); return new Promise((res,rej)=>{ const tx=db.transaction('kvs','readwrite'); const st=tx.objectStore('kvs'); const rq=st.delete(key); rq.onsuccess=()=>res(true); rq.onerror=()=>rej(rq.error); }); }
  };

  const FS = {
    handle: null,
    async ensureHandle(){
      if (!('showSaveFilePicker' in window)) return null;
      if (this.handle) return this.handle;
      try { const saved = await idb.get('persist-handle'); if (saved) this.handle = saved; } catch {}
      return this.handle;
    },
    async chooseFile(){
      if (!('showSaveFilePicker' in window)) throw new Error('Trình duyệt không hỗ trợ File System Access API (hãy dùng Chrome/Edge).');
      const h = await window.showSaveFilePicker({ suggestedName: 'data.json', types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }] });
      try { await idb.set('persist-handle', h); } catch {}
      this.handle = h; return h;
    },
    async hasWritePermission(){
      if (!this.handle) return false;
      try { const p = await this.handle.queryPermission({ mode:'readwrite' }); if (p === 'granted') return true; const r = await this.handle.requestPermission({ mode:'readwrite' }); return r === 'granted'; } catch { return false; }
    },
    async write(obj){
      if (!this.handle) return false;
      try { const ok = await this.hasWritePermission(); if (!ok) return false; const ws = await this.handle.createWritable(); await ws.write(new Blob([JSON.stringify(obj, null, 2)], { type:'application/json' })); await ws.close(); return true; } catch { return false; }
    }
  };

  async function saveNow(){
    await FS.ensureHandle();
    if (!FS.handle) return; // nothing to do
    const db = snapshot();
    await FS.write(db);
  }

  // UI
  function buildUI(){
    injectStyle();
    if(document.getElementById('persist-fab')) return;
    const fab = document.createElement('div'); fab.id='persist-fab'; fab.className='persist-fab'; fab.innerHTML = '<button type="button">📁 JSON</button>';
    const panel = document.createElement('div'); panel.id='persist-panel'; panel.className='persist-panel'; panel.innerHTML = `
      <h4>Lưu dữ liệu JSON <span id="persist-status" class="persist-badge">Auto-save: Off</span></h4>
      <div class="persist-note">Không cần backend. Có thể <strong>Auto-save</strong> (Chrome/Edge) hoặc <strong>Xuất/Nhập</strong> thủ công.</div>
      <div class="persist-field">
        <label for="persist-import-mode">Chế độ nhập:</label>
        <select id="persist-import-mode">
          <option value="merge" selected>Trộn (khuyến nghị)</option>
          <option value="overwrite">Ghi đè toàn bộ</option>
        </select>
      </div>
      <div class="row">
        <button id="persist-choose">Chọn file auto-save</button>
        <button id="persist-export">Xuất JSON</button>
        <button id="persist-import">Nhập JSON</button>
      </div>`;
    document.body.appendChild(fab); document.body.appendChild(panel);
    const btn = fab.querySelector('button'); const status = panel.querySelector('#persist-status');
    btn.addEventListener('click', ()=>{ panel.style.display = panel.style.display==='block' ? 'none':'block'; });
    const chooseBtn = panel.querySelector('#persist-choose');
    if (!('showSaveFilePicker' in window)) {
      // Ẩn nút khi trình duyệt không hỗ trợ File System Access API
      chooseBtn.style.display = 'none';
      const note = document.createElement('div');
      note.className = 'persist-note';
      note.textContent = 'Trình duyệt không hỗ trợ Auto-save. Hãy dùng Xuất/Nhập JSON.';
      panel.insertBefore(note, panel.querySelector('.row'));
    } else {
      chooseBtn.addEventListener('click', async ()=>{
        try { await FS.chooseFile(); const ok = await FS.hasWritePermission(); status.textContent = ok? 'Auto-save: On':'Auto-save: Off'; await saveNow(); } catch(e){ alert(e.message||'Không thể chọn file'); }
      });
    }
    panel.querySelector('#persist-export').addEventListener('click', ()=>{ download('data.json', snapshot()); });
    panel.querySelector('#persist-import').addEventListener('click', async ()=>{
      try {
        const [fileHandle] = await window.showOpenFilePicker({ types:[{ description:'JSON', accept:{ 'application/json':['.json'] } }] });
        const file = await fileHandle.getFile(); const text = await file.text(); const obj = JSON.parse(text);
        const mode = (panel.querySelector('#persist-import-mode')?.value)||'merge';
        const base = snapshot();
        const merged = mergeSnapshots(base, obj, mode);
        if (applySnapshot(merged)) alert(mode==='merge' ? 'Đã trộn dữ liệu từ JSON.' : 'Đã ghi đè dữ liệu từ JSON.'); else alert('Tệp không hợp lệ.');
      } catch (e) { console.warn(e); }
    });
    // Try to restore handle silently
  FS.ensureHandle().then(async ()=>{ if (FS.handle){ const ok = await FS.hasWritePermission(); status.textContent = ok? 'Auto-save: On':'Auto-save: Off'; } });
  }

  // Hooks: save on important events
  function hook(){
    window.addEventListener('authChanged', ()=> { saveNow(); });
    window.addEventListener('cartUpdated', ()=> { saveNow(); });
    window.addEventListener('storage', ()=> { saveNow(); });
    // initial save attempt
    setTimeout(saveNow, 1000);
  }

  document.addEventListener('DOMContentLoaded', ()=>{ try{ buildUI(); hook(); }catch(e){ console.warn('[persist]', e); } });

  // Expose helpers for debugging
  window.PERSIST = { snapshot, applySnapshot, saveNow, chooseFile: ()=>FS.chooseFile() };
})();
