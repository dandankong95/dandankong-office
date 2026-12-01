/* 단단콩 월 500 비서실 — 앱 로직 (라벤더·피치 파스텔 위젯)
   화면에 보이는 모든 숫자·문구는 data.json 에서만 옵니다.
   매일 업데이트할 때는 data.json 만 고치면 됩니다. */
(function () {
  'use strict';

  var DATA_URL = 'data.json';
  var CHECK_KEY = 'dd-office-checks-v2';
  var won = new Intl.NumberFormat('ko-KR');
  var state = { data: null, tab: 'home', checked: {} };

  var el = {
    main: document.getElementById('main'),
    home: document.getElementById('view-home'),
    money: document.getElementById('view-money'),
    todo: document.getElementById('view-todo'),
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

  function nextPillHtml() {
    var p = (state.data.goal.payouts || [])[0];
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

    html += '<div class="sec-head"><h2>채널 <span class="n">' + (d.channels || []).length + '</span></h2>' +
      '<span class="sec-all">카드를 누르면 상세</span></div>';
    html += '<div class="grid2">' + (d.channels || []).map(channelCard).join('') + '</div>';

    html += '<div class="sec-head" style="margin-top:16px">' +
      '<h2>오늘 남은 마감 <span class="n">' + c.left + '</span></h2>' +
      '<button class="sec-all" data-goto="todo" type="button">전체 보기</button></div>';
    html += '<div class="items">' + remainingItemsHtml() + '</div>';
    html += nextPillHtml();

    html += '<p class="footnote">' + esc(d.asOfNote) + '</p>';
    el.home.innerHTML = html;
  }

  /* ── 수익·정산 ── */
  function renderMoney() {
    var d = state.data;
    var g = d.goal;
    var pointsTotal = g.points.reduce(function (a, p) { return a + num(p.value); }, 0);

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
    html += '<div class="card" style="margin-bottom:12px">' + g.payouts.map(function (p) {
      var dd = dday(p.date);
      return '<div class="row">' +
        '<div class="row-date">' + esc(p.dateLabel) + '</div>' +
        '<div class="row-main">' +
          '<div class="row-name">' + esc(p.name) + '</div>' +
          '<div class="row-note">' + esc(p.status) + ' · <span class="dday ' + dd.cls + '">' + esc(dd.label) + '</span></div>' +
        '</div>' +
        '<div class="row-amount">' + money(p.amount) + '원</div>' +
      '</div>';
    }).join('') + '</div>';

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
            '<div class="v">' + esc(r.value) + '</div>' +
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
    state.tab = tab;
    ['home', 'money', 'todo'].forEach(function (k) {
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
    renderTodo();
    setTab(state.tab);
  }

  /* ── 이벤트 ── */
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-tab],[data-goto],[data-channel],[data-close],[data-todo]') : null;
    if (!t) return;

    if (t.hasAttribute('data-tab')) { setTab(t.getAttribute('data-tab')); return; }
    if (t.hasAttribute('data-goto')) { setTab(t.getAttribute('data-goto')); return; }
    if (t.hasAttribute('data-close')) { closeSheet(); return; }
    if (t.hasAttribute('data-channel')) { openChannel(t.getAttribute('data-channel')); return; }
    if (t.hasAttribute('data-todo')) {
      var id = t.getAttribute('data-todo');
      state.checked[id] = !state.checked[id];
      saveChecks();
      renderHome();
      renderTodo();
    }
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
