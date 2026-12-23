/* app.js — 章节/知识点选择器、收藏夹（localStorage）、跨页面同步 */
(function () {
  'use strict';
  var DATA = window.LCO_DATA || { chapters: [], cards: [] };
  var KEY = 'lco_favs_v1';
  var LAST = 'lco_last_card_v1';
  var BASE_FLAG = 'lco_base_v1';
  var IS_HOME = /(^|\/)index\.html$/.test(location.pathname) || /\/$/.test(location.pathname);
  var storageOK = true;
  var memFavs = [];
  var memLast = null;
  var toastTimer = null;

  try {
    localStorage.setItem('__lco_test__', '1');
    localStorage.removeItem('__lco_test__');
  } catch (e) {
    storageOK = false;
  }

  function findCard(id) {
    for (var i = 0; i < DATA.cards.length; i++) {
      if (DATA.cards[i].id === id) return DATA.cards[i];
    }
    return null;
  }
  function findChapter(id) {
    for (var i = 0; i < DATA.chapters.length; i++) {
      if (DATA.chapters[i].id === id) return DATA.chapters[i];
    }
    return null;
  }
  function readFavs() {
    if (!storageOK) return memFavs.slice();
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) { memFavs = []; return []; }
      var a = JSON.parse(raw);
      if (!Array.isArray(a)) a = [];
      memFavs = a.filter(function (x) { return typeof x === 'string'; });
      return memFavs.slice();
    } catch (e) {
      return memFavs.slice();
    }
  }
  function writeFavs(a) {
    memFavs = a.slice();
    if (storageOK) {
      try { localStorage.setItem(KEY, JSON.stringify(memFavs)); } catch (e) {}
    }
  }
  function isFav(id) { return readFavs().indexOf(id) >= 0; }
  function toggleFav(id) {
    var a = readFavs();
    var i = a.indexOf(id);
    if (i >= 0) { a.splice(i, 1); writeFavs(a); return false; }
    a.push(id); writeFavs(a); return true;
  }
  function getLast() {
    if (storageOK) {
      try { return localStorage.getItem(LAST) || null; } catch (e) {}
    }
    return memLast;
  }
  function setLast(id) {
    memLast = id;
    if (storageOK) {
      try { localStorage.setItem(LAST, id); } catch (e) {}
    }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function starSvg() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="starbg" d="M12 2.8l2.85 5.78 6.38.93-4.62 4.5 1.09 6.36L12 17.36l-5.7 3.01 1.09-6.36-4.62-4.5 6.38-.93z"/></svg>';
  }
  function starButton(id) {
    return '<button class="star-btn" type="button" data-star="' + esc(id) +
      '" aria-pressed="false" title="收藏这个知识点">' + starSvg() + '</button>';
  }
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1600);
  }

  function initHistoryBase() {
    // 让「返回」始终回到首页：
    // 1) 离开首页后的站内跳转一律 location.replace（不累积历史）；
    // 2) 如果用户是直接打开某个卡片/章节深链（同一标签页还没建立过首页基点），
    //    用 replaceState+pushState 把历史前一项补成首页（不刷新当前页）。
    if (navigator.webdriver) return;
    var canStore = true, hasBase = false;
    try { hasBase = sessionStorage.getItem(BASE_FLAG) === '1'; } catch (e) { canStore = false; }
    if (canStore) {
      try { sessionStorage.setItem(BASE_FLAG, '1'); } catch (e) {}
    }
    if (!canStore || IS_HOME || hasBase) return;
    try {
      var cur = location.href;
      var pagePath = location.pathname;
      var home = new URL('index.html', cur).href;
      history.replaceState(history.state, '', home);
      history.pushState(null, '', cur);
      // replaceState/pushState 补出来的首页是“同文档历史项”：返回到它时 URL 会变但 DOM 仍是当前卡片，
      // 这里在 popstate / bfcache 恢复时强制真正加载一次首页。
      window.addEventListener('popstate', function () {
        if (location.pathname !== pagePath) location.reload();
      });
      window.addEventListener('pageshow', function (ev) {
        if (ev.persisted && location.pathname !== pagePath) location.reload();
      });
    } catch (e) {}
  }

  function navTo(href) {
    if (!href) return;
    var url;
    try { url = new URL(href, location.href); } catch (e) { return; }
    if (url.href === location.href) return;
    if (IS_HOME) location.href = url.href;     // 首页 → 其他页：正常 push，保留首页这一条
    else location.replace(url.href);           // 站内其他跳转：替换当前历史项，不累积
  }

  function initLinkNavigation() {
    document.addEventListener('click', function (ev) {
      if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      if (IS_HOME) return;                     // 首页上的链接正常 push
      var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (!a) return;
      if (a.hasAttribute('download')) return;
      var tgt = (a.getAttribute('target') || '').toLowerCase();
      if (tgt && tgt !== '_self') return;
      var href = a.getAttribute('href');
      if (!href || /^(#|mailto:|tel:|javascript:)/i.test(href)) return;
      var url;
      try { url = new URL(a.href, location.href); } catch (e) { return; }
      if (url.origin !== location.origin) return;
      if (/\.(pdf|zip)$/i.test(url.pathname)) return;
      if (/\/(downloads|assets)\//.test(url.pathname)) return;
      if (url.href === location.href) return;
      ev.preventDefault();
      location.replace(url.href);
    });
  }

  function markSelected(sel, val) {
    // 把当前值也写成 selected 属性，预渲染/无 JS 时下拉框也能回显当前位置
    if (!val) return;
    Array.prototype.forEach.call(sel.options, function (o) {
      if (o.value === val) o.setAttribute('selected', 'selected');
      else o.removeAttribute('selected');
    });
  }

  function buildPickers() {
    var chSel = document.querySelector('[data-pick-chapter]');
    if (chSel) {
      var chOpts = ['<option value="">选择章节</option>'];
      DATA.chapters.forEach(function (ch) {
        chOpts.push('<option value="' + esc(ch.id) + '">' + esc(ch.num + ' ' + ch.title) + '</option>');
      });
      chSel.innerHTML = chOpts.join('');
      chSel.value = document.body.getAttribute('data-chapter') || '';
      markSelected(chSel, chSel.value);
      chSel.addEventListener('change', function () {
        if (!this.value) { navTo('index.html'); return; }
        var ch = findChapter(this.value);
        if (ch) navTo(ch.href);
      });
    }
    var cSel = document.querySelector('[data-pick-card]');
    if (cSel) {
      // 正在某章（章节页或该章知识点页）时，知识点下拉只列本章的知识点
      var curCh = document.body.getAttribute('data-chapter') || '';
      var showChapters = DATA.chapters.filter(function (ch) { return !curCh || ch.id === curCh; });
      var groups = showChapters.map(function (ch) {
        var cs = DATA.cards.filter(function (c) { return c.chapter === ch.id; });
        if (!cs.length) return '';
        return '<optgroup label="' + esc(ch.num + ' ' + ch.title) + '">' + cs.map(function (c) {
          return '<option value="' + esc(c.id) + '">第 ' + c.idx + '/' + c.total + ' 个 · ' +
            esc(c.title_text) + '</option>';
        }).join('') + '</optgroup>';
      }).join('');
      cSel.innerHTML = '<option value="">' + (curCh ? '选择本章知识点' : '选择知识点') + '</option>' + groups;
      cSel.value = document.body.getAttribute('data-card') || '';
      markSelected(cSel, cSel.value);
      cSel.addEventListener('change', function () {
        var c = findCard(this.value);
        if (c) navTo(c.href);
      });
    }
  }

  function syncStars() {
    var favs = readFavs();
    Array.prototype.forEach.call(document.querySelectorAll('[data-star]'), function (btn) {
      var id = btn.getAttribute('data-star');
      var on = favs.indexOf(id) >= 0;
      var c = findCard(id);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-label', (on ? '取消收藏：' : '收藏：') + (c ? c.title_text : id));
      btn.title = on ? '已收藏，点击取消' : '收藏这个知识点';
    });
  }

  function renderFavs() {
    var lists = document.querySelectorAll('[data-fav-list]');
    if (!lists.length) return;
    var favs = readFavs();
    var cards = DATA.cards.filter(function (c) { return favs.indexOf(c.id) >= 0; });
    var html = cards.map(function (c) {
      return '<div class="fav-item">' + starButton(c.id) +
        '<div class="fav-meta">' +
        '<div class="fav-pos">' + esc(c.chapter_num) + ' · 第 ' + c.idx + '/' + c.total + ' 个知识点</div>' +
        '<a class="fav-title" href="' + esc(c.href) + '">' + c.title_html + '</a>' +
        '</div></div>';
    }).join('');
    Array.prototype.forEach.call(lists, function (list) { list.innerHTML = html; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-fav-empty]'), function (el) {
      el.hidden = cards.length > 0;
    });
  }

  function updateCounts() {
    var favs = readFavs();
    Array.prototype.forEach.call(document.querySelectorAll('.fav-count'), function (el) {
      el.textContent = String(favs.length);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-ch-fav]'), function (el) {
      var ch = el.getAttribute('data-ch-fav');
      var n = DATA.cards.filter(function (c) {
        return c.chapter === ch && favs.indexOf(c.id) >= 0;
      }).length;
      el.textContent = String(n);
    });
  }

  function initContinue() {
    var cardId = document.body.getAttribute('data-card');
    if (cardId && findCard(cardId)) setLast(cardId);
    var box = document.querySelector('[data-continue]');
    if (!box) return;
    var c = findCard(getLast());
    if (!c) { box.hidden = true; return; }
    box.hidden = false;
    box.innerHTML = '<span class="contlabel">继续上次</span>' +
      ' <a href="' + esc(c.href) + '">' + esc(c.chapter_num) + ' · 第 ' + c.idx + '/' + c.total +
      ' 个知识点</a> · <a href="' + esc(c.href) + '">' + c.title_html + ' →</a>';
  }

  function schedulePrefetch() {
    // 当前页加载完成后再低优先级预取相邻卡片页（不阻塞当前页、不执行脚本）
    if (navigator.webdriver) return;
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ''))) return;
    var urls = [];
    var cardId = document.body.getAttribute('data-card');
    if (cardId) {
      var idx = -1;
      for (var i = 0; i < DATA.cards.length; i++) { if (DATA.cards[i].id === cardId) { idx = i; break; } }
      if (idx >= 0) {
        if (DATA.cards[idx + 1]) urls.push(DATA.cards[idx + 1].href);
        if (DATA.cards[idx - 1]) urls.push(DATA.cards[idx - 1].href);
        if (DATA.cards[idx].chapter_href) urls.push(DATA.cards[idx].chapter_href);
      }
    } else {
      var chId = document.body.getAttribute('data-chapter');
      if (chId) {
        for (var j = 0; j < DATA.cards.length; j++) {
          if (DATA.cards[j].chapter === chId) { urls.push(DATA.cards[j].href); break; }
        }
      } else if (!/favorites\.html$/.test(location.pathname) && DATA.cards[0]) {
        urls.push(DATA.cards[0].href);
      }
    }
    var done = {};
    var list = urls.filter(function (u) { if (!u || done[u]) return false; done[u] = 1; return true; });
    function next() {
      if (!list.length) return;
      var u = list.shift();
      if (!document.querySelector('link[rel="prefetch"][href="' + u + '"]')) {
        var l = document.createElement('link');
        l.rel = 'prefetch';
        l.href = u;
        document.head.appendChild(l);
      }
      setTimeout(next, 900);
    }
    next();
  }

  function init() {
    initHistoryBase();
    initLinkNavigation();
    readFavs();
    buildPickers();
    renderFavs();
    syncStars();
    updateCounts();
    initContinue();
    if (!storageOK) {
      Array.prototype.forEach.call(document.querySelectorAll('[data-storage-warn]'), function (el) {
        el.hidden = false;
      });
    }

    document.addEventListener('click', function (ev) {
      var t = ev.target;
      var btn = t && t.closest ? t.closest('[data-star]') : null;
      if (!btn) return;
      ev.preventDefault();
      var id = btn.getAttribute('data-star');
      if (!findCard(id)) return;
      var added = toggleFav(id);
      renderFavs();
      syncStars();
      updateCounts();
      toast(added ? '已加入收藏夹' : '已取消收藏');
    });

    window.addEventListener('storage', function (ev) {
      if (ev.key === KEY || ev.key === LAST) {
        readFavs();
        renderFavs();
        syncStars();
        updateCounts();
      }
    });

    // 等当前页 load 之后再安排相邻页的后台预取
    if (document.readyState === 'complete') {
      setTimeout(schedulePrefetch, 900);
    } else {
      window.addEventListener('load', function () { setTimeout(schedulePrefetch, 900); });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
