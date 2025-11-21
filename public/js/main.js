/*  ---------------------------------------------------
    Theme Name: Cake
    Description: Cake e-commerce tamplate
    Author: Colorib
    Author URI: https://www.colorib.com/
    Version: 1.0
    Created: Colorib
---------------------------------------------------------  */

'use strict';

// Shared: load products from embedded HTML data (no external JSON)
// MOVED OUTSIDE jQuery wrapper so it's always available immediately
// Enhanced dynamic loader: ưu tiên lấy từ API /api/products (SQL backend), fallback HTML cũ
if (!window.loadProducts) {
  window.__productsCache = null;

  // Chuẩn hóa record từ API hoặc HTML để đồng bộ với cấu trúc hiện tại frontend đang dùng
  const normalize = (raw) => ({
    ProductId: Number(raw.ProductId ?? raw.ProductID ?? raw.productID ?? raw.id ?? 0),
    Name: String(raw.Name ?? raw.name ?? ''),
    SellPrice: Number(raw.SellPrice ?? raw.Price ?? raw.price ?? 0),
    Image: String(raw.Image ?? raw.ImageUrl ?? raw.imageUrl ?? raw.image ?? ''),
    Avaiable_quantity: Number(raw.Avaiable_quantity ?? raw.Quantity ?? raw.quantity ?? raw.qty ?? 0),
    CategoryId: Number(raw.CategoryId ?? raw.categoryId ?? 0) || null,
    CategoryName: String(raw.CategoryName ?? raw.Category ?? raw.categoryName ?? raw.category ?? ''),
    CountView: Number(raw.CountView ?? raw.views ?? 0),
    BrandName: String(raw.BrandName ?? raw.brand ?? ''),
    Description: String(raw.Description ?? raw.description ?? ''),
    Status: String(raw.Status ?? raw.status ?? (Number(raw.Quantity ?? raw.Avaiable_quantity ?? 0) > 0 ? 'Còn hàng' : 'Hết hàng'))
  });

  // Đọc từ HTML nhúng (fallback khi chưa có backend)
  const parseFromHtml = () => {
    const root = document.getElementById('products-data');
    if (!root) return [];
    return Array.from(root.querySelectorAll('.product-data')).map(el => normalize({
      ProductId: el.getAttribute('data-id'),
      Name: el.getAttribute('data-name'),
      SellPrice: el.getAttribute('data-price'),
      Image: el.getAttribute('data-image'),
      Avaiable_quantity: el.getAttribute('data-qty'),
      CategoryId: el.getAttribute('data-category-id'),
      CategoryName: el.getAttribute('data-category-name'),
      CountView: el.getAttribute('data-views'),
      BrandName: el.getAttribute('data-brand')
    }));
  };

  const waitForProductsData = async (timeoutMs = 1500) => {
    const step = 50; let waited = 0;
    while (!document.getElementById('products-data') && waited < timeoutMs) {
      await new Promise(r => setTimeout(r, step));
      waited += step;
    }
    return document.getElementById('products-data');
  };

  // Tự động inject file HTML cũ nếu tồn tại (dev offline) – giữ để không phá vỡ luồng cũ
  const injectFromFile = async () => {
    try {
      if (document.getElementById('products-data')) return true;
      const candidates = [
        'database/products-data.html',
        './database/products-data.html',
        '../database/products-data.html'
      ];
      for (const url of candidates) {
        try {
          const resp = await fetch(url, { cache: 'no-store' });
          if (!resp.ok) continue;
          const html = await resp.text();
          const wrap = document.createElement('div');
          wrap.innerHTML = html;
          const dataEl = wrap.querySelector('#products-data');
          if (dataEl) {
            document.body.appendChild(dataEl);
            return true;
          }
        } catch {/* ignore */}
      }
      return false;
    } catch { return false; }
  };

  // Thử gọi API backend trước – yêu cầu đã có server Node/PHP trả JSON
  const fetchFromApi = async () => {
    try {
      const token = localStorage.getItem('jwt_token');
      const resp = await fetch('/api/products', {
        cache: 'no-store',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!resp.ok) return [];
      const json = await resp.json();
      if (!Array.isArray(json)) return [];
      return json.map(normalize);
    } catch {
      return [];
    }
  };

  // Improved loader with localStorage TTL cache & parallel fallbacks
  const CACHE_KEY = 'products_cache_v1';
  const CACHE_TTL_MS = 5 * 60 * 1000; // 5 phút
  let __pendingPromise = null;

  function readPersistedCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || !Array.isArray(obj.data) || !obj.ts) return null;
      if (Date.now() - obj.ts > CACHE_TTL_MS) return null;
      return obj.data.map(normalize);
    } catch { return null; }
  }
  function writePersistedCache(arr) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: arr })); } catch {}
  }
  function preloadImages(arr) {
    setTimeout(()=>{
      (arr||[]).forEach(p=>{
        if (!p.Image) return;
        const img = new Image(); img.src = p.Image;
      });
    },50);
  }

  window.loadProducts = async function loadProducts(forceRefresh = false) {
    if (!forceRefresh && Array.isArray(window.__productsCache)) return window.__productsCache;
    if (__pendingPromise) return __pendingPromise; // tránh gọi song song

    __pendingPromise = (async () => {
      if (!forceRefresh) {
        const persisted = readPersistedCache();
        if (persisted) { window.__productsCache = persisted; preloadImages(persisted); return persisted; }
      }

      // 1. API fetch with timeout
      const apiPromise = (async () => await fetchFromApi())();
      const timeoutPromise = new Promise(res => setTimeout(()=>res([]), 2500));
      let data = await Promise.race([apiPromise, timeoutPromise]);

      // 2. If API empty -> parallel fallbacks (JSON + inline + existing HTML + injection)
      if (!data.length) {
        const jsonCandidates = [
          'database/products.json',
          './database/products.json',
          '../database/products.json',
          'product.json',
          './product.json'
        ];
        const jsonFetches = jsonCandidates.map(url => (async () => {
          try { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) return []; const j = await r.json(); return Array.isArray(j) ? j.map(normalize) : []; } catch { return []; }
        })());
        const inlinePromise = (async () => {
          try { const inline = document.getElementById('inline-products'); if (inline && inline.textContent.trim()) { const arr = JSON.parse(inline.textContent); return Array.isArray(arr) ? arr.map(normalize) : []; } } catch {} return []; })();
        const htmlExistingPromise = Promise.resolve(parseFromHtml());
        const htmlInjectPromise = injectFromFile().then(ok => ok ? parseFromHtml() : []);

        const results = await Promise.all([inlinePromise, htmlExistingPromise, htmlInjectPromise, ...jsonFetches]);
        data = results.find(arr => Array.isArray(arr) && arr.length) || [];
      }

      // 3. Last resort: wait a short moment for late HTML injection (reduced to 300ms)
      if (!data.length) {
        await waitForProductsData(300);
        data = parseFromHtml();
      }

      window.__productsCache = data;
      if (data.length) writePersistedCache(data);
      preloadImages(data);
      return data;
    })();

    const out = await __pendingPromise; __pendingPromise = null; return out;
  };
}

