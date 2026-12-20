/* ============================================================
   快修电工 · 数据层（mock 数据 + localStorage 持久化）
   ============================================================ */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'kuaixiu_electrician_v1';

  // 服务分类
  var CATEGORIES = [
    { id: 'repair',    name: '电路维修', icon: 'i-tool' },
    { id: 'lamp',      name: '灯具安装', icon: 'i-bolt' },
    { id: 'socket',    name: '插座开关', icon: 'i-shield' },
    { id: 'breaker',   name: '配电箱',   icon: 'i-cert' },
    { id: 'wiring',    name: '弱电布线', icon: 'i-refresh' },
    { id: 'appliance', name: '家电维修', icon: 'i-setting' },
    { id: 'trip',      name: '跳闸排查', icon: 'i-fire' },
    { id: 'other',     name: '其他服务', icon: 'i-list' }
  ];

  // 当前登录用户（按角色）
  var USERS = {
    customer: { id: 'me-customer', name: '张先生', initial: '张', role: '客户', verified: true },
    electrician: { id: 'me-electrician', name: '李建国', initial: '李', role: '电工师傅', verified: true, rating: 4.9, orders: 328 }
  };

  // 默认订单数据
  function defaultOrders() {
    return [
      {
        id: 'OD2026122001', title: '厨房插座跳闸，需要上门排查',
        category: '跳闸排查', description: '厨房插座一插电饭煲就跳闸，怀疑线路老化，需要师傅上门检查并维修。',
        address: '朝阳区建国路88号 SOHO现代城', distance: 1.8, budget: 180, urgent: true,
        status: 'pending', customer: { id: 'u1', name: '王女士', initial: '王' },
        electrician: null, createdAt: '2026-12-20 20:15', tags: ['上门服务', '电路检修'], rating: null
      },
      {
        id: 'OD2026122002', title: '客厅吸顶灯更换安装',
        category: '灯具安装', description: '新买了智能吸顶灯，需要师傅上门拆旧装新，灯具已备好。',
        address: '海淀区中关村大街27号', distance: 3.2, budget: 120, urgent: false,
        status: 'pending', customer: { id: 'u2', name: '陈先生', initial: '陈' },
        electrician: null, createdAt: '2026-12-20 19:40', tags: ['灯具安装'], rating: null
      },
      {
        id: 'OD2026122003', title: '全屋弱电网络布线（三室两厅）',
        category: '弱电布线', description: '新房装修，需要全屋网线布线，约12个点位，材料可代购。',
        address: '丰台区方庄芳城园一区', distance: 5.6, budget: 880, urgent: false,
        status: 'pending', customer: { id: 'u3', name: '刘先生', initial: '刘' },
        electrician: null, createdAt: '2026-12-20 18:05', tags: ['装修布线', '大单'], rating: null
      },
      {
        id: 'OD2026122004', title: '卫生间漏电保护器更换',
        category: '电路维修', description: '卫生间漏保经常误动作，需要更换新的漏保并检测线路。',
        address: '西城区金融街街道太平桥大街', distance: 2.4, budget: 150, urgent: true,
        status: 'pending', customer: { id: 'me-customer', name: '张先生', initial: '张' },
        electrician: null, createdAt: '2026-12-20 17:30', tags: ['电路维修'], rating: null
      },
      {
        id: 'OD2026122005', title: '空调专用插座新增',
        category: '插座开关', description: '卧室需要新增一个空调专用16A插座，走明线即可。',
        address: '通州区梨园镇九棵树', distance: 7.1, budget: 100, urgent: false,
        status: 'accepted', customer: { id: 'u4', name: '赵女士', initial: '赵' },
        electrician: { id: 'me-electrician', name: '李建国', initial: '李' },
        createdAt: '2026-12-20 15:20', tags: ['插座安装'], rating: null
      },
      {
        id: 'OD2026122006', title: '办公室配电箱增容改造',
        category: '配电箱', description: '公司新增设备，配电箱需要增容并加装漏电保护。',
        address: '朝阳区望京SOHO T2', distance: 4.5, budget: 1200, urgent: false,
        status: 'in_progress', customer: { id: 'u5', name: '周经理', initial: '周' },
        electrician: { id: 'me-electrician', name: '李建国', initial: '李' },
        createdAt: '2026-12-19 10:00', tags: ['工装', '配电改造'], rating: null
      },
      {
        id: 'OD2026121901', title: '阳台照明线路故障修复',
        category: '电路维修', description: '阳台灯不亮，开关无反应，需要检修线路。',
        address: '东城区东直门街道', distance: 3.0, budget: 130, urgent: false,
        status: 'completed', customer: { id: 'me-customer', name: '张先生', initial: '张' },
        electrician: { id: 'e2', name: '李建国', initial: '李' },
        createdAt: '2026-12-19 09:15', tags: ['电路检修'], rating: 5
      },
      {
        id: 'OD2026121802', title: '厨房加装两个五孔插座',
        category: '插座开关', description: '厨房台面插座不够用，需加装两个带开关五孔插座。',
        address: '昌平区回龙观龙泽苑', distance: 6.8, budget: 160, urgent: false,
        status: 'completed', customer: { id: 'u6', name: '孙女士', initial: '孙' },
        electrician: { id: 'me-electrician', name: '李建国', initial: '李' },
        createdAt: '2026-12-18 14:00', tags: ['插座安装'], rating: 5
      }
    ];
  }

  // 默认消息会话
  function defaultChats() {
    return [
      {
        id: 'c1', name: '王女士', initial: '王', avatarClass: '', role: '客户',
        last: '师傅几点能到？我在家等您。', time: '20:32', unread: 1,
        messages: [
          { from: 'them', text: '您好，我家的插座跳闸问题您能接吗？', time: '20:18' },
          { from: 'me', text: '您好，可以的。请问具体是厨房哪个插座？', time: '20:20' },
          { from: 'them', text: '厨房台面上的，一插电饭煲就跳。', time: '20:22' },
          { from: 'them', text: '师傅几点能到？我在家等您。', time: '20:32' }
        ]
      },
      {
        id: 'c2', name: '周经理', initial: '周', avatarClass: 'blue', role: '客户',
        last: '好的，材料我这边准备好。', time: '昨天', unread: 1,
        messages: [
          { from: 'me', text: '配电箱改造方案我看过了，明天上午可以开工。', time: '昨天 16:40' },
          { from: 'them', text: '好的，材料我这边准备好。', time: '昨天 17:02' }
        ]
      },
      {
        id: 'c3', name: '平台通知', initial: '快', avatarClass: 'green', role: '系统',
        last: '您的接单信用分已更新，当前 98 分。', time: '12-18', unread: 0,
        messages: [
          { from: 'them', text: '您的接单信用分已更新，当前 98 分，继续保持！', time: '12-18 09:00' }
        ]
      }
    ];
  }

  // 存储封装
  var Store = {
    load: function () {
      try {
        var raw = global.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.orders)) return parsed;
        }
      } catch (e) { /* 忽略解析错误 */ }
      return { orders: defaultOrders(), chats: defaultChats(), role: 'electrician' };
    },
    save: function (state) {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) { /* 存储不可用时静默降级 */ }
    },
    reset: function () {
      var fresh = { orders: defaultOrders(), chats: defaultChats(), role: 'electrician' };
      this.save(fresh);
      return fresh;
    }
  };

  // 状态文案映射
  var STATUS = {
    pending:     { label: '待接单', cls: 'st-pending' },
    accepted:    { label: '已接单', cls: 'st-accepted' },
    in_progress: { label: '进行中', cls: 'st-progress' },
    completed:   { label: '已完成', cls: 'st-done' }
  };

  global.Data = {
    STORAGE_KEY: STORAGE_KEY,
    CATEGORIES: CATEGORIES,
    USERS: USERS,
    STATUS: STATUS,
    Store: Store
  };
})(window);
