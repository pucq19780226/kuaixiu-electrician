/* ============================================================
   快修电工 · 应用主逻辑
   ============================================================ */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var overlay = document.getElementById('overlay');
  var sheetWrap = document.getElementById('sheetWrap');
  var toastEl = document.getElementById('toast');
  var ST = window.Data.Store;
  var S = ST.load();

  var state = {
    orders: S.orders,
    chats: S.chats,
    role: S.role || 'electrician',
    tab: 'home',
    view: null,          // 'detail' | 'chat' | null
    orderId: null,
    chatId: null,
    filter: 'all',
    search: '',
    publishCat: 'repair',
    publishPriority: 'normal'
  };

  /* ---------- 工具 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function icon(id, cls) {
    return '<svg class="ic ' + (cls || '') + '"><use href="#' + id + '"/></svg>';
  }
  function persist() {
    ST.save({ orders: state.orders, chats: state.chats, role: state.role });
  }
  function me() { return window.Data.USERS[state.role]; }
  function getOrder(id) { return state.orders.find(function (o) { return o.id === id; }); }
  function getChat(id) { return state.chats.find(function (c) { return c.id === id; }); }
  function statusOf(o) { return window.Data.STATUS[o.status] || { label: '未知', cls: '' }; }

  var toastTimer;
  function toast(msg, ok) {
    toastEl.innerHTML = (ok !== false ? icon('i-check') : '') + esc(msg);
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2000);
  }

  /* ---------- 弹层 ---------- */
  function openSheet(html) {
    overlay.hidden = false;
    sheetWrap.hidden = false;
    sheetWrap.innerHTML = '<div class="sheet">' + html + '</div>';
  }
  function closeSheet() {
    overlay.hidden = true;
    sheetWrap.hidden = true;
    sheetWrap.innerHTML = '';
  }

  function sheetHead(title) {
    return '<div class="sheet-head"><h3>' + esc(title) + '</h3>' +
      '<button class="sheet-close" data-action="close-sheet">' + icon('i-close') + '</button></div>';
  }

  /* ============================================================
     页面渲染
     ============================================================ */
  function render() {
    if (state.view === 'detail') { app.innerHTML = viewDetail(); return; }
    if (state.view === 'chat') { app.innerHTML = viewChat(); return; }
    switch (state.tab) {
      case 'home':     app.innerHTML = viewHome(); break;
      case 'orders':   app.innerHTML = viewOrders(); break;
      case 'publish':  app.innerHTML = viewPublish(); break;
      case 'messages': app.innerHTML = viewMessages(); break;
      case 'profile':  app.innerHTML = viewProfile(); break;
    }
    updateChrome();
  }

  function updateChrome() {
    document.querySelectorAll('.tab').forEach(function (t) {
      t.classList.toggle('active', t.dataset.tab === state.tab);
    });
    document.getElementById('roleLabel').textContent = me().role;
    var unread = state.chats.reduce(function (n, c) { return n + (c.unread || 0); }, 0);
    var badge = document.getElementById('msgBadge');
    badge.textContent = unread;
    badge.style.display = unread ? 'grid' : 'none';
  }

  /* ---------- 首页：订单大厅 ---------- */
  function viewHome() {
    var isElectrician = state.role === 'electrician';
    var list = state.orders.filter(function (o) {
      var q = state.search.trim();
      var matchQ = !q || o.title.indexOf(q) >= 0 || o.address.indexOf(q) >= 0 || o.category.indexOf(q) >= 0;
      var matchF = state.filter === 'all' ||
        (state.filter === 'pending' && o.status === 'pending') ||
        (state.filter === 'accepted' && o.status === 'accepted') ||
        (state.filter === 'done' && o.status === 'completed');
      return matchQ && matchF;
    });

    var cats = window.Data.CATEGORIES.map(function (c) {
      return '<div class="cat-item" data-action="cat" data-cat="' + c.id + '">' +
        '<span class="cat-icon">' + icon(c.icon) + '</span><span>' + c.name + '</span></div>';
    }).join('');

    var chips = [
      { id: 'all', name: '全部' },
      { id: 'pending', name: '待接单' },
      { id: 'accepted', name: '已接单' },
      { id: 'done', name: '已完成' }
    ].map(function (f) {
      return '<button class="chip ' + (state.filter === f.id ? 'active' : '') + '" data-action="filter" data-filter="' + f.id + '">' + f.name + '</button>';
    }).join('');

    var cards = list.length ? list.map(orderCard).join('') :
      '<div class="empty">' + icon('i-search') + '<h4>没有找到相关订单</h4><p>换个关键词或筛选条件试试</p></div>';

    return '<div class="page">' +
      '<div class="hero">' +
        '<h2>' + (isElectrician ? '今日可接订单 ' + state.orders.filter(function(o){return o.status==='pending';}).length + ' 单' : '发布需求，师傅快速响应') + '</h2>' +
        '<p>' + (isElectrician ? '就近接单 · 多劳多得 · 结算快捷' : '专业电工上门 · 平台保障 · 服务无忧') + '</p>' +
        '<div class="hero-stats">' +
          '<div class="hero-stat"><b>4.9</b><span>服务评分</span></div>' +
          '<div class="hero-stat"><b>10万+</b><span>认证师傅</span></div>' +
          '<div class="hero-stat"><b>30分钟</b><span>平均响应</span></div>' +
        '</div>' +
        '<div class="hero-badge">' + icon('i-shield') + '平台保障</div>' +
      '</div>' +

      '<div class="card" style="margin-bottom:14px">' +
        '<div class="section-title" style="margin:12px 14px 2px"><h3>服务分类</h3><span class="more" data-action="cat" data-cat="all">全部' + icon('i-arrow') + '</span></div>' +
        '<div class="cat-grid">' + cats + '</div>' +
      '</div>' +

      '<div class="searchbar">' + icon('i-search') +
        '<input id="searchInput" placeholder="搜索订单 / 地址 / 服务类型" value="' + esc(state.search) + '" />' +
        '<button class="go" data-action="search">搜索</button>' +
      '</div>' +

      '<div class="section-title"><h3>' + (isElectrician ? '接单大厅' : '最新需求') + '</h3>' +
        '<span class="more" data-action="sort">' + icon('i-filter') + ' 智能排序</span></div>' +
      '<div class="chips">' + chips + '</div>' +
      cards +
    '</div>';
  }

  function orderCard(o) {
    var st = statusOf(o);
    var isE = state.role === 'electrician';
    var btn;
    if (o.status === 'pending') {
      btn = isE
        ? '<button class="oc-btn" data-action="accept" data-id="' + o.id + '">立即接单</button>'
        : '<button class="oc-btn ghost" data-action="detail" data-id="' + o.id + '">查看详情</button>';
    } else if (isE && o.electrician && o.electrician.id === 'me-electrician') {
      btn = o.status === 'accepted'
        ? '<button class="oc-btn ghost" data-action="start" data-id="' + o.id + '">开始服务</button>'
        : o.status === 'in_progress'
          ? '<button class="oc-btn ghost" data-action="finish" data-id="' + o.id + '">完成服务</button>'
          : '<button class="oc-btn gray" data-action="detail" data-id="' + o.id + '">已评价</button>';
    } else {
      btn = '<button class="oc-btn gray" data-action="detail" data-id="' + o.id + '">查看进度</button>';
    }
    return '<div class="card order-card">' +
      '<span class="status-tag ' + st.cls + '">' + st.label + '</span>' +
      '<div class="oc-head">' +
        '<h4 class="oc-title">' + (o.urgent ? '<span class="urgent">' + icon('i-fire') + '紧急</span>' : '') + esc(o.title) + '</h4>' +
        '<div class="oc-price"><small>¥</small>' + o.budget + '</div>' +
      '</div>' +
      '<p class="oc-desc">' + esc(o.description) + '</p>' +
      '<div class="oc-tags">' + o.tags.map(function (t, i) {
        return '<span class="tag ' + (i === 0 ? 'hl' : '') + '">' + esc(t) + '</span>';
      }).join('') + '</div>' +
      '<div class="oc-foot">' +
        '<div class="oc-meta">' +
          '<span class="row">' + icon('i-pin') + esc(o.address.split(' ')[0]) + ' · ' + o.distance + 'km</span>' +
          '<span class="row">' + icon('i-clock') + o.createdAt.slice(5, 16) + '</span>' +
        '</div>' + btn +
      '</div>' +
    '</div>';
  }

  /* ---------- 我的订单 ---------- */
  function viewOrders() {
    var isE = state.role === 'electrician';
    var mine = state.orders.filter(function (o) {
      return isE
        ? (o.electrician && o.electrician.id === 'me-electrician')
        : (o.customer && o.customer.id === 'me-customer');
    });
    var tabs = [
      { id: 'all', name: '全部' }, { id: 'accepted', name: '待服务' },
      { id: 'in_progress', name: '进行中' }, { id: 'completed', name: '已完成' }
    ];
    var seg = '<div class="segment">' + tabs.map(function (t) {
      return '<button class="' + (state.filter === t.id ? 'active' : '') + '" data-action="ofilter" data-filter="' + t.id + '">' + t.name + '</button>';
    }).join('') + '</div>';

    var list = mine.filter(function (o) {
      return state.filter === 'all' || o.status === state.filter;
    });

    var earnings = mine.filter(function (o) { return o.status === 'completed'; })
      .reduce(function (s, o) { return s + o.budget; }, 0);

    var head = '<div class="stat-grid">' +
      '<div class="stat-box highlight"><b>' + mine.length + '</b><span>全部订单</span></div>' +
      '<div class="stat-box"><b>' + mine.filter(function(o){return o.status==='in_progress'||o.status==='accepted';}).length + '</b><span>进行中</span></div>' +
      '<div class="stat-box"><b>' + (isE ? '¥' + earnings : mine.filter(function(o){return o.status==='completed';}).length) + '</b><span>' + (isE ? '累计收入' : '已完成') + '</span></div>' +
    '</div>';

    var content = list.length ? list.map(orderCard).join('') :
      '<div class="empty">' + icon('i-list') + '<h4>暂无相关订单</h4><p>' + (isE ? '去大厅看看有没有新单吧' : '发布一个需求试试') + '</p></div>';

    return '<div class="page">' + head + seg + content + '</div>';
  }

  /* ---------- 发布需求 ---------- */
  function viewPublish() {
    var cats = window.Data.CATEGORIES.map(function (c) {
      return '<div class="cat-opt ' + (state.publishCat === c.id ? 'active' : '') + '" data-action="pc" data-cat="' + c.id + '">' + c.name + '</div>';
    }).join('');

    return '<div class="page">' +
      '<div class="card form-card">' +
        '<div class="form-group"><label class="form-label">需求标题 <span class="req">*</span></label>' +
          '<input class="form-input" id="fTitle" placeholder="例如：厨房插座跳闸维修" /></div>' +
        '<div class="form-group"><label class="form-label">服务类型 <span class="req">*</span></label>' +
          '<div class="cat-select">' + cats + '</div></div>' +
        '<div class="form-group"><label class="form-label">详细描述</label>' +
          '<textarea class="form-textarea" id="fDesc" placeholder="描述具体问题、现场情况等，帮助师傅提前准备工具..."></textarea></div>' +
      '</div>' +
      '<div class="card form-card">' +
        '<div class="form-row">' +
          '<div class="form-group"><label class="form-label">服务地址 <span class="req">*</span></label>' +
            '<input class="form-input" id="fAddr" placeholder="小区 / 楼宇门牌" /></div>' +
          '<div class="form-group"><label class="form-label">预算 (¥) <span class="req">*</span></label>' +
            '<input class="form-input" id="fBudget" type="number" min="1" placeholder="150" /></div>' +
        '</div>' +
        '<div class="form-group"><label class="form-label">紧急程度</label>' +
          '<div class="priority-row">' +
            '<div class="prio ' + (state.publishPriority === 'normal' ? 'active' : '') + '" data-action="prio" data-prio="normal">普通</div>' +
            '<div class="prio ' + (state.publishPriority === 'urgent' ? 'active' : '') + '" data-action="prio" data-prio="urgent">加急上门</div>' +
          '</div><div class="hint">加急订单会优先推送给附近师傅</div></div>' +
      '</div>' +
      '<button class="submit-btn" data-action="publish">发布需求</button>' +
      '<p class="hint" style="text-align:center;margin-top:10px">发布后师傅将在 30 分钟内响应，平台全程保障</p>' +
    '</div>';
  }

  /* ---------- 消息 ---------- */
  function viewMessages() {
    var items = state.chats.map(function (c) {
      return '<div class="list-item" data-action="chat" data-id="' + c.id + '">' +
        '<div class="avatar ' + c.avatarClass + '">' + esc(c.initial) + '</div>' +
        '<div class="li-main"><div class="li-title">' + esc(c.name) +
          (c.unread ? '<span class="unread"></span>' : '') + '</div>' +
          '<div class="li-sub">' + esc(c.last) + '</div></div>' +
        '<div class="li-right"><div class="time">' + esc(c.time) + '</div></div>' +
      '</div>';
    }).join('');
    return '<div class="page">' +
      '<div class="searchbar">' + icon('i-search') + '<input placeholder="搜索消息" /></div>' +
      '<div class="card list-card">' + items + '</div>' +
      '<p class="hint" style="text-align:center">客服热线 400-888-6699 · 工作日 9:00-21:00</p>' +
    '</div>';
  }

  function viewChat() {
    var c = getChat(state.chatId);
    if (!c) { state.view = null; return viewMessages(); }
    var bubbles = c.messages.map(function (m) {
      return '<div class="chat-bubble ' + (m.from === 'me' ? 'me' : 'them') + '">' + esc(m.text) +
        '<div style="font-size:9px;opacity:.6;margin-top:3px">' + esc(m.time) + '</div></div>';
    }).join('');
    return '<div class="page">' +
      '<div class="row" style="gap:10px;margin-bottom:14px">' +
        '<button class="icon-btn" style="background:var(--card);color:var(--ink)" data-action="back">' + icon('i-back') + '</button>' +
        '<div class="avatar ' + c.avatarClass + '" style="width:36px;height:36px;font-size:13px">' + esc(c.initial) + '</div>' +
        '<div><b style="font-size:14px">' + esc(c.name) + '</b><div class="muted" style="font-size:10px">' + esc(c.role) + '</div></div>' +
      '</div>' +
      '<div class="chat-time">今天</div>' +
      '<div style="display:flex;flex-direction:column;gap:10px">' + bubbles + '</div>' +
      '<div class="row" style="gap:8px;margin-top:18px">' +
        '<input class="form-input" id="chatInput" placeholder="输入消息..." style="flex:1" />' +
        '<button class="oc-btn" data-action="send">发送</button>' +
      '</div>' +
    '</div>';
  }

  /* ---------- 个人中心 ---------- */
  function viewProfile() {
    var u = me();
    var isE = state.role === 'electrician';
    var mine = state.orders.filter(function (o) {
      return isE ? (o.electrician && o.electrician.id === 'me-electrician')
                 : (o.customer && o.customer.id === 'me-customer');
    });
    var income = mine.filter(function (o) { return o.status === 'completed'; })
      .reduce(function (s, o) { return s + o.budget; }, 0);

    return '<div class="page">' +
      '<div class="profile-hero">' +
        '<div class="profile-avatar">' + esc(u.initial) + '</div>' +
        '<div class="ph-info"><h3>' + esc(u.name) + (u.verified ? icon('i-cert') : '') + '</h3>' +
          '<p>' + (isE ? '认证电工 · 信用分 98' : '已实名认证 · 信用良好') + '</p></div>' +
        '<button class="ph-edit" data-action="edit-profile">编辑</button>' +
      '</div>' +

      (isE ? '<div class="card verify-card">' + icon('i-shield') +
        '<div class="vt"><b>电工身份已认证</b><span>特种作业操作证 · 有效期至2028年</span></div>' +
        '<span class="muted" style="font-size:11px">已认证</span></div>' : '') +

      '<div class="stat-grid">' +
        '<div class="stat-box"><b>' + mine.length + '</b><span>订单数</span></div>' +
        '<div class="stat-box"><b>' + (isE ? u.rating : '5.0') + '</b><span>服务评分</span></div>' +
        '<div class="stat-box highlight"><b>' + (isE ? '¥' + income : '¥' + income) + '</b><span>' + (isE ? '累计收入' : '累计消费') + '</span></div>' +
      '</div>' +

      '<div class="card list-card">' +
        '<div class="list-item" data-action="toast" data-msg="钱包功能开发中">' + icon('i-wallet') + '<div class="li-main"><div class="li-title">' + (isE ? '我的钱包' : '支付与钱包') + '</div></div>' + icon('i-arrow') + '</div>' +
        '<div class="list-item" data-action="toast" data-msg="我的评价功能开发中">' + icon('i-star') + '<div class="li-main"><div class="li-title">我的评价</div></div>' + icon('i-arrow') + '</div>' +
        '<div class="list-item" data-action="toast" data-msg="已开启接单提醒">' + icon('i-bell') + '<div class="li-main"><div class="li-title">消息通知</div></div>' + icon('i-arrow') + '</div>' +
        '<div class="list-item" data-action="toast" data-msg="客服热线 400-888-6699">' + icon('i-phone') + '<div class="li-main"><div class="li-title">联系客服</div></div>' + icon('i-arrow') + '</div>' +
        '<div class="list-item" data-action="toast" data-msg="设置功能开发中">' + icon('i-setting') + '<div class="li-main"><div class="li-title">设置</div></div>' + icon('i-arrow') + '</div>' +
      '</div>' +

      '<button class="oc-btn ghost" style="width:100%;padding:12px" data-action="switch-role">' +
        icon('i-refresh') + '&nbsp; 切换为' + (isE ? '客户' : '电工师傅') + '身份</button>' +
      '<button class="oc-btn gray" style="width:100%;padding:12px;margin-top:10px" data-action="reset">重置演示数据</button>' +
      '<p class="hint" style="text-align:center;margin-top:14px">快修电工 v1.0 · 让服务更省心</p>' +
    '</div>';
  }

  /* ---------- 订单详情 ---------- */
  function viewDetail() {
    var o = getOrder(state.orderId);
    if (!o) { state.view = null; return viewHome(); }
    var st = statusOf(o);
    var isE = state.role === 'electrician';
    var isMyOrder = isE ? (o.electrician && o.electrician.id === 'me-electrician')
                        : (o.customer && o.customer.id === 'me-customer');

    var steps = ['pending', 'accepted', 'in_progress', 'completed'];
    var labels = ['已发布', '已接单', '服务中', '已完成'];
    var curIdx = steps.indexOf(o.status);
    var stepHtml = steps.map(function (s, i) {
      var cls = i < curIdx ? 'done' : (i === curIdx ? 'current' : '');
      return '<div class="step ' + cls + '"><div class="num">' + (i < curIdx ? '✓' : i + 1) + '</div><span>' + labels[i] + '</span></div>';
    }).join('');

    var customer = o.customer;
    var electrician = o.electrician;
    var actionHtml = '';
    if (isMyOrder) {
      if (o.status === 'accepted') actionHtml = '<button class="btn-primary" data-action="start" data-id="' + o.id + '">开始服务</button>';
      else if (o.status === 'in_progress') actionHtml = '<button class="btn-primary" data-action="finish" data-id="' + o.id + '">完成服务</button>';
      else if (o.status === 'completed' && !o.rating) actionHtml = '<button class="btn-primary" data-action="rate" data-id="' + o.id + '">评价此次服务</button>';
    } else if (o.status === 'pending' && isE) {
      actionHtml = '<button class="btn-primary" data-action="accept" data-id="' + o.id + '">立即接单</button>';
    }
    actionHtml += '<button class="btn-outline" data-action="contact" data-id="' + o.id + '">' + icon('i-chat') + ' 联系对方</button>';

    return '<div class="page">' +
      '<div class="row" style="margin-bottom:14px">' +
        '<button class="icon-btn" style="background:var(--card);color:var(--ink)" data-action="back">' + icon('i-back') + '</button>' +
        '<b style="font-size:15px;margin-left:10px">订单详情</b>' +
        '<span class="status-tag ' + st.cls + '" style="position:static;margin-left:auto;border-radius:6px">' + st.label + '</span>' +
      '</div>' +

      '<div class="detail-hero">' +
        '<h1>' + (o.urgent ? '<span class="urgent" style="background:rgba(235,87,87,.25);color:#FFB3B3">' + icon('i-fire') + '紧急</span>' : '') + esc(o.title) + '</h1>' +
        '<div class="price"><small>¥</small>' + o.budget + '</div>' +
        '<div class="meta"><span class="row">' + icon('i-pin') + esc(o.address) + '</span></div>' +
        '<div class="meta"><span class="row">' + icon('i-clock') + '发布于 ' + esc(o.createdAt) + '</span></div>' +
      '</div>' +

      '<div class="card info-card">' +
        '<h4>' + icon('i-refresh') + '服务进度</h4>' +
        '<div class="steps">' + stepHtml + '</div>' +
      '</div>' +

      '<div class="card info-card">' +
        '<h4>' + icon('i-list') + '需求详情</h4>' +
        '<div class="info-row"><span class="k">服务类型</span><span class="v">' + esc(o.category) + '</span></div>' +
        '<div class="info-row"><span class="k">距离</span><span class="v">' + o.distance + ' km</span></div>' +
        '<div class="info-row"><span class="k">预算</span><span class="v money">¥ ' + o.budget + '</span></div>' +
        '<div class="info-row"><span class="k">紧急程度</span><span class="v">' + (o.urgent ? '加急上门' : '普通') + '</span></div>' +
        '<p style="font-size:12px;color:var(--ink2);background:var(--bg);padding:10px;border-radius:9px;margin:10px 0 0;line-height:1.6">' + esc(o.description) + '</p>' +
      '</div>' +

      '<div class="card info-card">' +
        '<h4>' + icon('i-user') + '服务双方</h4>' +
        '<div class="person-row"><div class="avatar">' + esc(customer.initial) + '</div>' +
          '<div class="pn">' + esc(customer.name) + '<span>发布方 · 客户</span></div>' +
          '<button class="oc-btn ghost small" data-action="contact" data-id="' + o.id + '">联系</button></div>' +
        (electrician ? '<div class="person-row"><div class="avatar green">' + esc(electrician.initial) + '</div>' +
          '<div class="pn">' + esc(electrician.name) + '<span>服务方 · 认证电工</span></div>' +
          '<button class="oc-btn ghost small" data-action="contact" data-id="' + o.id + '">联系</button></div>' :
          '<p class="hint" style="margin:10px 0 0">等待电工师傅接单...</p>') +
      '</div>' +

      (o.rating ? '<div class="card info-card"><h4>' + icon('i-star') + '服务评价</h4>' +
        '<div style="color:var(--gold);font-size:18px;letter-spacing:3px">' +
        Array(o.rating + 1).join('★') + '</div><p class="hint" style="margin:6px 0 0">服务态度好，技术专业，准时到达！</p></div>' : '') +

      '<div class="detail-actions">' + actionHtml + '</div>' +
    '</div>';
  }

  /* ============================================================
     业务动作
     ============================================================ */
  function doAccept(id) {
    var o = getOrder(id);
    if (!o) return;
    if (state.role !== 'electrician') { toast('请切换到电工身份接单', false); return; }
    openSheet(sheetHead('确认接单') +
      '<div class="sheet-body">' +
        '<p style="font-size:13px;line-height:1.6;color:var(--ink2)">确认接下订单 <b style="color:var(--ink)">' + esc(o.title) + '</b> 吗？</p>' +
        '<div class="info-row"><span class="k">服务报酬</span><span class="v money">¥ ' + o.budget + '</span></div>' +
        '<div class="info-row"><span class="k">服务地址</span><span class="v">' + esc(o.address) + '</span></div>' +
        '<button class="sheet-action primary" data-action="confirm-accept" data-id="' + o.id + '">确认接单</button>' +
      '</div>');
  }

  function confirmAccept(id) {
    var o = getOrder(id);
    if (!o) return;
    o.status = 'accepted';
    o.electrician = { id: 'me-electrician', name: '李建国', initial: '李' };
    persist(); closeSheet(); render();
    toast('接单成功，请及时联系客户', true);
  }

  function changeStatus(id, status, msg) {
    var o = getOrder(id);
    if (!o) return;
    o.status = status;
    persist(); render(); toast(msg, true);
  }

  function doRate(id) {
    openSheet(sheetHead('评价此次服务') +
      '<div class="sheet-body" style="text-align:center">' +
        '<p style="font-size:13px;color:var(--ink2)">您的评价将帮助其他用户参考</p>' +
        '<div class="stars">' + [1,2,3,4,5].map(function (n) {
          return '<button class="star-btn" data-action="star" data-n="' + n + '">' + icon('i-star') + '</button>';
        }).join('') + '</div>' +
        '<textarea class="form-textarea" id="rateText" placeholder="说说您的服务体验..."></textarea>' +
        '<button class="sheet-action primary" data-action="confirm-rate" data-id="' + id + '">提交评价</button>' +
      '</div>');
  }

  function doPublish() {
    var title = document.getElementById('fTitle').value.trim();
    var desc = document.getElementById('fDesc').value.trim();
    var addr = document.getElementById('fAddr').value.trim();
    var budget = document.getElementById('fBudget').value.trim();
    if (!title || !addr || !budget) { toast('请填写标题、地址和预算', false); return; }
    var cat = window.Data.CATEGORIES.find(function (c) { return c.id === state.publishCat; });
    var order = {
      id: 'OD' + Date.now().toString().slice(-10),
      title: title, category: cat ? cat.name : '其他服务',
      description: desc || '暂无详细描述', address: addr, distance: +(Math.random() * 5 + 0.5).toFixed(1),
      budget: +budget, urgent: state.publishPriority === 'urgent', status: 'pending',
      customer: { id: 'me-customer', name: '张先生', initial: '张' }, electrician: null,
      createdAt: nowText(), tags: ['上门服务', cat ? cat.name : '其他服务'], rating: null
    };
    state.orders.unshift(order);
    state.filter = 'all'; state.tab = 'orders';
    persist(); render(); toast('需求发布成功，师傅正在赶来', true);
  }

  function nowText() {
    var d = new Date();
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getFullYear() + '-' + p(d.getMonth()+1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function sendChat() {
    var input = document.getElementById('chatInput');
    if (!input || !input.value.trim()) return;
    var c = getChat(state.chatId);
    if (!c) return;
    c.messages.push({ from: 'me', text: input.value.trim(), time: nowText().slice(11) });
    c.last = input.value.trim(); c.time = '刚刚'; c.unread = 0;
    persist(); render();
    toast('消息已发送', true);
  }

  /* ============================================================
     事件绑定
     ============================================================ */
  document.addEventListener('click', function (e) {
    // 底部 Tab
    var tab = e.target.closest('.tab');
    if (tab) {
      state.tab = tab.dataset.tab; state.view = null; state.filter = 'all';
      render(); app.parentElement.scrollTop = 0;
      return;
    }

    var el = e.target.closest('[data-action]');
    if (!el) {
      if (e.target === overlay) closeSheet();
      return;
    }
    var a = el.dataset.action;
    var id = el.dataset.id;

    switch (a) {
      case 'close-sheet': closeSheet(); break;
      case 'detail': state.view = 'detail'; state.orderId = id; render(); break;
      case 'back': state.view = null; render(); break;
      case 'filter': state.filter = el.dataset.filter; render(); break;
      case 'ofilter': state.filter = el.dataset.filter; render(); break;
      case 'cat':
        state.search = el.dataset.cat === 'all' ? '' : (window.Data.CATEGORIES.find(function(c){return c.id===el.dataset.cat;})||{}).name || '';
        state.tab = 'home'; state.view = null; render(); break;
      case 'sort': toast('已按距离优先排序'); break;
      case 'accept': doAccept(id); break;
      case 'confirm-accept': confirmAccept(id); break;
      case 'start': changeStatus(id, 'in_progress', '已开始服务'); break;
      case 'finish': changeStatus(id, 'completed', '服务已完成，记得评价哦'); break;
      case 'rate': doRate(id); break;
      case 'star':
        document.querySelectorAll('.star-btn').forEach(function (b) { b.classList.remove('on'); });
        Array.prototype.forEach.call(document.querySelectorAll('.star-btn'), function (b, i) {
          if (i < +el.dataset.n) b.classList.add('on');
        });
        state.rating = +el.dataset.n; break;
      case 'confirm-rate':
        var o = getOrder(id); if (o) { o.rating = state.rating || 5; }
        persist(); closeSheet(); render(); toast('评价提交成功，感谢反馈', true); break;
      case 'pc':
        state.publishCat = el.dataset.cat;
        document.querySelectorAll('.cat-opt').forEach(function (x) { x.classList.toggle('active', x === el); });
        break;
      case 'prio':
        state.publishPriority = el.dataset.prio;
        document.querySelectorAll('.prio').forEach(function (x) { x.classList.toggle('active', x === el); });
        break;
      case 'publish': doPublish(); break;
      case 'search': state.search = document.getElementById('searchInput').value; render(); break;
      case 'chat': state.view = 'chat'; state.chatId = id; var c = getChat(id); if (c) c.unread = 0; persist(); render(); break;
      case 'send': sendChat(); break;
      case 'contact':
        state.view = 'chat'; state.chatId = state.chats[0].id;
        var cc = getChat(state.chatId); if (cc) cc.unread = 0; persist(); render(); break;
      case 'switch-role':
        state.role = state.role === 'electrician' ? 'customer' : 'electrician';
        persist(); render(); toast('已切换为' + me().role + '身份', true); break;
      case 'edit-profile': openSheet(sheetHead('编辑资料') +
        '<div class="sheet-body">' +
        '<div class="form-group"><label class="form-label">姓名</label><input class="form-input" value="' + esc(me().name) + '"/></div>' +
        '<div class="form-group"><label class="form-label">联系电话</label><input class="form-input" value="138****6688"/></div>' +
        '<button class="sheet-action primary" data-action="close-sheet">保存</button></div>'); break;
      case 'toast': toast(el.dataset.msg); break;
      case 'reset':
        state.orders = ST.reset().orders; state.chats = ST.reset().chats;
        state.filter = 'all'; render(); toast('演示数据已重置', true); break;
    }
  });

  // 顶部角色切换
  document.getElementById('btnRole').addEventListener('click', function () {
    state.role = state.role === 'electrician' ? 'customer' : 'electrician';
    persist(); render(); toast('已切换为' + me().role + '身份', true);
  });
  document.getElementById('btnNotify').addEventListener('click', function () {
    openSheet(sheetHead('消息通知') + '<div class="sheet-body">' +
      '<div class="list-item">' + icon('i-bolt') + '<div class="li-main"><div class="li-title">新订单提醒</div><div class="li-sub">附近有新的待接单需求</div></div></div>' +
      '<div class="list-item">' + icon('i-wallet') + '<div class="li-main"><div class="li-title">收入到账</div><div class="li-sub">订单 OD...1802 已结算 ¥160</div></div></div>' +
      '</div>');
  });

  // 搜索框回车
  app.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.id === 'searchInput') {
      state.search = e.target.value; render();
    }
    if (e.key === 'Enter' && e.target.id === 'chatInput') { sendChat(); }
  });

  // 状态栏时间
  function tickTime() {
    var d = new Date();
    document.getElementById('sbTime').textContent =
      (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
  }
  tickTime(); setInterval(tickTime, 30000);

  render();
})();
