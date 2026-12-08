/* 단단콩 월 500 비서실 — 앱 로직 (라벤더·피치 파스텔 위젯)
   화면에 보이는 모든 숫자·문구는 data.json 에서만 옵니다.
   매일 업데이트할 때는 data.json 만 고치면 됩니다. */
(function () {
  'use strict';

  var DATA_URL = 'data.json';
  var CHECK_KEY = 'dd-office-checks-v2';
  var LEDGER_KEY = 'dd-office-ledger-v1';   // 가계부는 이 브라우저에만 저장 (서버·저장소에 안 올라감)
  var ldStore = { deleted: {}, syncedAt: 0 };  // 한 번 지운 정산은 다시 담지 않도록 기억
  var won = new Intl.NumberFormat('ko-KR');
  var state = { data: null, tab: 'home', checked: {}, ledger: null };

  var el = {
    main: document.getElementById('main'),
    home: document.getElementById('view-home'),
    money: document.getElementById('view-money'),
    org: document.getElementById('view-org'),
    todo: document.getElementById('view-todo'),
    ledger: document.getElementById('view-ledger'),
    toast: document.getElementById('toast'),
    sheet: document.getElementById('sheet'),
    sheetBody: document.getElementById('sheetBody'),
    backdrop: document.getElementById('backdrop'),
    brandKicker: document.getElementById('brandKicker'),
    brandTitle: document.getElementById('brandTitle'),
    installBtn: document.getElementById('installBtn')
  };

  /* ── 유틸 ── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) { return won.format(Number(n) || 0); }
  function parseDate(iso) {
    var p = String(iso).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function todayMidnight() {
    var d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }
  function dday(iso) {
    var diff = Math.round((parseDate(iso) - todayMidnight()) / 86400000);
    if (diff === 0) return { label: '오늘', cls: 'is-today' };
    if (diff > 0) return { label: 'D-' + diff, cls: '' };
    return { label: '지난 일정', cls: 'is-past' };
  }
  function pct(part, whole) {
    if (!whole) return 0;
    return Math.min(100, (Number(part) / Number(whole)) * 100);
  }
  function pctLabel(part, whole) {
    var v = pct(part, whole);
    if (v >= 10) return v.toFixed(0) + '%';
    if (v >= 1) return v.toFixed(1) + '%';
    return v.toFixed(2) + '%';
  }
  function nowLabel() {
    var d = new Date();
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function num(v) { return parseInt(String(v).replace(/[^0-9]/g, ''), 10) || 0; }
  function toneClass(tone) {
    if (tone === 'coral') return '';
    if (tone === 'mint') return 'm';
    if (tone === 'lavender') return 'l';
    if (tone === 'peach') return 'p';
    return 'l';
  }
  function tagClass(tone) {
    if (tone === 'mint') return 'm';
    if (tone === 'lavender') return 'l';
    if (tone === 'peach') return 'p';
    return '';
  }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function toast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.toast.classList.remove('on'); }, 1900);
  }

  /* ── 체크 상태 ── */
  function defaults() {
    var out = {};
    (state.data.today.items || []).forEach(function (it) { out[it.id] = !!it.done; });
    return out;
  }
  function loadChecks(dateKey) {
    var saved = null;
    try {
      var raw = JSON.parse(localStorage.getItem(CHECK_KEY) || 'null');
      if (raw && raw.date === dateKey && raw.items) saved = raw.items;
    } catch (e) {}
    var base = defaults();
    if (!saved) return base;
    Object.keys(base).forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(saved, k)) base[k] = !!saved[k];
    });
    return base;
  }
  function saveChecks() {
    try {
      localStorage.setItem(CHECK_KEY, JSON.stringify({ date: state.data.today.date, items: state.checked }));
    } catch (e) {}
  }
  function counts() {
    var items = state.data.today.items || [];
    var done = items.filter(function (it) { return state.checked[it.id]; }).length;
    return { total: items.length, done: done, left: items.length - done };
  }

  /* ── 히어로 배너 ── */
  function heroHtml() {
    var o = state.data.owner;
    var c = counts();
    var lines = (c.left === 0 && o.bubbleDone) ? o.bubbleDone : (o.bubbleLines || []);
    var body = lines.map(function (l) {
      return '<span>' + esc(l).replace('{left}', '<b>' + c.left + '</b>')
        .replace('{total}', '<b>' + c.total + '</b>').replace('{done}', '<b>' + c.done + '</b>') + '</span>';
    }).join('');
    return '<section class="hero">' +
      '<span class="live"><i></i><b>' + esc(o.liveLabel || 'LIVE') + '</b>' + nowLabel() + '</span>' +
      '<div class="bubble"><span class="who"><i></i>' + esc(o.bubbleName || '구름이') + '</span><p>' + body + '</p></div>' +
    '</section>';
  }

  /* ── 목표 카드 ── */
  function goalHtml() {
    var g = state.data.goal;
    var c = counts();
    var pointsTotal = g.points.reduce(function (a, p) { return a + num(p.value); }, 0);
    var pendingTotal = g.pending.reduce(function (a, p) { return a + Number(p.amount || 0); }, 0);
    var share = pct(g.confirmed, g.amount);
    var w = Math.max(share, 1.2).toFixed(2);
    return '<section class="goal">' +
      '<div class="ghead">' +
        '<span class="glabel"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/></svg></span>' + esc(g.label) + '</span>' +
        '<span class="pct">' + pctLabel(g.confirmed, g.amount) + ' 달성</span>' +
      '</div>' +
      '<p class="amount">' + money(g.amount) + '<small>원</small></p>' +
      '<div class="track"><div class="fill" style="width:' + w + '%"></div><div class="knob" style="left:max(' + w + '%,16px)"></div></div>' +
      '<div class="subl"><span>0</span><span>남은 목표 <b>' + money(Math.max(g.amount - g.confirmed, 0)) + '원</b></span><span>' + money(g.amount) + '</span></div>' +
      '<dl class="tiles">' +
        '<div class="tile"><dt>' + esc(g.confirmedLabel) + '</dt><dd>' + money(g.confirmed) + '<small>원</small></dd></div>' +
        '<div class="tile"><dt>적립 포인트</dt><dd>' + money(pointsTotal) + '<small>P</small></dd></div>' +
        '<div class="tile"><dt>오늘 완료</dt><dd>' + c.done + '<small>/' + c.total + '</small></dd></div>' +
        '<div class="tile"><dt>남은 마감</dt><dd class="hot">' + c.left + '<small>건</small></dd></div>' +
      '</dl>' +
    '</section>';
  }

  /* ── 채널 카드 ── */
  function channelCard(c) {
    var lines = (c.lines || []).slice(0, 3).map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('');
    return '<button class="ch-card t-' + esc(c.tint || 'lavender') + '" data-channel="' + esc(c.id) + '" type="button">' +
      '<span class="ch-top"><span class="ch-ic">' + esc(c.icon || '') + '</span><span class="ch-count">' + esc(c.count || '') + '</span></span>' +
      '<span class="ch-name">' + esc(c.name) + '</span>' +
      '<ul class="ch-lines">' + lines + '</ul>' +
      '<span class="ch-more">상세 보기 <em>→</em></span>' +
    '</button>';
  }

  /* ── 미니 웹툴 ── */
  function miniToolsHtml() {
    var tools = state.data.miniTools || [];
    if (!tools.length) return '';
    var cards = tools.map(function (t) {
      return '<a class="tool-card t-' + esc(t.tint || 'lavender') + '" href="' + esc(t.url) + '" target="_blank" rel="noopener">' +
        '<span class="tool-ic">' + esc(t.icon || '✦') + '</span>' +
        '<span class="tool-main">' +
          '<span class="tool-name">' + esc(t.name) +
            (t.badge ? '<em>' + esc(t.badge) + '</em>' : '') + '</span>' +
          '<span class="tool-desc">' + esc(t.desc || '') + '</span>' +
        '</span>' +
        '<span class="tool-go">바로 쓰기 <em>→</em></span>' +
      '</a>';
    }).join('');
    return '<div class="sec-head" style="margin-top:16px"><h2>미니 웹툴 <span class="n">' + tools.length + '</span></h2>' +
      '<span class="sec-all">눌러서 바로 쓰기</span></div>' +
      '<div class="tool-list">' + cards + '</div>';
  }

  /* ── 할 일 아이템 ── */
  function itemHtml(it, index) {
    var isDone = !!state.checked[it.id];
    var tag = isDone ? '완료' : (it.tag || '');
    var cls = 'item' + (isDone ? ' done' : '');
    return '<div class="' + cls + '" data-todo="' + esc(it.id) + '" role="checkbox" tabindex="0" aria-checked="' + isDone + '">' +
      '<span class="ic2 ' + toneClass(it.tone) + '">' + (isDone ? '✓' : (index + 1)) + '</span>' +
      '<div class="txt">' +
        '<h4>' + esc(it.title) + '</h4>' +
        (it.note ? '<p>' + esc(it.note) + '</p>' : '') +
      '</div>' +
      (tag ? '<span class="tag ' + (isDone ? 'm' : tagClass(it.tone)) + '">' + esc(tag) + '</span>' : '') +
    '</div>';
  }

  function remainingItemsHtml() {
    var items = state.data.today.items || [];
    var rows = [];
    items.forEach(function (it, i) { if (!state.checked[it.id]) rows.push(itemHtml(it, i)); });
    if (!rows.length) {
      return '<div class="item" style="justify-content:center;padding:14px 11px">' +
        '<div class="txt"><h4 style="text-align:center">오늘 마감 끝! 🎉</h4><p style="text-align:center;margin-top:3px">내일 걸 준비해 둘게요</p></div></div>';
    }
    return rows.join('');
  }

  function nextPayout() {
    var list = (state.data.goal.payouts || []).slice();
    var today = todayISO();
    var soon = list.filter(function (p) { return String(p.date).slice(0, 10) >= today; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    return soon[0] || list[0] || null;
  }
  function nextPillHtml() {
    var p = nextPayout();
    if (!p) return '';
    var dd = dday(p.date);
    return '<div class="nextpill">' +
      '<span class="coin">₩</span>' +
      '<span class="t">다음 입금<b>' + esc(p.dateLabel) + ' · ' + esc(p.name) + '</b></span>' +
      '<span class="v">' + money(p.amount) + '원</span>' +
    '</div>';
  }

  /* ── 홈 ── */
  function renderHome() {
    var d = state.data;
    var c = counts();
    var html = '';
    html += heroHtml();
    html += goalHtml();
    html += companyStripHtml();

    html += '<div class="sec-head"><h2>채널 <span class="n">' + (d.channels || []).length + '</span></h2>' +
      '<span class="sec-all">카드를 누르면 상세</span></div>';
    html += '<div class="grid2">' + (d.channels || []).map(channelCard).join('') + '</div>';

    html += miniToolsHtml();

    html += '<div class="sec-head" style="margin-top:16px">' +
      '<h2>오늘 남은 마감 <span class="n">' + c.left + '</span></h2>' +
      '<button class="sec-all" data-goto="todo" type="button">전체 보기</button></div>';
    html += '<div class="items">' + remainingItemsHtml() + '</div>';
    html += nextPillHtml();

    html += '<p class="footnote">' + esc(d.asOfNote) + '</p>';
    el.home.innerHTML = html;
  }

  /* ── 단단콩 컴퍼니 · 조직도 ── */
  function channelOf(id) {
    var list = state.data.channels || [];
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) return list[i]; }
    return null;
  }
  function channelRowValue(chId, rowName) {
    var c = channelOf(chId);
    var rows = (c && c.rows) || [];
    for (var i = 0; i < rows.length; i++) { if (rows[i].name === rowName) return rows[i].value || ''; }
    return '';
  }
  // 부서 카드 숫자: data.json 값을 그대로 쓰거나(값 고정), 채널·웹툴·목표에서 바로 가져와요.
  function shortNum(v) {
    var s = String(v == null ? '' : v);
    var m = s.match(/([\d,]+)\s*(%|원|종|건|곳|개|명|편|채널)?/);
    if (!m) return { n: '', u: '', t: s };
    return { n: m[1], u: m[2] || '', t: m[1] + (m[2] || '') };
  }
  function metricVal(m) {
    if (!m) return '';
    if (m.value != null) return String(m.value);
    if (m.pair) {
      return m.pair.map(function (p) {
        var q = String(p).split('|');
        return shortNum(channelRowValue(q[0], q.slice(1).join('|'))).n;
      }).filter(Boolean).join(' · ');
    }
    if (m.channel) { var c = channelOf(m.channel); return c ? String(c.count || '') : ''; }
    if (m.row) {
      var rp = String(m.row).split('|');
      var raw = channelRowValue(rp[0], rp.slice(1).join('|'));
      return m.short === 'num' ? shortNum(raw).t : raw;
    }
    if (m.auto) {
      var g = state.data.goal || {};
      if (m.auto === 'tools') return (state.data.miniTools || []).length + '종';
      if (m.auto === 'confirmed') return money(g.confirmed) + '원';
      if (m.auto === 'goalShort') return Math.round((Number(g.amount) || 0) / 10000) + '만';
      if (m.auto === 'pct') return pctLabel(g.confirmed, g.amount);
      if (m.auto === 'todayLeft') return counts().left + '건';
      if (m.auto === 'nextPay') { var np = nextPayout(); return np ? String(np.dateLabel) : ''; }
    }
    return '';
  }

  function pad2(n) { n = Number(n) || 0; return n < 10 ? '0' + n : String(n); }
  function asOfStamp() {
    var m = String(state.data.asOf || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    return m ? m[1] + '. ' + m[2] + '. ' + m[3] + '. ' + m[4] + ':' + m[5] : (state.data.asOfLabel || '');
  }
  function orgVal(v) {
    var s = String(v == null ? '' : v);
    if (/%$/.test(s)) return esc(s.slice(0, -1)) + '<em>%</em>';
    return esc(s);
  }

  // 부서 아이콘 — 모노라인 로즈골드 (id가 바뀌면 data.json 이모지로 대체)
  var ORG_ICONS = {
    content: '<svg viewBox="0 0 24 24" fill="none" stroke="#B9856E" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.5l4.5 2.5L10 14.5z" fill="#B9856E" stroke="none"/></svg>',
    commerce: '<svg viewBox="0 0 24 24" fill="none" stroke="#B9856E" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1 11.5H6L5 8Z"/><path d="M9 8V6.6a3 3 0 0 1 6 0V8"/></svg>',
    webapp: '<svg viewBox="0 0 24 24" fill="none" stroke="#B9856E" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M3 9h18"/><circle cx="6.2" cy="6.8" r=".6" fill="#B9856E" stroke="none"/><circle cx="8.6" cy="6.8" r=".6" fill="#B9856E" stroke="none"/></svg>',
    finance: '<svg viewBox="0 0 24 24" fill="none" stroke="#B9856E" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18V13M9.3 18V9M14.6 18V11M20 18V6"/></svg>',
    admin: '<svg viewBox="0 0 24 24" fill="none" stroke="#B9856E" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4.5" width="14" height="16" rx="2.6"/><path d="M9 4.5V3.2h6v1.3"/><path d="M8.6 13l2 2 4-4.2"/></svg>'
  };

  function orgTile(v, unit, label) {
    return '<div class="ob-tile"><div class="ob-tv">' + esc(v) + (unit ? '<small>' + esc(unit) + '</small>' : '') +
      '</div><div class="ob-tl">' + esc(label) + '</div></div>';
  }

  function orgDeptCard(dp, idx, wide) {
    var ms = (dp.metrics || []);
    if (!wide) ms = ms.slice(0, 2);
    var rows = ms.map(function (m) {
      return '<span class="ob-r"><span>' + esc(m.label) + '</span><b>' + orgVal(metricVal(m)) + '</b></span>';
    }).join('');
    var foot = dp.foot || dp.status || '';
    return '<button class="ob-card' + (wide ? ' wide' : '') + '" data-dept="' + esc(dp.id) + '" type="button" aria-label="' + esc(dp.name) + ' 상세 보기">' +
      '<span class="ob-no">' + pad2(idx + 1) + '</span>' +
      '<span class="ob-ic">' + (ORG_ICONS[dp.id] || '<span class="ob-emoji">' + esc(dp.icon || '•') + '</span>') + '</span>' +
      '<span class="ob-card-name">' + esc(dp.name) + '</span>' +
      '<span class="ob-card-tag">' + esc(dp.tagline || '') + '</span>' +
      (rows ? '<span class="ob-rows" style="grid-template-columns:repeat(' + (wide ? Math.max(ms.length, 1) : 1) + ',1fr)">' + rows + '</span>' : '') +
      (foot ? '<span class="ob-card-foot"><i></i>' + esc(foot) + '</span>' : '') +
    '</button>';
  }

  function orgHtml() {
    var co = state.data.company;
    if (!co) return '<p class="footnote">조직도를 준비하고 있어요.</p>';
    var depts = co.departments || [];
    var ceo = co.ceo || {};
    var chief = co.chief || {};
    var g = state.data.goal || {};
    var people = (ceo.name ? 1 : 0) + (chief.name ? 1 : 0);
    var pctText = pctLabel(g.confirmed, g.amount);
    var left = Math.max((Number(g.amount) || 0) - (Number(g.confirmed) || 0), 0);
    var avatar = (state.data.owner && state.data.owner.character) || 'assets/dandankong-avatar.jpg';
    var html = '';

    html += '<div class="ob-bar">' +
      '<span class="l"><img src="assets/moonlit-rose.png" alt=""><span>DANDANKONG CO.</span><em>단단콩 컴퍼니</em></span>' +
      '<span class="r">SEOUL · 2026</span>' +
    '</div>';

    html += '<section class="ob-hero">' +
      '<p class="ob-eyebrow">PERSONAL OFFICE · VOL. 01</p>' +
      '<h2 class="ob-h1">' + esc(ceo.name || '단단콩') + '<em>Company</em></h2>' +
      '<p class="ob-motto">' + esc(co.motto || '') + '</p>' +
      '<span class="ob-chip"><img src="assets/moonlit-rose.png" alt=""><b>MOONLIT</b><span>HOUSE BRAND</span></span>' +
    '</section>';

    html += '<section class="ob-stats">' +
      orgTile(pad2(depts.length), '개', '부서') +
      orgTile(pad2(people), '명', '인원') +
      orgTile(Math.round((Number(g.amount) || 0) / 10000), '만', '12월 목표') +
      orgTile(pctText.replace('%', ''), '%', '달성') +
    '</section>';

    html += '<div class="ob-sec"><p>THE PEOPLE</p><span>대표 1 · 총괄 1</span></div>';

    html += '<section class="ob-lead">' +
      '<button class="ob-ceo" data-org="ceo" type="button" aria-label="' + esc(ceo.name || '대표') + ' 상세 보기">' +
        '<span class="ob-pic"><img src="' + esc(avatar) + '" alt="' + esc(ceo.name || '') + '"></span>' +
        '<span class="ob-who">' +
          '<span class="ob-ceo-chip">' + esc(ceo.role || 'CEO · 대표이사') + '</span>' +
          '<span class="ob-ceo-name">' + esc(ceo.name || '단단콩') + '</span>' +
          '<span class="ob-ceo-note">' + esc(ceo.note || '') + '</span>' +
        '</span>' +
      '</button>' +
      '<span class="ob-divider" aria-hidden="true"></span>' +
      '<button class="ob-chief" data-org="chief" type="button" aria-label="' + esc(chief.name || '구름이') + ' 상세 보기">' +
        '<span class="ob-av"><svg viewBox="0 0 24 24" fill="none" stroke="#B9856E" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h9.2a3.8 3.8 0 0 0 .5-7.57A5.6 5.6 0 0 0 6.1 10.4 3.8 3.8 0 0 0 7 18Z"/></svg></span>' +
        '<span class="ob-t"><b>' + esc(chief.name || '구름이') + '</b><em>' + esc(chief.role || '실무 총괄') + '</em>' +
          '<span>' + esc(chief.note || '') + '</span></span>' +
        '<span class="ob-badge">CHIEF</span>' +
      '</button>' +
    '</section>';

    html += '<div class="ob-sec"><p>DEPARTMENTS</p><span>' + depts.length + '개 부서 현황</span></div>';

    html += '<section class="ob-grid">' + depts.map(function (dp, i) {
      var wide = depts.length % 2 === 1 && i === depts.length - 1;
      return orgDeptCard(dp, i, wide);
    }).join('') + '</section>';

    html += '<section class="ob-quote">' +
      '<span class="ob-mark">“</span>' +
      '<p>작은 회사지만, 숫자는 <b>전부 진짜</b>예요.<br>이 조직도는 매일 아침 실제 기록으로 다시 쓰입니다.</p>' +
      '<span class="ob-sig">Dandankong Co.</span>' +
    '</section>';

    html += '<p class="ob-foot">' + esc(g.confirmedLabel || '12월 입금 확정') + ' <b>' + money(g.confirmed) + '원</b> · 남은 목표 ' + money(left) + '원<br>' +
      esc(asOfStamp()) + ' 기준 확인값</p>';

    return html;
  }

  function renderOrg() {
    if (!el.org) return;
    el.org.innerHTML = orgHtml();
  }

  function companyStripHtml() {
    var co = state.data.company;
    if (!co) return '';
    return '<button class="co-strip" data-goto="org" type="button">' +
      '<span class="co-strip-ic">🏢</span>' +
      '<span class="co-strip-t"><b>' + esc(co.name || '단단콩 컴퍼니') + '</b>' +
        '<span>' + esc(co.nameEn || '') + ' · 부서 ' + (co.departments || []).length + '개 현황판</span></span>' +
      '<span class="co-strip-go">조직도 <em>→</em></span>' +
    '</button>';
  }

  function ceoRows(co) {
    var g = state.data.goal || {};
    var c = counts();
    return [
      { name: '역할', value: '최종 결재', note: '방향 결정 · 발행과 결제는 대표님이 직접' },
      { name: '12월 목표', value: money(g.amount) + '원', note: '확정 ' + money(g.confirmed) + '원 · 남은 ' + money(Math.max(g.amount - g.confirmed, 0)) + '원' },
      { name: '오늘 대표님 몫', value: c.left + '건', note: '남은 마감 ' + c.left + '건 · 완료 ' + c.done + '/' + c.total },
      { name: '부서', value: (co.departments || []).length + '개', note: '그 아래에서 제가 5개 부서를 동시에 굴려요' }
    ];
  }

  function chiefRows(co) {
    var c = counts();
    var camp = channelOf('campaign');
    return [
      { name: '역할', value: '실무 총괄', note: '5개 부서 동시 운영 · 보고는 여기로' },
      { name: '운영 중', value: (state.data.miniTools || []).length + ' 웹앱', note: '채널 ' + (state.data.channels || []).length + '개 · 부서 ' + (co.departments || []).length + '개' },
      { name: '챙기는 마감', value: c.left + '건', note: '오늘 남은 마감 · 체험단 ' + (camp ? camp.count : '-') },
      { name: '갱신', value: '매일 아침', note: '아침 스캔 뒤 이 판을 최신으로 맞춰요' }
    ];
  }

  function openPersonSheet(icon, person, rows, foot) {
    var body = '<div class="t-lavender">' +
      '<div class="sheet-head">' +
        '<span class="sheet-icon">' + icon + '</span>' +
        '<div><div class="sheet-kicker">' + esc(person.role || '') + '</div>' +
        '<h3 id="sheetTitle">' + esc(person.name || '') + '</h3></div>' +
      '</div>' +
      (person.note ? '<p class="sheet-lead">' + esc(person.note) + '</p>' : '') +
      rows.map(function (r) {
        return '<div class="sheet-row">' +
          '<div class="k"><b>' + esc(r.name) + '</b>' + (r.note ? '<span>' + esc(r.note) + '</span>' : '') + '</div>' +
          '<div class="v">' + esc(r.value) + '</div>' +
        '</div>';
      }).join('') +
      '<div class="sheet-foot">' + esc(foot) + '</div>' +
    '</div>' +
    '<button class="sheet-close" data-close type="button">닫기</button>';
    showSheet(body);
  }

  function openOrg(kind, id) {
    var co = state.data.company;
    if (!co) return;
    if (kind === 'ceo') {
      return openPersonSheet('👑', co.ceo, ceoRows(co), '결재할 일은 여기에 모아 둘게요. 대표님 결정이 필요한 건 바로 올라오게 할게요.');
    }
    if (kind === 'chief') {
      return openPersonSheet('☁️', co.chief, chiefRows(co), '부서 카드를 누르면 그 팀의 상세 현황을 볼 수 있어요.');
    }
    var dp = (co.departments || []).filter(function (x) { return x.id === id; })[0];
    if (!dp) return;
    var body = '<div class="t-' + esc(dp.tint || 'lavender') + '">' +
      '<div class="sheet-head">' +
        '<span class="sheet-icon">' + esc(dp.icon || '•') + '</span>' +
        '<div><div class="sheet-kicker">' + esc(co.name || '') + ' · ' + esc(dp.tagline || '') + '</div>' +
        '<h3 id="sheetTitle">' + esc(dp.detailTitle || dp.name) + '</h3></div>' +
      '</div>' +
      (dp.detailLead ? '<p class="sheet-lead">' + esc(dp.detailLead) + '</p>' : '') +
      (dp.rows || []).map(function (r) {
        return '<div class="sheet-row">' +
          '<div class="k"><b>' + esc(r.name) + '</b>' + (r.note ? '<span>' + esc(r.note) + '</span>' : '') + '</div>' +
          '<div class="v">' + esc(r.value) + '</div>' +
        '</div>';
      }).join('') +
      (dp.footnote ? '<div class="sheet-foot">' + esc(dp.footnote) + '</div>' : '') +
    '</div>' +
    '<button class="sheet-close" data-close type="button">닫기</button>';
    showSheet(body);
  }

  /* ── 수익·정산 ── */
  function payoutRow(p) {
    var dd = dday(p.date);
    return '<div class="row">' +
      '<div class="row-date">' + esc(p.dateLabel) + '</div>' +
      '<div class="row-main">' +
        '<div class="row-name">' + esc(p.name) + '</div>' +
        '<div class="row-note">' + esc(p.status) + ' · <span class="dday ' + dd.cls + '">' + esc(dd.label) + '</span></div>' +
      '</div>' +
      '<div class="row-amount">' + money(p.amount) + '원</div>' +
    '</div>';
  }

  function renderMoney() {
    var d = state.data;
    var g = d.goal;
    var pointsTotal = g.points.reduce(function (a, p) { return a + num(p.value); }, 0);
    var curMonth = String(g.month || (d.asOf || '')).slice(0, 7);
    var curPayouts = (g.payouts || []).filter(function (p) { return String(p.date).slice(0, 7) === curMonth; });
    var laterPayouts = (g.payouts || []).filter(function (p) { return String(p.date).slice(0, 7) !== curMonth; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var laterSum = laterPayouts.reduce(function (a, p) { return a + Number(p.amount || 0); }, 0);

    var html = '';
    html += '<div class="card money-head">' +
        '<div class="money-label">' + esc(g.label) + '</div>' +
        '<div class="money-amount">' + money(g.amount) + '<small>원</small></div>' +
        '<div class="track"><div class="fill" style="width:' + Math.max(pct(g.confirmed, g.amount), 1.2).toFixed(2) + '%"></div>' +
          '<div class="knob" style="left:max(' + Math.max(pct(g.confirmed, g.amount), 1.2).toFixed(2) + '%,16px)"></div></div>' +
        '<div class="money-split">' +
          '<div>확정<b>' + money(g.confirmed) + '원</b></div>' +
          '<div>남은 목표<b>' + money(Math.max(g.amount - g.confirmed, 0)) + '원</b></div>' +
          '<div>달성률<b>' + pctLabel(g.confirmed, g.amount) + '</b></div>' +
        '</div>' +
      '</div>';

    html += '<div class="sec-head"><h2>입금 예정</h2><span class="sec-all">' + money(g.confirmed) + '원</span></div>';
    html += '<div class="card" style="margin-bottom:12px">' + (curPayouts.length
      ? curPayouts.map(payoutRow).join('')
      : '<p class="empty">이번 달 입금 예정이 없어요.</p>') + '</div>';

    if (laterPayouts.length) {
      html += '<div class="sec-head"><h2>다음 달 입금</h2><span class="sec-all">' + money(laterSum) + '원</span></div>';
      html += '<div class="card" style="margin-bottom:12px">' + laterPayouts.map(payoutRow).join('') + '</div>' +
        '<p class="footnote" style="margin:-4px 0 12px">다음 달 입금은 <b>가계부의 그 달 탭</b>에 함께 담겨 있어요.</p>';
    }

    html += '<div class="sec-head"><h2>미입금 · 문의 중</h2></div>';
    html += '<div class="card">' + (g.pending.length ? g.pending.map(function (p) {
      return '<div class="row">' +
        '<div class="row-date warn">확인</div>' +
        '<div class="row-main">' +
          '<div class="row-name">' + esc(p.name) + '</div>' +
          '<div class="row-note">' + esc(p.status) + (p.note ? ' · ' + esc(p.note) : '') + '</div>' +
        '</div>' +
        '<div class="row-amount muted">' + money(p.amount) + '원</div>' +
      '</div>';
    }).join('') : '<p class="empty">지금은 없어요.</p>') + '</div>';

    html += '<div class="sec-head"><h2>적립 중인 포인트</h2><span class="sec-all">' + money(pointsTotal) + 'P</span></div>';
    html += '<div class="card"><div class="pill-wrap">' + g.points.map(function (p) {
      return '<span class="pill">' + esc(p.name) + '<b>' + esc(p.value) + '</b></span>';
    }).join('') + '</div>' +
      '<p class="footnote">포인트는 출금 조건이 되면 입금 예정에 잡혀요.</p></div>';

    html += '<p class="footnote">' + esc(d.asOfNote) + '</p>';
    el.money.innerHTML = html;
  }

  /* ── 할 일·마감 ── */
  function renderTodo() {
    var d = state.data;
    var c = counts();

    var html = '';
    html += '<div class="sec-head" style="margin-top:4px">' +
      '<h2>' + esc(d.today.label) + ' 마감 <span class="n">' + c.left + ' 남음</span></h2>' +
      '<span class="sec-all">' + c.done + ' / ' + c.total + ' 완료</span></div>';
    html += '<div class="items">' + d.today.items.map(function (it, i) { return itemHtml(it, i); }).join('') + '</div>';
    html += nextPillHtml();

    html += '<div class="sec-head" style="margin-top:16px"><h2>다가오는 일정</h2></div>';
    html += '<div class="card"><div class="timeline">' + d.upcoming.map(function (u) {
      var dd = dday(u.date);
      return '<div class="tl-item">' +
        '<span class="tl-dot ' + esc(u.tone || '') + '"></span>' +
        '<div class="tl-body">' +
          '<div class="tl-title">' + esc(u.title) + '</div>' +
          '<div class="tl-meta">' + esc(u.dateLabel) + ' · ' + esc(dd.label) + '</div>' +
        '</div>' +
      '</div>';
    }).join('') + '</div></div>';

    var camp = (d.channels || []).filter(function (x) { return x.id === 'campaign'; })[0];
    if (camp) {
      html += '<div class="sec-head"><h2>체험단 · 기자단</h2><span class="sec-all">' + esc(camp.count) + '</span></div>';
      html += '<div class="card">' +
        '<div class="pill-wrap">' + (camp.rows || []).slice(0, 3).map(function (r) {
          return '<span class="pill">' + esc(r.name) + '<b>' + esc(r.value) + '</b></span>';
        }).join('') + '</div>' +
        '<button class="sheet-close" style="margin-top:12px" data-channel="campaign" type="button">체험단 자세히 보기</button>' +
      '</div>';
    }

    html += '<p class="footnote">' + esc(d.asOfNote) + '</p>';
    el.todo.innerHTML = html;
  }

  /* ── 가계부 (브라우저 localStorage 전용) ── */
  var LEDGER_CATS = {
    expense: [
      { id: 'food', name: '식비·카페', ic: '☕', c: '#FF8FA6' },
      { id: 'snack', name: '간식', ic: '🍪', c: '#FFB480' },
      { id: 'life', name: '생활·쇼핑', ic: '🛍️', c: '#B18BFF' },
      { id: 'transit', name: '교통·통신', ic: '🚌', c: '#5FCBB2' },
      { id: 'fixed', name: '고정비', ic: '🏠', c: '#F2B45C' },
      { id: 'etc-e', name: '기타 지출', ic: '✨', c: '#9C8AB8' }
    ],
    income: [
      { id: 'side', name: '부수입', ic: '💰', c: '#5FCBB2' },
      { id: 'settle', name: '정산', ic: '🧾', c: '#B18BFF' },
      { id: 'etc-i', name: '기타 수입', ic: '🎁', c: '#FFB480' }
    ]
  };

  function ldUid() {
    return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function ldMonthLabel(ym) {
    return Number(String(ym).slice(0, 4)) + '년 ' + Number(String(ym).slice(5, 7)) + '월';
  }
  function ldCat(type, id) {
    var arr = LEDGER_CATS[type] || LEDGER_CATS.expense;
    for (var i = 0; i < arr.length; i++) { if (arr[i].id === id) return arr[i]; }
    return arr[0];
  }
  function ldNorm(e) {
    if (!e || typeof e !== 'object') return null;
    var date = String(e.date || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    var type = e.type === 'income' ? 'income' : 'expense';
    var amount = Math.abs(num(e.amount));
    if (!amount) return null;
    return {
      id: String(e.id || ldUid()),
      date: date,
      type: type,
      cat: ldCat(type, e.cat).id,
      amount: amount,
      memo: String(e.memo || '').slice(0, 60),
      src: e.src === 'settle' ? 'settle' : '',
      ts: Number(e.ts) || 0
    };
  }
  function ldLoad() {
    var out = [];
    try {
      var raw = JSON.parse(localStorage.getItem(LEDGER_KEY) || 'null');
      var list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.entries) ? raw.entries : []);
      list.forEach(function (e) { var n = ldNorm(e); if (n) out.push(n); });
      if (raw && raw.sync && typeof raw.sync === 'object') {
        if (raw.sync.deleted && typeof raw.sync.deleted === 'object') ldStore.deleted = raw.sync.deleted;
        ldStore.syncedAt = Number(raw.sync.syncedAt) || 0;
      }
    } catch (e) {}
    return out;
  }
  function ldSave() {
    try {
      localStorage.setItem(LEDGER_KEY, JSON.stringify({ version: 2, entries: state.ledger.entries, sync: ldStore }));
    } catch (e) { toast('저장 공간이 부족해서 기록을 담지 못했어요'); }
  }
  function ldDraft() {
    return { date: todayISO(), type: 'expense', cat: LEDGER_CATS.expense[0].id, memo: '', amount: '' };
  }
  function ldMonthEntries(ym) {
    return state.ledger.entries.filter(function (e) { return e.date.slice(0, 7) === ym; });
  }
  function ldTotals(list) {
    var inc = 0, exp = 0;
    list.forEach(function (e) { if (e.type === 'income') inc += e.amount; else exp += e.amount; });
    return { inc: inc, exp: exp, bal: inc - exp };
  }

  /* ── data.json 입금 내역 → 가계부 '정산' 수입 ── */
  function ldSettleList() {
    var g = (state.data && state.data.goal) || {};
    return (g.payouts || []).filter(function (p) {
      return p && p.id && /^\d{4}-\d{2}-\d{2}$/.test(String(p.date || '').slice(0, 10)) && Number(p.amount) > 0;
    }).map(function (p) {
      var date = String(p.date).slice(0, 10);
      var label = String(p.dateLabel || (date.slice(5, 7) + '/' + date.slice(8, 10))).replace(/-/g, '/');
      var done = /입금\s*완료/.test(String(p.status || ''));
      return {
        id: String(p.id),
        date: date,
        amount: Number(p.amount),
        memo: String(p.name || '정산') + ' (' + label + ' ' + (done ? '입금완료' : '입금예정') + ')'
      };
    });
  }
  function ldTimeLabel(ts) {
    if (!ts) return '';
    var d = new Date(Number(ts));
    var p2 = function (n) { return ('0' + n).slice(-2); };
    return (d.getMonth() + 1) + '/' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  // 고정 id 로 맞추기만 해요 — 지운 항목(ldStore.deleted)은 다시 담지 않아요.
  // data.json 에서 사라진 정산(자동 행)은 같이 정리해서 같은 입금이 두 번 잡히지 않게 해요.
  function ldSyncSettlements(silent) {
    if (!state.ledger) return 0;
    if (!state.data) {
      if (!silent) toast('비서실 데이터를 아직 불러오지 못했어요');
      return 0;
    }
    var list = ldSettleList();
    if (!list.length) {
      if (!silent) toast('불러올 정산 내역이 없어요');
      return 0;
    }
    var byId = {};
    state.ledger.entries.forEach(function (e) { byId[e.id] = e; });
    var added = 0, updated = 0, skipped = 0;
    list.forEach(function (s, i) {
      if (ldStore.deleted[s.id]) { skipped++; return; }
      var ex = byId[s.id];
      if (ex) {
        if (ex.amount !== s.amount || ex.date !== s.date || ex.memo !== s.memo) {
          ex.amount = s.amount;
          ex.date = s.date;
          ex.memo = s.memo;
          ex.type = 'income';
          ex.cat = 'settle';
          ex.src = 'settle';
          updated++;
        }
        return;
      }
      state.ledger.entries.push({
        id: s.id,
        date: s.date,
        type: 'income',
        cat: 'settle',
        amount: s.amount,
        memo: s.memo,
        src: 'settle',
        ts: Date.now() + i
      });
      added++;
    });
    var live = {};
    list.forEach(function (s) { live[s.id] = 1; });
    var removed = 0;
    state.ledger.entries = state.ledger.entries.filter(function (e) {
      if (e.src !== 'settle' || !/^settle-/.test(String(e.id))) return true;
      if (live[e.id]) return true;
      removed++;
      return false;
    });
    ldStore.syncedAt = Date.now();
    ldSave();
    if (added || updated || removed) renderLedger();
    if (!silent) {
      var msg = [];
      if (added) msg.push(added + '건 추가');
      if (updated) msg.push(updated + '건 갱신');
      if (removed) msg.push(removed + '건 정리');
      toast(msg.length ? '정산 내역 ' + msg.join(' · ') + ' 완료' : (skipped === list.length ? '지워 둔 정산만 있어서 그대로 뒀어요' : '정산 내역이 이미 최신이에요'));
    }
    return added + updated;
  }

  function ldRow(e) {
    var c = ldCat(e.type, e.cat);
    var p = String(e.date).split('-');
    var day = Number(p[1]) + '.' + Number(p[2]);
    return '<div class="ld-row">' +
      '<span class="ld-ic" style="background:' + c.c + '26;color:' + c.c + '">' + esc(c.ic) + '</span>' +
      '<div class="ld-mid">' +
        '<div class="ld-name">' + esc(c.name) + '</div>' +
        '<div class="ld-memo">' + day + (e.memo ? ' · ' + esc(e.memo) : '') + '</div>' +
      '</div>' +
      '<div class="ld-val' + (e.type === 'income' ? ' inc' : '') + '">' + (e.type === 'income' ? '+' : '−') + money(e.amount) + '원</div>' +
      '<button class="ld-del" type="button" data-ld-del="' + esc(e.id) + '" aria-label="이 기록 삭제">✕</button>' +
    '</div>';
  }

  function renderLedger() {
    if (!state.ledger || !el.ledger) return;
    var L = state.ledger;
    var thisMonth = todayISO().slice(0, 7);
    var list = ldMonthEntries(L.month).sort(function (a, b) {
      return a.date === b.date ? b.ts - a.ts : (a.date < b.date ? 1 : -1);
    });
    var t = ldTotals(list);
    var f = L.draft;
    var html = '';

    html += '<p class="ld-owner">🔒 내 기기(브라우저)에만 안전하게 저장돼요</p>';

    html += '<div class="ld-month">' +
        '<button type="button" data-ld-nav="-1" aria-label="이전 달">‹</button>' +
        '<b>' + esc(ldMonthLabel(L.month)) + '</b>' +
        '<button type="button" data-ld-nav="1" aria-label="다음 달">›</button>' +
      '</div>';
    if (L.month !== thisMonth) {
      html += '<button class="ld-back-today" type="button" data-ld-today="1">이번 달로 돌아가기</button>';
    }

    html += '<div class="card ld-sum">' +
        '<div class="ld-sumtop">' +
          '<span class="ld-lab">' + (L.month === thisMonth ? '이번 달' : esc(ldMonthLabel(L.month))) + ' 잔액</span>' +
          '<span class="ld-badge' + (t.bal < 0 ? ' neg' : '') + '">' + (t.bal < 0 ? '지출이 더 많아요' : (t.bal > 0 ? '남은 돈이 있어요' : '기록을 시작해요')) + '</span>' +
        '</div>' +
        '<p class="ld-bal' + (t.bal < 0 ? ' neg' : '') + '">' + money(t.bal) + '<small>원</small></p>' +
        '<div class="money-split">' +
          '<div>수입 합계<b>' + money(t.inc) + '원</b></div>' +
          '<div>지출 합계<b>' + money(t.exp) + '원</b></div>' +
          '<div>잔액<b>' + money(t.bal) + '원</b></div>' +
        '</div>' +
      '</div>';

    var settles = ldSettleList();
    var goneCount = Object.keys(ldStore.deleted || {}).length;
    html += '<div class="card ld-sync">' +
        '<div class="ld-sync-head">' +
          '<span class="ld-sync-ic">🧾</span>' +
          '<div class="ld-sync-txt">' +
            '<b>정산 내역</b>' +
            '<span>' + (state.data ? 'data.json 입금 내역 ' + settles.length + '건과 맞춰 둬요' : '비서실 데이터를 불러오는 중이에요') + '</span>' +
          '</div>' +
        '</div>' +
        '<button class="ld-sync-btn" type="button" data-ld="settle-sync">정산 내역 동기화</button>' +
        (goneCount ? '<button class="ld-sync-undo" type="button" data-ld="settle-restore">지운 정산 ' + goneCount + '건 다시 담기</button>' : '') +
        '<p class="ld-sync-when">' + (ldStore.syncedAt ? '마지막 동기화 ' + esc(ldTimeLabel(ldStore.syncedAt)) + ' · ' : '') + '지운 정산은 다시 담지 않아요</p>' +
      '</div>';

    html += '<form class="card ld-form" id="ldForm" autocomplete="off">' +
        '<div class="ld-frow">' +
          '<div class="ld-seg" role="group" aria-label="구분">' +
            '<button type="button" data-ld-type="expense" class="' + (f.type === 'expense' ? 'on' : '') + ' ' + (f.type === 'expense' ? 'exp' : '') + '">지출</button>' +
            '<button type="button" data-ld-type="income" class="' + (f.type === 'income' ? 'on' : '') + ' ' + (f.type === 'income' ? 'inc' : '') + '">수입</button>' +
          '</div>' +
          '<input class="ld-date" type="date" data-ld-field="date" value="' + esc(f.date) + '" aria-label="날짜">' +
        '</div>' +
        '<div class="ld-amt">' +
          '<input type="text" inputmode="numeric" data-ld-field="amount" value="' + esc(f.amount ? money(f.amount) : '') + '" placeholder="0" aria-label="금액">' +
          '<span>원</span>' +
        '</div>' +
        '<div class="ld-frow">' +
          '<select class="ld-inp ld-sel" data-ld-field="cat" aria-label="카테고리">' +
            LEDGER_CATS[f.type].map(function (c) {
              return '<option value="' + c.id + '"' + (c.id === f.cat ? ' selected' : '') + '>' + esc(c.ic + ' ' + c.name) + '</option>';
            }).join('') +
          '</select>' +
          '<input class="ld-inp ld-memo-in" type="text" data-ld-field="memo" value="' + esc(f.memo) + '" placeholder="메모 (선택)" maxlength="40" aria-label="메모">' +
        '</div>' +
        '<button class="ld-add" type="submit">기록 추가</button>' +
      '</form>';

    html += '<div class="sec-head" style="margin-top:6px">' +
        '<h2>내역 <span class="n">' + list.length + '</span></h2>' +
        '<span class="sec-all">' + esc(ldMonthLabel(L.month)) + '</span></div>';
    html += list.length
      ? '<div class="ld-list">' + list.map(ldRow).join('') + '</div>'
      : '<div class="card"><p class="empty">아직 기록이 없어요.<br>위에 오늘 쓴 돈을 적어 보세요.</p></div>';

    var byCat = {};
    list.forEach(function (e) {
      if (e.type !== 'expense') return;
      byCat[e.cat] = (byCat[e.cat] || 0) + e.amount;
    });
    var catRows = Object.keys(byCat).map(function (k) {
      return { cat: ldCat('expense', k), amount: byCat[k] };
    }).sort(function (a, b) { return b.amount - a.amount; });

    if (catRows.length) {
      html += '<div class="sec-head" style="margin-top:14px"><h2>카테고리별 지출</h2><span class="sec-all">' + money(t.exp) + '원</span></div>';
      html += '<div class="card ld-cats">' + catRows.map(function (r) {
        var w = Math.max(pct(r.amount, t.exp), 2).toFixed(2);
        return '<div class="ld-cat">' +
          '<span class="cn">' + esc(r.cat.ic + ' ' + r.cat.name) + '</span>' +
          '<span class="ct"><i style="width:' + w + '%;background:linear-gradient(90deg,' + r.cat.c + 'AA,' + r.cat.c + ')"></i></span>' +
          '<span class="cv">' + money(r.amount) + '<em>' + pctLabel(r.amount, t.exp) + '</em></span>' +
        '</div>';
      }).join('') + '</div>';
    }

    html += '<div class="sec-head" style="margin-top:14px"><h2>백업</h2><span class="sec-all">다른 기기로 옮길 때</span></div>';
    html += '<div class="card ld-tools">' +
        '<button type="button" data-ld="export">JSON 내보내기</button>' +
        '<button type="button" data-ld="import">JSON 불러오기</button>' +
        '<input id="ldFile" type="file" accept=".json,application/json" hidden>' +
        '<p class="footnote" style="margin-top:10px">가계부 기록은 <b>이 브라우저에만</b> 저장돼요. GitHub에 올라가는 data.json에는 아무 기록도 담기지 않아요. 기기를 바꾸거나 브라우저 기록을 지우기 전에 내보내 두면 안전해요.</p>' +
      '</div>';

    el.ledger.innerHTML = html;
  }

  function ldSubmit() {
    var form = document.getElementById('ldForm');
    if (!form) return;
    var f = state.ledger.draft;
    var amountEl = form.querySelector('[data-ld-field="amount"]');
    var dateEl = form.querySelector('[data-ld-field="date"]');
    var catEl = form.querySelector('[data-ld-field="cat"]');
    var memoEl = form.querySelector('[data-ld-field="memo"]');
    var amount = num(amountEl ? amountEl.value : f.amount);
    var date = (dateEl && dateEl.value) || f.date || todayISO();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) date = todayISO();
    if (!amount) {
      toast('금액을 먼저 입력해 주세요');
      if (amountEl) amountEl.focus();
      return;
    }
    var entry = {
      id: ldUid(),
      date: date,
      type: f.type,
      cat: ldCat(f.type, catEl ? catEl.value : f.cat).id,
      amount: amount,
      memo: (memoEl ? memoEl.value : '').trim().slice(0, 60),
      ts: Date.now()
    };
    state.ledger.entries.push(entry);
    ldSave();
    state.ledger.month = entry.date.slice(0, 7);
    state.ledger.draft = { date: entry.date, type: entry.type, cat: entry.cat, memo: '', amount: '' };
    renderLedger();
    toast((entry.type === 'income' ? '수입 ' : '지출 ') + money(entry.amount) + '원 기록했어요');
  }

  function ldDelete(id) {
    var target = null;
    state.ledger.entries.forEach(function (e) { if (e.id === id) target = e; });
    var before = state.ledger.entries.length;
    state.ledger.entries = state.ledger.entries.filter(function (e) { return e.id !== id; });
    if (state.ledger.entries.length === before) return;
    var settled = !!(target && (target.src === 'settle' || /^settle-/.test(target.id)));
    if (settled) ldStore.deleted[id] = 1;   // 자동 동기화로 되살아나지 않게 기록
    ldSave();
    renderLedger();
    toast(settled ? '정산 기록을 지웠어요 · 다시 담지 않아요' : '기록을 지웠어요');
  }

  function ldMove(delta) {
    var p = state.ledger.month.split('-');
    var y = Number(p[0]), m = Number(p[1]) - 1 + delta;
    var d = new Date(y, m, 1);
    state.ledger.month = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2);
    renderLedger();
  }

  function ldExport() {
    var payload = {
      app: 'dandankong-office',
      kind: 'ledger',
      version: 1,
      exportedAt: new Date().toISOString(),
      entries: state.ledger.entries.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; })
    };
    var url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = '가계부-' + todayISO() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    toast('가계부 파일을 내려받았어요');
  }

  function ldImport(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var added = 0;
      try {
        var raw = JSON.parse(String(reader.result));
        var list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.entries) ? raw.entries : null);
        if (!list) throw new Error('bad file');
        var ids = {};
        state.ledger.entries.forEach(function (e) { ids[e.id] = true; });
        list.forEach(function (e) {
          var n = ldNorm(e);
          if (!n || ids[n.id]) return;
          n.ts = n.ts || Date.now() + added;
          ids[n.id] = true;
          state.ledger.entries.push(n);
          added++;
        });
      } catch (err) {
        toast('가계부 파일을 읽지 못했어요');
        return;
      }
      if (!added) { toast('새로 담을 기록이 없었어요'); return; }
      ldSave();
      renderLedger();
      toast(added + '건을 불러왔어요');
    };
    reader.readAsText(file);
  }

  /* ── 바텀 시트 ── */
  function openChannel(id) {
    var c = (state.data.channels || []).filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    var body =
      '<div class="t-' + esc(c.tint || 'lavender') + '">' +
        '<div class="sheet-head">' +
          '<span class="sheet-icon">' + esc(c.icon || '') + '</span>' +
          '<div><div class="sheet-kicker">' + esc(c.summary || c.count || '') + '</div><h3 id="sheetTitle">' + esc(c.detailTitle || c.name) + '</h3></div>' +
        '</div>' +
        (c.detailLead ? '<p class="sheet-lead">' + esc(c.detailLead) + '</p>' : '') +
        (c.rows || []).map(function (r) {
          return '<div class="sheet-row">' +
            '<div class="k"><b>' + esc(r.name) + '</b>' + (r.note ? '<span>' + esc(r.note) + '</span>' : '') + '</div>' +
            (r.href
              ? '<a class="v sheet-link" href="' + esc(r.href) + '" target="_blank" rel="noopener">' + esc(r.value) + ' <em>↗</em></a>'
              : '<div class="v">' + esc(r.value) + '</div>') +
          '</div>';
        }).join('') +
        (c.footnote ? '<div class="sheet-foot">' + esc(c.footnote) + '</div>' : '') +
      '</div>' +
      '<button class="sheet-close" data-close type="button">닫기</button>';
    showSheet(body);
  }

  function openInstall() {
    var body =
      '<div class="t-lavender">' +
        '<div class="sheet-head"><span class="sheet-icon">＋</span>' +
          '<div><div class="sheet-kicker">홈 화면에 두고 쓰기</div><h3 id="sheetTitle">앱처럼 설치하기</h3></div></div>' +
        '<p class="sheet-lead">주소창 없이 전체 화면으로 열려요. 한 번만 해 두면 다음부터 아이콘만 누르면 돼요.</p>' +
        '<div class="install-step"><span class="step-num">1</span><div class="step-text"><b>안드로이드</b> — Chrome에서 이 페이지를 연 뒤 오른쪽 위 ⋮ → <b>홈 화면에 추가</b></div></div>' +
        '<div class="install-step"><span class="step-num">2</span><div class="step-text"><b>아이폰</b> — Safari 하단 공유 버튼 → <b>홈 화면에 추가</b></div></div>' +
        '<div class="install-step"><span class="step-num">3</span><div class="step-text">홈에 생긴 <b>월500 비서실</b> 아이콘을 누르면 앱처럼 열려요.</div></div>' +
        '<div class="sheet-foot">구름이가 아이콘이에요. 홈 화면에서 바로 채널 현황과 오늘 마감을 볼 수 있어요.</div>' +
      '</div>' +
      '<button class="sheet-close" data-close type="button">닫기</button>';
    showSheet(body);
  }

  function showSheet(html) {
    el.sheetBody.innerHTML = html;
    el.sheet.hidden = false;
    el.backdrop.hidden = false;
    requestAnimationFrame(function () { el.sheet.classList.add('open'); });
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    el.sheet.classList.remove('open');
    el.backdrop.hidden = true;
    document.body.style.overflow = '';
    setTimeout(function () { if (!el.sheet.classList.contains('open')) el.sheet.hidden = true; }, 300);
  }

  /* ── 탭 ── */
  function setTab(tab) {
    if (!el[tab]) tab = 'home';   // 화면과 스크립트 버전이 잠시 엇갈려도 빈 화면이 되지 않게
    state.tab = tab;
    document.body.classList.toggle('org-mode', tab === 'org');
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', tab === 'org' ? '#F3E6EA' : '#F5EDFF');
    ['home', 'money', 'org', 'todo', 'ledger'].forEach(function (k) {
      var view = el[k];
      var on = k === tab;
      view.hidden = !on;
      var btn = document.getElementById('tab-' + k);
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    el.main.scrollTop = 0;
  }

  function render() {
    el.brandKicker.textContent = (state.data.owner.greeting || '비서실') + ' · ' + (state.data.asOfLabel || '');
    el.brandTitle.innerHTML = esc(state.data.owner.appName || '') + ' <span>' + esc(state.data.owner.appSubName || '') + '</span>';
    state.checked = loadChecks(state.data.today.date);
    renderHome();
    renderMoney();
    renderOrg();
    renderTodo();
    try { ldSyncSettlements(true); } catch (e) { console.error('ledger sync', e); }
    try { renderLedger(); } catch (e) { console.error('ledger render', e); }
    setTab(state.tab);
  }

  /* ── 이벤트 ── */
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-tab],[data-goto],[data-channel],[data-org],[data-dept],[data-close],[data-todo],[data-ld],[data-ld-type],[data-ld-nav],[data-ld-today],[data-ld-del]') : null;
    if (!t) return;

    if (t.hasAttribute('data-tab')) { setTab(t.getAttribute('data-tab')); return; }
    if (t.hasAttribute('data-goto')) { setTab(t.getAttribute('data-goto')); return; }
    if (t.hasAttribute('data-close')) { closeSheet(); return; }
    if (t.hasAttribute('data-channel')) { openChannel(t.getAttribute('data-channel')); return; }
    if (t.hasAttribute('data-org')) { openOrg(t.getAttribute('data-org')); return; }
    if (t.hasAttribute('data-dept')) { openOrg('dept', t.getAttribute('data-dept')); return; }
    if (t.hasAttribute('data-ld-nav')) { ldMove(Number(t.getAttribute('data-ld-nav')) || 0); return; }
    if (t.hasAttribute('data-ld-today')) { state.ledger.month = todayISO().slice(0, 7); renderLedger(); return; }
    if (t.hasAttribute('data-ld-del')) { ldDelete(t.getAttribute('data-ld-del')); return; }
    if (t.hasAttribute('data-ld-type')) {
      var next = t.getAttribute('data-ld-type') === 'income' ? 'income' : 'expense';
      var dr = state.ledger.draft;
      dr.type = next;
      if (!LEDGER_CATS[next].some(function (c) { return c.id === dr.cat; })) dr.cat = LEDGER_CATS[next][0].id;
      renderLedger();
      return;
    }
    if (t.hasAttribute('data-ld')) {
      var act = t.getAttribute('data-ld');
      if (act === 'export') { ldExport(); return; }
      if (act === 'settle-sync') { ldSyncSettlements(false); return; }
      if (act === 'settle-restore') {
        if (!Object.keys(ldStore.deleted || {}).length) { toast('되살릴 정산이 없어요'); return; }
        ldStore.deleted = {};
        ldSyncSettlements(false);
        return;
      }
      if (act === 'import') {
        var fp = document.getElementById('ldFile');
        if (fp) fp.click();
        return;
      }
      return;
    }
    if (t.hasAttribute('data-todo')) {
      var id = t.getAttribute('data-todo');
      state.checked[id] = !state.checked[id];
      saveChecks();
      renderHome();
      renderTodo();
    }
  });

  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'ldForm') { e.preventDefault(); ldSubmit(); }
  });

  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !t.getAttribute || !state.ledger) return;
    var field = t.getAttribute('data-ld-field');
    if (!field) return;
    if (field === 'amount') {
      var digits = String(t.value).replace(/[^0-9]/g, '').slice(0, 12);
      t.value = digits ? money(digits) : '';
      state.ledger.draft.amount = digits;
      return;
    }
    state.ledger.draft[field] = t.value;
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.id === 'ldFile') { ldImport(t.files && t.files[0]); return; }
    var field = t.getAttribute('data-ld-field');
    if (field && state.ledger) state.ledger.draft[field] = t.value;
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSheet();
    var t = e.target;
    if (t && t.hasAttribute && t.hasAttribute('data-todo') && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      t.click();
    }
  });

  el.backdrop.addEventListener('click', closeSheet);
  el.installBtn.addEventListener('click', openInstall);

  /* ── 시작 ── */
  try {
    state.ledger = { month: todayISO().slice(0, 7), entries: ldLoad(), draft: ldDraft() };
    renderLedger();
  } catch (e) { console.error('ledger init', e); }

  function renderError() {
    el.home.innerHTML =
      '<div class="card error-card"><div class="emoji">☁️</div>' +
      '<p>비서실 데이터를 불러오지 못했어요.<br>잠시 후 다시 열어 주세요.</p>' +
      '<button class="retry" id="retryBtn" type="button">다시 시도</button></div>';
    var r = document.getElementById('retryBtn');
    if (r) r.addEventListener('click', function () { location.reload(); });
  }

  fetch(DATA_URL, { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (data) { state.data = data; render(); })
    .catch(function (err) {
      console.error(err);
      renderError();
    });

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