(function ($) {
  // If jQuery is not available, safely no-op this module
  if (!$) return;
  // Helper: safe plugin check
  const hasPlugin = (name) => !!($ && $.fn && typeof $.fn[name] === 'function');

  /*------------------
      Preloader
  --------------------*/
  $(window).on('load', function () {
    try { $(".loader").fadeOut(); } catch {}
    try { $("#preloder").delay(200).fadeOut("slow"); } catch {}
  });

  /*------------------
      Background Set
  --------------------*/
  $('.set-bg').each(function () {
    var bg = $(this).data('setbg');
    $(this).css('background-image', 'url(' + bg + ')');
  });

  //Search Switch
  $('.search-switch').on('click', function () {
    $('.search-model').fadeIn(400);
  });

  $('.search-close-switch').on('click', function () {
    $('.search-model').fadeOut(400, function () {
      $('#search-input').val('');
    });
  });

  //Canvas Menu
  $(".canvas__open").on('click', function () {
    $(".offcanvas-menu-wrapper").addClass("active");
    $(".offcanvas-menu-overlay").addClass("active");
  });

  $(".offcanvas-menu-overlay").on('click', function () {
    $(".offcanvas-menu-wrapper").removeClass("active");
    $(".offcanvas-menu-overlay").removeClass("active");
  });

  /*------------------
      Navigation
  --------------------*/
  if (hasPlugin('slicknav') && !window.__disableSlickNav) {
    // Only initialize if we don't already have a slicknav menu anywhere
    const already = document.querySelector('.slicknav_menu');
    if (!already && $(".mobile-menu").length) {
      // Prefer injecting into the orange header bar container; otherwise offcanvas
      const target = document.querySelector('#mobile-menu-wrap-2') ? '#mobile-menu-wrap-2' : '#mobile-menu-wrap';
      $(".mobile-menu").slicknav({
        prependTo: target,
        allowParentLinks: true
      });
    }
  }

  /*-----------------------
      Hero Slider
  ------------------------*/
  if (hasPlugin('owlCarousel')) {
    $(".hero__slider").owlCarousel({
      loop: true,
      margin: 0,
      items: 1,
      dots: true,
      nav: false,
      mouseDrag: true,
      touchDrag: true,
      pullDrag: true,
      autoplayHoverPause: true,
      animateOut: 'fadeOut',
      animateIn: 'fadeIn',
      smartSpeed: 1200,
      autoHeight: false,
      autoplay: false
    });
  }
  // Fallback: nếu không có Owl, hiển thị slide đầu tiên và bỏ class owl-carousel
  if (!hasPlugin('owlCarousel')) {
    try {
      const $hero = $('.hero__slider');
      if ($hero.length) {
        $hero.removeClass('owl-carousel');
        const $items = $hero.find('.hero__item');
        if ($items.length) {
          $items.hide().first().show();
        }
      }
    } catch {}
  }

  /*--------------------------
      Categories Slider
  ----------------------------*/
  if (hasPlugin('owlCarousel')) {
    $(".categories__slider").owlCarousel({
      loop: true,
      margin: 22,
      items: 5,
      dots: false,
      nav: true,
      navText: ["<span class='arrow_carrot-left'><span/>", "<span class='arrow_carrot-right'><span/>"] ,
      smartSpeed: 1200,
      autoHeight: false,
      autoplay: false,
      responsive: {
        0: { items: 1, margin: 0 },
        480: { items: 2 },
        768: { items: 3 },
        992: { items: 4 },
        1200: { items: 5 }
      }
    });
  }

  /*-----------------------------
      Testimonial Slider
  -------------------------------*/
  if (hasPlugin('owlCarousel')) {
    $(".testimonial__slider").owlCarousel({
      loop: true,
      margin: 0,
      items: 2,
      dots: true,
      nav: false,
      mouseDrag: true,
      touchDrag: true,
      pullDrag: true,
      smartSpeed: 1200,
      autoHeight: false,
      autoplay: true,
      responsive: {
        0: { items: 1 },
        768: { items: 2 }
      }
    });
  }
  // Fallback layout for testimonials when Owl is absent
  if (!hasPlugin('owlCarousel')) {
    try {
      const $t = $('.testimonial__slider');
      if ($t.length) {
        $t.removeClass('owl-carousel');
        $t.css({
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
          gap: '30px',
          alignItems: 'stretch'
        });
        // Ensure children behave like cards
        $t.children().css({ width: '100%' });
      }
    } catch {}
  }

  /*---------------------------------
      Related Products Slider
  ----------------------------------*/
  if (hasPlugin('owlCarousel')) {
    $(".related__products__slider").owlCarousel({
      loop: true,
      margin: 0,
      items: 4,
      dots: false,
      nav: true,
      navText: ["<span class='arrow_carrot-left'><span/>", "<span class='arrow_carrot-right'><span/>"] ,
      smartSpeed: 1200,
      autoHeight: false,
      autoplay: true,
      responsive: {
        0: { items: 1 },
        480: { items: 2 },
        768: { items: 3 },
        992: { items: 4 }
      }
    });
  }

  /*--------------------------
      Select
  ----------------------------*/
  if (hasPlugin('niceSelect')) {
    $("select").niceSelect();
  }

  /*------------------
      Magnific
  --------------------*/
  if (hasPlugin('magnificPopup')) {
    $('.video-popup').magnificPopup({ type: 'iframe' });
  }

  /*------------------
      Barfiller
  --------------------*/
  if (hasPlugin('barfiller')) {
    $('#bar1').barfiller({ barColor: '#111111', duration: 2000 });
    $('#bar2').barfiller({ barColor: '#111111', duration: 2000 });
    $('#bar3').barfiller({ barColor: '#111111', duration: 2000 });
  }

  /*------------------
      Single Product
  --------------------*/
  $('.product__details__thumb img').on('click', function () {
    $('.product__details__thumb .pt__item').removeClass('active');
    $(this).addClass('active');
    var imgurl = $(this).data('imgbigurl');
    var bigImg = $('.big_img').attr('src');
    if (imgurl != bigImg) {
      $('.big_img').attr({ src: imgurl });
    }
  });

  /*-------------------
      Quantity change
  --------------------- */
  var proQty = $('.pro-qty');
  proQty.prepend('<span class="dec qtybtn">-</span>');
  proQty.append('<span class="inc qtybtn">+</span>');
  proQty.on('click', '.qtybtn', function () {
    var $button = $(this);
    var oldValue = $button.parent().find('input').val();
    var newVal;
    if ($button.hasClass('inc')) {
      newVal = parseFloat(oldValue) + 1;
    } else {
      // Don't allow decrementing below zero
      if (oldValue > 0) {
        newVal = parseFloat(oldValue) - 1;
      } else {
        newVal = 0;
      }
    }
    $button.parent().find('input').val(newVal);
  });

  if (hasPlugin('niceScroll')) {
    $(".product__details__thumb").niceScroll({
      cursorborder: "",
      cursorcolor: "rgba(0, 0, 0, 0.5)",
      boxzoom: false
    });
  }

})(window.jQuery);

