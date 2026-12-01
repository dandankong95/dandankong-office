/* 단단콩 월 500 비서실 — 앱 로직
   화면에 보이는 모든 숫자·문구는 data.json 에서만 옵니다.
   매일 업데이트할 때는 data.json 만 고치면 됩니다. */
(function () {
  'use strict';

  var DATA_URL = 'data.json';
  var CHECK_KEY = 'dd-office-checks-v1';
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

  /* ── 체크 상태 저장 ── */
  function loadChecks(dateKey) {
    try {
      var raw = JSON.parse(localStorage.getItem(CHECK_KEY) || '{}');
      if (raw && raw.date === dateKey && raw.items) return raw.items;
    } catch (e) {}
    return {};
  }
  function saveChecks() {
    try {
      localStorage.setItem(CHECK_KEY, JSON.stringify({ date: state.data.today.date, items: state.checked }));
    } catch (e) {}
  }

  /* ── 오늘 할 일 마크업 ── */
  function todoList(items) {
    var done = 0;
    var rows = items.map(function (it) {
      var isDone = !!state.checked[it.id];
      if (isDone) done++;
      return (
        '<div class="todo-item tone-row' + (isDone ? ' done' : '') + '" data-todo="' + esc(it.id) + '" role="checkbox" tabindex="0" aria-checked="' + isDone + '">' +
          '<span class="check"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 16.3 5.6 12.4l-1.4 1.4 5.3 5.3L20 8.6l-1.4-1.4z"/></svg></span>' +
          '<div class="todo-text">' +
            '<div class="todo-title">' + esc(it.title) + '</div>' +
            (it.note ? '<div class="todo-note">' + esc(it.note) + '</div>' : '') +
          '</div>' +
          (it.tag ? '<span class="chip tone-' + esc(it.tone || 'sky') + '">' + esc(it.tag) + '</span>' : '') +
        '</div>'
      );
    }).join('');
    return '<div class="todo" data-total="' + items.length + '" data-done="' + done + '">' + rows + '</div>';
  }

  function progressLine(items) {
    var done = items.filter(function (it) { return state.checked[it.id]; }).length;
    return '<div class="progress-line"><span>' + done + ' / ' + items.length + ' 완료</span><b>' +
      (done === items.length ? '오늘 마감 끝!' : '남은 ' + (items.length - done) + '개') + '</b></div>';
  }

  /* ── 홈 ── */
  function renderHome() {
    var d = state.data;
    var g = d.goal;
    var pointsTotal = g.points.reduce(function (a, p) {
      return a + (parseInt(String(p.value).replace(/[^0-9]/g, ''), 10) || 0);
    }, 0);
    var pendingTotal = g.pending.reduce(function (a, p) { return a + Number(p.amount || 0); }, 0);

    var html = '';
    html +=
      '<div class="card hero">' +
        '<img class="hero-img" src="' + esc(d.owner.character) + '" alt="구름이 캐릭터">' +
        '<div class="hero-body">' +
          '<p class="hero-eyebrow">' + esc(d.asOfLabel) + '</p>' +
          '<h2 class="hero-title">' + esc(d.owner.heroTitle) + '</h2>' +
          '<div class="hero-lines">' + d.owner.heroLines.map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('') + '</div>' +
        '</div>' +
      '</div>';

    html +=
      '<div class="card">' +
        '<div class="goal-top">' +
          '<div>' +
            '<div class="goal-label">' + esc(g.label) + '</div>' +
            '<div class="goal-amount">' + money(g.amount) + '<small>원</small></div>' +
          '</div>' +
          '<span class="goal-percent">' + pctLabel(g.confirmed, g.amount) + '</span>' +
        '</div>' +
        '<div class="bar"><div class="bar-fill" style="width:' + Math.max(pct(g.confirmed, g.amount), 1.2).toFixed(2) + '%"></div></div>' +
        '<div class="goal-sub">' +
          '<span>' + esc(g.confirmedLabel) + ' <b>' + money(g.confirmed) + '원</b></span>' +
          '<span>남은 목표 <b>' + money(Math.max(g.amount - g.confirmed, 0)) + '원</b></span>' +
        '</div>' +
        '<dl class="stat-grid">' +
          '<div class="stat"><dt>' + esc(g.confirmedLabel) + '</dt><dd>' + money(g.confirmed) + '<small>원</small></dd></div>' +
          '<div class="stat"><dt>적립 중</dt><dd>' + money(pointsTotal) + '<small>P</small></dd></div>' +
          '<div class="stat"><dt>미입금 문의</dt><dd>' + money(pendingTotal) + '<small>원</small></dd></div>' +
        '</dl>' +
      '</div>';

    html +=
      '<div class="section-head"><h2>오늘 마감 · 할 일</h2>' +
        '<button class="link" data-goto="todo" type="button">전체 보기</button></div>' +
      '<div class="card">' + progressLine(d.today.items) + todoList(d.today.items) + '</div>';

    html += '<div class="section-head"><h2>채널</h2><span class="section-note">카드를 누르면 자세히</span></div>';
    html += '<div class="channel-grid">' + d.channels.map(channelCard).join('') + '</div>';
    html += '<p class="footnote">' + esc(d.asOfNote) + '</p>';

    el.home.innerHTML = html;
  }

  function channelCard(c) {
    return (
      '<button class="channel" data-channel="' + esc(c.id) + '" type="button">' +
        '<span class="channel-count">' + esc(c.count || '') + '</span>' +
        '<span class="channel-icon tone-' + esc(c.tint) + '">' + esc(c.icon) + '</span>' +
        '<span class="channel-name">' + esc(c.name) + '</span>' +
        '<span class="channel-sum">' + esc(c.summary) + '</span>' +
      '</button>'
    );
  }

  /* ── 수익·정산 ── */
  function renderMoney() {
    var d = state.data;
    var g = d.goal;

    var html = '';
    html +=
      '<div class="card money-head">' +
        '<div class="goal-label">' + esc(g.label) + '</div>' +
        '<div class="money-amount">' + money(g.amount) + '<small>원</small></div>' +
        '<div class="bar"><div class="bar-fill" style="width:' + Math.max(pct(g.confirmed, g.amount), 1.2).toFixed(2) + '%"></div></div>' +
        '<div class="money-split">' +
          '<div>확정<b>' + money(g.confirmed) + '원</b></div>' +
          '<div>남은 목표<b>' + money(Math.max(g.amount - g.confirmed, 0)) + '원</b></div>' +
          '<div>달성률<b>' + pctLabel(g.confirmed, g.amount) + '</b></div>' +
        '</div>' +
      '</div>';

    html += '<div class="section-head"><h2>입금 예정</h2><span class="section-note">' + money(g.confirmed) + '원</span></div>';
    html += '<div class="card">' + g.payouts.map(function (p) {
      var dd = dday(p.date);
      return (
        '<div class="row">' +
          '<div class="row-date">' + esc(p.dateLabel) + '</div>' +
          '<div class="row-main">' +
            '<div class="row-name">' + esc(p.name) + '</div>' +
            '<div class="row-note">' + esc(p.status) + ' · <span class="' + dd.cls + '">' + esc(dd.label) + '</span></div>' +
          '</div>' +
          '<div class="row-amount">' + money(p.amount) + '원</div>' +
        '</div>'
      );
    }).join('') + '</div>';

    html += '<div class="section-head"><h2>미입금 · 문의 중</h2></div>';
    html += '<div class="card">' + (g.pending.length ? g.pending.map(function (p) {
      return (
        '<div class="row">' +
          '<div class="row-date" style="color:#C68C1E;background:var(--amber-soft)">확인</div>' +
          '<div class="row-main">' +
            '<div class="row-name">' + esc(p.name) + '</div>' +
            '<div class="row-note">' + esc(p.status) + (p.note ? ' · ' + esc(p.note) : '') + '</div>' +
          '</div>' +
          '<div class="row-amount muted">' + money(p.amount) + '원</div>' +
        '</div>'
      );
    }).join('') : '<p class="empty">지금은 없어요.</p>') + '</div>';

    html += '<div class="section-head"><h2>적립 중인 포인트</h2></div>';
    html += '<div class="card"><div class="pill-wrap">' + g.points.map(function (p) {
      return '<span class="pill">' + esc(p.name) + '<b>' + esc(p.value) + '</b></span>';
    }).join('') + '</div>' +
      '<p class="footnote" style="margin:12px 0 0">포인트는 출금 조건이 되면 입금 예정에 잡혀요.</p></div>';

    html += '<p class="footnote">' + esc(d.asOfNote) + '</p>';

    el.money.innerHTML = html;
  }

  /* ── 할 일·마감 ── */
  function renderTodo() {
    var d = state.data;

    var html = '';
    html += '<div class="section-head" style="margin-top:6px"><h2>' + esc(d.today.label) + ' 마감</h2>' +
      '<span class="section-note">' + esc(d.today.items.length) + '개</span></div>';
    html += '<div class="card">' + progressLine(d.today.items) + todoList(d.today.items) + '</div>';

    html += '<div class="section-head"><h2>다가오는 일정</h2></div>';
    html += '<div class="card"><div class="timeline">' + d.upcoming.map(function (u) {
      var dd = dday(u.date);
      return (
        '<div class="tl-item">' +
          '<span class="tl-dot ' + esc(u.tone || '') + '"></span>' +
          '<div class="tl-body">' +
            '<div class="tl-title">' + esc(u.title) + '</div>' +
            '<div class="tl-meta">' + esc(u.dateLabel) + ' · ' + esc(dd.label) + '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('') + '</div></div>';

    var camp = d.channels.filter(function (c) { return c.id === 'campaign'; })[0];
    if (camp) {
      html += '<div class="section-head"><h2>체험단 · 기자단</h2></div>';
      html += '<div class="card">' +
        '<div class="goal-sub" style="margin-bottom:10px"><span>리뷰플로우 할 일</span><b>' + esc(camp.count) + '</b></div>' +
        '<div class="pill-wrap">' + camp.rows.slice(0, 3).map(function (r) {
          return '<span class="pill">' + esc(r.name) + '<b>' + esc(r.value) + '</b></span>';
        }).join('') + '</div>' +
        '<button class="sheet-close" style="margin-top:14px" data-channel="campaign" type="button">체험단 자세히 보기</button>' +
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
      '<div class="sheet-head">' +
        '<span class="sheet-icon tone-' + esc(c.tint) + '">' + esc(c.icon) + '</span>' +
        '<div><div class="sheet-kicker">' + esc(c.summary) + '</div><h3 id="sheetTitle">' + esc(c.detailTitle || c.name) + '</h3></div>' +
      '</div>' +
      (c.detailLead ? '<p class="sheet-lead">' + esc(c.detailLead) + '</p>' : '') +
      (c.rows || []).map(function (r) {
        return (
          '<div class="sheet-row">' +
            '<div class="k"><b>' + esc(r.name) + '</b>' + (r.note ? '<span>' + esc(r.note) + '</span>' : '') + '</div>' +
            '<div class="v">' + esc(r.value) + '</div>' +
          '</div>'
        );
      }).join('') +
      (c.footnote ? '<div class="sheet-foot">' + esc(c.footnote) + '</div>' : '') +
      '<button class="sheet-close" data-close type="button">닫기</button>';
    showSheet(body);
  }

  function openInstall() {
    var body =
      '<div class="sheet-head"><span class="sheet-icon tone-sky">＋</span>' +
        '<div><div class="sheet-kicker">홈 화면에 두고 쓰기</div><h3 id="sheetTitle">앱처럼 설치하기</h3></div></div>' +
      '<p class="sheet-lead">주소창 없이 전체 화면으로 열려요. 한 번만 해 두면 다음부터 아이콘만 누르면 돼요.</p>' +
      '<div class="install-step"><span class="step-num">1</span><div class="step-text"><b>안드로이드</b> — Chrome에서 이 페이지를 연 뒤 오른쪽 위 ⋮ → <b>홈 화면에 추가</b></div></div>' +
      '<div class="install-step"><span class="step-num">2</span><div class="step-text"><b>아이폰</b> — Safari 하단 공유 버튼 → <b>홈 화면에 추가</b></div></div>' +
      '<div class="install-step"><span class="step-num">3</span><div class="step-text">홈에 생긴 <b>월500 비서실</b> 아이콘을 누르면 앱처럼 열려요.</div></div>' +
      '<div class="sheet-foot">구름이 캐릭터가 아이콘이에요. 홈 화면에서 바로 오늘 마감을 볼 수 있어요.</div>' +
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
    el.brandKicker.textContent = state.data.owner.greeting || '비서실';
    el.brandTitle.textContent = (state.data.owner.appName || '') + ' ' + (state.data.owner.appSubName || '');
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
      t.classList.toggle('done', !!state.checked[id]);
      t.setAttribute('aria-checked', state.checked[id] ? 'true' : 'false');
      var items = state.data.today.items;
      var doneCount = items.filter(function (i) { return state.checked[i.id]; }).length;
      document.querySelectorAll('.progress-line').forEach(function (pl) {
        pl.innerHTML = '<span>' + doneCount + ' / ' + items.length + ' 완료</span><b>' +
          (doneCount === items.length ? '오늘 마감 끝!' : '남은 ' + (items.length - doneCount) + '개') + '</b>';
      });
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