(function ensureCartLink() {
  const normalize = (href) => {
    try { return new URL(href, window.location.href); } catch { return null; }
  };
  const fix = (a) => {
    const u = normalize(a.getAttribute('href'));
    if (!u) return;
    const file = u.pathname.split('/').pop(); // chỉ tên file
    if (file === 'cart.html') {
      const parts = u.pathname.split('/'); parts.pop(); parts.push('view_cart.html');
      a.href = parts.join('/') + u.search + u.hash;
    }
  };
  const retarget = () => document.querySelectorAll('a[href]').forEach(fix);
  document.addEventListener('DOMContentLoaded', retarget);
  const mo = new MutationObserver(retarget);
  mo.observe(document.documentElement, { childList: true, subtree: true });
})();

// Ultimate safety net: define a minimal loader if the jQuery block above failed to attach window.loadProducts
(function(){
  if (typeof window.loadProducts === 'function') return; // already defined
  let __cache = null;
  const toNum = (v) => { const n = Number(v); return isNaN(n) ? 0 : n; };
  const parse = () => {
    const root = document.getElementById('products-data');
    if (!root) return [];
    return Array.from(root.querySelectorAll('.product-data')).map(el => ({
      ProductId: toNum(el.getAttribute('data-id')),
      Name: el.getAttribute('data-name') || '',
      SellPrice: toNum(el.getAttribute('data-price')),
      Image: el.getAttribute('data-image') || '',
      Avaiable_quantity: toNum(el.getAttribute('data-qty')),
      CategoryId: toNum(el.getAttribute('data-category-id')),
      CategoryName: el.getAttribute('data-category-name') || '',
      CountView: toNum(el.getAttribute('data-views')),
      BrandName: el.getAttribute('data-brand') || ''
    }));
  };
  const inject = async () => {
    try {
      if (document.getElementById('products-data')) return true;
      const candidates = [
        'database/products-data.html',
        './database/products-data.html',
        '../database/products-data.html',
      ];
      for (const url of candidates) {
        try {
          const resp = await fetch(url, { cache: 'no-store' });
          if (!resp.ok) continue;
          const html = await resp.text();
          const wrap = document.createElement('div'); wrap.innerHTML = html;
          const data = wrap.querySelector('#products-data');
          if (data) { document.body.appendChild(data); return true; }
        } catch {}
      }
      return false;
    } catch { return false; }
  };
  window.loadProducts = async function(){
    if (Array.isArray(__cache)) return __cache;
    const ok = await inject(); if (!ok) { /* still try parse in case header injects later */ }
    __cache = parse();
    return __cache;
  };
})();