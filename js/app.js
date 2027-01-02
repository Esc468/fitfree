/* ============================================================
   自在练 FitFree · 应用逻辑
   原生 JS 单页应用：视图路由 / 身体肌群地图 / 动作详情
   课程跟练计时器 / 知识卡片 + 计算器 + 小测 / 本地记录
   ============================================================ */
(function () {
  'use strict';

  /* ================= 工具函数 ================= */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = (n) => String(n).padStart(2, '0');
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const round10 = (n) => Math.round(n / 10) * 10;
  const WEEK_CN = ['日', '一', '二', '三', '四', '五', '六'];

  const exMap = {};
  EXERCISES.forEach((e) => { exMap[e.id] = e; });
  const planMap = {};
  PLANS.forEach((p) => { planMap[p.id] = p; });

  /* ================= 图标（内联 SVG，无外部依赖） ================= */
  const ICON_PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M9.5 20v-6h5v6"/>',
    body: '<circle cx="12" cy="4.6" r="2.3"/><path d="M12 7.2v5.8"/><path d="M7.5 9.8h9"/><path d="M12 13l-2.8 7"/><path d="M12 13l2.8 7"/>',
    motion: '<rect x="3" y="4.2" width="18" height="15.6" rx="3"/><circle cx="12" cy="10" r="2.2"/><path d="M7.6 17c.7-2.1 2.4-3.2 4.4-3.2s3.7 1.1 4.4 3.2"/>',
    dumbbell: '<path d="M6.5 7v10"/><path d="M17.5 7v10"/><path d="M3.5 9.5v5"/><path d="M20.5 9.5v5"/><path d="M6.5 12h11"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5z"/>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5"/>',
    flame: '<path d="M12 3s1.2 2.8-1 5c-2 2-3.5 3.5-3.5 6a4.5 4.5 0 0 0 9 0c0-1.8-.8-3.2-1.8-4.5-.5 1.2-1.2 1.9-1.2 1.9C13.8 9 15 6.3 12 3z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 9.5h17"/><path d="M8 3v4"/><path d="M16 3v4"/>',
    check: '<path d="M4.5 12.5l5 5 10-11"/>',
    x: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
    'arrow-right': '<path d="M4.5 12h15"/><path d="M13 5.5l6.5 6.5-6.5 6.5"/>',
    'chevron-down': '<path d="M5.5 9l6.5 6.5L18.5 9"/>',
    'arrow-left': '<path d="M19.5 12h-15"/><path d="M11 18.5 4.5 12 11 5.5"/>',
    play: '<path d="M8 5.2v13.6a.6.6 0 0 0 .92.5l11-6.8a.6.6 0 0 0 0-1L8.92 4.7A.6.6 0 0 0 8 5.2z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="7" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
    skip: '<path d="M5 5.6v12.8a.5.5 0 0 0 .77.42l9.2-6.4a.5.5 0 0 0 0-.84L5.77 5.18A.5.5 0 0 0 5 5.6z" fill="currentColor" stroke="none"/><path d="M18.5 5.5v13" stroke-width="2.2"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    wind: '<path d="M3 8h10a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    alert: '<path d="M12 4l9 15.5H3z"/><path d="M12 10v4"/><path d="M12 17h.01"/>',
    bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2"/><path d="M9.5 3h5"/>',
    trash: '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v5.5"/><path d="M14 11v5.5"/>',
    'trend-up': '<path d="M4 17l6-6 4 4 6-7"/><path d="M14.5 8H20v5.5"/>',
    'trend-down': '<path d="M4 7l6 6 4-4 6 7"/><path d="M14.5 16H20v-5.5"/>',
    bulb: '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M8.5 14.5a6 6 0 1 1 7 0c-.8.7-1 1.6-1 2.5h-5c0-.9-.2-1.8-1-2.5z"/>',
    calc: '<rect x="5" y="3.5" width="14" height="17" rx="3"/><path d="M8.5 8h7"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
    quiz: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.6 2.3c-.8.5-1.2 1-1.2 1.9"/><path d="M12 16.8h.01"/>',
    list: '<path d="M8.5 6.5h11"/><path d="M8.5 12h11"/><path d="M8.5 17.5h11"/><path d="M4.5 6.5h.01"/><path d="M4.5 12h.01"/><path d="M4.5 17.5h.01"/>',
    swap: '<path d="M7 7h10l-3-3"/><path d="M17 17H7l3 3"/>',
    rotate: '<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4.5h4.5"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><path d="M12 7.6h.01"/>',
    shield: '<path d="M12 3l7.5 3v6c0 4.4-3 7.6-7.5 9.2C7.5 19.6 4.5 16.4 4.5 12V6z"/><path d="M8.8 12l2.3 2.3 4.2-4.6"/>',
    heart: '<path d="M12 20s-7.5-4.4-7.5-9.6A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8C19.5 15.6 12 20 12 20z"/>',
    sparkle: '<path d="M12 3.5l1.8 4.9 4.9 1.8-4.9 1.8L12 16.9l-1.8-4.9-4.9-1.8 4.9-1.8z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    stretch: '<circle cx="9" cy="4.6" r="2.1"/><path d="M9 7v5.2l-2.2 3"/><path d="M9 12.2l3 2.2 1 4.6"/><path d="M9.2 9.2l4.8-1.4 2.5 2.4"/>',
    share: '<path d="M12 15.5V4"/><path d="M8.4 7.6 12 4l3.6 3.6"/><path d="M6.5 11.5V19h11v-7.5"/>',
    'add-square': '<rect x="4.5" y="4.5" width="15" height="15" rx="4"/><path d="M12 8.8v6.4"/><path d="M8.8 12h6.4"/>',
    dots: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    music: '<path d="M9 18V5.5l10-2V16"/><circle cx="6.5" cy="18" r="2.6"/><circle cx="16.5" cy="16" r="2.6"/>',
    'music-off': '<path d="M9 18V5.5l10-2V16"/><circle cx="6.5" cy="18" r="2.6"/><circle cx="16.5" cy="16" r="2.6"/><path d="M3.5 3.5l17 17"/>',
    palette: '<path d="M12 3.2a8.8 8.8 0 1 0 0 17.6c1.1 0 1.9-.8 1.9-1.7 0-.5-.2-.9-.5-1.3-.3-.4-.5-.8-.5-1.3 0-.9.8-1.6 1.7-1.6H16a5 5 0 0 0 4.8-4.9c0-3.9-3.9-6.8-8.8-6.8Z"/><circle cx="7.8" cy="11.4" r="1.05" fill="currentColor" stroke="none"/><circle cx="10.2" cy="7.6" r="1.05" fill="currentColor" stroke="none"/><circle cx="14.4" cy="7.6" r="1.05" fill="currentColor" stroke="none"/><circle cx="16.8" cy="11.4" r="1.05" fill="currentColor" stroke="none"/>',
    update: '<path d="M19.5 12a7.5 7.5 0 0 0-12.8-5.3"/><path d="M4.5 12a7.5 7.5 0 0 0 12.8 5.3"/><path d="M18.5 3.5v3.6h-3.6"/><path d="M5.5 20.5v-3.6h3.6"/>',
    food: '<path d="M3.8 11.2h16.4a8.2 8.2 0 0 1-16.4 0Z"/><path d="M8.6 7.6c0-1.2 1-1.4 1-2.6"/><path d="M12.4 7.6c0-1.2 1-1.4 1-2.6"/><path d="M9 19.2h6"/>',
    bell: '<path d="M6.2 16.4V11a5.8 5.8 0 0 1 11.6 0v5.4l1.6 2H4.6Z"/><path d="M10 20.4a2.2 2.2 0 0 0 4 0"/>',
    voice: '<path d="M4 9.6h3.1L12 5.7v12.6L7.1 14.4H4z"/><path d="M15.2 9.2a4.2 4.2 0 0 1 0 5.6"/><path d="M17.9 6.6a7.8 7.8 0 0 1 0 10.8"/>',
    'voice-off': '<path d="M4 9.6h3.1L12 5.7v12.6L7.1 14.4H4z"/><path d="M15.5 9.5l5 5"/><path d="M20.5 9.5l-5 5"/>',
    volume: '<path d="M4 9.6h3.1L12 5.7v12.6L7.1 14.4H4z"/><path d="M15.2 9.2a4.2 4.2 0 0 1 0 5.6"/><path d="M17.9 6.6a7.8 7.8 0 0 1 0 10.8"/><path d="M20.6 4a11.2 11.2 0 0 1 0 16"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2.2" fill="currentColor" stroke="none"/>',
    cloud: '<path d="M7.3 18.5h9.9a4.3 4.3 0 0 0 .8-8.5 6.1 6.1 0 0 0-11.7-1.4 5 5 0 0 0 1 9.9z"/>',
    login: '<path d="M13.5 4.5H18a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-4.5"/><path d="M3.5 12h10.5"/><path d="M10.5 8.5 14 12l-3.5 3.5"/>',
    logout: '<path d="M10.5 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h4.5"/><path d="M9.5 12H20"/><path d="M16.5 8.5 20 12l-3.5 3.5"/>',
    mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="3"/><path d="M4.5 7.8 12 13.2l7.5-5.4"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M10.8 18.3h2.4"/>',
    chat: '<path d="M4 5.5h16v10.2h-7.6L8 19.8v-4.1H4z"/><path d="M8.5 9.6h.01"/><path d="M12 9.6h.01"/><path d="M15.5 9.6h.01"/>',
    band: '<rect x="2.2" y="8" width="3.4" height="8" rx="1.5"/><rect x="18.4" y="8" width="3.4" height="8" rx="1.5"/><path d="M5.6 10.4c2.2-2.8 3.8 2.8 6.4 0s4.2 2.8 6.4 0"/><path d="M5.6 13.6c2.2-2.8 3.8 2.8 6.4 0s4.2 2.8 6.4 0"/>',
    tv: '<rect x="2.5" y="4.5" width="19" height="12.5" rx="2.2"/><path d="M8 20.5h8"/><path d="M12 17v3.5"/><path d="M7 20.5h10"/>',
    cast: '<path d="M3 18.5a2.5 2.5 0 0 1 2.5 2.5"/><path d="M3 14a7 7 0 0 1 7 7"/><path d="M3 9.5a11.5 11.5 0 0 1 11.5 11.5"/><path d="M3 6.5V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/>',
    qr: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h2.5v2.5H14zM18.5 14H20.5V16.5H18.5zM14 18.5h2.5v2H14zM18.5 18.5H20.5V20.5H18.5z"/>',
    wifi: '<path d="M3 9.2a13.5 13.5 0 0 1 18 0"/><path d="M6.4 12.9a8.8 8.8 0 0 1 11.2 0"/><path d="M9.8 16.5a4 4 0 0 1 4.4 0"/><path d="M12 20h.01"/>',
    leaf: '<path d="M5 19c-.6-7.2 4.6-13 14-13 0 9-5.6 13.6-14 13z"/><path d="M5 19c3.4-4 7.2-6.6 11.5-8.6"/>',
    balance: '<path d="M12 4v15"/><path d="M5.5 8.6 12 6.4l6.5 2.2"/><path d="M4 19.5h16"/><path d="M5.5 8.6 3 14.2h5z"/><path d="M18.5 8.6 16 14.2h5z"/>',
    swing: '<circle cx="12" cy="5.4" r="2.1"/><path d="M12 7.6v6.2"/><path d="M12 13.8 9.3 19.8"/><path d="M12 13.8l2.7 6"/><path d="M7.2 9.4c1.6 1.4 3.2 2.1 4.8 2.1"/><path d="M16.8 11.6c-1.6 1.4-3.2 2.1-4.8 2.1"/>',
    'wifi-off': '<path d="M3 9.2a13.5 13.5 0 0 1 6.2-2.9"/><path d="M14.5 6.8a13.5 13.5 0 0 1 6.5 2.4"/><path d="M6.4 12.9a8.8 8.8 0 0 1 4.1-1.8"/><path d="M14.6 11.6a8.8 8.8 0 0 1 3 1.3"/><path d="M9.8 16.5a4 4 0 0 1 4.4 0"/><path d="M12 20h.01"/><path d="M3.5 3.5l17 17"/>'
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[name] || '') + '</svg>';
  }

  /* ================= 常量 ================= */
  const NAV = [
    { key: 'home', label: '首页', icon: 'home' },
    { key: 'body', label: '练哪里', icon: 'body' },
    { key: 'plans', label: '跟练', icon: 'dumbbell' },
    { key: 'motion', label: '体感', icon: 'motion' },
    { key: 'knowledge', label: '知识', icon: 'book' },
    { key: 'me', label: '我的', icon: 'user' }
  ];
  /* 课程封面上的副标题：全部用中文，不用英文装饰字 */
  const PLAN_EN = {
    morning: '清晨唤醒', beginner: '零基础第一步', hiit: '全身燃脂', core: '核心力量',
    upper: '胸肩臂线条', lower: '臀腿塑形', desk: '久坐放松', office: '办公室轻练', sleep: '睡前舒缓',
    'dumbbell-full': '哑铃塑形', 'dumbbell-beginner': '哑铃初阶', 'dumbbell-upper': '哑铃上肢',
    'dumbbell-lower': '哑铃臀腿', 'dumbbell-advanced': '哑铃高阶', 'band-tone': '拉力绳塑形'
  };
  const PLAN_GLYPH = {
    morning: 'sparkle', beginner: 'dumbbell', hiit: 'bolt', core: 'target', upper: 'dumbbell', lower: 'flame',
    desk: 'body', office: 'target', sleep: 'heart', 'dumbbell-full': 'dumbbell', 'dumbbell-beginner': 'dumbbell',
    'dumbbell-upper': 'dumbbell', 'dumbbell-lower': 'flame', 'dumbbell-advanced': 'bolt', 'band-tone': 'target'
  };
  const PART_KEYS = ['chest', 'back', 'shoulders', 'arms', 'core', 'glutes', 'legs', 'full'];
  const SHEET_TITLE = '动作详情';

  /* ================= 状态 & 持久化 ================= */
  const STORE_KEY = 'fitfree.v1';
  /* 应用版本：与 version.json 的 version 一致。线上检测到不同版本即可热更新 */
  const APP_VERSION = '4.21.0';
  const DEFAULT_USER = { sex: 'f', age: 28, height: 165, weight: 60, activity: 1.375, goal: 'lose' };
  const state = {
    view: 'home',
    /* 首页形态：'' 交互式总览页（hub）/ 'train' 器械训练详情页（无器材 · 哑铃 · 拉力绳） */
    homeSub: '',
    /* 热身指导：AI 自选部位（多选）/ 时长（3·5·8 分钟）/ 生成计数 / 当前生成的 AI 热身 */
    warmAreas: [],
    warmMins: 5,
    warmSeed: 0,
    warmAi: null,
    /* 办公室轻健身：当前分类（all / pump / core / back / stretch）/ 当前选中的牛马一分钟小游戏 */
    officeCat: 'all',
    officeGame: 'pump',
    /* 体态训练 · 颈部舒缓：当前选中的舒缓流程（stiff 落枕 / wind 受风 / desk 低头族 / sleep 睡前） */
    postureCase: 'stiff',
    coach: 'lan',
    relaxArea: 'neck',
    bodySide: 'front',
    bodyPart: 'chest',
    bodyDemo: '',
    diffFilter: 0,
    search: '',
    planFilter: 'all',
    kTab: 'cards',
    openTopics: {},
    sheetStack: [],
    player: null,
    lastSession: null,
    user: Object.assign({}, DEFAULT_USER),
    weeklyGoal: 3,
    records: [],
    /* 最近一次「清空所有记录」的时间（云端合并时早于它的记录不再恢复） */
    recordsClearedAt: 0,
    /* 身体打卡日志：仅登录账号可用，数据以云端为准（本机只作离线缓存）；游客模式下始终为空 */
    logs: [],
    quiz: { answers: {} },
    modal: null,
    /* 首页安装提示条是否已被用户关闭（向后兼容：旧存档没有该字段，默认 false） */
    installTipDismissed: false,
    /* 首页是否已明确选择「游客模式」：true 后首页显示紧凑的游客状态条（仍可随时登录）；登录后此标记保留 */
    guestMode: false,
    /* 饮食搭配：当前浏览的目标（空 = 跟随身体数据里的目标）、餐单序号（-1 = 按日期自动轮换）、菜品分类 */
    dietGoal: '',
    dietMenu: -1,
    dietCat: 'all',
    /* 动作详情页的「讲解方式」：full 教练版 / brief 要点版 / newbie 新手版 / advance 进阶版 / avoid 避坑版 */
    lectureMode: 'full',
    /* 动作库的器械筛选：all 全部 / home 徒手拉伸等居家物品 / dumbbell 哑铃 / band 拉力绳 */
    gearFilter: 'all',
    /* 主页选择：none 无器材（现版本画面）/ dumbbell 哑铃页面 / band 拉力绳页面 */
    equip: 'none',
    /* 电视投影大屏模式：true 时界面铺满 16:9 电视，支持遥控器方向键操作 */
    tv: false,
    /* 套餐选择与 AI 陪练（v3.3）：自选几样课程、一天几练、初/中/高档智能编排 */
    combo: {
      preset: 'steady', perDay: 2, daysPerWeek: 5, level: 2,
      equip: 'all', part: 'full', goal: 'tone', minutes: 15,
      picks: ['dumbbell-beginner', 'dumbbell-upper', 'beginner', 'band-tone']
    },
    comboTab: 'pack',
    aiSeed: 1,
    /* 高清大字模式：提高字号与对比度、减少模糊滤镜，电视与手机远距离更清晰 */
    clarity: false,
    /* 体感健身（v4.6）：体感方式 camera 摄像头骨骼 / sensor 手机体感 / proximity 靠近感应 / demo 角色示范；各项目最佳次数 */
    motionMode: 'camera',
    motionBest: {},
    /* v4.21：角色方案 guide 讲解骨架（当前）/ classic Q 版骷髅（备用）；体感页筛选与精简不持久化 */
    figureStyle: 'guide',
    motionFilter: 'all',
    motionCompact: true,
    /* v4.1：动态指导图显示方式 anim 原版动态 / motion 体感跟练；体感姿势标准分最佳；排行榜昵称 */
    guideMode: 'anim',
    motionForm: null,
    nickname: ''
  };

  /* ================= 配色模板（六套主题） =================
     切换时写到 <html data-theme="...">（样式表 css/style.css 顶部有同名块），
     同时记到 localStorage 的独立键，index.html 的头部内联脚本会在首屏渲染前先套用，避免闪烁。 */
  const THEME_KEY = STORE_KEY + ':theme';
  const THEMES = [
    { key: 'vitality', name: '活力绿', desc: '荧光绿 · 深色', bg: '#090b0e', accent: '#c9ff3d', ink: '#0c1400', paper: '#141920' },
    { key: 'blue', name: '动力蓝', desc: '电光蓝 · 深色', bg: '#070b15', accent: '#3fa2ff', ink: '#041427', paper: '#101a2e' },
    { key: 'eye', name: '护眼色', desc: '豆沙绿 · 浅色', bg: '#cfe6d2', accent: '#2f8a58', ink: '#f1fff6', paper: '#e6f3e7' },
    { key: 'pink', name: '少女粉', desc: '玫粉 · 浅色', bg: '#fff4f8', accent: '#ff4f8f', ink: '#41001a', paper: '#ffffff' },
    { key: 'day', name: '日光色', desc: '暖白 · 浅色', bg: '#f7f3ea', accent: '#e88500', ink: '#ffffff', paper: '#ffffff' },
    { key: 'night', name: '夜光色', desc: '夜光紫 · 纯黑', bg: '#000000', accent: '#c084fc', ink: '#1b0630', paper: '#0a0b12' }
  ];
  function themeMeta(k) {
    for (let i = 0; i < THEMES.length; i++) if (THEMES[i].key === k) return THEMES[i];
    return THEMES[0];
  }
  function currentTheme() {
    const k = document.documentElement.getAttribute('data-theme');
    return THEMES.some(function (t) { return t.key === k; }) ? k : 'vitality';
  }
  function applyTheme(k) {
    const t = themeMeta(k);
    if (t.key === 'vitality') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t.key);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t.bg);
    try { localStorage.setItem(THEME_KEY, t.key); } catch (err) { /* 存储不可用时本次会话生效 */ }
    if (CAST_READY) castSend('theme', { key: t.key });
    return t;
  }
  function readSavedTheme() {
    try {
      const k = localStorage.getItem(THEME_KEY);
      return THEMES.some(function (t) { return t.key === k; }) ? k : 'vitality';
    } catch (err) { return 'vitality'; }
  }

  /* ================= 电视投影 / 大屏模式 & 网络状态 =================
     所有大屏画面与送屏二维码均在本地生成，不依赖服务器，离线也能投屏。 */
  const TV_KEY = STORE_KEY + ':tv';
  const NET_LITE_KEY = STORE_KEY + ':lite';
  const TV = { focus: 0, equip: 'all', full: false, land: false };
  const NET = { online: true, type: '', downlink: 0, saveData: false, lite: false };

  function netRead() {
    try {
      NET.online = navigator.onLine !== false;
      const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (c) {
        NET.type = c.effectiveType || '';
        NET.downlink = typeof c.downlink === 'number' ? c.downlink : 0;
        NET.saveData = !!c.saveData;
      }
      NET.lite = localStorage.getItem(NET_LITE_KEY) === '1';
    } catch (err) { /* 存储或浏览器能力不可用时保持默认 */ }
    return NET;
  }
  function netWeak() {
    if (!NET.online) return true;
    if (NET.saveData || NET.lite) return true;
    return NET.type === 'slow-2g' || NET.type === '2g';
  }
  function netLabel() {
    if (!NET.online) return '离线 · 全部功能可用';
    const map = { 'slow-2g': '弱网（2G）', '2g': '慢速网络（2G）', '3g': '移动网络（3G）', '4g': '高速网络（4G）' };
    const t = map[NET.type] || (NET.type ? '网络良好' : '已联网');
    return t + (NET.saveData ? ' · 系统省流' : '') + (NET.lite ? ' · 省流模式' : '');
  }
  function setNetLite(on) {
    NET.lite = !!on;
    try { localStorage.setItem(NET_LITE_KEY, NET.lite ? '1' : '0'); } catch (err) { /* ignore */ }
    if (state.view === 'me') renderView();
    toast(NET.lite ? '已开启省流模式：暂停后台更新检查，离线缓存照常秒开' : '已关闭省流模式');
  }

  function loadState() {
    let migratedMotionMode = false;
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.user && typeof data.user === 'object') state.user = Object.assign({}, DEFAULT_USER, data.user);
      if (typeof data.weeklyGoal === 'number') state.weeklyGoal = clamp(Math.round(data.weeklyGoal), 1, 7);
      if (Array.isArray(data.records)) state.records = data.records.filter((r) => r && r.date);
      if (typeof data.recordsClearedAt === 'number' && data.recordsClearedAt > 0) state.recordsClearedAt = data.recordsClearedAt;
      if (data.quiz && data.quiz.answers) state.quiz.answers = data.quiz.answers;
      if (data.openTopics && typeof data.openTopics === 'object') state.openTopics = data.openTopics;
      if (data.installTipDismissed === true) state.installTipDismissed = true;
      if (data.guestMode === true) state.guestMode = true;
      if (data.dietGoal === 'lose' || data.dietGoal === 'maintain' || data.dietGoal === 'gain') state.dietGoal = data.dietGoal;
      if (typeof data.dietMenu === 'number') state.dietMenu = Math.round(data.dietMenu);
      if (typeof data.dietCat === 'string' && data.dietCat) state.dietCat = data.dietCat;
      if (typeof data.lectureMode === 'string' && data.lectureMode) state.lectureMode = data.lectureMode;
      if (typeof data.gearFilter === 'string' && data.gearFilter) state.gearFilter = data.gearFilter;
      if (data.equip === 'none' || data.equip === 'dumbbell' || data.equip === 'band') state.equip = data.equip;
      if (data.tv === true) state.tv = true;
      if (data.combo && typeof data.combo === 'object') {
        const c = data.combo;
        if (['easy', 'steady', 'pro'].indexOf(c.preset) > -1) state.combo.preset = c.preset;
        if (c.perDay >= 1 && c.perDay <= 4) state.combo.perDay = Math.round(c.perDay);
        if (c.daysPerWeek >= 1 && c.daysPerWeek <= 7) state.combo.daysPerWeek = Math.round(c.daysPerWeek);
        if (c.level >= 1 && c.level <= 3) state.combo.level = Math.round(c.level);
        if (['all', 'none', 'dumbbell', 'band'].indexOf(c.equip) > -1) state.combo.equip = c.equip;
        if (['full', 'chest', 'back', 'shoulders', 'arms', 'core', 'glutes', 'legs'].indexOf(c.part) > -1) state.combo.part = c.part;
        if (['tone', 'burn', 'strength', 'posture'].indexOf(c.goal) > -1) state.combo.goal = c.goal;
        if (c.minutes >= 8 && c.minutes <= 45) state.combo.minutes = Math.round(c.minutes);
        if (Array.isArray(c.picks)) state.combo.picks = c.picks.filter(function (id) { return !!planMap[id] || /^ai-/.test(String(id)); }).slice(0, 24);
      }
      if (data.clarity === true) state.clarity = true;
      if (data.motionMode === 'tap') { state.motionMode = 'proximity'; migratedMotionMode = true; }   /* v4.6：旧「节奏点按」升级为「靠近感应」 */
      else if (['camera', 'sensor', 'proximity', 'demo'].indexOf(data.motionMode) > -1) state.motionMode = data.motionMode;
      if (data.motionBest && typeof data.motionBest === 'object') {
        const mb = {};
        Object.keys(data.motionBest).forEach(function (k) { if (typeof data.motionBest[k] === 'number' && data.motionBest[k] >= 0) mb[k] = Math.round(data.motionBest[k]); });
        state.motionBest = mb;
      }
      if (data.guideMode === 'anim' || data.guideMode === 'motion') state.guideMode = data.guideMode;
      if (data.figureStyle === 'guide' || data.figureStyle === 'classic') state.figureStyle = data.figureStyle;
      if (data.motionForm && typeof data.motionForm === 'object' && typeof data.motionForm.score === 'number') {
        state.motionForm = { score: Math.max(0, Math.min(100, Math.round(data.motionForm.score))), game: String(data.motionForm.game || ''), gameName: String(data.motionForm.gameName || ''), count: Math.round(Number(data.motionForm.count) || 0), perfect: Math.round(Number(data.motionForm.perfect) || 0), at: Number(data.motionForm.at) || 0 };
      }
      if (typeof data.nickname === 'string') state.nickname = data.nickname.slice(0, 12);
      if (Array.isArray(data.warmAreas)) state.warmAreas = data.warmAreas.filter(function (k, i, a) { return ['neck', 'back', 'hip', 'leg', 'core', 'cardio'].indexOf(k) > -1 && a.indexOf(k) === i; }).slice(0, 6);
      if (data.warmMins === 3 || data.warmMins === 5 || data.warmMins === 8) state.warmMins = data.warmMins;
      if (typeof data.warmSeed === 'number' && data.warmSeed >= 0) state.warmSeed = Math.round(data.warmSeed);
      if (typeof data.officeGame === 'string' && window.FitOffice && window.FitOffice.GAMES.some(function (g) { return g.id === data.officeGame; })) state.officeGame = data.officeGame;
      if (typeof data.postureCase === 'string' && window.FitPosture && window.FitPosture.byId(data.postureCase)) state.postureCase = data.postureCase;
      if (typeof data.coach === 'string' && window.FitStudio && window.FitStudio.coachById(data.coach)) state.coach = data.coach;
      if (typeof data.relaxArea === 'string' && window.FitStudio && window.FitStudio.relaxArea(data.relaxArea)) state.relaxArea = data.relaxArea;
    } catch (err) { /* 存储不可用时静默降级 */ }
    if (migratedMotionMode) saveState();
  }
  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        user: state.user, weeklyGoal: state.weeklyGoal, records: state.records,
        recordsClearedAt: state.recordsClearedAt || 0,
        quiz: state.quiz.answers, openTopics: state.openTopics,
        installTipDismissed: state.installTipDismissed, guestMode: state.guestMode,
        dietGoal: state.dietGoal, dietMenu: state.dietMenu, dietCat: state.dietCat,
        lectureMode: state.lectureMode, gearFilter: state.gearFilter, equip: state.equip,
        tv: state.tv, combo: state.combo, clarity: !!state.clarity,
        motionMode: state.motionMode, motionBest: state.motionBest, figureStyle: state.figureStyle,
        guideMode: state.guideMode, motionForm: state.motionForm, nickname: state.nickname,
        warmAreas: state.warmAreas, warmMins: state.warmMins, warmSeed: state.warmSeed,
        officeGame: state.officeGame, postureCase: state.postureCase, coach: state.coach, relaxArea: state.relaxArea
      }));
    } catch (err) { /* ignore */ }
  }

  /* ================= 时间 & 统计 ================= */
  function startOfWeek(date) {
    const d = new Date(date);
    const offset = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - offset);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  function dayKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function weeklyRecords() {
    const ws = startOfWeek(new Date());
    return state.records.filter((r) => new Date(r.date) >= ws);
  }
  function streakDays() {
    const set = {};
    state.records.forEach((r) => { set[dayKey(new Date(r.date))] = true; });
    const d = new Date();
    if (!set[dayKey(d)]) d.setDate(d.getDate() - 1);
    let n = 0;
    while (set[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function fmtDate(ts) {
    const d = new Date(ts);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ' · 周' + WEEK_CN[d.getDay()];
  }
  function fmtShortDate(d) { return (d.getMonth() + 1) + '月' + d.getDate() + '日 · 周' + WEEK_CN[d.getDay()]; }

  function planStats(plan) {
    let work = 0, rest = 0, blocks = 0, sets = 0;
    plan.items.forEach((it) => {
      if (it.rest != null) { rest += it.rest; } else { work += it.sec; sets++; }
      blocks++;
    });
    const total = work + rest;
    return { work: work, rest: rest, total: total, minutes: Math.max(1, Math.round(total / 60)), kcal: Math.max(1, Math.round((work / 60) * plan.rate)), blocks: blocks, sets: sets };
  }
  function exKcalRate(ex) {
    if (ex.type.indexOf('拉伸') > -1) return 3;
    if (ex.type.indexOf('有氧') > -1) return 9;
    if (ex.type.indexOf('核心') > -1) return 6;
    if (ex.type.indexOf('体态') > -1) return 4;
    return 6;
  }
  function exGlyph(ex) {
    if (ex.type.indexOf('拉伸') > -1) return 'stretch';
    if (ex.type.indexOf('有氧') > -1) return 'heart';
    if (ex.type.indexOf('核心') > -1) return 'target';
    if (ex.type.indexOf('体态') > -1) return 'body';
    return 'dumbbell';
  }

  /* ================= Toast / 弹窗 ================= */
  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  }
  function renderModal() {
    const root = $('#modal-root');
    if (!state.modal) { root.innerHTML = ''; return; }
    if (state.modal.kind === 'cast') { root.innerHTML = castModalHTML(); return; }
    const m = state.modal;
    root.innerHTML = '<div class="modal"><div class="modal-backdrop" data-action="modal-cancel"></div>' +
      '<div class="modal-card"><h3>' + esc(m.title) + '</h3><p>' + esc(m.text) + '</p>' +
      '<div class="modal-actions"><button class="btn btn-ghost" data-action="modal-cancel">' + esc(m.cancelText || '取消') + '</button>' +
      '<button class="btn btn-danger" data-action="modal-confirm">' + esc(m.confirmText || '确认') + '</button></div></div></div>';
  }

  /* ================= 声音提示 ================= */
  let audioCtx = null;
  function beep(freq, dur) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) {
        /* 与训练音乐共用一个 AudioContext，避免手机上多个音频上下文互相打断 */
        audioCtx = (window.FitMusic && window.FitMusic.ctx) ? window.FitMusic.ctx() : null;
        if (!audioCtx && Ctx) audioCtx = new Ctx();
      }
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      const t = audioCtx.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t); o.stop(t + dur + 0.04);
    } catch (err) { /* 无音频环境时忽略 */ }
  }

  /* ================= 点按可爱音效（Web Audio 合成，不需要额外音频文件） =================
     小气泡「啵」：五声音阶里的两三个短音（50–100ms），软、轻、不吵闹：
       tap 普通按钮 / soft 底部标签 / primary 主按钮 / toggle 选择项 / back 返回关闭
     可在「我的 → 点按可爱音效」开关，存 fitfree.v1:sfx；关掉后只记录不发声。 */
  const SFX = { on: true, log: [] };
  try { if (localStorage.getItem(STORE_KEY + ':sfx') === '0') SFX.on = false; } catch (err) { /* ignore */ }
  const SFX_NOTES = {
    tap: [[1046.5, 0.00, 0.055], [1568.0, 0.045, 0.070]],
    soft: [[880.0, 0.00, 0.050], [1174.7, 0.040, 0.060]],
    primary: [[784.0, 0.00, 0.055], [1046.5, 0.050, 0.055], [1318.5, 0.100, 0.100]],
    toggle: [[1318.5, 0.00, 0.050], [1760.0, 0.050, 0.075]],
    back: [[987.8, 0.00, 0.055], [740.0, 0.050, 0.085]]
  };
  function sfxPlay(kind) {
    const k = SFX_NOTES[kind] ? kind : 'tap';
    const notes = SFX_NOTES[k];
    SFX.log.push(k);
    if (SFX.log.length > 30) SFX.log.shift();
    if (!SFX.on) return false;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) {
        audioCtx = (window.FitMusic && window.FitMusic.ctx) ? window.FitMusic.ctx() : null;
        if (!audioCtx && Ctx) audioCtx = new Ctx();
      }
      if (!audioCtx) return false;
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const base = audioCtx.currentTime + 0.004;
      notes.forEach(function (n) {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(n[0], base + n[1]);
        o.frequency.exponentialRampToValueAtTime(n[0] * 1.06, base + n[1] + n[2]);   /* 尾巴轻轻上翘，像气泡破掉 */
        g.gain.setValueAtTime(0.0001, base + n[1]);
        g.gain.exponentialRampToValueAtTime(0.07, base + n[1] + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, base + n[1] + n[2]);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(base + n[1]); o.stop(base + n[1] + n[2] + 0.02);
      });
      return true;
    } catch (err) { return false; }
  }
  function sfxKind(el) {
    if (!el || !el.closest) return '';
    const b = el.closest('button, [data-action], [role="button"], .chip, .tab-item, .hub-tile, .hub-link, .rl-tab, .equip-card, .theme-opt, .coach-card, .region');
    if (!b) return '';
    if (b.disabled || b.getAttribute('aria-disabled') === 'true' || b.hasAttribute('data-nosfx')) return '';
    if (b.closest('#fit-voice-cap, .demo-stage, .demo-svg')) return '';
    if (b.classList.contains('btn-primary') || b.classList.contains('demo-auto-btn') || b.classList.contains('player-big')) return 'primary';
    if (b.classList.contains('tab-item') || b.classList.contains('tabbar') || b.closest('.tabbar')) return 'soft';
    if (b.classList.contains('train-back') || b.getAttribute('data-action') === 'nav' || b.getAttribute('data-action') === 'sheet-close' || b.getAttribute('data-action') === 'player-exit') return 'back';
    if (b.classList.contains('chip') || b.classList.contains('theme-opt') || b.classList.contains('hub-link')) return 'toggle';
    return 'tap';
  }
  function syncSfxBtns() {
    const list = document.querySelectorAll('[data-action="toggle-sfx"]');
    for (let i = 0; i < list.length; i++) {
      list[i].textContent = SFX.on ? '音效：开' : '音效：关';
      list[i].classList.toggle('on', SFX.on);
      list[i].setAttribute('aria-pressed', SFX.on ? 'true' : 'false');
    }
  }
  function setSfx(on) {
    SFX.on = !!on;
    try { localStorage.setItem(STORE_KEY + ':sfx', SFX.on ? '1' : '0'); } catch (err) { /* ignore */ }
    syncSfxBtns();
    if (SFX.on) sfxPlay('toggle');
    toast(SFX.on ? '已开启点按音效' : '已关闭点按音效');
  }
  function sfxCardHTML() {
    const canSfx = !!(window.AudioContext || window.webkitAudioContext);
    return '<div class="card install-card mobile-card sfx-card">' +
      '<span class="ic-badge">' + icon('music') + '</span>' +
      '<div class="ic-main"><b>点按可爱音效</b><p>' + (canSfx
        ? '每次点按钮、切标签、选选项都会「啵」一声小气泡音（五声音阶短音，轻、软、不延迟）；可随时关掉，设置会自动记住。'
        : '这台设备不支持网页音效，点按不会发声。') + '</p></div>' +
      (canSfx ? '<button class="btn btn-ghost btn-sm' + (SFX.on ? ' on' : '') + '" data-action="toggle-sfx" aria-pressed="' + (SFX.on ? 'true' : 'false') + '">' + (SFX.on ? '音效：开' : '音效：关') + '</button>' : '') +
      '</div>';
  }
  window.FitSfx = {
    play: sfxPlay,
    kind: sfxKind,
    set: setSfx,
    enabled: function () { return SFX.on; },
    log: function () { return SFX.log.slice(); },
    clearLog: function () { SFX.log.length = 0; },
    notes: function () { return SFX_NOTES; }
  };

  /* ================= 训练音乐（js/music.js 实时合成；开关 / 风格 / 音量存本机） ================= */
  const MUSIC = { on: true, vol: 1, level: 72, style: '' };
  const MUSIC_VOL = [0.45, 0.72, 1];
  const MUSIC_VOL_PCT = [45, 72, 100];
  const MUSIC_VOL_LABEL = ['轻', '中', '强'];
  const MUSIC_STYLE_OPTS = [
    { key: '', label: '自动' }, { key: 'pulse', label: '律动' }, { key: 'drive', label: '电子' }, { key: 'burn', label: '燃脂' },
    { key: 'power', label: '力量' }, { key: 'cool', label: '清冷' }, { key: 'chill', label: '舒缓' },
    { key: 'funk', label: '放克' }, { key: 'electro', label: '电音' }
  ];
  try {
    if (localStorage.getItem(STORE_KEY + ':music') === '0') MUSIC.on = false;
    const mp = localStorage.getItem(STORE_KEY + ':musicPct');
    const mv = Number(localStorage.getItem(STORE_KEY + ':musicVol'));
    if (mp !== null && mp !== '' && isFinite(Number(mp))) {
      MUSIC.level = clamp(Math.round(Number(mp)), 0, 100);
      MUSIC.vol = MUSIC.level >= 86 ? 2 : MUSIC.level >= 59 ? 1 : 0;
    } else if (mv === 0 || mv === 1 || mv === 2) {
      MUSIC.vol = mv; MUSIC.level = MUSIC_VOL_PCT[mv];
    }
    const ms = localStorage.getItem(STORE_KEY + ':musicStyle') || '';
    if (ms && window.FitMusic && window.FitMusic.hasStyle(ms)) MUSIC.style = ms;
  } catch (err) { /* 存储不可用 */ }

  function musicVolume() { return clamp((Number(MUSIC.level) || 0) / 100, 0, 1); }
  /** 拖动音量条：0～100 连续调节，同时把「轻 / 中 / 强」档位同步到最近一档 */
  function setMusicLevel(pct) {
    const n = clamp(Math.round(Number(pct) || 0), 0, 100);
    MUSIC.level = n;
    MUSIC.vol = n >= 86 ? 2 : n >= 59 ? 1 : 0;
    try {
      localStorage.setItem(STORE_KEY + ':musicPct', String(n));
      localStorage.setItem(STORE_KEY + ':musicVol', String(MUSIC.vol));
    } catch (err) { /* ignore */ }
    if (window.FitMusic) { try { window.FitMusic.setVolume(musicVolume()); } catch (err) { /* ignore */ } }
    return n;
  }
  /** 音乐风格：默认跟随课程主题（自动），也可以在「我的 → 训练音乐」里自选四种风格 */
  function musicStyle(theme) {
    if (!window.FitMusic) return 'pulse';
    if (MUSIC.style && window.FitMusic.hasStyle(MUSIC.style)) return MUSIC.style;
    return window.FitMusic.styleForMood(theme || 'lime');
  }
  function musicBpmFor(cur, style) {
    const F = window.FitMusic;
    if (!F || !cur) return 112;
    const base = F.baseBpm(style);
    if (cur.type === 'rest') return F.matchBpm(base, '', false, 'rest');
    const ex = cur.exId ? exMap[cur.exId] : null;
    const sp = ex ? animSpec(ex.id) : null;
    return F.matchBpm(base, sp && sp.tempo, !!(sp && sp.hold), ex ? ex.type : '');
  }
  /** 把当前训练状态同步给音乐引擎（开始 / 切换环节 / 暂停 / 停止） */
  function syncMusic() {
    const F = window.FitMusic;
    const p = state.player;
    if (!F) return;
    if (MUSIC_PREVIEW.on) stopMusicPreview(true);   /* 开始 / 继续跟练时结束试听，把伴奏交还给训练 */
    if (!MUSIC.on || !p || p.finished) {
      if (F.state().on) F.stop();
      syncMusicBtn();
      syncMediaSession();
      return;
    }
    const cur = p.queue[p.idx];
    const style = musicStyle(p.theme);
    const opts = { style: style, bpm: musicBpmFor(cur, style), phase: cur.type === 'rest' ? 'rest' : 'work', vol: musicVolume() };
    if (!F.state().on) F.start(opts);
    else F.update(opts);
    if (p.paused) F.pause(); else F.resume();
    /* 语音讲解随播放器暂停 / 继续（不打乱整段讲解以外的朗读） */
    if (window.FitVoice && p && !p.finished) { if (p.paused) window.FitVoice.pause(); else window.FitVoice.resume(); }
    syncMusicBtn();
    syncMediaSession();
  }
  function syncMusicBtn() {
    const btn = $('#player-root .music-btn');
    if (!btn) return;
    btn.classList.toggle('on', MUSIC.on);
    btn.setAttribute('aria-pressed', MUSIC.on ? 'true' : 'false');
    btn.setAttribute('aria-label', MUSIC.on ? '关闭训练音乐' : '开启训练音乐');
    btn.innerHTML = icon(MUSIC.on ? 'music' : 'music-off');
  }
  function setMusic(on) {
    MUSIC.on = !!on;
    try { localStorage.setItem(STORE_KEY + ':music', MUSIC.on ? '1' : '0'); } catch (err) { /* ignore */ }
    if (!MUSIC.on) stopMusicPreview(true);
    if (window.FitMusic) window.FitMusic.setVolume(musicVolume());
    syncMusic();
    if (state.view === 'me' && !state.player && !state.sheetStack.length) renderView();
    toast(MUSIC.on ? '训练音乐已开启' : '训练音乐已关闭，只保留提示音');
  }

  /* ---------- 伴奏试听：在「我的」页不用开练也能先听当前风格（8 秒自动停，点其它风格立即换着听） ---------- */
  const MUSIC_PREVIEW = { on: false, style: '', timer: null };
  const MUSIC_PREVIEW_MS = 8000;
  function stopMusicPreview(quiet) {
    if (MUSIC_PREVIEW.timer) { clearTimeout(MUSIC_PREVIEW.timer); MUSIC_PREVIEW.timer = null; }
    if (!MUSIC_PREVIEW.on) return;
    MUSIC_PREVIEW.on = false;
    MUSIC_PREVIEW.style = '';
    const F = window.FitMusic;
    if (F && (!state.player || state.player.finished)) {
      try { F.setDuck(false); F.stop(); } catch (err) { /* ignore */ }
    }
    if (!quiet && state.view === 'me' && !state.player && !state.sheetStack.length) renderView();
  }
  function startMusicPreview(styleKey) {
    const F = window.FitMusic;
    if (!F || !F.start) { toast('当前浏览器不支持实时伴奏'); return; }
    if (state.player && !state.player.finished) { toast('跟练进行中，伴奏跟着当前环节播放'); return; }
    stopMusicPreview(true);
    const key = (styleKey && F.hasStyle(styleKey)) ? styleKey : musicStyle('lime');
    const ok = F.start({ style: key, bpm: F.baseBpm(key), phase: 'work', vol: musicVolume() });
    if (!ok) { toast('当前浏览器不支持实时伴奏'); return; }
    MUSIC_PREVIEW.on = true;
    MUSIC_PREVIEW.style = key;
    MUSIC_PREVIEW.timer = setTimeout(function () {
      MUSIC_PREVIEW.timer = null;
      if (!MUSIC_PREVIEW.on) return;
      stopMusicPreview(false);
      toast('试听结束：' + F.styleName(key));
    }, MUSIC_PREVIEW_MS + 20);
    renderView();
    toast('试听伴奏：' + F.styleName(key) + '（' + Math.round(MUSIC_PREVIEW_MS / 1000) + ' 秒）');
  }

  /* ---------- 媒体控制：手机锁屏 / 通知栏 / 耳机线控 / 电脑媒体键 / 键盘都能控制伴奏与跟练 ---------- */
  function playerSetPaused(paused) {
    const p = state.player;
    if (!p || p.finished) return;
    if (p.paused === paused) return;
    p.paused = paused;
    p.lastTick = performance.now();
    if (window.FitAnim) window.FitAnim.setForcePaused(paused);
    renderPlayerControls();
    updatePlayerClock();
    syncMusic();   /* 暂停 → 音乐淡出；继续 → 淡入并重新对齐节拍 */
    castSend('pause', { paused: paused });
  }
  /** 媒体「上一首 / 下一首」= 切换伴奏风格（律动 → 电子 → 燃脂 → 力量 → 清冷 → 舒缓） */
  function cycleMusicStyle(dir) {
    const F = window.FitMusic;
    if (!F) return;
    const list = F.styles().map((s) => s.key);
    if (!list.length) return;
    const cur = MUSIC.style && F.hasStyle(MUSIC.style) ? MUSIC.style : musicStyle(state.player ? state.player.theme : 'lime');
    let idx = list.indexOf(cur);
    if (idx < 0) idx = 0;
    idx = (idx + dir + list.length) % list.length;
    MUSIC.style = list[idx];
    try { localStorage.setItem(STORE_KEY + ':musicStyle', MUSIC.style); } catch (err) { /* ignore */ }
    if (!MUSIC.on && state.player && !state.player.finished) MUSIC.on = true;
    syncMusic();
    if (state.view === 'me' && !state.player && !state.sheetStack.length) renderView();
    toast('伴奏风格：' + F.styleName(MUSIC.style));
  }
  /** 媒体「快进 / 快退」= 跟练跳到下一个 / 回到上一个环节 */
  function playerJumpStep(dir) {
    const p = state.player;
    if (!p || p.finished) return;
    if (dir > 0) { advancePlayer(); return; }
    if (p.idx <= 0) { p.remaining = p.queue[0].sec; p.beeped = -1; }
    else { p.idx--; p.remaining = p.queue[p.idx].sec; p.beeped = -1; }
    p.paused = false;
    if (window.FitAnim) window.FitAnim.setForcePaused(false);
    renderPlayerStage();
    renderPlayerControls();
    updatePlayerClock();
    mountDemos($('#player-root'));
    syncMusic();
    toast('已回到上一环节');
  }
  function syncMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const p = state.player;
    const F = window.FitMusic;
    try {
      const ms = navigator.mediaSession;
      if (!p || p.finished || !MUSIC.on) { ms.playbackState = 'none'; return; }
      const cur = p.queue[p.idx] || {};
      const styleKey = musicStyle(p.theme);
      const styleName = F ? F.styleName(styleKey) : '律动';
      const isRest = cur.type === 'rest';
      const meta = window.MediaMetadata;
      if (typeof meta === 'function') {
        ms.metadata = new meta({
          title: (cur.name || p.title) + (isRest ? '（休息）' : '') + ' · ' + styleName + '伴奏',
          artist: '自在练 FitFree · ' + p.title,
          album: isRest ? '训练伴奏 · 休息拍' : '训练伴奏 · ' + styleName,
          artwork: [
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }
          ]
        });
      }
      ms.playbackState = p.paused ? 'paused' : 'playing';
      if (typeof ms.setPositionState === 'function') {
        const total = p.queue.reduce((a, c) => a + (c.sec || 0), 0);
        const done = p.queue.slice(0, p.idx).reduce((a, c) => a + (c.sec || 0), 0) + Math.max(0, (cur.sec || 0) - p.remaining);
        if (total > 0) ms.setPositionState({ duration: total, playbackRate: 1, position: Math.min(total, Math.max(0, done)) });
      }
    } catch (err) { /* 不支持则忽略 */ }
  }
  function initMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const set = (name, fn) => {
      try { ms.setActionHandler(name, function () { try { fn(); } catch (err) { /* ignore */ } }); } catch (err) { /* 该动作不支持 */ }
    };
    set('play', () => { if (state.player && !state.player.finished) playerSetPaused(false); else if (!MUSIC.on) setMusic(true); });
    set('pause', () => playerSetPaused(true));
    set('stop', () => playerSetPaused(true));
    set('previoustrack', () => cycleMusicStyle(-1));
    set('nexttrack', () => cycleMusicStyle(1));
    set('seekbackward', () => playerJumpStep(-1));
    set('seekforward', () => playerJumpStep(1));
  }
  function themeCardHTML() {
    const cur = currentTheme();
    const curT = themeMeta(cur);
    const opts = THEMES.map(function (t) {
      const on = t.key === cur;
      return '<button type="button" class="theme-opt' + (on ? ' active' : '') + '" data-action="theme-pick" data-theme-key="' + t.key + '" aria-pressed="' + (on ? 'true' : 'false') + '"' +
        ' style="--th-bg:' + t.bg + ';--th-paper:' + t.paper + ';--th-accent:' + t.accent + ';--th-ink:' + t.ink + '">' +
        '<span class="to-swatch" aria-hidden="true"><i class="sw-bg"></i><i class="sw-paper"></i><i class="sw-accent"></i><i class="sw-ink"></i></span>' +
        '<span class="to-main"><b class="to-name">' + t.name + '</b><span class="to-desc">' + t.desc + '</span></span>' +
        '<em class="to-cur">' + (on ? '正在用' : '切换') + '</em></button>';
    }).join('');
    return '<div class="card install-card theme-card">' +
      '<span class="ic-badge">' + icon('palette') + '</span>' +
      '<div class="ic-main"><b>配色模板 · 六套换着用</b>' +
      '<p>点一下就能换整套界面的配色（背景、卡片、按钮、标题与仪表），选择会自动记住。动作示范里的训练舞台始终是深色，不影响看清动作。</p>' +
      '<div class="theme-grid">' + opts + '</div>' +
      '<p class="mv-hint">当前模板：' + curT.name + ' · ' + curT.desc + '</p>' +
      '</div></div>';
  }

  /* ================= 电视投影 · 大屏模式 & 扫码送屏 ================= */
  function castPeers() {
    try { return window.FitCast ? window.FitCast.peers() : []; } catch (err) { return []; }
  }
  function castStatus() {
    try { return window.FitCast ? window.FitCast.status() : null; } catch (err) { return null; }
  }
  function castLinkText() {
    const st = castStatus();
    if (!st) return '投屏通道未就绪';
    if (!st.ok) return '浏览器限制了本地投屏通道，请用扫码送屏或系统投屏';
    return '通道：' + st.transport + (st.lastAckAgo >= 0 && st.lastAckAgo < 9000 ? ' · 指令确认正常' : '');
  }
  /* 横屏大屏能力探测：原生壳（FitScreen）/ 浏览器全屏 / 横屏锁 API / 当前方向 */
  function tvScreenInfo() {
    let lockApi = false, fullApi = false;
    try { lockApi = !!(screen.orientation && typeof screen.orientation.lock === 'function'); } catch (err) { /* ignore */ }
    try { fullApi = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen); } catch (err) { /* ignore */ }
    return {
      lockApi: lockApi,
      fullApi: fullApi,
      native: !!(window.FitScreen && typeof window.FitScreen.landscape === 'function'),
      portrait: window.innerHeight > window.innerWidth,
      full: !!(document.fullscreenElement || document.webkitFullscreenElement),
      w: window.innerWidth, h: window.innerHeight
    };
  }
  function tvStateText() {
    const info = tvScreenInfo();
    if (!state.tv) return (info.portrait ? '竖屏' : '横屏') + ' · 未进入大屏';
    const parts = ['大屏已开启', info.portrait ? '竖屏（把手机横过来）' : '横屏', info.full ? '全屏' : '窗口'];
    parts.push(info.native ? '系统已锁横屏' : (info.lockApi ? '已请求横屏锁' : '跟随手机方向'));
    return parts.join(' · ');
  }
  /* 进入 / 退出电视大屏时锁横屏：APK 壳走 FitScreen 原生锁，浏览器在全屏后请求 orientation.lock；
     锁定失败（如 iOS 浏览器）也不影响——横屏布局始终按横屏排，并提示把手机横过来。 */
  function tvLockLandscape(on) {
    TV.land = !!on;
    if (window.FitScreen && typeof window.FitScreen.landscape === 'function') {
      try { window.FitScreen.landscape(!!on); } catch (err) { /* ignore */ }
    }
    try {
      const so = screen.orientation;
      if (on) {
        if (so && typeof so.lock === 'function') {
          const pr = so.lock('landscape');
          if (pr && typeof pr.catch === 'function') pr.catch(function () { /* 浏览器不允许时静默降级 */ });
        }
      } else if (so && typeof so.unlock === 'function') {
        so.unlock();
      }
    } catch (err) { /* ignore */ }
  }
  function castCardHTML() {
    const code = window.FitCast ? window.FitCast.code() : '------';
    const peers = castPeers();
    return '<div class="card install-card cast-card">' +
      '<span class="ic-badge">' + icon('cast') + '</span>' +
      '<div class="ic-main"><b>电视投影 · 手机连电视（横屏大屏）</b>' +
      '<p>电视没有浏览器、摄像头扫不了码也能投：用手机自带的「无线投屏 / 屏幕镜像」（Miracast / AirPlay）或一根 HDMI 线，电视不用装任何东西。进入大屏后自动全屏、锁定横屏并铺满电视。</p>' +
      '<div class="cast-ways">' +
      '<span class="cast-way"><b>①</b><em>无线同屏</em><i>同 WiFi · 电视无需浏览器</i></span>' +
      '<span class="cast-way"><b>②</b><em>HDMI 有线</em><i>即插即用 · 零延迟</i></span>' +
      '<span class="cast-way"><b>③</b><em>网页送屏</em><i>仅电视带浏览器时</i></span>' +
      '</div>' +
      '<div class="cast-actions">' +
      '<button class="btn btn-primary btn-sm" data-action="tv-enter">' + icon('tv') + '进入横屏大屏</button>' +
      '<button class="btn btn-ghost btn-sm" data-action="cast-open">' + icon('cast') + '投屏到电视 · 3 种方式</button>' +
      '</div>' +
      '<p class="mv-hint">横屏状态：<b class="cast-state-text">' + esc(tvStateText()) + '</b>' +
      ' · 投屏码 <b class="cast-code-inline">' + esc(code.slice(0, 3)) + ' ' + esc(code.slice(3)) + '</b>' +
      ' <span class="cast-conn-state' + (peers.length ? ' on' : '') + '">' + (peers.length ? '已连接 ' + peers.length + ' 台大屏' : '仅同浏览器双窗可用') + '</span></p>' +
      '<p class="mv-hint">' + esc(castLinkText()) + '</p>' +
      '</div></div>';
  }
  function clarityCardHTML() {
    return '<div class="card install-card clarity-card">' +
      '<span class="ic-badge">' + icon('target') + '</span>' +
      '<div class="ic-main"><b>高清大字 · 界面清晰度</b>' +
      '<p>提高文字字号与次要文字对比度、加清晰卡片描边与动画线条、减少模糊滤镜，手机远距离看、电视投影和长辈使用都更清楚。可随时开关，会自动记住。</p>' +
      '<div class="clarity-row"><span>当前模式</span><button type="button" class="btn ' + (state.clarity ? 'btn-primary' : 'btn-ghost') + ' btn-sm" data-action="clarity-toggle">' +
      (state.clarity ? '高清大字已开启 · 点此关闭' : '标准界面 · 点此开启高清大字') + '</button></div>' +
      '</div></div>';
  }
  function applyClarity(on) {
    state.clarity = !!on;
    if (state.clarity) document.documentElement.setAttribute('data-clarity', '1');
    else document.documentElement.removeAttribute('data-clarity');
    saveState();
    if (state.view === 'me') renderView();
    toast(state.clarity ? '已开启高清大字模式：字号、对比度与动画线条都已增强' : '已恢复标准界面');
  }
  function netCardHTML() {
    netRead();
    return '<div class="card install-card net-card">' +
      '<span class="ic-badge">' + icon(NET.online ? 'wifi' : 'wifi-off') + '</span>' +
      '<div class="ic-main"><b>网络与离线 · 秒开省流量</b>' +
      '<p>全部动作讲解、动画与课程已预缓存，离线照常完整训练。打开页面 3.5 秒内连不上网络就自动回退本地缓存；静态资源命中缓存后不再重复下载，弱网更省流量。</p>' +
      '<div class="net-row"><span>当前网络</span><b class="net-state-val">' + esc(netLabel()) + '</b></div>' +
      '<div class="net-row"><span>省流模式</span><button class="btn btn-ghost btn-sm" data-action="net-lite-toggle">' +
      (NET.lite ? '已开启 · 点此关闭' : '已关闭 · 点此开启') + '</button></div>' +
      '<p class="mv-hint">省流模式会暂停后台自动检查更新，手动检查仍可用；训练、讲解与云同步不受影响。</p>' +
      '</div></div>';
  }
  function castModalHTML() {
    const code = window.FitCast ? window.FitCast.code() : '------';
    const url = window.FitCast ? window.FitCast.tvUrl() : (String(location.href).split('#')[0] + '#tv');
    const qr = window.FitQR ? window.FitQR.svg(url, { fg: '#090b0e', bg: '#ffffff', quiet: 3 }) : '';
    const peers = castPeers();
    const tab = CAST_TAB === 'hdmi' || CAST_TAB === 'web' ? CAST_TAB : 'mirror';
    const tabs = [
      { k: 'mirror', n: '无线同屏', s: '推荐 · 免浏览器' },
      { k: 'hdmi', n: 'HDMI 有线', s: '最稳 · 零延迟' },
      { k: 'web', n: '网页送屏', s: '仅电视带浏览器' }
    ].map(function (t) {
      return '<button type="button" class="cast-tab' + (tab === t.k ? ' active' : '') + '" data-action="cast-tab" data-val="' + t.k + '" aria-pressed="' + (tab === t.k ? 'true' : 'false') + '">' +
        '<b>' + t.n + '</b><em>' + t.s + '</em></button>';
    }).join('');
    const paneMirror =
      '<div class="cast-pane cast-pane-mirror' + (tab === 'mirror' ? ' on' : '') + '" data-pane="mirror">' +
        '<div class="cast-hero"><span class="cast-hero-ico">' + icon('phone') + '</span>' +
        '<div><b>电视不用装浏览器，也不用扫码</b><p>手机和电视连同一个 WiFi，用手机系统自带的「无线投屏 / 屏幕镜像」把整个手机画面投到电视——电视自带的投屏接收页就能接（Miracast / AirPlay / 多屏互动）。进大屏后 App 自动全屏并锁横屏。</p></div></div>' +
        '<div class="cast-steps">' +
          '<div class="cast-step"><span class="cs-no">1</span><div><b>先把电视调到「无线投屏」接收页</b><p>遥控器在电视里打开「无线投屏 / 屏幕镜像 / 多屏互动 / 投屏助手」。常见入口：小米「我的应用 → 无线投屏」；海信 / TCL / 创维「多屏互动」；索尼「屏幕镜像」；三星「Smart View」；华为智慧屏「多屏互动」。</p></div></div>' +
          '<div class="cast-step"><span class="cs-no">2</span><div><b>手机下拉控制中心，打开无线投屏</b><p><b>安卓</b>：下拉两次控制中心 →「无线投屏 / 屏幕镜像 / 智能视图 / 多屏互动 / Smart View」→ 选你的电视。<br><b>iPhone</b>：控制中心 →「屏幕镜像」（AirPlay）→ 选电视。找不到入口时，在手机「设置」里搜「投屏 / 屏幕镜像 / 无线显示」。</p></div></div>' +
          '<div class="cast-step"><span class="cs-no">3</span><div><b>回到自在练，点下面进入横屏大屏</b><p>App 会全屏 + 锁横屏，电视上直接是 16:9 横屏大屏：手机横过来点选课程，电视看大屏跟练，开始任何课程电视同步显示。</p></div></div>' +
        '</div>' +
        '<div class="cast-brand"><span>连不上电视？</span><p>① 确认手机和电视在<b>同一个 WiFi</b>（别一个连 2.4G、一个连访客网络）；② 电视的投屏接收页要保持打开；③ 公司 / 酒店 WiFi 常开了「AP 隔离」，换手机热点让电视连上即可；④ 有线 HDMI 最稳，见第二个标签。</p></div>' +
        '<div class="cast-cta"><button class="btn btn-primary" data-action="tv-enter">' + icon('tv') + '进入横屏大屏（全屏 + 锁横屏）</button></div>' +
        '<p class="cast-diag-line">当前：<b>' + esc(tvStateText()) + '</b></p>' +
      '</div>';
    const paneHdmi =
      '<div class="cast-pane cast-pane-hdmi' + (tab === 'hdmi' ? ' on' : '') + '" data-pane="hdmi">' +
        '<div class="cast-hero"><span class="cast-hero-ico">' + icon('tv') + '</span>' +
        '<div><b>一根线直连：最稳、零延迟、不用网络</b><p>适合 WiFi 不稳、电视找不到投屏功能、老电视 / 显示器。手机插上线，电视立刻出现横屏大屏画面。</p></div></div>' +
        '<div class="cast-steps">' +
          '<div class="cast-step"><span class="cs-no">1</span><div><b>准备一根转接线</b><p>安卓：Type-C 转 HDMI（支持视频输出的机型，如华为 / 三星 / 小米旗舰）；iPhone：Lightning 或 USB-C 转 HDMI；电脑：HDMI 线直连。</p></div></div>' +
          '<div class="cast-step"><span class="cs-no">2</span><div><b>插到电视 HDMI 口，遥控器切信号源</b><p>按遥控器的「信号源 / 输入」，选刚插上的 HDMI 口（HDMI 1 / HDMI 2）。</p></div></div>' +
          '<div class="cast-step"><span class="cs-no">3</span><div><b>回到自在练，点下面进入横屏大屏</b><p>App 会全屏 + 锁横屏；手机若弹「桌面模式 / 投屏模式」选项，选「镜像」让电视与手机画面一致。</p></div></div>' +
        '</div>' +
        '<div class="cast-cta"><button class="btn btn-primary" data-action="tv-enter">' + icon('tv') + '进入横屏大屏（全屏 + 锁横屏）</button></div>' +
        '<p class="cast-diag-line">当前：<b>' + esc(tvStateText()) + '</b></p>' +
      '</div>';
    const paneWeb =
      '<div class="cast-pane cast-pane-web' + (tab === 'web' ? ' on' : '') + '" data-pane="web">' +
        '<div class="cast-note warn">' + icon('info') + '<span>仅适用于<b>电视自带浏览器 / 投屏棒能打开网址</b>的情况；电视没有浏览器请用「无线同屏」或「HDMI 有线」。二维码链接已自动换成线上主站地址（APK 内置页 / 本机地址无法被电视打开），手机或电脑扫码也能打开大屏。</span></div>' +
        '<div class="cast-qr-wrap">' + qr + '</div>' +
        '<div class="cast-code-big">' + esc(code.slice(0, 3)) + ' ' + esc(code.slice(3)) + '</div>' +
        '<p class="cm-desc">用电视浏览器打开链接直接进入大屏；或同一个浏览器再开一个窗口打开大屏并输入相同投屏码，实现同机双窗同步遥控。</p>' +
        '<div class="cast-link" title="' + esc(url) + '">' + esc(url) + '</div>' +
        '<div class="cm-status' + (peers.length ? ' on' : '') + '">' + (peers.length ? '● 已连接 ' + peers.length + ' 台大屏，可以实时同步画面' : '○ 等待大屏连接（同浏览器多窗口自动配对）') + '</div>' +
        '<div class="cm-diag">' + esc(castLinkText()) + '</div>' +
        '<div class="cm-pair"><label for="cast-code-input">输入大屏上的 6 位投屏码配对（同浏览器双窗口）</label>' +
        '<div class="cm-pair-row"><input id="cast-code-input" type="text" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="例如 123456" aria-label="6 位投屏码">' +
        '<button class="btn btn-ghost btn-sm" data-action="cast-code-apply">' + icon('check') + '配对</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="cast-reconnect">' + icon('update') + '重新连接</button></div></div>' +
        '<div class="cm-actions">' +
        '<button class="btn btn-primary btn-sm" data-action="tv-enter">' + icon('tv') + '本机进入横屏大屏</button>' +
        (peers.length ? '<button class="btn btn-ghost btn-sm" data-action="cast-sync">' + icon('update') + '同步当前画面</button>' : '') +
        '<button class="btn btn-ghost btn-sm" data-action="cast-copy">' + icon('share') + '复制送屏链接</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="cast-refresh">' + icon('rotate') + '换投屏码</button>' +
        '</div>' +
      '</div>';
    return '<div class="modal"><div class="modal-backdrop" data-action="cast-close"></div>' +
      '<div class="modal-card cast-modal">' +
      '<div class="cm-head"><h3>' + icon('cast') + '投屏到电视 · 手机连电视</h3>' +
      '<button class="icon-btn" data-action="cast-close" aria-label="关闭">' + icon('x') + '</button></div>' +
      '<p class="cm-lead">电视没有浏览器、不能扫码也没关系：用手机自带的无线投屏（Miracast / AirPlay）或 HDMI 线，电视不用装任何东西，App 负责切横屏大屏。</p>' +
      '<div class="cast-tabs" role="tablist">' + tabs + '</div>' +
      paneMirror + paneHdmi + paneWeb +
      '<p class="cm-hint">注：6 位投屏码只在同一个浏览器开两个窗口时能同步（网页不能跨设备直连电视）；手机连电视请用「无线同屏」或「HDMI 有线」。</p>' +
      '</div></div>';
  }
  function tvPlans() {
    const eq = TV.equip;
    return PLANS.filter(function (p) {
      const g = comboGroupOf(p);
      if (eq === 'dumbbell') return g === 'dumbbell';
      if (eq === 'band') return g === 'band';
      if (eq === 'none') return g === 'none';
      return true;
    });
  }
  function tvClockText() {
    const d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function viewTv() {
    const list = tvPlans();
    TV.focus = clamp(TV.focus, 0, Math.max(0, list.length - 1));
    const cur = list[TV.focus];
    const code = window.FitCast ? window.FitCast.code() : '------';
    const peers = castPeers();
    const eqBtns = [
      { k: 'all', n: '全部课程' }, { k: 'none', n: '无器材' }, { k: 'dumbbell', n: '哑铃' }, { k: 'band', n: '拉力绳' }
    ].map(function (e) {
      return '<button class="tv-eq' + (TV.equip === e.k ? ' active' : '') + '" data-action="tv-pick-equip" data-val="' + e.k + '">' + e.n + '</button>';
    }).join('');
    const cards = list.map(function (p, i) {
      const s = planStats(p);
      return '<button class="tv-plan' + (i === TV.focus ? ' active' : '') + '" data-action="tv-focus" data-val="' + i + '"' +
        (i === TV.focus ? ' id="tv-focus-card"' : '') + '>' +
        '<span class="tvp-idx">' + pad2(i + 1) + '</span>' +
        '<span class="tvp-main"><b>' + esc(p.name) + '</b><span>' + esc(PLAN_EN[p.id] || '') + ' · ' + s.minutes + ' 分钟 · ' + s.sets + ' 组</span></span>' +
        '<span class="tvp-arrow">' + icon('arrow-right') + '</span></button>';
    }).join('');
    let preview = '<div class="tv-empty">这个分类下暂无课程，换个器械试试</div>';
    if (cur) {
      const first = (cur.items || []).filter(function (it) { return it.ex; })[0];
      const ex = first && exMap[first.ex];
      const s = planStats(cur);
      preview = '<div class="tv-preview-inner">' +
        '<div class="tv-preview-head"><span class="tv-kicker">大屏预览 · 按确认键开始</span>' +
        '<h2>' + esc(cur.name) + '</h2><p>' + esc(PLAN_EN[cur.id] || '') + ' · 约 ' + s.minutes + ' 分钟 · ' + s.sets + ' 组动作 · 约 ' + s.kcal + ' 千卡</p></div>' +
        (ex ? '<div class="tv-demo" id="tv-demo">' + demoCardHTML(ex.id, 'tv') + '</div>' : '') +
        '<div class="tv-preview-cta"><button class="tv-start-btn" data-action="tv-start">' + icon('play') + '开始跟练</button>' +
        '<button class="tv-secondary-btn" data-action="cast-open">' + icon('cast') + '投屏方式</button></div>' +
        '</div>';
    }
    return '<div class="tv-screen" id="tv-screen">' +
      '<div class="tv-bar"><div class="tv-brand"><span class="tv-mark">' + icon('bolt') + '</span><b>自在练 · 电视大屏</b></div>' +
      '<div class="tv-bar-right"><span class="tv-clock" id="tv-clock">' + tvClockText() + '</span>' +
      '<span class="tv-conn' + (peers.length ? ' on' : '') + '">' + icon('cast') + (peers.length ? '已连接 ' + peers.length + ' 台' : '投屏码 ' + esc(code.slice(0, 3) + ' ' + code.slice(3))) + '</span>' +
      '<button class="tv-mini-btn" data-action="tv-fullscreen">' + icon('tv') + '全屏</button>' +
      '<button class="tv-mini-btn" data-action="tv-exit">' + icon('x') + '退出大屏</button></div></div>' +
      '<div class="tv-body"><div class="tv-left"><div class="tv-eq-row">' + eqBtns + '</div>' +
      '<div class="tv-list" id="tv-list">' + cards + '</div></div>' +
      '<div class="tv-right">' + preview + '</div></div>' +
      '<div class="tv-foot"><span>遥控器 / 触屏：<b>◀ ▶</b> 选课程 · <b>▲ ▼</b> 换分类 · <b>确认 / OK</b> 开始 · <b>返回</b> 退出 · <b>F</b> 全屏</span>' +
      '<span class="tv-foot-net">' + esc(netLabel()) + '</span></div>' +
      '<div class="tv-rotate">' + icon('rotate') + '<span>把手机横过来，画面自动横屏铺满电视</span></div></div>';
  }

  function tvFullscreen(on) {
    const el = document.documentElement;
    const active = !!(document.fullscreenElement || document.webkitFullscreenElement);
    if (on === false) {
      if (active) {
        try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (err) { /* ignore */ }
      }
      TV.full = false;
      return false;
    }
    if (active) { TV.full = true; return true; }
    const fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fn) {
      try {
        const p = fn.call(el);
        if (p && typeof p.then === 'function') {
          p.then(function () { if (state.tv) tvLockLandscape(true); }, function () { /* 电视浏览器 / 权限限制时静默降级 */ });
        } else if (state.tv) tvLockLandscape(true);
        TV.full = true;
        return true;
      } catch (err) { /* ignore */ }
    }
    TV.full = false;
    return false;
  }
  function setTvMode(on, opts) {
    const o = opts || {};
    state.tv = !!on;
    if (state.tv) document.documentElement.setAttribute('data-tv', '1');
    else document.documentElement.removeAttribute('data-tv');
    try { localStorage.setItem(TV_KEY, state.tv ? '1' : '0'); } catch (err) { /* ignore */ }
    if (window.FitCast) window.FitCast.setRole(state.tv ? 'screen' : 'control');
    if (state.tv) {
      state.view = 'tv';
      state.sheetStack = [];
      if (state.modal) { state.modal = null; renderModal(); }
      if (o.full) tvFullscreen(true);
      tvLockLandscape(true);   /* 投屏后统一横屏：原生壳直接锁，浏览器在全屏后请求锁定 */
    } else {
      tvLockLandscape(false);
      tvFullscreen(false);
      if (state.view === 'tv') state.view = 'home';
    }
    saveState();
    renderAll();
    if (!o.quiet) toast(state.tv ? '已进入横屏电视大屏 · 现在用手机下拉控制中心开启「无线投屏 / 屏幕镜像」选电视' : '已退出电视大屏模式');
  }
  function castFocus() {
    const node = document.getElementById('tv-focus-card');
    if (node && node.scrollIntoView) node.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  let castSuppress = false;
  let CAST_READY = false;
  let CAST_TAB = 'mirror';   /* 投屏中心当前标签：mirror 无线同屏 / hdmi 有线 / web 网页送屏 */
  function castSend(cmd, payload) {
    if (!CAST_READY || castSuppress || !window.FitCast) return;
    try { window.FitCast.send(cmd, payload); } catch (err) { /* 投屏通道不可用时静默降级 */ }
  }
  function handleCastCmd(p) {
    if (!p) return;
    castSuppress = true;
    try {
      switch (p.cmd) {
        case 'start':
          if (p.kind === 'plan' && planMap[p.id]) startPlan(p.id);
          else if (p.kind === 'ex' && exMap[p.id]) startExercise(p.id);
          break;
        case 'pause': if (state.player && !state.player.finished) playerSetPaused(!!p.paused); break;
        case 'next': if (state.player && !state.player.finished) advancePlayer(); break;
        case 'prev': if (state.player && !state.player.finished) playerJumpStep(-1); break;
        case 'exit': if (state.player) exitPlayer(); break;
        case 'theme':
          if (THEMES.some(function (t) { return t.key === p.key; })) { applyTheme(p.key); renderAll(); }
          break;
        case 'equip':
          if (EQUIP.some(function (e) { return e.key === p.key; })) {
            state.equip = p.key;
            state.gearFilter = p.key === 'dumbbell' ? 'dumbbell' : p.key === 'band' ? 'band' : 'all';
            saveState();
            if (state.tv) renderView(); else nav('home');
          }
          break;
        case 'nav': nav(p.view); break;
        case 'sync':
          if (state.player && !state.player.finished && state.player.meta) {
            castSend('start', state.player.meta);
            castSend('pause', { paused: state.player.paused });
          } else {
            castSend('equip', { key: state.equip });
          }
          break;
      }
    } finally { castSuppress = false; }
  }
  function initCast() {
    if (!window.FitCast) return;
    window.FitCast.setRole(state.tv ? 'screen' : 'control');
    window.FitCast.onCommand(handleCastCmd);
    window.FitCast.onState(function () {
      if (state.view === 'me' && !state.player && !state.modal) renderView();
      if (state.modal && state.modal.kind === 'cast') renderModal();
      if (state.view === 'tv' && !state.player) renderView();
    });
    window.FitCast.onPeers(function (list) {
      if (state.view === 'me' && !state.player && !state.modal) renderView();
      if (state.modal && state.modal.kind === 'cast') renderModal();
      if (state.view === 'tv' && !state.player) renderView();
      if (list && list.length) toast('已连接电视大屏 · 可同步当前画面');
    });
    CAST_READY = true;
  }
  function initNet() {
    netRead();
    const refresh = function () {
      netRead();
      if (state.view === 'me' && !state.player && !state.modal) renderView();
      if (state.view === 'tv' && !state.player) renderView();
    };
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    try {
      const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (c && typeof c.addEventListener === 'function') c.addEventListener('change', refresh);
    } catch (err) { /* ignore */ }
    setInterval(function () {
      const el = document.getElementById('tv-clock');
      if (el) el.textContent = tvClockText();
    }, 15000);
  }

  function musicCardHTML() {
    const previewing = MUSIC_PREVIEW.on;
    const listenKey = previewing ? MUSIC_PREVIEW.style : musicStyle('lime');
    const listenName = window.FitMusic ? window.FitMusic.styleName(listenKey) : '律动';
    const styleChips = MUSIC_STYLE_OPTS.map((s) => '<button class="chip' + (MUSIC.style === s.key ? ' active' : '') + '" data-action="music-style" data-val="' + s.key + '">' + s.label + '</button>').join('');
    const curName = MUSIC.style && window.FitMusic ? window.FitMusic.styleName(MUSIC.style) : '自动（随课程主题）';
    return '<div class="card install-card music-card' + (previewing ? ' previewing' : '') + '">' +
      '<span class="ic-badge">' + icon('music') + '</span>' +
      '<div class="ic-main"><b>训练音乐 · 节奏跟着动作走</b>' +
      '<p>跟练时自动配乐：BPM 按当前动作的节奏对齐（例如「下放 2 秒 · 推起 1 秒」约 120 BPM），休息环节自动放慢并加铺底。八种风格可自选，也可交给课程主题自动切换（HIIT 用燃脂拍、哑铃抗阻用力量拍）。新增动感风格「放克」「电音」：切分律动与 132 BPM 电音，体感游戏和塑形课最带劲。当前：' + esc(curName) + '。</p>' +
      '<p class="music-ctl-hint">控制方式：手机锁屏 / 通知栏的媒体卡片、耳机线控、电脑媒体键都能播放·暂停、切风格（上一首 / 下一首）、跳环节（快进 / 快退）；电脑上跟练时也可按空格暂停、M 开关音乐、[ 和 ] 换风格。</p>' +
      '<div class="music-row"><span class="mv-label">风格</span><div class="chips">' + styleChips + '</div></div>' +
      '<div class="music-row music-row-listen"><span class="mv-label">试听</span>' +
      '<button class="btn btn-sm ' + (previewing ? 'btn-primary' : 'btn-ghost') + '" data-action="music-preview" aria-pressed="' + (previewing ? 'true' : 'false') + '">' +
      icon(previewing ? 'stop' : 'play') + (previewing ? '停止试听' : '试听伴奏') + '</button>' +
      '<span class="mp-tip">' + (previewing ? '正在播放「' + esc(listenName) + '」· 8 秒后自动停止，点其它风格立刻换着听' : '不用开练，先听 8 秒当前风格（' + esc(listenName) + '）；点不同风格会马上换着听') + '</span></div>' +
      '<div class="music-row"><span class="mv-label">开关</span><button class="btn btn-sm ' + (MUSIC.on ? 'btn-ghost' : 'btn-primary') + '" data-action="music-toggle">' + (MUSIC.on ? '已开启 · 点此关闭' : '已关闭 · 点此开启') + '</button>' +
      '<span class="music-vol"><span class="mv-label">音量</span>' +
      MUSIC_VOL_LABEL.map((v, i) => '<button class="chip' + (MUSIC.level === MUSIC_VOL_PCT[i] ? ' active' : '') + '" data-action="music-vol" data-val="' + i + '">' + v + '</button>').join('') +
      '</span></div></div></div>';
  }

  /* ================= 语音讲解（js/voice.js 系统 TTS；开关 / 讲解人 / 语速存本机） ================= */
  const VOICE_RATES = [0.92, 1.0, 1.12];
  const VOICE_VOLS = [0, 0.45, 0.72, 1];
  const VOICE_VOL_LABEL = ['静音', '轻', '中', '强'];
  const ANGLE_NAME = { side: '侧视', front: '正面', back: '后侧', iso: '斜侧', low: '仰视', high: '斜俯', top: '俯视', close: '特写', mirror: '对侧' };
  /* 讲解方式：同一套动作数据，按不同角度重新组织讲解稿（文字与朗读同步切换） */
  const LECTURE_MODES = [
    { key: 'full', name: '教练版', hint: '完整讲一遍：练哪里、先动哪、什么时候最胀、什么感觉、别让哪里代偿，再看当前视角' },
    { key: 'brief', name: '要点版', hint: '半分钟抓重点：一句话说清练哪、怎么发力、最该记住的一点、最容易犯的错' },
    { key: 'newbie', name: '新手版', hint: '第一次练先听这个：为什么练、先怎么做、怎么呼吸、做不到怎么降阶' },
    { key: 'advance', name: '进阶版', hint: '已经会做了听这个：节奏怎么卡、峰值在哪、细节怎么抠、下一步怎么加难' },
    { key: 'avoid', name: '避坑版', hint: '把三个高频错误逐条拆开讲，再点出最容易代偿的地方' }
  ];
  let SPEAK_DETAIL = null;   /* 正在整段朗读的动作讲解：{ exId, panel, btn } */
  let SPEAK_GUIDE = null;    /* 正在朗读的「拉力绳怎么用」：{ panel, btn } */

  function voiceAvailable() { return !!(window.FitVoice && window.FitVoice.available()); }
  function voiceRead() { return !!(window.FitVoice && window.FitVoice.read()); }
  /** 某个动作在指定视角下的讲解文字（特写视角按「主动肌 + 峰值 + 感觉」自动生成） */
  function angleText(ex, key) {
    const d = ex && window.FIT_DETAIL ? window.FIT_DETAIL[ex.id] : null;
    if (!d) return '';
    if (key === 'close') {
      return '特写盯住 ' + d.main + '：' + d.peak + '时这里最胀，' + d.feel + '。';
    }
    return (d.views && d.views[key]) || '';
  }
  function syncVoiceUI() {
    if (window.FitAnim && window.FitAnim.refreshTools) window.FitAnim.refreshTools();
    const btn = $('#player-root .voice-btn');
    if (btn && window.FitVoice) {
      const on = voiceRead();
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-label', on ? '关闭语音跟读' : '开启语音跟读');
      btn.innerHTML = icon(on ? 'voice' : 'voice-off');
    }
  }
  function setVoiceRead(on) {
    if (!window.FitVoice) return;
    window.FitVoice.setRead(!!on);
    syncVoiceUI();
    if (state.view === 'me' && !state.player && !state.sheetStack.length) renderView();
    if (on) {
      if (window.FitVoice.holdCaptions) window.FitVoice.holdCaptions(1600);   /* 确认语说完前不让字幕朗读把它顶掉 */
      if (voiceAvailable()) window.FitVoice.say('字幕跟读打开了。换到下一步的时候，我会念给你听。');
      toast('语音跟读已开启');
    } else {
      toast('语音跟读已关闭');
    }
  }
  function voiceCardHTML() {
    const V = window.FitVoice;
    if (!V) return '';
    const sup = V.available();
    const read = voiceRead();
    let body;
    if (!sup) {
      body = '<p>当前浏览器不支持系统语音朗读（Web Speech），其它功能不受影响；可以在系统设置里检查「语音合成 / 文字转语音」后换用系统浏览器打开。</p>';
    } else {
      const who = V.persona ? V.persona() : '';
      const people = (V.personae ? V.personae() : []).map((p) =>
        '<button type="button" class="persona-card' + (p.id === who ? ' active' : '') + '" data-action="voice-persona" data-val="' + p.id + '" aria-pressed="' + (p.id === who ? 'true' : 'false') + '">' +
        '<b>' + p.name + '</b><i>' + (p.id === who ? '正在用' : '切换') + '</i><span>' + p.hint + '</span></button>').join('');
      const rates = VOICE_RATES.map((r) =>
        '<button class="chip' + (Math.abs(V.rate() - r) < 0.01 ? ' active' : '') + '" data-action="voice-rate" data-val="' + r + '">' +
        (r <= 0.96 ? '慢' : r <= 1.05 ? '适中' : '快') + '</button>').join('');
      const eng = V.engine ? V.engine() : 'auto';
      const engines = (V.engines ? V.engines() : []).map((e) =>
        '<button type="button" class="chip' + (e.id === eng ? ' active' : '') + '" data-action="voice-engine" data-val="' + e.id + '" title="' + esc(e.hint || '') + '">' + e.name + '</button>').join('');
      const provs = (V.providers ? V.providers() : []).map((p) => p.short + (p.down ? '（暂时不可达）' : '')).join(' / ');
      body = '<p>讲解员改用<b>在线真人级语音</b>（' + esc(provs) + '）：不依赖手机自带的语音包，安卓 / 电脑 / 浏览器都能出声，失败自动回落系统语音。' +
        '读稿前先把符号换成读法（45° 读「45度」、5 kg 读「5公斤」），屏幕下方同步<b>逐字字幕</b>，说到哪个字亮哪个字。' +
        '动作详情页可点「听语音讲解」整段连读，跟练时可开「字幕跟读」逐句朗读；朗读时背景音乐自动压低。</p>' +
        '<div class="music-row voice-engine-row"><span class="mv-label">声音来源</span><div class="chips">' + engines + '</div></div>' +
        '<div class="mv-block"><span class="mv-label">讲解人</span><div class="persona-row">' + people + '</div></div>' +
        '<div class="music-row"><span class="mv-label">字幕跟读</span><button class="btn btn-sm ' + (read ? 'btn-ghost' : 'btn-primary') + '" data-action="voice-read">' + (read ? '已开启 · 点此关闭' : '已关闭 · 点此开启') + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="voice-test">' + icon('play') + '试听讲解</button></div>' +
        '<div class="music-row"><span class="mv-label">语速</span><div class="chips">' + rates + '</div></div>' +
        '<div class="music-row voice-vol-row"><span class="mv-label">音量</span><div class="chips">' +
        VOICE_VOLS.map((v, i) => '<button class="chip' + (Math.abs((V.volume ? V.volume() : 1) - v) < 0.02 ? ' active' : '') + '" data-action="voice-vol" data-val="' + i + '">' + VOICE_VOL_LABEL[i] + '</button>').join('') +
        '</div><span class="vol-now">' + Math.round((V.volume ? V.volume() : 1) * 100) + '%</span></div>' +
        '<p class="mv-hint">当前讲解人：' + esc(V.personaName ? V.personaName() : '温柔女声') + ' · 声音来源：' + esc(V.engineLabel ? V.engineLabel() : '自动（在线优先）') + ' · 普通话逐字字幕同步</p>';
    }
    return '<div class="card install-card voice-card">' +
      '<span class="ic-badge">' + icon('voice') + '</span>' +
      '<div class="ic-main"><b>语音讲解 · 听教练讲动作</b>' + body + '</div></div>';
  }
  /* 试听讲解：点一下按当前讲解人 + 语速读示例句，再点停止；按钮在「试听讲解 ↔ 停止试听」间切换 */
  function voiceTestActive() {
    const V = window.FitVoice;
    if (!V) return false;
    return V.active ? !!V.active() : !!V.speaking();
  }
  function syncVoiceTestBtn() {
    const btn = document.querySelector('#view .voice-card [data-action="voice-test"]');
    if (!btn) return;
    const on = voiceTestActive();
    btn.classList.toggle('btn-primary', on);
    btn.classList.toggle('btn-ghost', !on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.innerHTML = icon(on ? 'stop' : 'play') + (on ? '停止试听' : '试听讲解');
  }
  function voiceTestToggle() {
    const V = window.FitVoice;
    if (!V) return;
    if (voiceTestActive()) {
      V.stop();
      syncVoiceTestBtn();
      toast('已停止试听');
      return;
    }
    if (!V.available()) { toast('当前浏览器不支持语音朗读，换系统浏览器试试'); return; }
    const ok = V.say('你好，我是你的讲解员。发力的时候呼气，还原的时候吸气。动作做到最胀的那一拍，就是发力峰值。', {
      onstart: syncVoiceTestBtn,
      onend: syncVoiceTestBtn
    });
    if (!ok) { toast('没有找到可用的普通话语音，请检查系统语音设置'); return; }
    syncVoiceTestBtn();
    toast('正在试听讲解：' + (V.personaName ? V.personaName() : '讲解人'));
  }

  /* ---------- 多种讲解：把同一个动作的讲解稿按不同方式重新组织 ---------- */
  function lectureMode() {
    return LECTURE_MODES.filter(function (m) { return m.key === state.lectureMode; }).length ? state.lectureMode : 'full';
  }
  function lectureMeta(mode) { return LECTURE_MODES.filter(function (m) { return m.key === mode; })[0] || LECTURE_MODES[0]; }
  function splitMistake(m) {
    const a = String(m || '').split('→');
    return { bad: (a[0] || '').trim(), fix: a.slice(1).join('→').trim() };
  }
  /** 生成讲解稿：{ mode, name, secs:[{key,label,text}] }；cur 为当前示范视角 */
  function buildLecture(ex, mode, cur) {
    const d = window.FIT_DETAIL && window.FIT_DETAIL[ex.id];
    if (!d) return null;
    const sp = animSpec(ex.id);
    const view = cur || 'side';
    const vn = ANGLE_NAME[view] || '侧视';
    const at = angleText(ex, view);
    const musLine = d.muscles.map(function (m) { return m.name + '，' + m.role + '，' + m.note; }).join('；');
    const secs = [];
    if (mode === 'brief') {
      secs.push({ key: 'one', label: '一句话说清', text: ex.name + '，主要练' + d.main + '。' });
      secs.push({ key: 'order', label: '怎么发力', text: '发力顺序是，' + d.order + '。' });
      secs.push({ key: 'cue', label: '最该记住的一点', text: ex.cues[0] + '。' });
      const m0 = splitMistake(ex.mistakes[0]);
      if (m0.bad) secs.push({ key: 'avoid', label: '最容易犯的错', text: '最容易犯的错是' + m0.bad + '。' + (m0.fix ? '改法是，' + m0.fix + '。' : '') });
      secs.push({ key: 'angle', label: '当前视角', text: '现在是' + vn + '视角。' + at });
    } else if (mode === 'newbie') {
      secs.push({ key: 'why', label: '为什么练它', text: ex.intro });
      secs.push({ key: 'mus', label: '到底练哪里', text: '它主要练' + d.main + '。' + musLine + '。' });
      secs.push({ key: 'how', label: '先这样做', text: ex.steps[0] + ex.steps[1] });
      secs.push({ key: 'breath', label: '怎么呼吸', text: ex.breath });
      secs.push({ key: 'easy', label: '做不到就这样', text: ex.regress });
      secs.push({ key: 'feel', label: '做对了什么感觉', text: d.feel + '。' });
    } else if (mode === 'advance') {
      if (sp && sp.tempo) secs.push({ key: 'tempo', label: '节奏要求', text: '节奏这样控制，' + sp.tempo + '。' });
      secs.push({ key: 'peak', label: '发力峰值', text: '峰值在' + d.peak + (sp && sp.tempo ? '，正好卡在上面那个节奏点上。' : '。') });
      secs.push({ key: 'cue', label: '抠细节', text: ex.cues[1] + '。' + ex.cues[2] + '。' });
      secs.push({ key: 'feel', label: '强度到位的感觉', text: d.feel + '。' });
      secs.push({ key: 'next', label: '下一步怎么加难', text: ex.progress });
      secs.push({ key: 'angle', label: '当前视角', text: '现在是' + vn + '视角。' + at });
    } else if (mode === 'avoid') {
      ex.mistakes.forEach(function (m, i) {
        const p = splitMistake(m);
        secs.push({ key: 'm' + i, label: '第 ' + (i + 1) + ' 个坑', text: p.bad ? (p.bad + '，改成' + p.fix + '。') : m });
      });
      secs.push({ key: 'avoid', label: '最该警惕的代偿', text: d.avoid + '。' });
      secs.push({ key: 'cue', label: '一条保险提示', text: ex.cues[0] + '。' });
    } else {
      secs.push({ key: 'mus', label: '练什么', text: ex.name + '。主要练' + d.main + '。' + musLine + '。' });
      secs.push({ key: 'order', label: '发力顺序', text: '发力顺序是这样的，' + d.order + '。' });
      secs.push({ key: 'peak', label: '发力峰值', text: '最吃力、也最该用力的地方在' + d.peak + '。' });
      secs.push({ key: 'feel', label: '该有的感觉', text: d.feel + '。' });
      secs.push({ key: 'avoid', label: '别让这里代偿', text: d.avoid + '。' });
      if (ex.load || ex.amp) {
        const bits = [];
        if (ex.load) bits.push(ex.load.level ? ('建议阻力 ' + ex.load.level + '，约 ' + ex.load.lb + ' 磅') : ('建议配重 ' + ex.load.kg + ' 公斤'));
        if (ex.amp) bits.push('全程幅度约 ' + ex.amp.deg + ' 度，' + ex.amp.note);
        secs.push({ key: 'load', label: '配重与幅度', text: bits.join('；') + '。' });
      }
      secs.push({ key: 'angle', label: '当前视角', text: '现在是' + vn + '视角。' + at });
    }
    return { mode: mode, name: lectureMeta(mode).name, secs: secs };
  }
  /** 详情页里的「讲解方式 + 讲解稿」面板 */
  function lectureHTML(ex, cur) {
    const mode = lectureMode();
    const chips = LECTURE_MODES.map(function (m) {
      return '<button type="button" class="chip lec-chip' + (m.key === mode ? ' active' : '') + '" data-action="lecture-mode" data-val="' + m.key + '">' + m.name + '</button>';
    }).join('');
    const lec = buildLecture(ex, mode, cur);
    const items = lec ? lec.secs.map(function (s, i) {
      return '<li data-spk="' + s.key + '"><b>' + esc(s.label) + '</b><span>' + esc(s.text) + '</span></li>';
    }).join('') : '';
    return '<div class="lec-box"><div class="lec-head"><span class="dc-k">' + icon('book') + '讲解方式</span><div class="chips">' + chips + '</div></div>' +
      '<p class="lec-hint">' + esc(lectureMeta(mode).hint) + '</p>' +
      '<ol class="lec-script">' + items + '</ol>' +
      '<p class="lec-foot">' + icon('voice') + '点上面「听语音讲解」就按这份讲解稿朗读（当前：' + esc(lec ? lec.name : '') + '）</p></div>';
  }
  function refreshLecture(root, cur) {
    if (!root || !root.querySelector) return;
    const box = root.querySelector('.lec-box');
    const top = state.sheetStack[state.sheetStack.length - 1];
    const ex = top && top.type === 'ex' ? exMap[top.id] : null;
    if (!box || !ex) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = lectureHTML(ex, cur);
    const fresh = tmp.firstChild;
    if (fresh) box.parentNode.replaceChild(fresh, box);
  }
  function clearSpeakMarks(panel) {
    if (panel && panel.querySelectorAll) panel.querySelectorAll('.speaking').forEach((n) => n.classList.remove('speaking'));
  }
  function resetSpeakDetail() {
    if (!SPEAK_DETAIL) return;
    const s = SPEAK_DETAIL;
    SPEAK_DETAIL = null;
    clearSpeakMarks(s.panel);
    if (s.btn && s.btn.isConnected) {
      s.btn.classList.remove('on');
      s.btn.innerHTML = icon('voice') + '听语音讲解';
    }
  }
  function resetSpeakGuide() {
    if (!SPEAK_GUIDE) return;
    const s = SPEAK_GUIDE;
    SPEAK_GUIDE = null;
    clearSpeakMarks(s.panel);
    if (s.btn && s.btn.isConnected) {
      s.btn.classList.remove('on');
      s.btn.innerHTML = icon('voice') + '听语音讲解';
    }
  }
  function stopVoiceAll() {
    const had = !!SPEAK_DETAIL || !!SPEAK_GUIDE || (window.FitVoice && window.FitVoice.speaking());
    resetSpeakDetail();
    resetSpeakGuide();
    if (window.FitVoice) window.FitVoice.stop();
    return had;
  }
  /** 拉力绳页面「听语音讲解」：按四步使用说明逐句朗读，正在读的那一步同步高亮 */
  function speakGuide(btn) {
    const V = window.FitVoice;
    if (!V) return;
    if (!V.available()) { toast('当前浏览器不支持语音朗读'); return; }
    if (SPEAK_GUIDE) { stopVoiceAll(); return; }
    resetSpeakGuide();
    resetSpeakDetail();
    const panel = (btn && btn.closest('.main-inner')) || document;
    const secs = BAND_GUIDE_STEPS.map(function (x) { return { key: x.key, text: x.label + '。' + x.text }; });
    SPEAK_GUIDE = { panel: panel, btn: btn || null };
    if (btn) { btn.classList.add('on'); btn.innerHTML = icon('stop') + '停止讲解'; }
    const ok = V.speakSections(secs, {
      onSection: function (key) {
        clearSpeakMarks(panel);
        if (!key) return;
        panel.querySelectorAll('[data-spk="' + key + '"]').forEach((n) => n.classList.add('speaking'));
      },
      onEnd: function () { resetSpeakGuide(); }
    });
    if (!ok) resetSpeakGuide();
  }
  /** 整段朗读当前动作的讲解：按所选「讲解方式」组织讲稿（教练版 / 要点版 / 新手版 / 进阶版 / 避坑版） */
  function speakDetail(ex, btn) {
    const V = window.FitVoice;
    if (!V) return;
    if (!V.available()) { toast('当前浏览器不支持语音朗读'); return; }
    if (SPEAK_DETAIL && SPEAK_DETAIL.exId === ex.id) { stopVoiceAll(); return; }
    const d = window.FIT_DETAIL && window.FIT_DETAIL[ex.id];
    if (!d) return;
    resetSpeakDetail();
    const panel = (btn && btn.closest('.sheet')) || document;
    const cur = (window.FitAnim && window.FitAnim.currentView) ? (window.FitAnim.currentView(panel) || 'side') : 'side';
    const lec = buildLecture(ex, lectureMode(), cur);
    if (!lec) return;
    SPEAK_DETAIL = { exId: ex.id, panel: panel, btn: btn || null };
    if (btn) { btn.classList.add('on'); btn.innerHTML = icon('stop') + '停止讲解'; }
    const ok = V.speakSections(lec.secs, {
      onSection: function (key) {
        clearSpeakMarks(panel);
        if (!key) return;
        panel.querySelectorAll('[data-spk="' + key + '"]').forEach((n) => n.classList.add('speaking'));
      },
      onEnd: function () { resetSpeakDetail(); }
    });
    if (!ok) resetSpeakDetail();
  }

  /* ================= 身体肌群地图 ================= */
  const TORSO = '<path d="M128,96 L192,96 L197,150 L189,236 Q160,250 131,236 L123,150 Z"/>';
  const PELVIS = '<path d="M132,230 L188,230 L190,270 Q160,281 130,270 Z"/>';
  const HEAD = '<ellipse cx="160" cy="47" rx="24" ry="30"/>';
  const NECK = '<path d="M148,66 h24 v32 h-24 z"/>';
  const HANDS = '<circle cx="74" cy="262" r="11"/><circle cx="246" cy="262" r="11"/>';
  const FEET = '<rect x="112" y="428" width="40" height="18" rx="9" transform="rotate(-8 132 437)"/><rect x="168" y="428" width="40" height="18" rx="9" transform="rotate(8 188 437)"/>';
  const SHADOW = '<ellipse cx="160" cy="458" rx="118" ry="10" fill="rgba(0,0,0,.4)"/>';

  const FRONT_BASE = '<g class="bm-base" fill="currentColor">' + TORSO + PELVIS + NECK + HEAD + HANDS + FEET + '</g>';
  const BACK_BASE = '<g class="bm-base" fill="currentColor">' + TORSO + PELVIS + NECK + HEAD + HANDS + FEET + '</g>';

  const ARM_UP = '<path d="M103,130 L89,196" fill="none" stroke="currentColor" stroke-width="24" stroke-linecap="round"/>';
  const ARM_LOW = '<path d="M89,198 L78,250" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round"/>';
  const DELT = '<ellipse cx="107" cy="113" rx="26" ry="21" transform="rotate(-22 107 113)"/>';

  const FRONT_REGIONS = [
    ['shoulders', '三角肌', DELT],
    ['chest', '胸大肌', '<path d="M157,92 L128,96 Q106,110 114,134 Q122,152 144,152 L157,150 Z"/>'],
    ['arms', '上臂 · 肱二头肌', ARM_UP],
    ['arms', '前臂', ARM_LOW],
    ['core', '腹斜肌', '<path d="M137,152 Q120,178 124,214 Q131,226 140,222 L140,160 Z"/>'],
    ['core', '腹直肌', '<rect x="141" y="152" width="18" height="80" rx="9"/>'],
    ['legs', '股四头肌', '<path d="M142,246 L136,328" fill="none" stroke="currentColor" stroke-width="33" stroke-linecap="round"/>'],
    ['legs', '小腿 · 胫骨前肌', '<path d="M136,350 L134,406" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="round"/>']
  ];
  const BACK_REGIONS = [
    ['shoulders', '三角肌后束', DELT],
    ['back', '斜方肌 · 菱形肌', '<path d="M157,88 L134,94 Q112,102 110,118 L148,152 L157,150 Z"/>'],
    ['back', '背阔肌', '<path d="M111,120 Q104,150 118,184 Q134,202 152,200 L156,154 Z"/>'],
    ['back', '竖脊肌 · 下背', '<rect x="141" y="194" width="18" height="48" rx="8"/>'],
    ['arms', '肱三头肌', ARM_UP],
    ['arms', '前臂', ARM_LOW],
    ['glutes', '臀大肌', '<ellipse cx="138" cy="251" rx="20" ry="27"/>'],
    ['legs', '腘绳肌', '<path d="M141,286 L136,328" fill="none" stroke="currentColor" stroke-width="31" stroke-linecap="round"/>'],
    ['legs', '小腿三头肌', '<path d="M136,348 L134,406" fill="none" stroke="currentColor" stroke-width="23" stroke-linecap="round"/>']
  ];
  const FRONT_DECO = '<g class="region-line" fill="none" stroke="rgba(9,11,14,.5)" stroke-width="2.4" stroke-linecap="round"><path d="M160,158 V226"/><path d="M142,180 H178"/><path d="M142,204 H178"/><path d="M136,340 H150" opacity=".0"/></g>' + SHADOW;
  const BACK_DECO = '<g class="region-line" fill="none" stroke="rgba(9,11,14,.5)" stroke-width="2.4" stroke-linecap="round"><path d="M160,98 V188"/></g>' + SHADOW;

  function regionHTML(def) {
    const part = def[0], label = def[1], el = def[2];
    let cls = 'region';
    if (state.bodyPart === part) cls += ' active';
    else if (state.bodyPart && state.bodyPart !== 'full') cls += ' dim';
    const attrs = 'class="' + cls + '" fill="currentColor" data-part="' + part + '" data-label="' + esc(label) + '"';
    return '<g ' + attrs + '>' + el + '</g><g ' + attrs + ' transform="translate(320,0) scale(-1,1)">' + el + '</g>';
  }
  function bodySVG(side) {
    const defs = side === 'front' ? FRONT_REGIONS : BACK_REGIONS;
    return '<svg viewBox="0 0 320 470" role="img" aria-label="' + (side === 'front' ? '人体正面肌群图' : '人体背面肌群图') + '">' +
      '<defs><radialGradient id="bmGlow" cx="50%" cy="44%" r="55%"><stop offset="0%" stop-color="rgba(201,255,61,.17)"/><stop offset="100%" stop-color="rgba(201,255,61,0)"/></radialGradient></defs>' +
      '<circle cx="160" cy="205" r="175" fill="url(#bmGlow)"/>' +
      (side === 'front' ? FRONT_BASE : BACK_BASE) +
      defs.map(regionHTML).join('') +
      (side === 'front' ? FRONT_DECO : BACK_DECO) +
      '</svg>';
  }

  /* ================= 共用片段 ================= */
  function posterInner(plan) {
    const st = planStats(plan);
    return '<div class="poster-top"><div class="poster-badges"><span class="poster-badge">' + DIFF_LABEL[plan.level] + '</span><span class="poster-badge">约 ' + st.minutes + ' 分钟</span></div>' +
      '<span class="poster-glyph">' + icon(PLAN_GLYPH[plan.id] || 'bolt') + '</span></div>' +
      '<div class="poster-body"><div class="poster-en">' + (PLAN_EN[plan.id] || 'WORKOUT') + '</div>' +
      '<div class="poster-name">' + plan.name + '</div><div class="poster-sub">' + plan.sub + '</div></div>' +
      '<div class="poster-foot"><span>' + plan.focus.map((f) => '#' + f).join(' ') + ' · ' + st.kcal + ' 千卡</span><span class="poster-play">' + icon('play') + '</span></div>';
  }
  function posterButton(plan, cls) {
    return '<button class="poster-card ' + (cls || '') + '" data-action="open-plan" data-id="' + plan.id + '" aria-label="查看课程 ' + esc(plan.name) + '">' +
      '<div class="poster theme-' + plan.theme + '">' + posterInner(plan) + '</div></button>';
  }
  function diffBadge(d) {
    return '<span class="diff" data-d="' + d + '"><span class="bars"><i></i><i></i><i></i></span>' + DIFF_LABEL[d] + '</span>';
  }
  function topbar(o) {
    return '<div class="topbar' + (o.cls ? ' ' + o.cls : '') + '"><div><div class="eyebrow">' + o.eyebrow + '</div><h1>' + o.title + '</h1><p>' + o.sub + '</p></div>' +
      '<div class="topbar-right">' + (o.right || '') + '</div></div>';
  }
  function footNote() {
    return '<div class="foot-note"><span>自在练 FitFree · v' + APP_VERSION + ' · 徒手、哑铃、拉力绳，在家就能练</span><span>内容为一般健身科普，不能替代医生或注册营养师的专业建议</span></div>';
  }

  /* ================= 动态示范：SVG 动画讲解（与 js/anim.js 联动） ================= */
  function animSpec(id) {
    return (window.FitAnim && window.FitAnim.has(id)) ? window.FitAnim.specs()[id] : null;
  }
  /** 一张动态示范卡：id 对应 FIT_ANIM 中的动作，mode='player' 用于跟练播放器 */
  function demoCardHTML(id, mode) {
    if (!animSpec(id)) return '';
    return '<div class="demo-card-wrap" data-demo="' + id + '"' +
      (mode ? ' data-demo-mode="' + mode + '"' : '') + '></div>';
  }
  /** 分步讲解列表：文字步骤 + 该步对应的示范阶段名，点击可定格画面 */
  function demoStepsHTML(ex) {
    const sp = animSpec(ex.id);
    return '<ol class="demo-steps">' + ex.steps.map((s, i) => {
      const fr = sp ? sp.frames.filter((x) => x.step === i)[0] : null;
      const label = fr ? fr.label : '第 ' + (i + 1) + ' 步';
      return '<li data-step="' + i + '"><span class="ds-no">' + pad2(i + 1) + '</span>' +
        '<span class="ds-body"><b>' + esc(label) + '</b><span>' + esc(s) + '</span></span>' +
        '<span class="ds-freeze">' + icon('pause') + '定格</span></li>';
    }).join('') + '</ol>';
  }
  /** 重新挂载某个容器内的所有示范实例（弹层 / 播放器 / 主视图互不干扰） */
  function mountDemos(root) {
    if (root && window.FitAnim) window.FitAnim.mountAll(root);
    decorateDemoCards(root);
    applyGuideModeClass();
  }

  /* ---------- 动态指导图显示方式：原版动态（SVG 示范）/ 体感跟练（摄像头骨骼驱动角色镜像） ---------- */
  const MIRROR = { ctrl: null, card: null };
  function applyGuideModeClass() {
    try { document.documentElement.setAttribute('data-guide', state.guideMode === 'motion' ? 'motion' : 'anim'); } catch (err) { /* ignore */ }
  }
  function stopMirror(quiet) {
    if (MIRROR.ctrl) { try { MIRROR.ctrl.stop(); } catch (err) { /* ignore */ } MIRROR.ctrl = null; }
    const card = MIRROR.card;
    MIRROR.card = null;
    if (card) {
      card.classList.remove('mirror-live', 'mirror-on');
      const msg = $('.dm-msg', card), btn = $('.dm-btn', card);
      if (msg) msg.textContent = '点一下开启摄像头，屏幕里的角色会跟着你的动作动';
      if (btn) btn.textContent = '开启摄像头跟练';
    }
    void quiet;
  }
  function startMirror(card) {
    if (!card || !window.FitMotion || typeof window.FitMotion.createMirror !== 'function') { toast('体感跟练尚未就绪，请刷新后再试'); return; }
    stopMirror(true);
    const canvas = $('.demo-mirror canvas', card), video = $('.demo-mirror video', card);
    const msg = $('.dm-msg', card), btn = $('.dm-btn', card);
    if (!canvas) return;
    MIRROR.card = card;
    card.classList.add('mirror-live'); card.classList.remove('mirror-on');
    if (btn) btn.textContent = '关闭摄像头';
    if (msg) msg.textContent = '正在请求摄像头权限…';
    MIRROR.ctrl = window.FitMotion.createMirror({
      canvas: canvas, video: video,
      onStatus: function (t) { const m2 = $('.dm-msg', card); if (m2) m2.textContent = t; },
      onLive: function (live) { card.classList.toggle('mirror-on', !!live); },
      onError: function (t) { const m2 = $('.dm-msg', card); if (m2) m2.textContent = t; const b2 = $('.dm-btn', card); if (b2) b2.textContent = '重试开启摄像头'; card.classList.remove('mirror-live', 'mirror-on'); MIRROR.ctrl = null; toast(t); }
    });
    MIRROR.ctrl.start();
  }
  function applyGuideCard(card, mode) {
    const m = mode === 'motion' ? 'motion' : 'anim';
    card.classList.toggle('guide-motion', m === 'motion');
    $$('.gs-btn', card).forEach(function (b) { const on = b.getAttribute('data-val') === m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    if (m !== 'motion' && MIRROR.card === card) stopMirror(true);
  }
  /** 给每个已挂载的示范卡加上「原版动态 / 体感跟练」切换与镜像舞台（幂等：已装饰过只同步状态） */
  function decorateDemoCards(root) {
    if (!root || !root.querySelectorAll) return;
    const mode = state.guideMode === 'motion' ? 'motion' : 'anim';
    $$('.demo-card-wrap[data-demo]', root).forEach(function (card) {
      if (card.getAttribute('data-guide-deco') === '1') { applyGuideCard(card, mode); return; }
      const stage = $('.demo-stage', card);
      if (!stage) return;
      const sw = document.createElement('span');
      sw.className = 'guide-switch';
      sw.setAttribute('role', 'group');
      sw.setAttribute('aria-label', '动态指导图显示方式');
      sw.innerHTML = '<button type="button" class="gs-btn" data-action="guide-mode" data-val="anim" aria-pressed="false">原版动态</button>' +
        '<button type="button" class="gs-btn" data-action="guide-mode" data-val="motion" aria-pressed="false">体感跟练</button>';
      stage.appendChild(sw);
      const mirror = document.createElement('div');
      mirror.className = 'demo-mirror';
      mirror.innerHTML = '<canvas class="dm-canvas" aria-label="体感跟练镜像"></canvas>' +
        '<video class="dm-video" playsinline muted autoplay aria-hidden="true"></video>' +
        '<div class="dm-bar"><span class="dm-msg">点一下开启摄像头，屏幕里的角色会跟着你的动作动</span>' +
        '<button type="button" class="dm-btn" data-action="mirror-toggle">开启摄像头跟练</button></div>';
      stage.appendChild(mirror);
      card.setAttribute('data-guide-deco', '1');
      applyGuideCard(card, mode);
    });
  }
  /** 让「多角度讲解」列表的选中态与示范卡当前视角保持一致 */
  function syncAngleNotes(root) {
    if (!root || !window.FitAnim || !window.FitAnim.currentView) return;
    const cur = window.FitAnim.currentView(root);
    if (!cur) return;
    $$('.dd-angle', root).forEach((b) => b.classList.toggle('on', b.getAttribute('data-view') === cur));
    refreshLecture(root, cur);
  }
  /** 「练什么 · 哪里发力」详解面板：肌群条 + 发力顺序/峰值/感觉/代偿 + 各视角讲解 */
  function detailPanelHTML(ex) {
    const d = window.FIT_DETAIL && window.FIT_DETAIL[ex.id];
    if (!d) return '';
    const muscles = d.muscles.map((m) => {
      const cls = m.role === '主动肌' ? 'main' : m.role === '协同肌' ? 'syn' : 'stab';
      return '<li class="dm-row ' + cls + '">' +
        '<div class="dm-top"><span class="dm-role">' + m.role + '</span><b class="dm-name">' + esc(m.name) + '</b><span class="dm-pct">' + m.pct + '%</span></div>' +
        '<div class="dm-bar"><i style="width:' + clamp(m.pct, 0, 100) + '%"></i></div>' +
        '<p class="dm-note">' + esc(m.note) + '</p></li>';
    }).join('');
    /* 多角度：侧视 / 正面 / 后侧 / 斜侧 / 仰视 / 斜俯 / 俯视（仅贴地动作）/ 特写（跟随发力区）/ 对侧 */
    const angleList = [
      { key: 'side', name: '侧视' }, { key: 'front', name: '正面' }, { key: 'back', name: '后侧' }, { key: 'iso', name: '斜侧' },
      { key: 'low', name: '仰视' }, { key: 'high', name: '斜俯' }, { key: 'top', name: '俯视' }, { key: 'close', name: '特写' }, { key: 'mirror', name: '对侧' }
    ].filter((a) => a.key === 'close' || d.views[a.key]);
    const angles = angleList.map((a) =>
      '<button type="button" class="dd-angle" data-action="demo-angle" data-view="' + a.key + '">' +
      '<span class="dd-a-name">' + a.name + '</span><span class="dd-a-text">' + esc(angleText(ex, a.key)) + '</span></button>').join('');
    const nViews = angleList.length;
    return '<div class="ex-sec detail-sec"><h4><span class="h-ico">' + icon('target') + '</span>练什么 · 哪里发力' +
      '<span class="h-count">' + d.muscles.length + ' 组肌群 · ' + nViews + ' 个视角</span></h4>' +
      '<div class="ds-audio"><button type="button" class="btn btn-primary btn-sm" data-action="speak-detail">' + icon('voice') + '听语音讲解</button>' +
      '<span class="ds-audio-tip">按所选讲解方式朗读；朗读时背景音乐自动压低，只用普通话配音</span></div>' +
      lectureHTML(ex) +
      '<ul class="detail-mus" data-spk="mus">' + muscles + '</ul>' +
      '<div class="detail-grid">' +
      '<div class="detail-cell" data-spk="order"><span class="dc-k">' + icon('list') + '发力顺序</span><p>' + esc(d.order) + '</p></div>' +
      '<div class="detail-cell hot" data-spk="peak"><span class="dc-k">' + icon('bolt') + '发力峰值</span><p>' + esc(d.peak) + '</p></div>' +
      '<div class="detail-cell" data-spk="feel"><span class="dc-k">' + icon('target') + '该有的感觉</span><p>' + esc(d.feel) + '</p></div>' +
      '<div class="detail-cell warn" data-spk="avoid"><span class="dc-k">' + icon('alert') + '别让这里代偿</span><p>' + esc(d.avoid) + '</p></div>' +
      '</div>' +
      '<div class="detail-angles" data-spk="angle"><div class="da-head">' + icon('body') + '<span>多角度讲解 · 示范会<b>自动轮换视角</b>（每 4.6 秒切一个角度），点下面任意角度可锁定为手动；想恢复自动，点示范卡右上角「自动视角」</span></div>' +
      '<div class="da-grid">' + angles + '</div></div>' +
      '</div>';
  }

  /* ================= 首页 ================= */
  function recommendedPlan() {
    const order = ['beginner', 'core', 'upper', 'lower', 'hiit', 'desk', 'morning', 'sleep'];
    return planById(order[(new Date().getDay() + 6) % 7]) || PLANS[0];
  }
  function planById(id) { return planMap[id]; }

  /* ---------- 首页：使用方式与账号卡（游客模式 / 用户登录 / 已登录账号） ----------
     四种形态：
     1) 在线版检查登录状态中 → 简短提示
     2) 本地离线版（APK / exe / 本地预览 / GitHub Pages 镜像）→ 游客模式使用中 + 登录说明
     3) 在线版未登录：未选择过 → 两张选择卡（游客模式 / 用户登录）；已选过游客 → 紧凑游客状态条 + 登录入口
     4) 在线版已登录 → 账号、同步状态、打卡摘要 + 今日打卡 / 身体变化 / 立即同步 / 我的 */
  function homeModeHTML() {
    const c = cloud();
    if (CLOUD.on && !CLOUD.ready) {
      return '<div class="home-mode is-checking" id="home-mode" aria-live="polite">' +
        '<span class="hm-badge">' + icon('user') + '</span>' +
        '<div class="hm-main"><div class="hm-title"><b>正在检查登录状态…</b></div>' +
        '<p>马上就好：已登录会显示你的账号与打卡摘要，未登录会给出游客模式与登录入口。</p></div></div>';
    }
    if (!CLOUD.on) {
      const isWeb = !!(c && c.isWeb);
      const text = isWeb
        ? '当前地址没有接入云端服务（本地预览或 GitHub Pages 镜像）：游客模式全部功能照常可用，数据只保存在这台设备。想开启云端同步与身体打卡，请从线上主站打开并登录。'
        : '当前从本地打开（APK / exe / 本地文件）：游客模式全部功能照常可用，数据只保存在这台设备。从线上主站打开并登录后，可云端同步训练记录并解锁身体打卡。';
      return '<div class="home-mode is-offline" id="home-mode">' +
        '<span class="hm-badge">' + icon('user') + '</span>' +
        '<div class="hm-main"><div class="hm-title"><b>游客模式 · 本地离线版</b><span class="hm-tag on">使用中</span></div>' +
        '<p>' + text + '</p>' +
        '<div class="hm-actions"><button class="btn btn-ghost btn-sm" data-action="cloud-open-login">' + icon('login') + '登录 / 注册<span class="hm-btn-note">线上版可用</span></button></div></div></div>';
    }
    if (CLOUD.user) {
      let line;
      if (CLOUD.syncing) line = '正在同步云端数据…';
      else if (CLOUD.state === 'offline') line = '当前没有网络，联网后会自动同步' + (CLOUD.pending ? '（有改动待上传）' : '');
      else if (CLOUD.state === 'error') line = '同步失败：' + (CLOUD.error || '请稍后重试') + (CLOUD.pending ? '（本机改动已保留，稍后自动重试）' : '');
      else if (CLOUD.pending) line = '有改动正在上传…';
      else if (CLOUD.lastSync) line = '已同步 · ' + fmtHm(CLOUD.lastSync);
      else line = '已登录，点「立即同步」拉取或上传云端数据';
      const st = logStats();
      const logLine = st.count
        ? '身体打卡 ' + st.count + ' 天' + (st.streak > 0 ? ' · 连续 ' + st.streak + ' 天' : '') + (st.wLatest ? ' · 最近 ' + st.wLatest.weight + 'kg' : '')
        : '还没有身体打卡：记下今天的体重，开始积累身体变化';
      const today = logFind(logToday());
      const bad = CLOUD.state === 'error' || CLOUD.state === 'offline';
      return '<div class="home-mode is-user" id="home-mode">' +
        '<span class="hm-badge done">' + icon('cloud') + '</span>' +
        '<div class="hm-main"><div class="hm-title"><b>已登录 · ' + esc(cloudIdentity(CLOUD.user)) + '</b><span class="hm-tag' + (bad ? ' warn' : ' on') + '">' + (bad ? '待同步' : '云端同步') + '</span></div>' +
        '<p>' + esc(line) + '。' + esc(logLine) + '。</p>' +
        '<div class="hm-actions">' +
        '<button class="btn btn-primary btn-sm" data-action="blog-open">' + icon('add-square') + (today ? '更新今日打卡' : '今日打卡') + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="blog-trend">' + icon('trend-up') + '身体变化</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="cloud-sync"' + (CLOUD.syncing ? ' disabled' : '') + '>' + icon('rotate') + (CLOUD.syncing ? '同步中…' : '立即同步') + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="nav" data-view="me">' + icon('user') + '我的主页</button>' +
        '</div></div></div>';
    }
    if (state.guestMode) {
      return '<div class="home-mode is-guest" id="home-mode">' +
        '<span class="hm-badge">' + icon('user') + '</span>' +
        '<div class="hm-main"><div class="hm-title"><b>游客模式 · 使用中</b><span class="hm-tag on">本地存储</span></div>' +
        '<p>正在以游客身份使用：跟练、动作教学、饮食搭配、AI 建议与本地训练记录全部可用，数据只保存在这台设备。登录后自动把本机记录合并上传，并解锁云端同步、身体打卡与身体变化曲线。</p>' +
        '<div class="hm-actions"><button class="btn btn-primary btn-sm" data-action="cloud-open-login">' + icon('login') + '登录 / 注册</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="home-mode-reset">' + icon('swap') + '重新选择' + '</button>' +
        '<span class="hm-hint">游客模式不含身体打卡，不影响其它功能</span></div></div></div>';
    }
    return '<div class="home-mode is-choose" id="home-mode">' +
      '<div class="hm-head"><span class="hm-eyebrow">选择使用方式</span><b>游客模式直接开练，登录账号解锁完整服务</b></div>' +
      '<div class="hm-opts">' +
      '<div class="hm-opt guest"><span class="hm-opt-ico">' + icon('user') + '</span>' +
      '<div class="hm-opt-main"><b>游客模式<small>免登录 · 即开即用</small></b>' +
      '<p>跟练、动作教学、饮食搭配、AI 饮食建议与本地训练记录全部可用；数据只保存在这台设备，不含身体打卡。</p>' +
      '<button class="btn btn-ghost btn-sm" data-action="home-guest">' + icon('bolt') + '以游客模式开始</button></div></div>' +
      '<div class="hm-opt login"><span class="hm-opt-ico">' + icon('cloud') + '</span>' +
      '<div class="hm-opt-main"><b>用户登录<small>邮箱 / 手机验证码 · 微信</small></b>' +
      '<p>训练记录与身体档案云端同步、换设备也能恢复；解锁按日身体打卡（体重 / 体脂 / 围度 / 状态）与身体变化曲线。</p>' +
      '<button class="btn btn-primary btn-sm" data-action="cloud-open-login">' + icon('login') + '登录 / 注册</button></div></div>' +
      '</div></div>';
  }

  /* ==================================================================
     主页选择：无器材 / 哑铃 / 拉力绳
     - 无器材：内容与旧版首页完全一致（homeNoneHTML），只在最上面多一条「主页选择」
     - 哑铃：哑铃页面（hero + 配重 / 幅度须知 + 训练幅度速查 + 哑铃动作 + 哑铃跟练）
     - 拉力绳：拉力绳页面（hero + 使用动态讲解 + 阻力等级图例 + 拉力绳动作 + 跟练 + 安全）
     ================================================================== */
  const EQUIP = [
    { key: 'none', name: '无器材', sub: '徒手 · 居家物品', icon: 'body', desc: '不拿器械，用自重、椅子、墙和毛巾练全身：和现在这一版画面完全一致。' },
    { key: 'dumbbell', name: '哑铃', sub: '一对哑铃', icon: 'dumbbell', desc: '推、拉、蹲、髋铰链与手臂：每个动作都标了建议配重和训练幅度。' },
    { key: 'band', name: '拉力绳', sub: '一条弹力带', icon: 'band', desc: '先看使用动态讲解学会固定与握法，再按轻 / 中 / 重三档阻力跟练。' }
  ];
  const BAND_LEVELS = [
    { key: '轻', cls: 'lv-light', lb: '8–15', kg: '4–7', desc: '面拉、弯举、过顶推举、俯身臂屈伸：肩后束、手臂这类小肌群用轻带' },
    { key: '中', cls: 'lv-mid', lb: '15–25', kg: '7–11', desc: '推胸、划船、深蹲、直臂下压、直立划船：胸、背、腿的主项用中带' },
    { key: '重', cls: 'lv-heavy', lb: '25–40', kg: '11–18', desc: '硬拉这类大肌群复合动作才用重带；新手先用轻、中带把动作做稳' }
  ];
  const BAND_GUIDE_STEPS = [
    { key: 'g1', label: '找固定点', text: '把弹力带穿过门把、立柱孔或门缝，绕一圈拉紧，确认拉不动、不会滑脱。' },
    { key: 'g2', label: '先检查带子', text: '每次用之前用手摸一遍带子，有破口、裂纹或变薄的地方就换一条，别凑合。' },
    { key: 'g3', label: '给出起始张力', text: '踩稳或站好后后退半步，让带子微微绷紧再开始，别松着劲拉。' },
    { key: 'g4', label: '控制着放回', text: '发力时呼气，还原时吸气，用两秒慢慢放回，全程让带子保持张力，别松手让它弹回。' }
  ];
  function equipKey() {
    return EQUIP.some(function (e) { return e.key === state.equip; }) ? state.equip : 'none';
  }
  function equipMeta(k) {
    return EQUIP.filter(function (e) { return e.key === (k || equipKey()); })[0] || EQUIP[0];
  }
  function listByGear(g) {
    return EXERCISES.filter(function (e) { return gearOf(e) === g; });
  }
  /** 配重 / 阻力文案：哑铃 → 「配重 5 kg」；拉力绳 → 「阻力 中 · 15–25 磅」 */
  function loadLabel(ex) {
    const l = ex && ex.load;
    if (!l) return '';
    return l.level ? ('阻力 ' + l.level + ' · ' + l.lb + ' 磅') : ('配重 ' + l.kg + ' kg');
  }
  function loadClsOf(l) {
    if (!l) return '';
    return l.level === '轻' ? 'lv-light' : l.level === '重' ? 'lv-heavy' : l.level === '中' ? 'lv-mid' : 'lv-kg';
  }
  function loadTagHTML(ex) {
    const l = ex && ex.load;
    if (!l) return '';
    return '<span class="load-tag ' + loadClsOf(l) + '">' + loadLabel(ex) + '</span>';
  }
  /** 训练幅度弧形仪表：半圆 180° 代表最大行程，填充到动作的全程幅度（deg） */
  function ampGaugeHTML(deg, cls) {
    const R = 26, C = Math.PI * R, len = C * clamp(deg, 0, 180) / 180;
    return '<svg class="amp-gauge' + (cls ? ' ' + cls : '') + '" viewBox="0 0 64 36" aria-hidden="true">' +
      '<path class="ag-track" d="M6 31A26 26 0 0 1 58 31"/>' +
      '<path class="ag-fill" d="M6 31A26 26 0 0 1 58 31" stroke-dasharray="' + len.toFixed(1) + ' ' + (C + 4).toFixed(1) + '"/>' +
      '<text x="32" y="29" text-anchor="middle">' + deg + '°</text></svg>';
  }
  /** 器械页面里的动作卡：带配重标识与幅度角标 */
  function gearCardHTML(ex) {
    return '<button type="button" class="gear-card" data-action="open-ex" data-id="' + ex.id + '">' +
      '<span class="gc-thumb part-' + ex.part + '">' + icon(exGlyph(ex)) + '</span>' +
      '<span class="gc-main"><b>' + ex.name + '</b><span class="gc-target">' + ex.targets + '</span>' +
      '<span class="gc-tags">' + diffBadge(ex.diff) + loadTagHTML(ex) + (ex.amp ? '<span class="amp-tag">幅度 ' + ex.amp.deg + '°</span>' : '') + '</span></span>' +
      '<span class="gc-go">' + icon('arrow-right') + '</span></button>';
  }
  function weekRingHTML() {
    const wk = weeklyRecords();
    const done = wk.length;
    const goal = state.weeklyGoal;
    const pct = clamp(done / goal, 0, 1);
    const C = 2 * Math.PI * 80;
    return '<div class="ring-box"><svg viewBox="0 0 190 190"><circle class="ring-track" cx="95" cy="95" r="80"/>' +
      '<circle class="ring-fill" cx="95" cy="95" r="80" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - pct)).toFixed(1) + '"/></svg>' +
      '<div class="ring-center"><div class="ring-num">' + done + '<small>/' + goal + '</small></div><div class="ring-label">本周训练 · 次</div></div></div>';
  }
  /** 首页最上面的「主页选择」：三个器械卡片，当前页面高亮
   *  v4.4：compact=true 只输出一行三段胶囊（首页底部「训练页」行用），点一下进入对应器械的训练页 */
  function equipChooserHTML(compact) {
    const cur = equipKey();
    const gc = gearCounts();
    if (compact) {
      const seg = EQUIP.map(function (e) {
        const on = e.key === cur;
        return '<button type="button" class="equip-card' + (on ? ' active' : '') + '" data-action="equip-pick" data-equip="' + e.key + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + e.desc + '">' +
          '<span class="eq-ico">' + icon(e.icon) + '</span><b>' + e.name + '</b>' +
          '<span class="eq-state">' + (on ? '当前' : '') + '</span></button>';
      }).join('');
      return '<section class="equip-choose compact" id="equip-choose" aria-label="训练页 · 选择器械"><div class="equip-cards">' + seg + '</div></section>';
    }
    const cards = EQUIP.map(function (e) {
      const n = e.key === 'none' ? gc.home : e.key === 'dumbbell' ? gc.dumbbell : gc.band;
      const on = e.key === cur;
      return '<button type="button" class="equip-card' + (on ? ' active' : '') + '" data-action="equip-pick" data-equip="' + e.key + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="eq-ico">' + icon(e.icon) + '</span>' +
        '<span class="eq-main"><b>' + e.name + '<small>' + e.sub + '</small></b>' +
        '<span class="eq-desc">' + e.desc + '</span>' +
        '<span class="eq-meta">' + n + ' 个动作 · ' + (on ? (compact ? '<em>当前器械</em>' : '<em>当前页面</em>') : (compact ? '点此进入' : '点此切换')) + '</span></span>' +
        '<span class="eq-go">' + icon(on ? 'check' : 'arrow-right') + '</span></button>';
    }).join('');
    return '<section class="equip-choose" id="equip-choose" aria-label="主页选择：训练器械">' +
      '<div class="ec-head"><span class="ec-eyebrow">主页选择</span><b>今天用什么练？</b><span class="ec-sub">点一张进入专属训练页：动作清单、配重 / 阻力与幅度速查都在里面</span></div>' +
      '<div class="equip-cards">' + cards + '</div>' +
      (compact ? '' :
        '<div class="ec-extra"><button type="button" class="btn btn-ghost btn-sm" data-action="nav" data-view="combo">' + icon('sparkle') + '自选套餐 · AI 陪练（初 / 中 / 高档）</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="nav" data-view="motion">' + icon('motion') + '体感跟练 · 动作镜像</button>' +
        '<span class="ec-extra-tip">' + EXERCISES.length + ' 个动作 · ' + PLANS.length + ' 套课程 · 可自选几样并调整一天几练</span></div>') + '</section>';
  }
  function greetWord() {
    const hr = new Date().getHours();
    return hr < 6 ? '夜深了' : hr < 11 ? '早上好' : hr < 14 ? '中午好' : hr < 18 ? '下午好' : '晚上好';
  }

  /* ---------- 首页 · 哑铃页面 ---------- */
  function homeDumbbellHTML() {
    const now = new Date();
    const list = listByGear('dumbbell');
    const plan = planById('dumbbell-full');
    const st = plan ? planStats(plan) : { minutes: 0, sets: 0, kcal: 0 };
    const hero = '<section class="hero hero-dumbbell"><div class="hero-content">' +
      '<div class="hero-eyebrow"><span class="live"></span>哑铃推荐 · ' + (plan ? plan.name : '哑铃全身塑形') + '</div>' +
      '<h2>一副哑铃，<em>把全身练一遍</em>。</h2>' +
      '<p class="hero-desc">' + (plan ? plan.desc : '') + '</p>' +
      '<div class="hero-actions"><button class="btn btn-primary" data-action="start-plan" data-id="dumbbell-full">' + icon('play') + '开始哑铃训练</button>' +
      '<button class="btn btn-ghost" data-action="scroll-to" data-target="amp-board">' + icon('target') + '训练幅度速查</button>' +
      '<button class="btn btn-ghost" data-action="scroll-to" data-target="dumbbell-list">' + icon('list') + '哑铃动作</button></div>' +
      '<div class="hero-rec">' + icon('dumbbell') + '<span>约 <b>' + st.minutes + '</b> 分钟 · ' + st.sets + ' 个动作 · 约 <b>' + st.kcal + '</b> 千卡 · 建议配重 <b>3–8 kg</b> / 只</span></div>' +
      '</div>' + weekRingHTML() + '</section>';

    const picks = '<div class="pick-grid">' +
      '<div class="pick-card"><div class="pick-head"><span class="pick-ico">' + icon('dumbbell') + '</span><b>配重怎么选</b></div><ul>' +
      '<li>新手起步：女生 <b>2–4 kg</b>、男生 <b>4–8 kg</b>，先按每个动作卡片上的「配重」标注拿</li>' +
      '<li>重量合适的标准：能按标准幅度做满 <b>10–12 次</b>，最后 2 次略吃力但动作不变形</li>' +
      '<li>进阶顺序：先把次数做满、再顶端停 1 秒，最后才每次加 <b>1–2 kg</b></li></ul></div>' +
      '<div class="pick-card"><div class="pick-head"><span class="pick-ico">' + icon('target') + '</span><b>训练幅度怎么算</b></div><ul>' +
      '<li>幅度做满比加重量更重要：下放到底、推到 / 拉到顶，<b>只做半程等于白练</b></li>' +
      '<li>节奏：发力 1 秒 · 顶端停 1 秒 · 下放 2 秒，下放比举起更慢</li>' +
      '<li>关节不锁死、肌肉持续受力；每个动作的起止位置看下面「训练幅度速查」</li></ul></div>' +
      '<div class="pick-card"><div class="pick-head"><span class="pick-ico">' + icon('shield') + '</span><b>安全三条</b></div><ul>' +
      '<li>手腕保持中立：弯举不勾腕、推举不翻腕、划船不塌腕</li>' +
      '<li>腰不借力：站姿动作夹臀收腹，别用身体前后晃把哑铃甩起来</li>' +
      '<li>关节出现刺痛（不是肌肉酸胀）立即停，换轻重量或换动作</li></ul></div></div>';

    const ampRows = list.filter(function (e) { return e.amp; }).map(function (e) {
      return '<button type="button" class="amp-row" data-action="open-ex" data-id="' + e.id + '">' + ampGaugeHTML(e.amp.deg) +
        '<span class="ar-main"><b>' + e.name + '</b><span>' + e.amp.from + ' → ' + e.amp.to + '</span></span></button>';
    }).join('');
    const ampBoard = '<div class="sec-head" id="amp-board"><div><h2><span class="dot"></span>训练幅度速查</h2><div class="sec-sub">下放多深、推到哪里：' + list.length + ' 个哑铃动作的全程幅度（弧线角度）与起止位置</div></div>' +
      '<span class="pill accent hide-sm">' + icon('target') + '幅度先做满，再谈加重量</span></div>' +
      '<div class="amp-board">' + ampRows + '</div>';

    const listHtml = '<div class="sec-head" id="dumbbell-list"><div><h2><span class="dot"></span>哑铃动作</h2><div class="sec-sub">' + list.length + ' 个动作 · 卡片上直接标了建议配重与幅度，点开看逐帧示范与讲解</div></div>' +
      '<button class="sec-link" data-action="nav" data-view="body">在练哪里页看' + icon('arrow-right') + '</button></div>' +
      '<div class="gear-grid">' + list.map(gearCardHTML).join('') + '</div>';

    const plans = plan ? '<div class="sec-head"><div><h2><span class="dot"></span>哑铃跟练</h2><div class="sec-sub">跟着计时器练：' + plan.name + ' · ' + st.sets + ' 个动作 · 约 ' + st.minutes + ' 分钟</div></div>' +
      '<button class="sec-link" data-action="nav" data-view="plans">全部 ' + PLANS.length + ' 套课程' + icon('arrow-right') + '</button></div>' +
      '<div class="poster-row">' + posterButton(plan) + '</div>' : '';

    return trainBackHTML('dumbbell') + topbar({
      eyebrow: fmtShortDate(now) + ' · 哑铃页面',
      title: greetWord() + '，今天练哑铃',
      sub: '一副哑铃练全身：推、拉、蹲、髋铰链与手臂；每个动作都标了建议配重与训练幅度',
      right: '<span class="pill accent">' + icon('dumbbell') + list.length + ' 个哑铃动作 · 配重 3–8 kg</span>'
    }) + installTipHTML() + equipChooserHTML() + hero + picks + ampBoard + listHtml + plans + footNote();
  }

  /* ---------- 首页 · 拉力绳页面 ---------- */
  function homeBandHTML() {
    const now = new Date();
    const list = listByGear('band');
    const plan = planById('band-tone');
    const st = plan ? planStats(plan) : { minutes: 0, sets: 0, kcal: 0 };
    const hero = '<section class="hero hero-band"><div class="hero-content">' +
      '<div class="hero-eyebrow"><span class="live"></span>拉力绳推荐 · ' + (plan ? plan.name : '拉力绳弹力塑形') + '</div>' +
      '<h2>一条弹力带，<em>把全身练一遍</em>。</h2>' +
      '<p class="hero-desc">' + (plan ? plan.desc : '') + '</p>' +
      '<div class="hero-actions"><button class="btn btn-primary" data-action="start-plan" data-id="band-tone">' + icon('play') + '开始拉力绳训练</button>' +
      '<button class="btn btn-ghost" data-action="scroll-to" data-target="band-guide">' + icon('play') + '看使用教学</button>' +
      '<button class="btn btn-ghost" data-action="scroll-to" data-target="band-levels">' + icon('target') + '挑选阻力</button></div>' +
      '<div class="hero-rec">' + icon('band') + '<span>约 <b>' + st.minutes + '</b> 分钟 · ' + st.sets + ' 个动作 · 约 <b>' + st.kcal + '</b> 千卡 · 阻力 <b>轻 / 中 / 重</b> 三档</span></div>' +
      '</div>' + weekRingHTML() + '</section>';

    /* 使用动态讲解：三种固定高度各一段循环示范 + 四步文字说明（可语音朗读） */
    const demos = [
      { id: 'band-guide-high', name: '高位固定', pos: '额头以上', use: '直臂下压 · 面拉', text: '挂在额头以上：向下向后拉，练背阔肌与肩后束。' },
      { id: 'band-guide-mid', name: '胸位固定', pos: '与胸同高', use: '站姿推胸 · 划船', text: '与胸同高：向前推练胸，反手向后拉练背。' },
      { id: 'band-guide-low', name: '低位固定', pos: '踩在脚下 / 门底', use: '弯举 · 深蹲 · 过顶推举', text: '踩在脚下或系在低位：向上弯举、托肩深蹲与推举。' }
    ];
    const guideCards = demos.map(function (g) {
      return '<div class="guide-card"><div class="guide-head"><b>' + g.name + '</b><span>' + g.pos + '</span></div>' +
        demoCardHTML(g.id) + '<p>' + g.text + '</p><div class="guide-use">' + g.use.split(' · ').map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div></div>';
    }).join('');
    const steps = BAND_GUIDE_STEPS.map(function (x, k) {
      return '<li data-spk="' + x.key + '"><b>' + pad2(k + 1) + '</b><span><strong>' + x.label + '</strong>' + x.text + '</span></li>';
    }).join('');
    const guide = '<div class="sec-head" id="band-guide"><div><h2><span class="dot"></span>拉力绳怎么用 · 动态讲解</h2><div class="sec-sub">三种固定高度各有一段循环示范：先看怎么固定、怎么握、往哪拉，再照着做</div></div>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="speak-guide">' + icon('voice') + '听语音讲解</button></div>' +
      '<div class="guide-grid">' + guideCards + '</div>' +
      '<ol class="g-steps">' + steps + '</ol>';

    const levels = '<div class="sec-head" id="band-levels"><div><h2><span class="dot"></span>阻力等级 · 配重标识</h2><div class="sec-sub">弹力带没有「公斤」，按磅数分轻 / 中 / 重三档：示范里带子的颜色、动作卡片上的标签都按这三档对应</div></div></div>' +
      '<div class="lvl-grid">' + BAND_LEVELS.map(function (l) {
        const n = list.filter(function (e) { return e.load && e.load.level === l.key; }).length;
        return '<div class="lvl-card ' + l.cls + '"><div class="lvl-head"><i></i><b>' + l.key + '阻力</b><span>' + l.lb + ' 磅 · 约 ' + l.kg + ' kg</span></div><p>' + l.desc + '</p>' +
          '<div class="lvl-count">' + n + ' 个动作</div></div>';
      }).join('') + '</div>' +
      '<p class="lvl-note">' + icon('info') + '<span>同一条带子也能调阻力：拉得越长（站得越远、双脚踩得越窄）越吃力；颜色只作识别，请以带子上标注的磅数为准。</span></p>';

    const listHtml = '<div class="sec-head" id="band-list"><div><h2><span class="dot"></span>拉力绳动作</h2><div class="sec-sub">' + list.length + ' 个动作 · 卡片上直接标了阻力等级与训练幅度，点开看逐帧示范与讲解</div></div>' +
      '<button class="sec-link" data-action="nav" data-view="body">在练哪里页看' + icon('arrow-right') + '</button></div>' +
      '<div class="gear-grid">' + list.map(gearCardHTML).join('') + '</div>';
    const listPlus = studioBandListHTML();

    const plans = plan ? '<div class="sec-head"><div><h2><span class="dot"></span>拉力绳跟练</h2><div class="sec-sub">跟着计时器练：' + plan.name + ' · ' + st.sets + ' 个动作 · 约 ' + st.minutes + ' 分钟</div></div>' +
      '<button class="sec-link" data-action="nav" data-view="plans">全部 ' + PLANS.length + ' 套课程' + icon('arrow-right') + '</button></div>' +
      '<div class="poster-row">' + posterButton(plan) + '</div>' : '';

    const safety = '<div class="tip-card"><b>' + icon('shield') + '用带子前先看三件事</b><ul>' +
      '<li>摸一遍带子：有裂口、破皮、变薄就换新的，别用打了结的旧带子</li>' +
      '<li>固定点要能承力：立柱、门框、关紧的门缝；别挂在不牢的挂钩上硬拉</li>' +
      '<li>放回要慢：别松手让带子弹回，尤其不要对着脸和眼睛</li></ul></div>';

    return trainBackHTML('band') + topbar({
      eyebrow: fmtShortDate(now) + ' · 拉力绳页面',
      title: greetWord() + '，今天练拉力绳',
      sub: '一条弹力带练全身：先看使用动态讲解，再按轻 / 中 / 重阻力选动作',
      right: '<span class="pill accent">' + icon('band') + list.length + ' 个拉力绳动作 · 阻力 轻 / 中 / 重</span>'
    }) + installTipHTML() + equipChooserHTML() + hero + guide + levels + listHtml + listPlus + plans + safety + footNote();
  }

  /* ================= 首页 · 交互式总览（hub） =================
     主页只留「今天练什么」与几个入口卡片，点一下进到对应页面；
     原来的完整训练页（练哪里 / 热门跟练 / 动作清单 / 使用教学…）收进「器械训练页」，
     由主页右侧的器械卡或 hero 里的「进入训练页」按钮进入，训练页顶部有「返回首页」。 */
  function hubTile(o) {
    return '<button type="button" class="hub-tile' + (o.wide ? ' wide' : '') + (o.tone ? ' tone-' + o.tone : '') + '" data-action="' + (o.action || 'nav') + '"' +
      (o.view ? ' data-view="' + o.view + '"' : '') + (o.id ? ' data-id="' + o.id + '"' : '') + (o.tab ? ' data-tab="' + o.tab + '"' : '') + '>' +
      '<span class="ht-ico">' + icon(o.icon) + '</span>' +
      '<span class="ht-main"><b>' + o.title + '</b><small>' + o.sub + '</small></span>' +
      (o.meta ? '<span class="ht-meta">' + o.meta + '</span>' : '') +
      '<span class="ht-go">' + icon('arrow-right') + '</span></button>';
  }
  function hubLink(o) {
    return '<button type="button" class="hub-link" data-action="' + (o.action || 'nav') + '"' +
      (o.view ? ' data-view="' + o.view + '"' : '') + (o.id ? ' data-id="' + o.id + '"' : '') + '>' +
      '<span class="hl-ico">' + icon(o.icon) + '</span>' +
      '<span class="hl-main"><b>' + o.title + '</b><small>' + o.sub + '</small></span>' +
      '<span class="hl-go">' + icon('arrow-right') + '</span></button>';
  }
  function homeDietEntryHTML() {
    const DD = dietData();
    if (!DD) return '';
    const dgk = dietGoalKey();
    const dtg = dietTargets(dgk);
    const dpick = dietPickMenu(DD, dgk);
    if (!dpick) return '';
    const mainDishes = dpick.meals.map(function (m) { return m.dishes[0] ? m.dishes[0].n : ''; }).filter(Boolean).slice(0, 3).join(' · ');
    return '<button class="home-diet" data-action="nav" data-view="knowledge" data-tab="diet">' +
      '<div class="hd-left"><span class="hd-tag">' + DD.goals[dgk].short + ' · ' + esc(dpick.menu.title) + '</span>' +
      '<b>每日 ' + dtg.target + ' 千卡 · 蛋白 ' + dtg.protein + 'g</b>' +
      '<p>' + esc(mainDishes) + '</p></div>' +
      '<div class="hd-right"><span class="hd-go">看搭配' + icon('arrow-right') + '</span></div></button>';
  }
  function trainBackHTML(eq) {
    const em = equipMeta(eq);
    return '<button type="button" class="train-back" data-action="home-back">' + icon('arrow-left') +
      '<span>返回首页</span><small>' + em.name + ' · 专属训练页</small></button>';
  }
  /* 主页 4 项精简菜单：01 热身菜单 / 02 初级 / 03 中级 / 04 高级
     其他功能仍在底部导航与各专区里，不再挤进首页 */
  function homeMenuHTML() {
    const W = window.FitWarm;
    const warmCount = W && W.ROUTINES ? W.ROUTINES.length : 10;
    const cnt = [1, 2, 3].map(function (lv) { return PLANS.filter(function (p) { return p.level === lv; }).length; });
    const items = [
      { no: '01', icon: 'wind', tone: 'warm', title: '热身菜单', sub: '练前 3–8 分钟 · 按部位或 AI 定制', meta: warmCount + ' 套 + AI', action: 'nav', view: 'warm' },
      { no: '02', icon: 'sparkle', tone: 'easy', title: '初级', sub: '入门友好 · 先学动作与节奏', meta: cnt[0] + ' 套课程', action: 'home-level', level: '1' },
      { no: '03', icon: 'dumbbell', tone: 'mid', title: '中级', sub: '稳步进阶 · 加控制与强度', meta: cnt[1] + ' 套课程', action: 'home-level', level: '2' },
      { no: '04', icon: 'bolt', tone: 'hard', title: '高级', sub: '进阶突破 · 复合动作与短间歇', meta: cnt[2] + ' 套课程', action: 'home-level', level: '3' }
    ];
    return '<section class="home-menu" aria-label="首页主菜单">' + items.map(function (o) {
      return '<button type="button" class="home-menu-item hmi-' + o.tone + '" data-action="' + o.action + '"' +
        (o.view ? ' data-view="' + o.view + '"' : '') + (o.level ? ' data-level="' + o.level + '"' : '') + '>' +
        '<span class="hmi-no">' + o.no + '</span>' +
        '<span class="hmi-ico">' + icon(o.icon) + '</span>' +
        '<span class="hmi-main"><b>' + o.title + '</b><small>' + o.sub + '</small></span>' +
        '<span class="hmi-meta">' + o.meta + '</span>' +
        '<span class="hmi-go">' + icon('arrow-right') + '</span></button>';
    }).join('') + '</section>';
  }
  function viewHub() {
    const now = new Date();
    const streak = streakDays();
    return topbar({
      cls: 'hub-top',
      eyebrow: fmtShortDate(now),
      title: greetWord() + '，今天练什么？',
      sub: '',
      right: '<span class="pill accent">' + icon('flame') + '连续打卡 ' + streak + ' 天</span>'
    }) + installTipHTML() + homeMenuHTML() + footNote();
  }

  /** 首页：只显示 4 项主菜单（热身 / 初级 / 中级 / 高级）；
     器械专区（无器材 / 哑铃 / 拉力绳完整页）改由「练哪里」页进入，不占主页空间 */
  function viewHome() {
    if (state.homeSub === 'train') {
      const eq = equipKey();
      if (eq === 'dumbbell') return homeDumbbellHTML();
      if (eq === 'band') return homeBandHTML();
      return homeNoneHTML(equipChooserHTML());
    }
    return viewHub();
  }

  function homeNoneHTML(eqBar) {
    const now = new Date();
    const hr = now.getHours();
    const greet = hr < 6 ? '夜深了' : hr < 11 ? '早上好' : hr < 14 ? '中午好' : hr < 18 ? '下午好' : '晚上好';
    const wk = weeklyRecords();
    const done = wk.length;
    const goal = state.weeklyGoal;
    const pct = clamp(done / goal, 0, 1);
    const C = 2 * Math.PI * 80;
    const rec = recommendedPlan();
    const st = planStats(rec);
    const totalMin = state.records.reduce((a, r) => a + (r.minutes || 0), 0);
    const streak = streakDays();

    const ring = '<div class="ring-box"><svg viewBox="0 0 190 190"><circle class="ring-track" cx="95" cy="95" r="80"/>' +
      '<circle class="ring-fill" cx="95" cy="95" r="80" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - pct)).toFixed(1) + '"/></svg>' +
      '<div class="ring-center"><div class="ring-num">' + done + '<small>/' + goal + '</small></div><div class="ring-label">本周训练 · 次</div></div></div>';

    /* 首页按钮扩展（第三颗随账号状态变化）：
       已登录 → 今日打卡；在线未登录 → 登录 / 注册；本地离线版 → 今日吃什么（本地可用的快捷入口） */
    let heroExtra;
    if (CLOUD.on && CLOUD.user) heroExtra = '<button class="btn btn-ghost" data-action="blog-open">' + icon('add-square') + '今日打卡</button>';
    else if (CLOUD.on) heroExtra = '<button class="btn btn-ghost" data-action="cloud-open-login">' + icon('login') + '登录 / 注册</button>';
    else heroExtra = '<button class="btn btn-ghost" data-action="nav" data-view="knowledge" data-tab="diet">' + icon('food') + '今日吃什么</button>';

    const hero = '<section class="hero"><div class="hero-content">' +
      '<div class="hero-eyebrow"><span class="live"></span>今日推荐 · ' + rec.name + '</div>' +
      '<h2>把身体，练成<em>你喜欢的样子</em>。</h2>' +
      '<p class="hero-desc">' + rec.desc + '</p>' +
      '<div class="hero-actions"><button class="btn btn-primary" data-action="start-plan" data-id="' + rec.id + '">' + icon('play') + '开始今日训练</button>' +
      '<button class="btn btn-ghost" data-action="nav" data-view="body">' + icon('body') + '浏览动作库</button>' + heroExtra + '</div>' +
      '<div class="hero-rec">' + icon('timer') + '<span>约 <b>' + st.minutes + '</b> 分钟 · ' + st.sets + ' 个动作 · 约 <b>' + st.kcal + '</b> 千卡 · ' + DIFF_LABEL[rec.level] + '</span></div>' +
      '</div>' + ring + '</section>';

    const stats = '<div class="stats-row">' +
      '<div class="stat"><span class="stat-ico">' + icon('calendar') + '</span><div><div class="stat-val">' + done + '<small>次</small></div><div class="stat-label">本周训练</div></div></div>' +
      '<div class="stat"><span class="stat-ico blue">' + icon('clock') + '</span><div><div class="stat-val">' + totalMin + '<small>分钟</small></div><div class="stat-label">累计训练时长</div></div></div>' +
      '<div class="stat"><span class="stat-ico orange">' + icon('flame') + '</span><div><div class="stat-val">' + streak + '<small>天</small></div><div class="stat-label">连续打卡</div></div></div></div>';

    const parts = '<div class="sec-head"><div><h2><span class="dot"></span>练哪里</h2><div class="sec-sub">点选肌群，直接看对应的动作与教学</div></div>' +
      '<button class="sec-link" data-action="nav" data-view="body">全部 ' + EXERCISES.length + ' 个动作' + icon('arrow-right') + '</button></div>' +
      '<div class="parts-grid">' + PART_KEYS.map((k) => {
        const p = PARTS[k];
        const cnt = EXERCISES.filter((e) => e.part === k || e.also.indexOf(k) > -1).length;
        return '<button class="part-tile part-' + k + '" data-action="goto-part" data-part="' + k + '">' +
          '<span class="pt-glyph">' + p.name.charAt(0) + '</span>' +
          '<span class="pt-arrow">' + icon('arrow-right') + '</span>' +
          '<div class="pt-name"><i></i>' + p.name + '</div><div class="pt-sub">' + p.sub.split(' · ')[0] + ' · ' + cnt + ' 个动作</div></button>';
      }).join('') + '</div>';

    const hotIds = ['beginner', 'hiit', 'core', 'upper', 'lower'];
    const hot = '<div class="sec-head"><div><h2><span class="dot"></span>热门跟练</h2><div class="sec-sub">跟着计时器练，每个动作自动切换与休息</div></div>' +
      '<button class="sec-link" data-action="nav" data-view="plans">全部 ' + PLANS.length + ' 套课程' + icon('arrow-right') + '</button></div>' +
      '<div class="poster-row">' + hotIds.map((id) => posterButton(planMap[id])).join('') + '</div>';

    const teaserIds = ['deficit', 'bodyweight', 'spot'];
    const teasers = '<div class="sec-head"><div><h2><span class="dot"></span>身材管理知识</h2><div class="sec-sub">先懂原理，再谈坚持</div></div>' +
      '<button class="sec-link" data-action="nav" data-view="knowledge">更多知识 & 算一算' + icon('arrow-right') + '</button></div>' +
      '<div class="know-teasers">' + teaserIds.map((id) => {
        const t = KNOW_TOPICS.filter((x) => x.id === id)[0];
        if (!t) return '';
        return '<button class="know-teaser" data-action="goto-topic" data-topic="' + t.id + '"><span class="tag">' + t.tag + '</span>' +
          '<h3>' + t.title + '</h3><p>' + t.summary + '</p><span class="kt-more">' + t.read + '读完' + icon('arrow-right') + '</span></button>';
      }).join('') + '</div>';

    /* 饮食搭配入口：按当前目标推荐今日餐单，点进去看完整搭配与菜品库 */
    const DD = dietData();
    let dietTeaser = '';
    if (DD) {
      const dgk = dietGoalKey();
      const dtg = dietTargets(dgk);
      const dpick = dietPickMenu(DD, dgk);
      if (dpick) {
        const mainDishes = dpick.meals.map(function (m) { return m.dishes[0] ? m.dishes[0].n : ''; }).filter(Boolean).slice(0, 3).join(' · ');
        dietTeaser = '<div class="sec-head"><div><h2><span class="dot"></span>今天吃什么</h2><div class="sec-sub">' + DD.goals[dgk].short + '餐 · 一日搭配照着吃</div></div>' +
          '<button class="sec-link" data-action="nav" data-view="knowledge" data-tab="diet">饮食搭配 · 菜品库' + icon('arrow-right') + '</button></div>' +
          '<button class="home-diet" data-action="nav" data-view="knowledge" data-tab="diet">' +
          '<div class="hd-left"><span class="hd-tag">' + DD.goals[dgk].short + ' · ' + esc(dpick.menu.title) + '</span>' +
          '<b>每日 ' + dtg.target + ' 千卡 · 蛋白 ' + dtg.protein + 'g</b>' +
          '<p>' + esc(mainDishes) + '</p></div>' +
          '<div class="hd-right"><span class="hd-go">看搭配' + icon('arrow-right') + '</span></div></button>';
      }
    }

    /* 办公室久坐轻健身入口：短视频同款坐姿小动作（抬脚尖 / 提踵 / 抬臀 / 坐姿抬腿） */
    const officePlan = planById('office');
    let office = '';
    if (officePlan) {
      const offIds = ['seated-toe-raise', 'seated-heel-raise', 'seated-hip-lift', 'seated-leg-raise'];
      const offChips = offIds.filter((id) => exMap[id]).map((id) => {
        const e = exMap[id];
        return '<button class="ho-chip" data-action="open-ex" data-id="' + id + '">' +
          '<span class="ho-chip-ico">' + icon(exGlyph(e)) + '</span>' +
          '<span class="ho-chip-main"><b>' + e.name + '</b><small>' + e.targets.split(' · ')[0] + '</small></span></button>';
      }).join('');
      office = '<div class="sec-head"><div><h2><span class="dot"></span>上班也能练</h2><div class="sec-sub">办公室久坐轻健身 · 不用换衣服、不占地方，坐着就能做</div></div>' +
        '<button class="sec-link" data-action="open-plan" data-id="office">看课程安排' + icon('arrow-right') + '</button></div>' +
        '<div class="home-office"><div class="ho-head"><div class="ho-info"><span class="ho-tag">久坐族 · ' + planStats(officePlan).minutes + ' 分钟 · ' + planStats(officePlan).sets + ' 个坐姿动作</span>' +
        '<b>抬脚尖、提踵、夹臀抬离椅面：把久坐僵住的臀腿和上背叫醒</b>' +
        '<p>午休或下班前跟着计时器做完，全程坐着或只用一把椅子</p></div>' +
        '<button class="btn btn-primary btn-sm" data-action="start-plan" data-id="office">' + icon('play') + '开始轻练</button></div>' +
        '<div class="ho-chips">' + offChips + '</div></div>';
    }

    return trainBackHTML('none') + topbar({
      eyebrow: fmtShortDate(now),
      title: greet + '，今天也要好好练',
      sub: '徒手、哑铃、拉力绳都能练；不限场地，把碎片时间变成看得见的变化',
      right: '<span class="pill accent">' + icon('flame') + '连续打卡 ' + streak + ' 天</span>'
    }) + installTipHTML() + eqBar + hero + homeModeHTML() + stats + office + parts + hot + dietTeaser + teasers + footNote();
  }

  /* ================= 练哪里（身体地图 + 动作库） ================= */
  function partExerciseGroups(part) {
    const prim = EXERCISES.filter((e) => e.part === part);
    const sec = EXERCISES.filter((e) => e.part !== part && e.also.indexOf(part) > -1);
    return { prim: prim, sec: sec };
  }
  function exCardHTML(ex, isSecondary) {
    return '<button class="ex-card" data-action="open-ex" data-id="' + ex.id + '">' +
      '<span class="ex-thumb part-' + ex.part + '">' + icon(exGlyph(ex)) + '</span>' +
      '<span class="ex-info"><span class="ex-name">' + ex.name + (isSecondary ? '<span class="mini-tag">协同</span>' : '') + '</span>' +
      '<span class="ex-meta">' + ex.targets + '</span></span>' +
      '<span class="ex-right">' + diffBadge(ex.diff) + '<span class="ex-gear">' + GEAR_SHORT[gearOf(ex)] + '</span></span></button>';
  }
  const GEAR_SHORT = { home: '徒手', dumbbell: '哑铃', band: '拉力绳' };
  /* 器械分类：哑铃 / 拉力绳 / 徒手与居家物品（椅子、墙、毛巾等） */
  const GEAR_FILTERS = [
    { key: 'all', label: '全部' }, { key: 'home', label: '徒手 · 居家' },
    { key: 'dumbbell', label: '哑铃' }, { key: 'band', label: '拉力绳' }
  ];
  function gearOf(ex) {
    if (ex.id.indexOf('dumbbell-') === 0) return 'dumbbell';
    if (ex.id.indexOf('band-') === 0) return 'band';
    return 'home';
  }
  function gearCounts() {
    const c = { all: EXERCISES.length, home: 0, dumbbell: 0, band: 0 };
    EXERCISES.forEach((e) => { c[gearOf(e)]++; });
    return c;
  }
  function exerciseListHTML() {
    const q = state.search.trim().toLowerCase();
    const df = state.diffFilter;
    const gf = state.gearFilter || 'all';
    let items = [];
    if (q) {
      items = EXERCISES.filter((e) => {
        const hay = (e.name + ' ' + e.targets + ' ' + e.type + ' ' + e.gear + ' ' + PARTS[e.part].name + ' ' + e.also.map((p) => PARTS[p].name).join(' ')).toLowerCase();
        return hay.indexOf(q) > -1;
      }).map((e) => ({ ex: e, sec: e.part !== state.bodyPart && e.also.indexOf(state.bodyPart) > -1 }));
      if (df) items = items.filter((x) => x.ex.diff === df);
    } else if (gf !== 'all') {
      /* 选了器械（哑铃 / 拉力绳 / 徒手居家）：跨部位列出该器械的全部动作，当前部位的主练 / 协同动作排在前面 */
      const g = partExerciseGroups(state.bodyPart);
      const mine = g.prim.concat(g.sec);
      const hit = EXERCISES.filter((e) => gearOf(e) === gf);
      items = hit.filter((e) => mine.indexOf(e) > -1).map((e) => ({ ex: e, sec: g.prim.indexOf(e) < 0 }))
        .concat(hit.filter((e) => mine.indexOf(e) < 0).map((e) => ({ ex: e, sec: false })));
      if (df) items = items.filter((x) => x.ex.diff === df);
    } else {
      const g = partExerciseGroups(state.bodyPart);
      items = g.prim.map((e) => ({ ex: e, sec: false })).concat(g.sec.map((e) => ({ ex: e, sec: true })));
      if (df) items = items.filter((x) => x.ex.diff === df);
    }
    if (gf !== 'all' && q) items = items.filter((x) => gearOf(x.ex) === gf);
    if (!items.length) {
      return '<div class="empty"><b>没有找到匹配的动作</b>换个关键词、器械或难度试试</div>';
    }
    return items.map((it) => exCardHTML(it.ex, it.sec)).join('');
  }
  function viewBody() {
    const part = state.bodyPart;
    const meta = PARTS[part];
    const g = partExerciseGroups(part);
    const q = state.search.trim();
    const count = q ? $$('#ex-list .ex-card').length : (g.prim.length + g.sec.length);
    const diffChips = [[0, '全部'], [1, '入门'], [2, '进阶'], [3, '高阶']].map((d) =>
      '<button class="chip diff-chip' + (state.diffFilter === d[0] ? ' active' : '') + '" data-action="diff-filter" data-diff="' + d[0] + '">' + d[1] + '</button>').join('');

    const partChips = PART_KEYS.map((k) =>
      '<button class="chip' + (state.bodyPart === k ? ' active' : '') + '" data-action="set-part" data-part="' + k + '">' + PARTS[k].name + '</button>').join('');

    const seg = '<div class="seg" role="tablist" aria-label="正反面切换">' +
      '<button class="' + (state.bodySide === 'front' ? 'active' : '') + '" data-action="set-side" data-side="front">正面</button>' +
      '<button class="' + (state.bodySide === 'back' ? 'active' : '') + '" data-action="set-side" data-side="back">背面</button></div>';

    const panel = '<div class="part-panel"><div class="pp-head"><span class="pp-name">' + meta.name + '</span><span class="pp-en">' + meta.en + '</span></div>' +
      '<div class="pp-sub">' + meta.sub + '</div>' +
      '<p class="pp-intro">' + meta.intro + '</p>' +
      '<ul class="key-list">' + meta.keys.map((k) => '<li>' + icon('check') + '<span>' + k + '</span></li>').join('') + '</ul>' +
      '<div class="pp-count">主练动作 <b>' + g.prim.length + '</b> 个 · 协同参与 <b>' + g.sec.length + '</b> 个</div></div>';

    const mapCard = '<div class="card bodymap-card"><div class="bodymap-head"><span class="pill accent">' + meta.name + ' · ' + meta.sub.split(' · ')[0] + '</span>' + seg + '</div>' +
      '<div class="bodymap-stage" id="bm-stage">' + bodySVG(state.bodySide) + '<div class="bm-hover" id="bm-hover"></div></div>' +
      '<div class="bm-hint">点按身体上的肌群即可切换 · 绿光为当前部位</div>' + panel + partDemoHTML(part) + '</div>';

    const gc = gearCounts();
    const gearChips = GEAR_FILTERS.map((g) =>
      '<button class="chip gear-chip' + ((state.gearFilter || 'all') === g.key ? ' active' : '') + '" data-action="gear-filter" data-gear="' + g.key + '">' +
      g.label + '<small>' + (gc[g.key] || 0) + '</small></button>').join('');

    const mainCol = '<div class="body-main"><div class="chips body-chips">' + partChips + '</div>' +
      '<div class="toolbar"><div class="search-box">' + icon('search') +
      '<input id="ex-search" type="search" placeholder="搜索动作：俯卧撑 / 臀 / 哑铃 / 拉力绳…" value="' + esc(state.search) + '" autocomplete="off" aria-label="搜索动作"></div>' +
      '<div class="chips">' + diffChips + '</div></div>' +
      '<div class="chips gear-chips" aria-label="按器械筛选">' + gearChips + '</div>' +
      '<div class="ex-list" id="ex-list">' + exerciseListHTML() + '</div></div>';

    /* 器械专区（无器材 / 哑铃 / 拉力绳完整页）放在「练哪里」，主页只保留 4 项主菜单 */
    const gearEntry = '<div class="body-gear-entry" aria-label="器械专区">' + EQUIP.map(function (e) {
      const on = equipKey() === e.key;
      return '<button type="button" class="bge-item' + (on ? ' on' : '') + '" data-action="home-equip-page" data-equip="' + e.key + '">' +
        icon(e.icon) + '<span><b>' + e.name + '专区</b><small>' + e.sub + '</small></span>' +
        '<i>' + icon('arrow-right') + '</i></button>';
    }).join('') + '</div>';

    return topbar({
      eyebrow: '练哪里 · 怎么练',
      title: '点一点身体，看该练什么、怎么练',
      sub: '正面与背面可切换；每个部位都有循环动态示范，动作详情里可逐帧看讲解、点步骤定格',
      right: '<span class="pill hide-sm">' + icon('dumbbell') + '共 ' + EXERCISES.length + ' 个动作 · 哑铃 ' + gc.dumbbell + ' · 拉力绳 ' + gc.band + '</span>'
    }) + gearEntry + '<div class="body-layout">' + mapCard + mainCol + '</div>' + footNote();
  }
  function refreshBodyList() {
    $$('.diff-chip').forEach((c) => c.classList.toggle('active', Number(c.dataset.diff) === state.diffFilter));
    const list = $('#ex-list');
    if (list) list.innerHTML = exerciseListHTML();
  }
  function setPart(part) {
    if (!PARTS[part]) return;
    state.bodyPart = part;
    if (PARTS[part].side) state.bodySide = PARTS[part].side;
    state.search = '';
    state.diffFilter = 0;
    state.bodyDemo = '';
    renderView();
  }

  /** 「练哪里」页的部位动态示范：可切换该部位下的动作，先看示范再看文字 */
  function partDemoHTML(part) {
    const g = partExerciseGroups(part);
    const ids = g.prim.concat(g.sec).filter((e) => animSpec(e.id)).map((e) => e.id);
    if (!ids.length) return '';
    let id = state.bodyDemo;
    if (ids.indexOf(id) < 0) { id = ids[0]; state.bodyDemo = id; }
    const chips = ids.slice(0, 6).map((x) =>
      '<button class="pd-chip' + (x === id ? ' active' : '') + '" data-action="part-demo" data-id="' + x + '">' + esc(exMap[x].name) + '</button>').join('');
    return '<div class="part-demo"><div class="pd-head"><b>' + icon('play') + '部位动态示范</b><span>先看一遍再跟练</span></div>' +
      '<div class="pd-chips">' + chips + '</div>' + demoCardHTML(id) +
      '<button class="pd-more" data-action="open-ex" data-id="' + id + '">' + icon('list') + '查看「' + esc(exMap[id].name) + '」逐帧讲解与分步定格' + icon('arrow-right') + '</button></div>';
  }

  /* ================= 套餐选择 & AI 陪练（v3.3） =================
     用户可自助选几样课程 / AI 陪练方案，调整一天几练、每周练几天与初 / 中 / 高档，
     全部在本机算法完成，离线同样可用。 */
  const COMBO_PRESETS = [
    { key: 'easy', name: '轻松一练', perDay: 1, daysPerWeek: 3, level: 1, desc: '一天 1 练 · 每周 3 天 · 初档' },
    { key: 'steady', name: '稳步进阶', perDay: 2, daysPerWeek: 5, level: 2, desc: '一天 2 练 · 每周 5 天 · 中档' },
    { key: 'pro', name: '高效塑形', perDay: 3, daysPerWeek: 6, level: 3, desc: '一天 3 练 · 每周 6 天 · 高档' }
  ];
  function coach() { return window.FitCoach || null; }
  function comboGroupOf(p) {
    if (p.gear === 'dumbbell' || p.focus.indexOf('哑铃') > -1) return 'dumbbell';
    if (p.gear === 'band' || p.focus.indexOf('拉力绳') > -1) return 'band';
    return 'none';
  }
  function aiSessionFromId(id) {
    if (!coach() || !/^ai-\d-[a-z]+-[a-z]+-[a-z]+-\d+$/.test(String(id || ''))) return null;
    const m = /^ai-(\d)-([a-z]+)-([a-z]+)-([a-z]+)-(\d+)$/.exec(id);
    return coach().makeSession({
      level: Number(m[1]), equip: m[2], part: m[3], goal: m[4],
      seed: Number(m[5]), minutes: state.combo.minutes, exList: EXERCISES
    });
  }
  function comboSessionOf(id, seed) {
    const c = state.combo;
    if (id && planMap[id]) {
      const p = planMap[id], st = planStats(p);
      return { kind: 'plan', id: p.id, name: p.name, minutes: st.minutes, sets: st.sets, level: p.level, theme: p.theme, rate: p.rate };
    }
    if (id && /^ai-/.test(String(id))) {
      const se = aiSessionFromId(id);
      if (se) return { kind: 'ai', id: se.id, name: se.name, minutes: se.minutes, sets: se.sets, level: se.level, theme: se.theme, rate: se.rate, session: se };
    }
    const se = coach() ? coach().makeSession({
      level: c.level, equip: c.equip, part: c.part, goal: c.goal,
      minutes: c.minutes, seed: seed, name: '', exList: EXERCISES
    }) : null;
    if (!se) return { kind: 'plan', id: 'beginner', name: '零基础全身入门', minutes: 8, sets: 9, level: 1, theme: 'cyan', rate: 6 };
    return { kind: 'ai', id: se.id, name: se.name, minutes: se.minutes, sets: se.sets, level: se.level, theme: se.theme, rate: se.rate, session: se };
  }
  function comboWeek() {
    const c = state.combo, days = clamp(c.daysPerWeek, 1, 7), perDay = clamp(c.perDay, 1, 4);
    const step = 7 / days, idx = [];
    for (let i = 0; i < days; i++) idx.push(Math.min(6, Math.floor(i * step)));
    const picks = c.picks || [];
    return idx.map(function (d, di) {
      const sessions = [];
      for (let s = 0; s < perDay; s++) {
        const pickId = picks.length ? picks[(di * perDay + s) % picks.length] : '';
        const item = comboSessionOf(pickId, c.aiSeed + di * 7 + s * 3);
        sessions.push(Object.assign({ day: d, label: coach() ? coach().WEEK[d] : '第' + (d + 1) + '天', slot: coach() ? coach().DAY_SLOTS[s] : '第 ' + (s + 1) + ' 练' }, item));
      }
      return { day: d, label: coach() ? coach().WEEK[d] : '第' + (d + 1) + '天', sessions: sessions };
    });
  }
  function startComboSession(sess) {
    if (!sess) return;
    const se = sess.session || (sess.kind === 'ai' ? aiSessionFromId(sess.id) : null);
    if (sess.kind === 'plan') { startPlan(sess.id); return; }
    if (!se) { toast('这套安排已失效，请重新生成'); return; }
    startSession({
      title: se.name, queue: buildPlanQueue(se), rate: se.rate, theme: se.theme || 'lime',
      meta: { kind: 'ai', id: se.id }
    });
  }
  function startComboDayAll(dayObj) {
    if (!dayObj || !dayObj.sessions || !dayObj.sessions.length) return;
    const queues = [], names = [];
    let rate = 0, theme = 'lime';
    dayObj.sessions.forEach(function (sess) {
      let se = sess.session || (sess.kind === 'ai' ? aiSessionFromId(sess.id) : null);
      if (sess.kind === 'plan') {
        const p = planMap[sess.id];
        if (!p) return;
        se = p;
      }
      if (!se) return;
      const q = buildPlanQueue(se);
      if (!q.length) return;
      queues.push(q);
      names.push(se.name);
      rate = Math.max(rate, se.rate || 6);
      theme = se.theme || theme;
    });
    if (!queues.length) { toast('这一天的课程暂时不可用'); return; }
    startSession({
      title: dayObj.label + ' · 一天 ' + queues.length + ' 练连练',
      queue: coach() ? coach().mergeQueue(queues) : queues.flat(),
      rate: rate, theme: theme, meta: { kind: 'combo', id: 'day-' + dayObj.day }
    });
  }
  function comboPickHTML() {
    const c = state.combo;
    const groups = [
      { k: 'none', name: '无器材课程' }, { k: 'dumbbell', name: '哑铃课程' }, { k: 'band', name: '拉力绳课程' }
    ];
    return groups.map(function (g) {
      const list = PLANS.filter(function (p) { return comboGroupOf(p) === g.k; });
      if (!list.length) return '';
      const chips = list.map(function (p) {
        const on = c.picks.indexOf(p.id) > -1;
        return '<button type="button" class="pick-chip' + (on ? ' on' : '') + '" data-action="combo-pick" data-id="' + p.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          (on ? icon('check') : icon('add-square')) + '<span>' + esc(p.name) + '</span></button>';
      }).join('');
      return '<div class="pick-group"><div class="pick-group-name">' + g.name + '<span>' + list.length + ' 套</span></div><div class="pick-grid">' + chips + '</div></div>';
    }).join('');
  }
  function comboWeekHTML() {
    const wk = comboWeek();
    const grid = wk.map(function (d, di) {
      const total = d.sessions.reduce(function (a, s) { return a + (s.minutes || 0); }, 0);
      const rows = d.sessions.map(function (s, si) {
        const lvl = coach() ? coach().levelMeta(s.level).name : '';
        return '<div class="cw-sess"><span class="cw-slot">' + esc(s.slot) + '</span>' +
          '<div class="cw-sess-main"><b>' + esc(s.name) + '</b><span>' + lvl + ' · ' + s.minutes + ' 分钟 · ' + s.sets + ' 个动作 · ' + (s.kind === 'ai' ? 'AI 编排' : '自选课程') + '</span></div>' +
          '<button type="button" class="btn btn-ghost btn-xs" data-action="combo-start" data-day="' + di + '" data-slot="' + si + '">' + icon('play') + '开始</button></div>';
      }).join('');
      return '<div class="cw-day"><div class="cw-day-head"><b>' + esc(d.label) + '</b><span>' + d.sessions.length + ' 练 · 约 ' + total + ' 分钟</span></div>' +
        '<div class="cw-sess-list">' + rows + '</div>' +
        (d.sessions.length > 1 ? '<button type="button" class="btn btn-primary btn-xs cw-all" data-action="combo-day-all" data-day="' + di + '">' + icon('bolt') + '一天连练</button>' : '') +
        '</div>';
    }).join('');
    return '<div class="cw-grid">' + grid + '</div>';
  }
  function comboPackHTML() {
    const c = state.combo;
    const presets = COMBO_PRESETS.map(function (p) {
      const on = c.preset === p.key;
      return '<button type="button" class="combo-preset' + (on ? ' on' : '') + '" data-action="combo-preset" data-val="' + p.key + '"><b>' + p.name + '</b><span>' + p.desc + '</span></button>';
    }).join('');
    const perDay = [1, 2, 3, 4].map(function (n) {
      return '<button type="button" class="chip' + (c.perDay === n ? ' active' : '') + '" data-action="combo-set" data-key="perDay" data-val="' + n + '">一天 ' + n + ' 练</button>';
    }).join('');
    const days = [1, 2, 3, 4, 5, 6, 7].map(function (n) {
      return '<button type="button" class="chip' + (c.daysPerWeek === n ? ' active' : '') + '" data-action="combo-set" data-key="daysPerWeek" data-val="' + n + '">每周 ' + n + ' 天</button>';
    }).join('');
    const lv = coach() ? coach().LEVELS.map(function (l) {
      return '<button type="button" class="chip' + (c.level === l.k ? ' active' : '') + '" data-action="combo-set" data-key="level" data-val="' + l.k + '">' + l.name + ' · ' + l.tag + '</button>';
    }).join('') : '';
    return '<div class="combo-panel">' +
      '<div class="combo-sec"><div class="combo-sec-head"><b>① 选配套餐（也可以完全自定义）</b><span>点一下自动填好天数与档位</span></div><div class="combo-presets">' + presets + '</div></div>' +
      '<div class="combo-sec"><div class="combo-sec-head"><b>② 调整一天几练 / 每周几天 / 难度档位</b><span>' + c.perDay + ' 练 × ' + c.daysPerWeek + ' 天 = 每周 ' + (c.perDay * c.daysPerWeek) + ' 练</span></div>' +
      '<div class="combo-row"><span class="combo-label">一天几练</span><div class="chips">' + perDay + '</div></div>' +
      '<div class="combo-row"><span class="combo-label">每周几天</span><div class="chips">' + days + '</div></div>' +
      '<div class="combo-row"><span class="combo-label">难度档位</span><div class="chips">' + lv + '</div></div></div>' +
      '<div class="combo-sec"><div class="combo-sec-head"><b>③ 自助选择几样要练的内容</b><span>已选 ' + c.picks.length + ' 样 · 课程与 AI 陪练方案可混搭</span></div>' +
      comboPickHTML() +
      (c.picks.some(function (id) { return /^ai-/.test(id); }) ? '<p class="combo-tip">已加入 ' + c.picks.filter(function (id) { return /^ai-/.test(id); }).length + ' 套 AI 陪练方案，会自动排进下方周计划。</p>' : '') +
      '</div>' +
      '<div class="combo-sec"><div class="combo-sec-head"><b>④ 你的训练周安排</b><span>按「每周 ' + c.daysPerWeek + ' 天 · 一天 ' + c.perDay + ' 练」自动排好，点开始即可跟练</span></div>' +
      comboWeekHTML() + '</div></div>';
  }
  function comboAiHTML() {
    const c = state.combo;
    if (!coach()) return '<div class="empty">AI 陪练引擎未加载</div>';
    const se = coach().makeSession({
      level: c.level, equip: c.equip, part: c.part, goal: c.goal,
      minutes: c.minutes, seed: c.aiSeed, exList: EXERCISES
    });
    if (!se) return '<div class="empty">当前筛选下没有可用动作，请换一种器械</div>';
    const lvBtns = coach().LEVELS.map(function (l) {
      return '<button type="button" class="ai-lvl' + (c.level === l.k ? ' on' : '') + '" data-action="combo-set" data-key="level" data-val="' + l.k + '">' +
        '<b>' + l.name + '</b><span>' + l.tag + '</span><i>' + l.desc + '</i></button>';
    }).join('');
    const chip = function (key, val, list) {
      return list.map(function (o) {
        return '<button type="button" class="chip' + (c[key] === o.k ? ' active' : '') + '" data-action="combo-set" data-key="' + key + '" data-val="' + o.k + '">' + o.name + '</button>';
      }).join('');
    };
    const phaseName = { warm: '热身激活', main: '主训练', fin: '强度收尾', cool: '拉伸恢复' };
    let rows = '', lastPhase = '';
    se.actions.forEach(function (a, i) {
      if (a.phase !== lastPhase) { rows += '<div class="ai-phase">' + phaseName[a.phase] + '</div>'; lastPhase = a.phase; }
      rows += '<div class="ai-act"><span class="ai-act-i">' + pad2(i + 1) + '</span><div class="ai-act-main"><b>' + esc(a.name) + '</b>' +
        '<span>' + esc(a.reason) + '</span></div><button type="button" class="icon-btn" data-action="ex-open" data-id="' + a.id + '" aria-label="查看动作教学">' + icon('arrow-right') + '</button></div>';
    });
    const ex = exMap[se.actions[0] && se.actions[0].id];
    const inPicks = c.picks.indexOf(se.id) > -1;
    return '<div class="combo-panel">' +
      '<div class="combo-sec"><div class="combo-sec-head"><b>① 自选难度档位（初 / 中 / 高）</b><span>档位决定动作难度、练 / 歇节奏与组数</span></div><div class="ai-lvls">' + lvBtns + '</div></div>' +
      '<div class="combo-sec"><div class="combo-sec-head"><b>② 告诉 AI 陪练你想怎么练</b><span>完全离线组织，随时换一批</span></div>' +
      '<div class="combo-row"><span class="combo-label">器械</span><div class="chips">' + chip('equip', c.equip, coach().EQUIPS) + '</div></div>' +
      '<div class="combo-row"><span class="combo-label">主练部位</span><div class="chips">' + chip('part', c.part, coach().PARTS) + '</div></div>' +
      '<div class="combo-row"><span class="combo-label">训练目标</span><div class="chips">' + chip('goal', c.goal, coach().GOALS) + '</div></div>' +
      '<div class="combo-row"><span class="combo-label">目标时长</span><div class="chips">' + [10, 15, 20, 30].map(function (m) {
        return '<button type="button" class="chip' + (c.minutes === m ? ' active' : '') + '" data-action="combo-set" data-key="minutes" data-val="' + m + '">' + m + ' 分钟</button>';
      }).join('') + '</div></div>' +
      '<div class="combo-ai-actions">' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="ai-shuffle">' + icon('swap') + '换一批动作</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="combo-pick" data-id="' + se.id + '">' + (inPicks ? icon('check') + '已加入套餐' : icon('add-square') + '加入我的套餐') + '</button>' +
      '</div></div>' +
      '<div class="combo-sec"><div class="combo-sec-head"><b>③ AI 组织好的这一练</b><span>' + se.sets + ' 个动作 · 约 ' + se.minutes + ' 分钟 · 约 ' + se.kcal + ' 千卡</span></div>' +
      '<div class="ai-summary"><b>' + esc(se.name) + '</b><p>' + esc(se.reason) + '</p><p class="ai-sum-tip">' + esc(coach().explain(se)) + '</p></div>' +
      (ex ? '<div class="ai-demo">' + demoCardHTML(ex.id, 'ai') + '</div>' : '') +
      '<div class="ai-act-list">' + rows + '</div>' +
      '<div class="combo-start-row"><button type="button" class="btn btn-primary" data-action="ai-start">' + icon('play') + '立即跟练这套</button></div>' +
      '</div></div>';
  }
  function viewCombo() {
    const c = state.combo;
    const tabs = '<div class="combo-tabs">' +
      '<button type="button" class="combo-tab' + (state.comboTab === 'pack' ? ' on' : '') + '" data-action="combo-tab" data-val="pack">' + icon('calendar') + '套餐选择 · 一天几练</button>' +
      '<button type="button" class="combo-tab' + (state.comboTab === 'ai' ? ' on' : '') + '" data-action="combo-tab" data-val="ai">' + icon('sparkle') + 'AI 陪练 · 初 / 中 / 高档</button>' +
      '</div>';
    return topbar({
      eyebrow: '套餐与 AI 陪练',
      title: '自选几样、定好一天几练，AI 帮你把动作排好',
      sub: '支持初 / 中 / 高档自选，哑铃课程与动作已扩充；所有编排本机完成，离线也能用',
      right: '<span class="pill hide-sm accent">' + icon('sparkle') + EXERCISES.length + ' 个动作 · ' + PLANS.length + ' 套课程</span>'
    }) + tabs + (state.comboTab === 'ai' ? comboAiHTML() : comboPackHTML()) + footNote();
  }

  /* ================= 体感跟练（v4.0）：人物做动作，屏幕里的角色跟着做 =================
     js/motion.js（window.FitMotion）负责姿态判定、角色镜像渲染与摄像头/传感器采集；
     这里负责入口、方式切换、HUD（得分/剩余/次数/连击）、结算与最佳成绩存档。 */
  const MOTION = { session: null, game: '', result: null };
  const MOTION_FILTERS = [
    { key: 'all', name: '全部 14' }, { key: 'normal', name: '常规 10' },
    { key: 'light', name: '轻健身 4' }, { key: 'prox', name: '靠近感应' }
  ];
  const MOTION_MODES = [
    { key: 'camera', name: '摄像头骨骼', desc: 'AI 识别 17 个骨骼点，角色实时镜像你的动作' },
    { key: 'sensor', name: '手机体感', desc: '摇动手机计数，不需要摄像头' },
    { key: 'proximity', name: '靠近感应', desc: '手机放身前地面，靠近再拉开自动计 1 次，运动中不用点屏' },
    { key: 'demo', name: '角色示范', desc: '角色自动示范标准动作，适合先看一遍' }
  ];
  function motionGames() { return (window.FitMotion && window.FitMotion.GAMES) ? window.FitMotion.GAMES : []; }
  function motionGame(id) { return motionGames().filter(function (g) { return g.id === id; })[0] || null; }
  function motionModeMeta(k) { return MOTION_MODES.filter(function (m) { return m.key === k; })[0] || MOTION_MODES[0]; }
  function motionCaps() {
    try {
      if (window.FitMotion) return window.FitMotion.capabilities();
    } catch (err) { /* 忽略 */ }
    return { secure: false, camera: false, motion: false, modelReady: false };
  }
  function motionRuleLabel(rule) {
    return rule === 'squat' ? '下蹲站起算 1 次' : rule === 'jack' ? '打开再并拢算 1 次' :
      rule === 'jab' ? '左右各出拳 1 次' : rule === 'highknee' ? '左右各抬膝 1 次' :
      rule === 'lateral' ? '平举再放下算 1 次' : rule === 'pushup' ? '屈肘下放再推直算 1 次' :
      rule === 'freeze' ? '按箭头摆造型，定住不晃算 1 次' :
      rule === 'reach' ? '举手过顶再放下算 1 次' : rule === 'balance' ? '单脚站稳 1.6 秒算 1 次' :
      rule === 'swing' ? '一前一后交替摆臂各算 1 次' : rule === 'sway' ? '踩中一拍算 1 次' :
      '完成一次算 1 次';
  }
  function motionIdleCue() {
    const m = state.motionMode || 'camera';
    return m === 'camera' ? '点击「开始体感训练」，允许摄像头后让全身进入画面' :
      m === 'sensor' ? '点击开始后摇动手机，每摇一下计一次' :
      m === 'proximity' ? '把手机屏幕朝上放身前地面：远离 → 靠近 → 远离，自动算 1 次，不用点屏幕' :
      '角色会自动示范标准动作，可先看一遍再切到摄像头模式跟练';
  }
  function motionStatusText(mode) {
    const m = mode || state.motionMode || 'camera';
    if (m === 'camera') {
      const caps = motionCaps();
      if (!caps.camera || !caps.secure) return '当前环境不支持摄像头（需要 HTTPS 或在浏览器中打开），可改用「靠近感应 / 手机体感 / 角色示范」';
      return '使用前置摄像头识别 17 个骨骼点，动作实时映射到角色；画面只在手机本地处理，不上传';
    }
    return m === 'sensor' ? '使用手机加速度传感器识别摇动，不需要摄像头' :
      m === 'proximity' ? '只读画面亮度 / 光线变化判断远近，不保存不上传画面；适合俯卧撑与蹲起' :
      '离线可用，角色自动演示标准动作；可切到摄像头模式跟着练';
  }
  function fmtLeft(sec) {
    const n = Math.max(0, Math.ceil(sec || 0));
    return Math.floor(n / 60) + ':' + ('0' + (n % 60)).slice(-2);
  }

  function motionResultHTML() {
    const r = MOTION.result;
    if (!r) return '';
    const how = r.mode === 'camera' ? '摄像头骨骼识别：动作实时映射到角色，按标准幅度计数。' :
      r.mode === 'sensor' ? '手机体感：摇动计数，适合没有摄像头时的轻量跟练。' :
      r.mode === 'proximity' ? '靠近感应：身体远离 → 靠近 → 远离手机自动计 1 次，全程无需点屏，适合俯卧撑与蹲起。' :
      '角色示范：角色自动演示标准动作，可切到摄像头模式跟练。';
    return '<div class="mr-card">' +
      '<div class="mr-head"><span class="mr-tag">' + (r.demo ? '角色示范 · 模拟' : '训练完成') + '</span><b>' + esc(r.name) + '</b>' +
      (r.isBest ? '<em class="mr-best">新纪录！</em>' : '<span class="mr-prev">最佳 ' + r.best + ' 次</span>') + '</div>' +
      '<div class="mr-stats">' +
      '<div><span>完成次数</span><b>' + r.count + '</b></div>' +
      '<div><span>得分</span><b>' + r.score + '</b></div>' +
      '<div><span>最高连击</span><b>' + r.bestCombo + ' · ×' + r.mult + '</b></div>' +
      '<div><span>消耗</span><b>' + r.kcal + ' 千卡</b></div>' +
      (typeof r.formScore === 'number' ? '<div><span>姿势标准分</span><b>' + r.formScore + '</b></div>' : '') +
      '</div>' +
      '<p class="mr-hint">' + esc(how) + (r.formNote ? ' ' + esc(r.formNote) : '') + '</p>' +
      '<div class="mr-actions">' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="motion-start" data-id="' + r.game + '">' + icon('rotate') + '再来一次</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="motion-close">' + icon('x') + '收起</button>' +
      '</div></div>';
  }

  /* ================= 人物动态讲解方案（v4.20.0 · js/presenter.js → FitPresenter） ================= */
  function presenterCardHTML() {
    return '<div class="card pr-card"><div class="pr-hl"><span class="pr-hl-ico">' + icon('sparkle') + '</span>' +
      '<div><b>人物动态讲解方案</b><p>5 套可交互演示：镜面小骨教练 / 剪影节拍带练 / 双影对比纠错 / 分镜运镜教学 / 口令驱动教练带练。看动作节奏、姿态变化、镜头衔接与计次反馈，覆盖体感反馈与教练跟练。</p></div></div>' +
      '<button class="btn btn-primary btn-sm" data-action="nav" data-view="presenter">' + icon('play') + '打开动态讲解方案</button></div>';
  }
  function viewPresenter() {
    return topbar({
      eyebrow: '动态讲解 · 五套方案',
      title: '看角色怎么动，就懂动作怎么做',
      sub: '五套方案分别对应体感反馈与教练跟练：真实关键帧动画、镜头衔接、逐字讲解与计次反馈。每套的分镜表（时长 / 姿态 / 口令 / 镜头 / 转场）就在舞台右侧',
      right: '<span class="pill accent">' + icon('sparkle') + '5 套方案</span>'
    }) + '<div class="presenter-root" id="presenter-root"></div>' +
      '<div class="pr-foot-note">' + icon('shield') + '角色由姿态参数 + 正向运动学生成，插值在角度空间进行、骨骼等长；镜头切换遵守 30° 原则与端点帧衔接，不做 2D 拉伸。</div>';
  }
  function mountPresenter(v) {
    var root = v.querySelector('#presenter-root');
    if (!root || !window.FitPresenter) return;
    window.FitPresenter.mount(root, presenterScheme);
    var cur = window.FitPresenter.state();
    if (cur) presenterScheme = cur.scheme;
  }

  /* ============ v4.21.0 体感页精简：5 套动态讲解方案直达 + 角色方案切换 + 项目筛选 ============ */
  function figureSwitchHTML() {
    return '<div class="fig-switch"><span>角色方案</span>' +
      '<button type="button" class="' + (state.figureStyle === 'guide' ? 'on' : '') + '" data-action="figure-style" data-val="guide">讲解骨架 · 当前</button>' +
      '<button type="button" class="' + (state.figureStyle === 'classic' ? 'on' : '') + '" data-action="figure-style" data-val="classic">Q 版骷髅 · 备用</button></div>';
  }
  function presenterChipsHTML() {
    var list = (window.FitPresenter && window.FitPresenter.SCHEMES) ? window.FitPresenter.SCHEMES : [];
    return '<section class="mo-presenter"><div class="mop-head"><b>' + icon('sparkle') + '动态讲解 · 5 套方案</b>' +
      '<span>已用新方案展现动态讲解与体感游戏：点一套直接看动作节奏、镜头衔接与口令配合</span></div>' +
      '<div class="mop-chips">' + list.map(function (x) {
        return '<button type="button" class="mop-chip" data-action="presenter-go" data-id="' + x.id + '"><em>' + x.key + '</em>' + esc(x.name) + '</button>';
      }).join('') + '</div>' +
      '<div class="mop-foot">' + figureSwitchHTML() +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="nav" data-view="presenter">全部方案详情 →</button></div>' +
      '<p class="mop-note">原 Q 版骷髅已移入「备用方案」，随时可切回；当前角色采用动态讲解方案同款等长骨架。</p></section>';
  }
  function motionFilterHTML() {
    return '<div class="motion-filter"><span class="mf-label">快速找</span>' +
      MOTION_FILTERS.map(function (f) {
        return '<button type="button" class="mf-chip' + (state.motionFilter === f.key ? ' on' : '') + '" data-action="motion-filter" data-val="' + f.key + '">' + esc(f.name) + '</button>';
      }).join('') +
      '<button type="button" class="mf-more' + (state.motionCompact ? '' : ' on') + '" data-action="motion-compact">' + (state.motionCompact ? '展开卡片详情' : '收起卡片详情') + '</button></div>';
  }

  function viewMotion() {
    const games = motionGames();
    const mode = state.motionMode || 'camera';
    const best = state.motionBest || {};
    const caps = motionCaps();
    const modeBtns = MOTION_MODES.map(function (m) {
      return '<button type="button" class="motion-mode' + (mode === m.key ? ' on' : '') + '" data-action="motion-mode" data-val="' + m.key + '" title="' + esc(m.desc) + '">' + esc(m.name) + '</button>';
    }).join('');
    const cards = games.map(function (g) {
      const b = best[g.id] || 0;
      const active = (MOTION.game === g.id);
      return '<article class="motion-card' + (active ? ' on' : '') + (g.light ? ' is-light' : '') + '" data-motion="' + g.id + '" data-prox="' + (g.prox ? '1' : '0') + '" data-filter="' + (g.light ? 'light' : 'normal') + '">' +
        '<div class="mc-head"><span class="mc-glyph">' + icon(g.icon || 'motion') + '</span>' +
        '<div class="mc-title"><b>' + esc(g.name) + (g.light ? '<em class="mc-light">轻健身</em>' : '') + '</b><span>' + g.sec + ' 秒 · ' + esc(g.target) + '</span></div>' +
        (b ? '<span class="mc-best">最佳 ' + b + ' 次</span>' : '<span class="mc-best dim">未挑战</span>') + '</div>' +
        '<p class="mc-desc">' + esc(g.desc) + '</p>' +
        '<ul class="mc-tips">' + g.tips.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
        '<div class="mc-foot"><span class="mc-rule">' + esc(motionRuleLabel(g.rule)) + (g.prox ? ' · 支持靠近感应' : '') + '</span>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="motion-start" data-id="' + g.id + '">' + icon('play') + '开始</button></div>' +
        '</article>';
    }).join('');
    const camWarn = mode === 'camera' && (!caps.camera || !caps.secure)
      ? '<div class="motion-warn">' + icon('alert') + '<span>当前环境不支持摄像头（需要 HTTPS 或在浏览器中打开）。可先用「靠近感应 / 手机体感 / 角色示范」体验。</span></div>'
      : '';
    const proxHint = mode === 'proximity'
      ? '<div class="motion-prox-guide">' + icon('motion') + '<div><b>放好手机就能练，全程不用点屏</b><p>把手机屏幕朝上放在身前地面或垫子上（背向摄像头朝上）；做俯卧撑下放 / 蹲下时身体靠近手机，推起 / 站起时远离，<b>远 → 近 → 远 = 自动计 1 次</b>。在亮处最准，前两次会自动学习你的远近范围。</p></div></div>'
      : '';
    return topbar({
      eyebrow: '体感健身 · 动作镜像',
      title: '你做动作，屏幕里的角色跟着做',
      sub: '摄像头实时识别骨骼点，把动作映射到屏幕角色：自动计数、判定幅度、连击加分；也支持靠近感应（不用点屏）、手机体感与角色示范，画面只在本地处理',
      right: '<span class="pill hide-sm accent">' + icon('motion') + games.length + ' 个体感项目</span>'
    }) + presenterChipsHTML() +
      '<div class="motion-root" id="motion-root" data-mode="' + mode + '" data-figure="' + state.figureStyle + '" data-filter="' + state.motionFilter + '" data-compact="' + (state.motionCompact ? '1' : '0') + '">' +
      '<div class="motion-stage-card">' +
      '<div class="motion-toolbar"><div class="motion-modes"><span class="mt-label">体感方式</span>' + modeBtns + '</div>' +
      '<button type="button" class="btn btn-ghost btn-sm pr-entry" data-action="nav" data-view="presenter">' + icon('sparkle') + '动态讲解方案 · 5 套</button>' +
      '<div class="motion-priv">' + icon('shield') + '<span>画面只在本地处理，不上传</span></div></div>' +
      camWarn + proxHint +
      '<div class="motion-stage">' +
      '<canvas id="motion-stage" aria-label="体感角色舞台"></canvas>' +
      '<div class="motion-pip" id="motion-pip-wrap">' +
      '<video id="motion-video" class="motion-video" playsinline muted autoplay aria-hidden="true"></video>' +
      '<canvas id="motion-pip" class="motion-pip-skel" aria-hidden="true"></canvas>' +
      '<span class="motion-frame-tag" id="mo-frame">' + icon('motion') + '<b>站到镜头前</b></span>' +
      '</div>' +
      '<div class="motion-badge" id="mo-badge">' + esc(motionModeMeta(mode).name) + '</div>' +
      '<div class="motion-prox-meter" id="mo-prox" style="display:none"><span>远</span><div class="mpm-bar"><i id="mo-prox-fill"></i></div><span>近</span><em id="mo-prox-txt">待校准</em></div>' +
      '<div class="motion-hud">' +
      '<div class="mh-item"><span>得分</span><b id="mo-score">0</b></div>' +
      '<div class="mh-item"><span>剩余</span><b id="mo-time">--</b></div>' +
      '<div class="mh-item"><span>次数</span><b id="mo-reps">0</b></div>' +
      '<div class="mh-item"><span>连击</span><b id="mo-combo">×1</b></div>' +
      '</div>' +
      '<div class="motion-cue" id="mo-cue">' + esc(motionIdleCue()) + '</div>' +
      '</div>' +
      '<div class="motion-actions">' +
      '<button type="button" class="btn btn-primary" data-action="motion-start" data-id="' + (MOTION.game || (games[0] && games[0].id) || 'squat') + '">' + icon('play') + '开始体感训练</button>' +
      '<button type="button" class="btn btn-ghost" data-action="motion-stop">' + icon('stop') + '结束</button>' +
      (mode === 'proximity' ? '<button type="button" class="btn btn-ghost" data-action="motion-calib">' + icon('rotate') + '重新校准远近</button>' : '') +
      '<span class="motion-status" id="mo-status">' + esc(motionStatusText(mode)) + '</span>' +
      '</div>' +
      '<div class="motion-result" id="mo-result">' + motionResultHTML() + '</div>' +
      '</div>' +
      lightSectionHTML() +
      '<div class="motion-sec-head"><div><h2><span class="dot"></span>体感项目</h2><div class="sec-sub">选一个开始：你做动作，角色同步镜像；带「轻健身」标签的 4 款（伸展 / 平衡 / 摆臂 / 节拍）节奏更慢，久坐间隙随时练；俯卧撑与深蹲还支持靠近自动计次</div></div></div>' +
      motionFilterHTML() +
      '<div class="motion-grid">' + cards + '</div>' +
      '<div class="motion-sec-head"><div><h2><span class="dot"></span>排行榜</h2><div class="sec-sub">姿势标准分看动作质量，连续训练分看坚持：每次训练都会更新你的名次</div></div></div>' +
      '<div id="rank-wrap">' + rankCardHTML() + '</div>' +
      '<div class="card motion-note">' + icon('info') + '<div><b>怎么玩得准</b>' +
      '<button type="button" class="mn-toggle" data-action="motion-note-toggle">展开玩法说明</button><p>摄像头骨骼模式会自动请求 720P 高清镜头，小窗里叠加骨架描点确认「识别到了你」：右上角构图教练实时提示离远 / 离近、往哪边站、光线够不够，俯卧撑会自动切换横向构图与斜地面。判定按人体比例来：角度做了画幅矫正、幅度以肩宽为基准——深蹲到大腿接近水平、俯卧撑屈肘到底且身体成直线、开合跳手臂伸直过头、出拳打直且另一只手护在下巴、高抬腿抬到髋部且另一条腿支撑、侧平举与肩同高，都会拿「完美」；连续完成 3 / 6 / 12 次提升到 ×1.5 / ×2 / ×3 连击倍率。<b>靠近感应</b>是专为俯卧撑、蹲起设计的免点屏玩法：手机屏幕朝上放身前地面，只读取画面亮度 / 光线变化判断远近，远 → 近 → 远自动算 1 次，运动中不用碰手机；也支持「重新校准远近」和手机体感、角色示范离线使用。所有画面只在本地处理，摄像头骨骼模式首次需要联网加载约 3–5 MB 识别模型（之后走缓存）。</p></div></div>' +
      footNote();
  }

  function mountMotion() {
    const canvas = document.getElementById('motion-stage');
    if (!canvas || !window.FitMotion) return;
    if (window.FitMotion.setFigureStyle) window.FitMotion.setFigureStyle(state.figureStyle);
    if (MOTION.session) return;
    const gid = MOTION.game || (motionGames()[0] && motionGames()[0].id) || 'squat';
    window.FitMotion.preview(canvas, gid);
    setMotionText('mo-cue', motionIdleCue());
    loadRank(false);
  }
  function setMotionText(id, txt) {
    const el = document.getElementById(id);
    if (el && el.textContent !== String(txt)) el.textContent = String(txt);
  }
  function startMotion(gameId) {
    const g = motionGame(gameId);
    if (!g || !window.FitMotion) { toast('体感引擎尚未就绪，请刷新后再试'); return; }
    stopMotion(true);
    const mode = state.motionMode || 'camera';
    MOTION.game = gameId; MOTION.result = null;
    const mainStart = document.querySelector('.motion-actions [data-action="motion-start"]');
    if (mainStart) mainStart.dataset.id = gameId;   /* 主按钮记住最近选择的项目 */
    const resEl = document.getElementById('mo-result'); if (resEl) resEl.innerHTML = '';
    const canvas = document.getElementById('motion-stage');
    const video = document.getElementById('motion-video');
    const pip = document.getElementById('motion-pip');
    const root = document.getElementById('motion-root');
    if (root) root.classList.add('is-running');
    setMotionText('mo-score', '0'); setMotionText('mo-reps', '0'); setMotionText('mo-combo', '×1'); setMotionText('mo-time', '--');
    setMotionText('mo-badge', motionModeMeta(mode).name + ' · ' + g.name);
    setMotionText('mo-cue', mode === 'camera' ? '正在准备摄像头…' : mode === 'proximity' ? '正在开启近距感应…' : '准备开始…');
    setMotionFrame(mode === 'camera' ? { status: 'none', ok: false, text: '站到镜头前，让全身进入画面' } : null);
    const pm = document.getElementById('mo-prox');
    if (pm) pm.style.display = mode === 'proximity' ? '' : 'none';
    MOTION.session = window.FitMotion.createGame({
      game: gameId, mode: mode, canvas: canvas, video: video, pip: pip, weight: (state.user && state.user.weight) || 60,
      onUpdate: motionHud, onFinish: motionFinished, onError: motionFailed,
      onStatus: function (msg) { setMotionText('mo-status', msg); }
    });
    MOTION.session.start();
    const card = document.querySelector('.motion-stage-card');
    if (card && card.scrollIntoView) { try { card.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { /* 旧浏览器忽略 */ } }
  }
  /** 摄像头小窗下方的构图教练标签：ok 绿色 / warn 琥珀色 */
  function setMotionFrame(f) {
    const el = document.getElementById('mo-frame');
    if (!el) return;
    if (!f) { el.style.display = 'none'; return; }
    el.style.display = '';
    const b = el.querySelector('b');
    const cls = 'motion-frame-tag ' + (f.ok ? 'ok' : 'warn');
    if (el.className !== cls) el.className = cls;
    if (b && b.textContent !== f.text) b.textContent = f.text;
  }
  function motionHud(d) {
    setMotionText('mo-score', d.score);
    setMotionText('mo-reps', d.count);
    setMotionText('mo-combo', '×' + (d.mult > 1 ? d.mult : 1));
    setMotionText('mo-time', d.phase === 'countdown' ? Math.max(1, Math.ceil(d.cd)) : d.phase === 'play' ? fmtLeft(d.left) : '--');
    const g = motionGame(d.game);
    const idle = d.phase === 'countdown' ? '准备开始，让全身进入画面' : d.phase === 'play' ? (g && g.tips && g.tips[0]) || '' : '';
    const fr = d.frame || null;
    setMotionFrame(fr);
    const frameTip = (fr && !fr.ok && fr.status !== 'none') ? fr.text : '';
    setMotionText('mo-cue', d.lost ? '没看到你：请站到镜头前，让全身入镜' : (d.cue || frameTip || idle));
    const badge = document.getElementById('mo-badge');
    if (badge) { const t = motionModeMeta(d.mode).name + ' · ' + d.gameName; if (badge.textContent !== t) badge.textContent = t; }
    const root = document.getElementById('motion-root');
    if (root) root.classList.toggle('is-live', d.live || d.mode !== 'camera');
    if (d.mode === 'camera') {
      if (d.phase === 'play') setMotionText('mo-status', d.live ? '已识别到你的动作：角色正在实时镜像' : '正在识别你的动作…');
      else if (d.phase === 'countdown') setMotionText('mo-status', '摄像头已开启，请站到画面中间');
    }
    if (d.prox) {
      const pm = document.getElementById('mo-prox');
      if (pm) {
        pm.style.display = '';
        const fill = document.getElementById('mo-prox-fill');
        if (fill) fill.style.width = (d.prox.level || 0) + '%';
        setMotionText('mo-prox-txt', d.prox.ready ? (d.prox.phase === 'near' ? '已靠近 · 拉开计 1 次' : '远离中 · 靠近触发') : '学习远近中 ' + (d.prox.level || 0) + '%');
      }
    }
  }
  function motionFinished(r) {
    MOTION.session = null;
    const best = state.motionBest || (state.motionBest = {});
    const prev = best[r.game] || 0;
    const isBest = !r.demo && r.count > prev;
    if (isBest) { best[r.game] = r.count; saveState(); }
    /* v4.1：体感成绩计入训练记录（连续训练分 / 连续打卡天数），并计算本场姿势标准分（至少 5 次动作才计分） */
    let formNote = '';
    if (!r.demo && r.count >= 1) {
      const rec = { id: 'm' + Date.now(), name: r.name + ' · 体感', date: Date.now(), minutes: Math.max(1, Math.round(r.duration / 60)), kcal: Math.max(1, Math.round(r.kcal)), workSec: Math.round(r.duration), elapsedSec: Math.round(r.duration) };
      state.records.push(rec);
      cloudPushRecord(rec);
    }
    if (!r.demo && r.count >= 5) {
      const fScore = Math.max(0, Math.min(100, Math.round((r.perfect * 100 + (r.count - r.perfect) * 68) / r.count)));
      const prevF = state.motionForm && state.motionForm.score ? state.motionForm.score : 0;
      if (fScore > prevF) state.motionForm = { score: fScore, game: r.game, gameName: r.name, count: r.count, perfect: r.perfect, at: Date.now() };
      r.formScore = fScore; r.formBest = Math.max(prevF, fScore);
      formNote = fScore > prevF ? '姿势标准分 ' + fScore + '，刷新了你的最佳！' : '本场姿势标准分 ' + fScore + '（最佳 ' + prevF + '）。';
    } else if (!r.demo) {
      formNote = '单场完成 5 次以上动作后会计入姿势标准分与排行榜。';
    }
    saveState();
    if (!r.demo) cloudPushLeaderboard();
    MOTION.result = Object.assign({}, r, { best: Math.max(prev, r.count), isBest: isBest, formNote: formNote });
    const root = document.getElementById('motion-root'); if (root) root.classList.remove('is-running');
    const el = document.getElementById('mo-result'); if (el) el.innerHTML = motionResultHTML();
    setMotionText('mo-cue', r.demo ? '角色示范完成：可以切到摄像头骨骼模式跟着练' : '训练完成！看看这次的成绩');
    const canvas = document.getElementById('motion-stage');
    if (canvas && window.FitMotion) window.FitMotion.preview(canvas, r.game);
    /* 刷新卡片上的最佳成绩（不整体重绘，避免闪动） */
    const card = document.querySelector('.motion-card[data-motion="' + r.game + '"] .mc-best');
    if (card && MOTION.result.best > 0) { card.textContent = '最佳 ' + MOTION.result.best + ' 次'; card.classList.remove('dim'); }
    if (!r.demo) refreshRankUI();
    toast(r.demo ? '角色示范完成 · 模拟 ' + r.count + ' 次' : '完成 ' + r.name + '：' + r.count + ' 次 · ' + r.score + ' 分' + (isBest ? ' · 新纪录！' : ''));
  }
  function motionFailed(msg) {
    MOTION.session = null;
    const root = document.getElementById('motion-root'); if (root) root.classList.remove('is-running');
    setMotionText('mo-status', msg); setMotionText('mo-cue', msg);
    toast(msg);
    setMotionFrame(null);
    const canvas = document.getElementById('motion-stage');
    if (canvas && window.FitMotion) window.FitMotion.preview(canvas, MOTION.game || (motionGames()[0] && motionGames()[0].id) || 'squat');
  }
  function stopMotion(quiet) {
    if (MOTION.session) { try { MOTION.session.stop(); } catch (err) { /* 忽略 */ } MOTION.session = null; }
    const root = document.getElementById('motion-root'); if (root) root.classList.remove('is-running');
    setMotionFrame(null);
    const pm0 = document.getElementById('mo-prox'); if (pm0 && (state.motionMode || 'camera') !== 'proximity') pm0.style.display = 'none';
    if (!quiet) {
      const canvas = document.getElementById('motion-stage');
      if (canvas && window.FitMotion) window.FitMotion.preview(canvas, MOTION.game || (motionGames()[0] && motionGames()[0].id) || 'squat');
      setMotionText('mo-cue', motionIdleCue());
      setMotionText('mo-status', motionStatusText(state.motionMode || 'camera'));
      toast('已结束体感训练');
    }
  }

  /* ================= 排行榜（v4.1）：姿势标准分榜 / 连续训练分榜 =================
     数据来源：本机成绩（我）+ 内置示范榜样（参考线）+ 云端全站榜（FitCloud.pullLeaderboard，登录后可上传自己的成绩）。
     · 姿势标准分：单场体感训练（至少 5 次动作）按动作质量折算：完美动作 100 分、普通动作 68 分，取历史最佳。
     · 连续训练分：连续训练天数 × 100 + 本周训练次数 × 20 + min(累计训练次数, 200) × 5（体感与跟练课程都计入）。 */
  const RANK = { tab: 'form', cloud: [], status: 'idle', err: '', loadedAt: 0, loading: null };
  const RANK_BENCH = [
    { name: '示范 · 阿绿教练', form: 96, game: 'burpee', gameName: '波比跳挑战', count: 18, perfect: 16, streak: 1640, days: 12, week: 5, total: 68 },
    { name: '示范 · 晨练的阿柚', form: 88, game: 'squat', gameName: '深蹲挑战', count: 22, perfect: 16, streak: 2260, days: 21, week: 4, total: 96 },
    { name: '示范 · 瑜伽小满', form: 80, game: 'sidebend', gameName: '侧腰拉伸', count: 16, perfect: 8, streak: 1580, days: 15, week: 3, total: 52 },
    { name: '示范 · 燃脂阿燃', form: 92, game: 'jack', gameName: '开合跳燃脂', count: 30, perfect: 24, streak: 1110, days: 9, week: 6, total: 54 },
    { name: '示范 · 铁人老周', form: 84, game: 'highknee', gameName: '高抬腿冲刺', count: 26, perfect: 16, streak: 805, days: 6, week: 5, total: 41 },
    { name: '示范 · 办公室小静', form: 71, game: 'chest', gameName: '扩胸开合', count: 19, perfect: 6, streak: 1025, days: 8, week: 4, total: 33 },
    { name: '示范 · 夜练阿 K', form: 76, game: 'jab', gameName: '拳击快打', count: 30, perfect: 12, streak: 445, days: 3, week: 3, total: 17 }
  ];
  function streakScoreOf(days, week, total) {
    return Math.round((Number(days) || 0) * 100 + (Number(week) || 0) * 20 + Math.min(Number(total) || 0, 200) * 5);
  }
  function rankSelf() {
    const days = streakDays();
    const week = weeklyRecords().length;
    const total = state.records.length;
    const f = state.motionForm || null;
    const g = f && f.game ? motionGame(f.game) : null;
    return {
      self: true,
      name: state.nickname || '我',
      form: f && f.score ? Math.round(f.score) : 0,
      game: f ? f.game || '' : '',
      detail: f && f.score ? ((f.gameName || (g && g.name) || '体感训练') + ' · ' + (f.count || 0) + ' 次 · 完美 ' + (f.perfect || 0)) : '完成 5 次以上体感动作后计入',
      streak: streakScoreOf(days, week, total), days: days, week: week, total: total
    };
  }
  function cloudRankRow(row) {
    if (!row || typeof row !== 'object') return null;
    const name = String(row.name || '').slice(0, 16) || '健身达人';
    return {
      name: name, cloud: true,
      form: Math.max(0, Math.min(100, Math.round(Number(row.form_score) || 0))),
      game: String(row.form_game || ''),
      detail: String(row.form_detail || ''),
      streak: Math.max(0, Math.round(Number(row.streak_score) || 0)),
      days: Math.max(0, Math.round(Number(row.streak_days) || 0)),
      week: Math.max(0, Math.round(Number(row.week_sessions) || 0)),
      total: Math.max(0, Math.round(Number(row.total_sessions) || 0)),
      at: Date.parse(row.updated_at) || 0
    };
  }
  function rankRows(board) {
    const self = rankSelf();
    const rows = [];
    RANK_BENCH.forEach(function (b) { rows.push(Object.assign({}, b, { bench: true })); });
    RANK.cloud.forEach(function (c) { if (!(CLOUD.user && c.name === self.name)) rows.push(c); });
    rows.push(self);
    const key = board === 'streak' ? 'streak' : 'form';
    rows.sort(function (a, b) {
      if (key === 'form') return (b.form - a.form) || (b.streak - a.streak) || (b.total - a.total);
      return (b.streak - a.streak) || (b.form - a.form) || (b.total - a.total);
    });
    return rows;
  }
  function rankSubText(r, board) {
    if (board === 'form') {
      if (r.self) return r.form > 0 ? r.detail : '还没有成绩 · ' + r.detail;
      return (r.gameName || r.detail || '体感训练') + (r.count ? ' · ' + r.count + ' 次' + (r.perfect != null ? ' · 完美 ' + r.perfect : '') : '');
    }
    return '连续 ' + r.days + ' 天 · 本周 ' + r.week + ' 次 · 累计 ' + r.total + ' 次';
  }
  function rankRowsHTML(board) {
    const all = rankRows(board);
    const ranked = all.map(function (r, i) { return Object.assign({ rank: i + 1 }, r); });
    const selfRow = ranked.filter(function (r) { return r.self; })[0];
    let show = ranked.slice(0, 10);
    if (selfRow && selfRow.rank > 10) show = show.concat([selfRow]);
    return show.map(function (r) {
      const val = board === 'form' ? r.form : r.streak;
      const no = r.rank <= 3 ? ' top' + r.rank : '';
      const tag = r.self ? (r.name !== '我' ? '<i class="rk-tag me">我</i>' : '') : (r.bench ? '<i class="rk-tag demo">示范</i>' : (r.cloud ? '<i class="rk-tag cloud">全站</i>' : ''));
      const ava = String(r.name || '我').replace(/^示范 · /, '').trim().charAt(0) || '我';
      return '<li class="rank-row' + (r.self ? ' me' : '') + (r.rank > 10 ? ' far' : '') + '">' +
        '<span class="rk-no' + no + '">' + r.rank + '</span>' +
        '<span class="rk-ava">' + esc(ava) + '</span>' +
        '<span class="rk-main"><b>' + esc(r.name) + tag + '</b><span>' + esc(rankSubText(r, board)) + '</span></span>' +
        '<b class="rk-score">' + (val > 0 ? val : '—') + '</b></li>';
    }).join('');
  }
  function rankStateText() {
    if (RANK.status === 'loading') return '正在刷新全站榜…';
    if (RANK.status === 'ok') return '全站榜已同步 · 共 ' + (RANK.cloud.length + RANK_BENCH.length) + ' 位（含示范榜样）';
    if (RANK.status === 'error') return '全站榜暂时连不上，先显示示范榜样与本机成绩，稍后会自动重试';
    return '本地模式：显示示范榜样与本机成绩；联网并登录后自动进入全站榜';
  }
  function rankCardHTML() {
    const board = RANK.tab === 'streak' ? 'streak' : 'form';
    const self = rankSelf();
    const tab = function (k, label, hint) {
      return '<button type="button" class="rank-tab' + (board === k ? ' on' : '') + '" data-action="rank-tab" data-val="' + k + '">' + label + '<span>' + hint + '</span></button>';
    };
    return '<div class="card rank-card" id="rank-card">' +
      '<div class="rank-head"><div><b>排行榜 · 双榜</b><span class="rank-state" id="rank-state">' + esc(rankStateText()) + '</span></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="rank-refresh">' + icon('rotate') + '刷新</button></div>' +
      '<div class="rank-tabs">' +
      tab('form', '姿势标准分', '看动作质量') + tab('streak', '连续训练分', '看坚持天数') +
      '</div>' +
      '<p class="rank-rule">' + (board === 'form'
        ? '单场体感训练（至少 5 次动作）里，完美动作记 100 分、普通动作记 68 分，取历史最佳。动作越标准分越高。'
        : '连续训练分 = 连续训练天数 × 100 + 本周训练次数 × 20 + 累计训练次数（最多 200）× 5；体感训练与跟练课程都计入。') + '</p>' +
      '<ol class="rank-list">' + rankRowsHTML(board) + '</ol>' +
      '<div class="rank-me"><span>我的昵称</span><input type="text" id="rank-nick" class="rank-nick" maxlength="12" placeholder="给自己起个昵称" value="' + esc(state.nickname || '') + '">' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="rank-name">保存昵称</button></div>' +
      '<div class="rank-sum"><span>我的姿势标准分 <b>' + (self.form > 0 ? self.form : '—') + '</b></span><span>我的连续训练分 <b>' + self.streak + '</b></span></div>' +
      '<p class="rank-hint">' + icon('info') + '<span>' + (CLOUD.user ? '已登录：训练后成绩会自动上传全站榜。' : '未登录也能看榜；登录后才会把你的成绩上传到全站榜。') + '</span></p>' +
      '</div>';
  }
  function refreshRankUI() {
    const wrap = document.getElementById('rank-wrap');
    if (wrap) wrap.innerHTML = rankCardHTML();
  }
  function loadRank(force) {
    if (RANK.loading) return RANK.loading;
    const c = cloud();
    if (!c || !c.enabled || typeof c.pullLeaderboard !== 'function') { RANK.status = 'local'; RANK.cloud = []; refreshRankUI(); return Promise.resolve(); }
    if (!force && RANK.status === 'ok' && Date.now() - RANK.loadedAt < 60000) return Promise.resolve();
    const first = RANK.status !== 'ok';
    RANK.status = 'loading'; if (first) refreshRankUI();
    RANK.loading = c.pullLeaderboard(200).then(function (rows) {
      RANK.cloud = (Array.isArray(rows) ? rows : []).map(cloudRankRow).filter(Boolean);
      RANK.status = 'ok'; RANK.loadedAt = Date.now(); RANK.err = '';
    }).catch(function (err) {
      RANK.status = 'error'; RANK.err = (err && err.message) || '';
    }).then(function () { RANK.loading = null; refreshRankUI(); });
    return RANK.loading;
  }
  function cloudPushLeaderboard() {
    const c = cloud();
    if (!CLOUD.on || !c || !CLOUD.user || typeof c.pushLeaderboard !== 'function') return;
    const s = rankSelf();
    let nm = state.nickname || '';
    if (!nm) {
      const u = CLOUD.user || {};
      nm = u.name || (u.email ? String(u.email).split('@')[0] : '') || u.phone || '健身达人';
    }
    nm = String(nm).slice(0, 12);
    c.pushLeaderboard({
      name: nm,
      form_score: s.form, form_game: s.game || null, form_detail: s.form ? s.detail : null,
      streak_score: s.streak, streak_days: s.days, week_sessions: s.week, total_sessions: s.total
    }).then(function () {
      RANK.loadedAt = 0;
      if (state.view === 'motion') loadRank(true);
    }).catch(function () { /* 离线 / 未登录：下次训练或刷新时再传 */ });
  }

  /* ================= 跟练课程 ================= */
  const PLAN_FILTERS = [
    { key: 'all', label: '全部' }, { key: '1', label: '初级' }, { key: '2', label: '中级' }, { key: '3', label: '高级' },
    { key: 'stretch', label: '拉伸放松' }, { key: 'burn', label: '燃脂心肺' }, { key: 'office', label: '办公室轻练' },
    { key: 'gear', label: '哑铃 · 拉力绳' }, { key: 'db', label: '哑铃专练' }
  ];
  function filteredPlans() {
    const f = state.planFilter;
    return PLANS.filter((p) => {
      if (f === 'all') return true;
      if (f === '1' || f === '2' || f === '3') return p.level === Number(f);
      if (f === 'stretch') return p.focus.indexOf('拉伸') > -1;
      if (f === 'burn') return p.focus.indexOf('燃脂') > -1 || p.focus.indexOf('心肺') > -1;
      if (f === 'office') return p.id === 'office' || p.focus.indexOf('办公室') > -1;
      if (f === 'gear') return p.focus.indexOf('哑铃') > -1 || p.focus.indexOf('拉力绳') > -1;
      if (f === 'db') return comboGroupOf(p) === 'dumbbell';
      return true;
    });
  }
  function viewPlans() {
    const chips = PLAN_FILTERS.map((f) => '<button class="chip' + (state.planFilter === f.key ? ' active' : '') + '" data-action="plan-filter" data-filter="' + f.key + '">' + f.label + '</button>').join('');
    const cards = filteredPlans().map((p) => {
      const st = planStats(p);
      return '<div class="plan-card">' + posterButton(p) +
        '<div class="plan-meta-row"><span>' + icon('timer') + st.sets + ' 个动作</span><span>' + icon('flame') + st.kcal + ' 千卡</span><span>' + icon('target') + p.focus.join(' / ') + '</span></div></div>';
    }).join('');
    return topbar({
      eyebrow: '跟练课程',
      title: '选一节课，跟着计时器做完它',
      sub: '每个动作自动倒计时、自动切换与休息，动作卡点开可看详细教学',
      right: '<button type="button" class="btn btn-primary btn-sm" data-action="nav" data-view="combo">' + icon('sparkle') + '套餐选择 · AI 陪练</button>'
    }) + '<div class="combo-banner"><div><b>想自己定计划？</b><span>自选几样课程、调整一天几练，初 / 中 / 高档交给 AI 陪练编排</span></div>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="nav" data-view="combo">' + icon('calendar') + '打开套餐与陪练</button></div>' +
      '<div class="chips" style="margin-bottom:18px">' + chips + '</div>' +
      '<div class="plans-grid">' + (cards || '<div class="empty" style="grid-column:1/-1"><b>这个筛选下暂时没有课程</b>换个分类看看</div>') + '</div>' + footNote();
  }

  /* ================= 弹层：动作详情 / 课程详情 ================= */
  function pushSheet(item) { state.sheetStack.push(item); renderSheet(); ensureBackGuard(); }
  function popSheet() { state.sheetStack.pop(); renderSheet(); }
  function closeSheet() { state.sheetStack = []; renderSheet(); }

  function renderSheet() {
    const root = $('#sheet-root');
    if (SPEAK_DETAIL) { resetSpeakDetail(); if (window.FitVoice) window.FitVoice.stop(); }
    if (window.FitAnim) window.FitAnim.destroyIn(root);
    const top0 = state.sheetStack[state.sheetStack.length - 1];
    if (!top0 || top0.type !== 'login') stopLoginCooldown();   /* 登录面板关闭时停止重发倒计时 */
    if (!state.sheetStack.length) { root.innerHTML = ''; document.body.style.overflow = ''; return; }
    const top = state.sheetStack[state.sheetStack.length - 1];
    if (top.type === 'ex' && exMap[top.id]) root.innerHTML = exerciseSheetHTML(exMap[top.id]);
    else if (top.type === 'plan' && planMap[top.id]) root.innerHTML = planSheetHTML(planMap[top.id]);
    else if (top.type === 'warm' && window.FitWarm && window.FitWarm.byId(top.id)) root.innerHTML = warmSheetHTML(window.FitWarm.byId(top.id));
    else if (top.type === 'posture' && window.FitPosture && window.FitPosture.byId(top.id)) root.innerHTML = postureSheetHTML(window.FitPosture.byId(top.id));
    else if (top.type === 'studio-warm' && window.FitStudio && window.FitStudio.warmById(top.id)) root.innerHTML = studioWarmSheetHTML(window.FitStudio.warmById(top.id));
    else if (top.type === 'studio-band' && window.FitStudio && window.FitStudio.bandById(top.id)) root.innerHTML = studioBandSheetHTML(window.FitStudio.bandById(top.id));
    else if (top.type === 'relax' && window.FitStudio && window.FitStudio.relaxItem(top.id)) root.innerHTML = relaxSheetHTML(window.FitStudio.relaxItem(top.id));
    else if (top.type === 'install') root.innerHTML = installGuideSheetHTML();
    else if (top.type === 'login') root.innerHTML = loginSheetHTML();
    else if (top.type === 'apply') root.innerHTML = applySheetHTML();
    else if (top.type === 'admin') root.innerHTML = adminSheetHTML();
    else if (top.type === 'bodylog') root.innerHTML = bodyLogSheetHTML();
    else if (top.type === 'trend') root.innerHTML = trendSheetHTML();
    else { state.sheetStack.pop(); root.innerHTML = ''; }
    document.body.style.overflow = 'hidden';
    const scroller = $('.sheet-scroll', root);
    if (scroller) scroller.scrollTop = 0;
    mountDemos(root);
    syncAngleNotes(root);
  }

  function exerciseSheetHTML(ex) {
    const meta = PARTS[ex.part];
    const tags = '<span class="eh-tag">' + meta.name + '</span>' +
      ex.also.map((p) => '<span class="eh-tag">协同 · ' + PARTS[p].name + '</span>').join('') +
      '<span class="eh-tag">' + ex.type + '</span>' +
      (ex.load ? '<span class="eh-tag eh-load">' + loadLabel(ex) + '</span>' : '');
    const steps = ex.steps.map((s) => '<li><span>' + s + '</span></li>').join('');
    const sp = animSpec(ex.id);
    const demoCard = demoCardHTML(ex.id);
    const stepBlock = sp
      ? demoStepsHTML(ex) + '<div class="demo-steps-hint">' + icon('info') +
        '<span>点任意一步，上方示范会定格在该步姿势；看完点示范卡上的播放键继续循环，或用 0.5× 慢放细看。</span></div>'
      : '<ol class="steps">' + steps + '</ol>';
    const cues = ex.cues.map((c) => '<li>' + icon('check') + '<span>' + c + '</span></li>').join('');
    const mistakes = ex.mistakes.map((m) => {
      const parts = m.split('→');
      return '<li><span class="m-x">' + icon('x') + '</span><span><b>' + (parts[0] || '').trim() + '</b>' +
        (parts[1] ? ' <span class="m-fix">→ ' + parts.slice(1).join('→').trim() + '</span>' : '') + '</span></li>';
    }).join('');
    const alts = (ex.alt || []).filter((id) => exMap[id]).map((id) =>
      '<button class="alt-chip" data-action="open-ex" data-id="' + id + '">' + icon('swap') + exMap[id].name + '</button>').join('');

    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div><div class="sheet-panel" role="dialog" aria-modal="true" aria-label="' + esc(ex.name) + ' 动作详情">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">' + SHEET_TITLE + '</span><span class="pill">' + DIFF_LABEL[ex.diff] + '</span></div>' +
      '<div class="sheet-scroll">' +
      '<div class="ex-hero part-' + ex.part + '"><div class="eh-glyph">' + icon(exGlyph(ex)) + '</div>' +
      '<div class="eh-tags">' + tags + '</div><h2>' + ex.name + '</h2><div class="eh-targets">' + ex.targets + '</div></div>' +
      (demoCard ? '<div class="ex-demo-sec">' + demoCard + '</div>' : '') +
      '<div class="info-grid' + (ex.load ? ' has-load' : '') + '">' +
      '<div class="info-cell"><div class="ic-label">' + icon('list') + '建议组次</div><div class="ic-val">' + ex.rec + '</div></div>' +
      '<div class="info-cell"><div class="ic-label">' + icon('bolt') + '难度</div><div class="ic-val">' + DIFF_LABEL[ex.diff] + '</div></div>' +
      '<div class="info-cell"><div class="ic-label">' + icon('shield') + '所需器械</div><div class="ic-val">' + ex.gear + '</div></div>' +
      (ex.load ? '<div class="info-cell load-cell"><div class="ic-label">' + icon(ex.load.level ? 'band' : 'dumbbell') + '建议' + (ex.load.level ? '阻力' : '配重') +
        '</div><div class="ic-val"><span class="load-tag ' + loadClsOf(ex.load) + '">' + loadLabel(ex) + '</span></div>' +
        (ex.load.note ? '<div class="ic-note">' + ex.load.note + '</div>' : '') + '</div>' : '') + '</div>' +
      (ex.amp ? '<div class="rom-box"><div class="rom-gauge">' + ampGaugeHTML(ex.amp.deg, 'lg') + '<span>训练幅度</span></div>' +
        '<div class="rom-text"><b>全程约 ' + ex.amp.deg + '°</b><p><i>起始</i>' + ex.amp.from + '</p><p><i>到位</i>' + ex.amp.to + '</p>' +
        '<p class="rom-note">' + ex.amp.note + '</p></div></div>' : '') +
      '<p class="ex-lead">' + ex.intro + '</p>' +
      detailPanelHTML(ex) +
      '<div class="ex-sec"><h4><span class="h-ico">' + icon('list') + '</span>' +
      (sp ? '分步讲解 · 点步骤定格' : '动作步骤') +
      '<span class="h-count">' + (sp ? ex.steps.length + ' 步 · 与示范联动' : ex.steps.length + ' 步') + '</span></h4>' + stepBlock + '</div>' +
      '<div class="ex-sec"><div class="callout"><span class="co-ico">' + icon('wind') + '</span><div><b>呼吸节奏</b><p>' + ex.breath + '</p></div></div></div>' +
      '<div class="ex-sec"><h4><span class="h-ico">' + icon('check') + '</span>动作要点<span class="h-count">做到这几点，效果翻倍</span></h4><ul class="cue-list">' + cues + '</ul></div>' +
      '<div class="ex-sec"><h4><span class="h-ico">' + icon('alert') + '</span>常见错误与纠正<span class="h-count">' + ex.mistakes.length + ' 个高频坑</span></h4><ul class="mistake-list">' + mistakes + '</ul></div>' +
      '<div class="ex-sec"><h4><span class="h-ico">' + icon('trend-up') + '</span>进阶与降阶</h4><div class="two-col">' +
      '<div class="prog-card up"><div class="pc-head">' + icon('trend-up') + '想要更难</div><p>' + ex.progress + '</p></div>' +
      '<div class="prog-card down"><div class="pc-head">' + icon('trend-down') + '退阶选择</div><p>' + ex.regress + '</p></div></div></div>' +
      (alts ? '<div class="ex-sec"><h4><span class="h-ico">' + icon('swap') + '</span>替代动作</h4><div class="alt-chips">' + alts + '</div></div>' : '') +
      '</div>' +
      '<div class="sheet-cta"><div class="cta-info"><b>' + ex.name + '</b><span>3 组 × ' + ex.perSet + ' 秒 · 组间休息 20 秒</span></div>' +
      '<button class="btn btn-primary" data-action="start-ex" data-id="' + ex.id + '">' + icon('play') + '开始跟练</button></div>' +
      '</div></div>';
  }

  function planSheetHTML(plan) {
    const st = planStats(plan);
    let no = 0;
    const rows = plan.items.map((it) => {
      if (it.rest != null) {
        return '<div class="plan-item rest"><span class="pi-no">' + icon('wind') + '</span><span class="pi-main"><span class="pi-name">休息 ' + it.rest + ' 秒 · 放慢呼吸，准备下一个动作</span></span></div>';
      }
      const ex = exMap[it.ex];
      if (!ex) return '';
      no++;
      return '<button class="plan-item" data-action="open-ex" data-id="' + ex.id + '"><span class="pi-no">' + pad2(no) + '</span>' +
        '<span class="pi-main"><span class="pi-name">' + ex.name + '</span><span class="pi-sub">' + ex.targets + '</span></span>' +
        '<span class="pi-sec">' + it.sec + ' 秒</span></button>';
    }).join('');

    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div><div class="sheet-panel" role="dialog" aria-modal="true" aria-label="' + esc(plan.name) + ' 课程详情">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">课程详情</span><span class="pill accent">' + DIFF_LABEL[plan.level] + '</span></div>' +
      '<div class="sheet-scroll">' +
      '<div class="poster plan-hero theme-' + plan.theme + '">' + posterInner(plan).replace('poster-name">' + plan.name, 'poster-name">' + plan.name) + '</div>' +
      '<div class="plan-meta">' +
      '<span class="pm-item">' + icon('timer') + '约 ' + st.minutes + ' 分钟</span>' +
      '<span class="pm-item">' + icon('flame') + '约 ' + st.kcal + ' 千卡</span>' +
      '<span class="pm-item">' + icon('dumbbell') + st.sets + ' 个动作</span>' +
      '<span class="pm-item">' + icon('wind') + '休息共 ' + st.rest + ' 秒</span></div>' +
      '<p class="plan-desc">' + plan.desc + '</p>' +
      '<div class="plan-suit">' + icon('info') + '<div><b>适合人群：</b>' + plan.suitable + '<br><b>训练提示：</b>动作过程中出现关节刺痛、头晕请立即停止；点任意动作可查看详细教学。</div></div>' +
      '<div class="ex-sec"><h4><span class="h-ico">' + icon('list') + '</span>训练流程<span class="h-count">' + st.sets + ' 个动作 · ' + st.blocks + ' 个环节</span></h4><div class="plan-items">' + rows + '</div></div>' +
      '</div>' +
      '<div class="sheet-cta"><div class="cta-info"><b>' + plan.name + '</b><span>约 ' + st.minutes + ' 分钟 · ' + st.sets + ' 个动作 · ' + st.kcal + ' 千卡</span></div>' +
      '<button class="btn btn-primary" data-action="start-plan" data-id="' + plan.id + '">' + icon('play') + '开始跟练</button></div>' +
      '</div></div>';
  }

  /* ================= 热身指导（js/warmup.js → window.FitWarm） ================= */
  function warmCue(it) {
    if (it.cue) return it.cue;
    const W = window.FitWarm;
    const ex = exMap[it.ex];
    return (W && W.cueFor(it.ex)) || (ex ? ex.cues[0] : '');
  }
  /** 热身动作清单：每行可点开动作详情（动态示范 + 逐帧讲解） */
  function warmRowsHTML(w) {
    const W = window.FitWarm;
    return '<ol class="warm-steps">' + w.items.map(function (it, i) {
      const ex = exMap[it.ex];
      const nm = ex ? ex.name : it.ex;
      const an = (W && W.AREAS[it.area]) ? '<em class="ws-area">' + W.AREAS[it.area].name + '</em>' : '';
      const inner = '<span class="ws-no">' + pad2(i + 1) + '</span>' +
        '<span class="ws-main"><b>' + esc(nm) + ' <i>' + it.sec + ' 秒</i>' + an + '</b><small>' + esc(warmCue(it)) + '</small></span>' +
        (ex ? '<span class="ws-go">' + icon('arrow-right') + '</span>' : '');
      return '<li>' + (ex ? '<button type="button" class="ws-btn" data-action="open-ex" data-id="' + ex.id + '">' + inner + '</button>' : '<div class="ws-btn">' + inner + '</div>') + '</li>';
    }).join('') + '</ol>';
  }
  function warmCardHTML(r) {
    const W = window.FitWarm;
    const eqTag = r.equip === 'dumbbell' ? '<span class="wc-eq">哑铃</span>' : r.equip === 'band' ? '<span class="wc-eq">拉力绳</span>' : '';
    const tags = r.areas.map(function (k) { return '<span class="wc-tag">' + W.AREAS[k].name + '</span>'; }).join('');
    return '<button type="button" class="warm-card" data-action="open-warm" data-id="' + r.id + '">' +
      '<span class="wc-top"><span class="wc-ico">' + icon(r.icon || 'flame') + '</span><span class="wc-mins">' + icon('timer') + '约 ' + W.routineMins(r) + ' 分钟</span>' + eqTag + '</span>' +
      '<span class="wc-name">' + r.name + '</span>' +
      '<span class="wc-sub">' + r.sub + '</span>' +
      '<span class="wc-foot"><span class="wc-tags">' + tags + '</span><span class="wc-count">' + r.items.length + ' 个动作' + icon('arrow-right') + '</span></span>' +
      '</button>';
  }
  function warmAiResultHTML() {
    const W = window.FitWarm;
    const r = state.warmAi;
    if (!W || !r) {
      return '<div class="warm-ai-empty">' + icon('sparkle') + '<span>选好部位和时长，点「AI 生成热身」，马上给你排一套 3–8 分钟的热身流程。</span></div>';
    }
    const eqName = r.equip === 'dumbbell' ? '哑铃' : r.equip === 'band' ? '拉力绳' : '无器材';
    return '<div class="warm-ai-res" id="warm-ai-res">' +
      '<div class="war-head"><span class="war-badge">' + icon('sparkle') + 'AI 建议</span>' +
      '<b>' + esc(r.name) + '</b><span class="war-meta">' + icon('timer') + '约 ' + r.totalMins + ' 分钟 · ' + r.items.length + ' 个动作 · ' + eqName + '</span></div>' +
      '<p class="war-desc">' + esc(r.desc) + '</p>' +
      warmRowsHTML(r) +
      '<div class="war-tips">' + r.tips.map(function (t) { return '<span>' + icon('check') + t + '</span>'; }).join('') + '</div>' +
      '<div class="war-actions"><button class="btn btn-primary" data-action="warm-start-ai">' + icon('play') + '开始热身</button>' +
      '<button class="btn btn-ghost" data-action="warm-gen">' + icon('rotate') + '换一套</button></div></div>';
  }
  /* ================= 办公室轻健身（久坐族）：1–2 分钟独立小锻炼 + 工位跟练游戏 ================= */
  function officeGameHeroHTML() {
    const O = window.FitOffice;
    const gm = O.game(state.officeGame);
    const C = O.chart(gm.id);
    const best = O.best(gm.id);
    const secs = Math.round(C.endAt / 1000);
    const dur = Math.floor(secs / 60) + ' 分 ' + (secs % 60) + ' 秒';
    const note = function (side, top) {
      return '<i class="om-demo-note ' + side + '" style="top:' + top + '%">' + gm.note + '</i>';
    };
    const games = O.GAMES.map(function (g) {
      const b = O.best(g.id);
      return '<button type="button" class="om-game' + (g.id === gm.id ? ' active' : '') + '" data-action="office-game-pick" data-id="' + g.id + '" aria-pressed="' + (g.id === gm.id ? 'true' : 'false') + '">' +
        '<b>' + g.name + '</b>' +
        '<span>' + g.tag + ' · ' + g.hit + ' ' + g.left + ' / ' + g.right + '</span>' +
        '<em>' + (b ? '最佳 ' + b.score + ' · ' + b.grade + ' 级' : '还没玩过') + '</em>' +
      '</button>';
    }).join('');
    return '<section class="card om-hero" aria-label="牛马一分钟 工位跟练游戏">' +
      '<div class="om-hero-copy">' +
        '<span class="om-hero-tag">' + icon('bolt') + '牛马一分钟 · ' + gm.tag + ' · ' + O.GAMES.length + ' 个小游戏</span>' +
        '<h2>牛马一分钟 · ' + gm.name + '</h2>' +
        '<p>' + gm.desc + '</p>' +
        '<div class="om-hero-meta"><span>' + icon('timer') + '约 ' + dur + '</span><span>' + icon('target') + '三档段位</span><span>' + icon('motion') + '自动跟练 · 不用点屏幕</span></div>' +
        (best
          ? '<span class="om-best">' + icon('flame') + '最佳 <b>' + best.score + '</b> / ' + C.total + ' · ' + best.grade + ' 级' + (best.maxCombo ? ' · 最高连击 ' + best.maxCombo : '') + '</span>'
          : '<span class="om-best">还没玩过 · 先来一局试试手速</span>') +
      '</div>' +
      '<div class="om-hero-play">' +
        '<div class="om-demo" aria-hidden="true">' +
          '<div class="om-demo-steps"><span class="on">' + C.segments[0].no + ' ' + C.segments[0].name + '</span><i></i><span>' + C.segments[1].no + ' ' + C.segments[1].name + '</span><i></i><span>' + C.segments[2].no + ' ' + C.segments[2].name + '</span></div>' +
          '<div class="om-demo-num"><b>42</b><em>/ ' + C.total + '</em></div>' +
          '<div class="om-demo-cmd">' + gm.rest + '</div>' +
          '<div class="om-demo-lanes">' +
            '<div class="om-demo-lane l"><b>L · ' + gm.left + '</b><div class="om-demo-track">' + note('l', 8) + note('l', 62) + '<i class="om-demo-bar"></i></div></div>' +
            '<div class="om-demo-lane r"><b>R · ' + gm.right + '</b><div class="om-demo-track">' + note('r', 32) + note('r', 80) + '<i class="om-demo-bar"></i></div></div>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="btn btn-primary om-hero-btn" data-action="office-game-open">' + icon('play') + '开始「' + gm.name + '」</button>' +
        '<span class="om-hero-note">自动跟练 · 不用点屏幕，跟着口令做「' + gm.hit + ' / ' + gm.rest + '」 · 一局约 ' + dur + '</span>' +
      '</div>' +
      '<div class="om-games" role="group" aria-label="选择牛马一分钟小游戏">' + games + '</div>' +
    '</section>';
  }
  function officeCardHTML(s) {
    const O = window.FitOffice;
    const label = O.durLabel(s);
    const kind = s.cat === 'pump' ? '泵血' : s.cat === 'back' ? '体态' : s.cat === 'stretch' ? '拉伸' : '力量';
    const steps = s.items.map(function (it) {
      if (it.rest != null) return '<i class="om-rest">歇 ' + it.rest + ' 秒</i>';
      const ex = exMap[it.ex];
      return '<b>' + (ex ? ex.name : it.ex) + ' <em>' + it.sec + ' 秒</em></b>';
    }).join('');
    return '<article class="card om-card" data-cat="' + s.cat + '">' +
      '<div class="om-card-top"><span class="om-dur">' + icon('clock') + label + '</span><span class="om-kind">' + kind + '</span></div>' +
      '<h3>' + s.name + '</h3>' +
      '<p class="om-label">' + icon('target') + s.label + '</p>' +
      '<div class="om-flow">' + steps + '</div>' +
      '<p class="om-tip-line">' + icon('bulb') + s.tip + '</p>' +
      '<div class="om-actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="office-start" data-id="' + s.id + '">' + icon('play') + '开始 · ' + label + '</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="open-ex" data-id="' + s.ex + '">' + icon('swap') + '看示范</button>' +
      '</div>' +
    '</article>';
  }
  function viewOffice() {
    const O = window.FitOffice;
    if (!O) return topbar({ eyebrow: '办公室轻健身', title: '上班也能练', sub: '数据加载中…', right: '' }) + footNote();
    const cat = O.CATS.some(function (c) { return c.key === state.officeCat; }) ? state.officeCat : 'all';
    const chips = O.CATS.map(function (c) {
      return '<button type="button" class="chip' + (cat === c.key ? ' active' : '') + '" data-action="office-cat" data-val="' + c.key + '">' + c.label + '</button>';
    }).join('');
    const cards = O.list(cat).map(officeCardHTML).join('');
    return topbar({
      eyebrow: '办公室轻健身 · 久坐族',
      title: '上班也能练：1–2 分钟，坐着就能做',
      sub: '不用换衣服、不占地方；把久坐拆成一截一截的小锻炼，再忙也能抽 1 分钟。',
      right: '<span class="pill accent">' + icon('clock') + O.SESSIONS.length + ' 个 1–2 分钟小锻炼</span>'
    }) +
      '<button type="button" class="train-back" data-action="nav" data-view="home">' + icon('arrow-left') + '<span>返回首页</span><small>办公室轻健身</small></button>' +
      officeGameHeroHTML() +
      '<div class="om-sec"><h2><span class="dot"></span>选一个，1–2 分钟做完就走</h2><span>点「开始」直接跟练 · 点「看示范」看动作详解</span></div>' +
      '<div class="chips om-chips">' + chips + '</div>' +
      '<div class="om-grid">' + (cards || '<div class="empty"><b>这个分类下暂时没有小锻炼</b>换个分类看看</div>') + '</div>' +
      '<div class="card om-tip-card"><b>' + icon('bulb') + '久坐小提示</b><ul>' +
        '<li>每坐 1 小时起来做 1 个 1 分钟小锻炼，比攒到晚上猛练 30 分钟更管用。</li>' +
        '<li>坐着做的时候腰背挺直、不憋气；膝盖或腰有不适就减小幅度或跳过。</li>' +
        '<li>想跟节奏练，直接开上面「牛马一分钟」的 5 个小游戏：勾脚、提踵、收膝、夹肩胛、拉伸，跟着轨道动 100 次。</li>' +
      '</ul></div>' +
      footNote();
  }
  function startOfficeMini(id) {
    const O = window.FitOffice;
    const s = O && O.byId(id);
    if (!s) return;
    const queue = [];
    s.items.forEach(function (it) {
      if (it.rest != null) {
        queue.push({ type: 'rest', sec: it.rest, name: '休息', sub: '松一下脚踝，准备下一组', cues: [] });
        return;
      }
      const ex = exMap[it.ex];
      if (!ex) return;
      const sec = Math.max(15, Number(it.sec) || 30);
      queue.push({ type: 'ex', sec: sec, exId: ex.id, name: ex.name, sub: '第 ' + (queue.filter(function (q) { return q.type === 'ex'; }).length + 1) + ' 组 · ' + ex.targets, cues: ex.cues.slice(0, 2) });
    });
    if (!queue.length) return;
    startSession({ title: s.name + ' · ' + O.durLabel(s), queue: queue, rate: 3.5, theme: 'teal', meta: { kind: 'office-mini', id: s.id } });
  }
  function recordOfficeGame(r) {
    if (!r) return;
    const sec = Math.max(30, Math.round(r.elapsedSec || 92));
    const minutes = Math.max(1, Math.round(sec / 60));
    const kcal = Math.max(1, Math.round((sec / 60) * 3.5));
    const rec = {
      id: 'r' + Date.now(), name: '工位跟练游戏 · ' + (r.short || '勾脚') + ' ' + (r.score || 0) + '/' + (r.total || 100),
      date: Date.now(), minutes: minutes, kcal: kcal, workSec: sec, elapsedSec: sec
    };
    state.records.push(rec);
    saveState();
    cloudPushRecord(rec);
    renderSidebar();
    if (state.view === 'office') renderView();
  }
  function openOfficeGame(gameId) {
    const H = window.FitOfficeGame;
    const O = window.FitOffice;
    if (!H || H.isOpen()) return;
    const gm = O ? O.game(gameId || state.officeGame) : null;
    if (gm) { state.officeGame = gm.id; saveState(); }
    beep(880, 0.06);
    const res = H.open({
      gameId: gm ? gm.id : 'pump',
      onFinish: function (r) { recordOfficeGame(r); },
      onClose: function () {
        if (state.view === 'office') renderView();
        if (/^#office\/game(\/|$)/.test(location.hash)) {
          try { history.replaceState(null, '', location.pathname + location.search + '#office'); } catch (err) { /* ignore */ }
        }
      }
    });
    if (!res) toast('游戏加载中，请稍后再试');
  }
  /* ================= 睡前轻健身 · 爬楼（v4.10）：体感页的自动跟练小游戏 =================
     数据与引擎在 js/lightfit.js（window.FitLight / window.FitLightGame）；
     这里负责入口卡片、启动游戏、把完成记录写进训练档案。 */
  function lightGameList() { return (window.FitLight && window.FitLight.GAMES) ? window.FitLight.GAMES : []; }
  function lightSectionHTML() {
    const L = window.FitLight;
    const list = lightGameList();
    if (!L || !list.length) return '';
    const cards = list.map(function (g) {
      const b = L.best(g.id);
      const C = L.chart(g.id);
      const secs = Math.round(C.endAt / 1000);
      const dur = Math.floor(secs / 60) + ' 分 ' + (secs % 60) + ' 秒';
      const ladder = C.floors.map(function (f) { return '<span>' + f.no + '</span>'; }).join('<i></i>');
      return '<article class="lg-hcard" data-light="' + g.id + '">' +
        '<div class="lgh-top"><span class="lgh-tag">' + icon('bolt') + g.tag + '</span>' +
        (b ? '<span class="lgh-best">最佳 ' + b.score + ' 分 · ' + b.grade + ' 级</span>' : '<span class="lgh-best dim">还没爬过</span>') + '</div>' +
        '<h3>' + g.name + '</h3>' +
        '<p class="lgh-desc">' + g.desc + '</p>' +
        '<div class="lgh-ladder" aria-hidden="true">' + ladder + '</div>' +
        '<div class="lgh-meta"><span>' + icon('timer') + '约 ' + dur + '</span><span>' + icon('target') + g.total + ' 次 · 5 层爬楼</span><span>' + icon('motion') + '自动跟练 · 不用点屏幕</span></div>' +
        '<div class="lgh-foot"><button type="button" class="btn btn-primary btn-sm" data-action="light-open" data-id="' + g.id + '">' + icon('play') + '开始爬楼</button>' +
        '<span class="lgh-tip">' + g.tips[0] + '</span></div>' +
        '</article>';
    }).join('');
    return '<div class="motion-sec-head lg-sec-head"><div><h2><span class="dot"></span>轻健身小游戏 · 爬楼</h2>' +
      '<div class="sec-sub">睡前 1 分钟：臀桥 / 抬腿 / 卷腹 3 款自动跟练小游戏，从 1F 一路爬到 5F，跟着角色和口令做就行，不用点屏幕、离线可用</div></div></div>' +
      '<div class="lg-cards">' + cards + '</div>';
  }
  function recordLightGame(r) {
    if (!r) return;
    const sec = Math.max(30, Math.round(r.elapsedSec || 60));
    const minutes = Math.max(1, Math.round(sec / 60));
    const g = window.FitLight ? window.FitLight.game(r.game) : null;
    const kcal = Math.max(1, Math.round((sec / 60) * ((g && g.kcal) || 4)));
    const rec = {
      id: 'l' + Date.now(), name: '睡前轻健身 · ' + (r.short || '爬楼') + ' ' + (r.done || r.total || 0) + '/' + (r.total || 0),
      date: Date.now(), minutes: minutes, kcal: kcal, workSec: sec, elapsedSec: sec
    };
    state.records.push(rec);
    saveState();
    cloudPushRecord(rec);
    renderSidebar();
    if (state.view === 'motion') renderView();
  }
  function openLightGame(gameId) {
    const H = window.FitLightGame;
    const L = window.FitLight;
    if (!H || !L || H.isOpen()) return;
    const gm = L.game(gameId || 'bridge');
    beep(880, 0.06);
    const res = H.open({
      gameId: gm.id,
      onFinish: function (r) { recordLightGame(r); },
      onClose: function () {
        if (state.view === 'motion') renderView();
        if (/^#light(\/|$)/.test(location.hash)) {
          try { history.replaceState(null, '', location.pathname + location.search + '#motion'); } catch (err) { /* ignore */ }
        }
      }
    });
    if (!res) toast('游戏加载中，请稍后再试');
  }
  function viewWarm() {
    const W = window.FitWarm;
    const eq = equipKey();
    const eqName = equipMeta(eq).name;
    if (!W) return topbar({ eyebrow: '热身指导', title: '先热身，再开练', sub: '热身数据加载中…', right: '' }) + footNote();
    const areaChips = W.AREA_KEYS.map(function (k) {
      const on = state.warmAreas.indexOf(k) > -1;
      return '<button type="button" class="chip' + (on ? ' active' : '') + '" data-action="warm-area" data-val="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + W.AREAS[k].name + '</button>';
    }).join('');
    const minsChips = [3, 5, 8].map(function (m) {
      return '<button type="button" class="chip' + (state.warmMins === m ? ' active' : '') + '" data-action="warm-mins" data-val="' + m + '">' + m + ' 分钟</button>';
    }).join('');
    const selText = state.warmAreas.length ? '已选 ' + state.warmAreas.map(function (k) { return W.AREAS[k].name; }).join(' + ') : '未选部位（按全身安排）';
    return topbar({
      eyebrow: '热身指导 · 练前 3–8 分钟',
      title: '先热身，再开练',
      sub: '10 套现成热身 + AI 按部位和时长定制；每个动作都带动态示范，跟着计时器做就行',
      right: '<span class="pill accent">' + icon('flame') + '当前器械 · ' + eqName + '</span>'
    }) +
      '<button type="button" class="train-back" data-action="nav" data-view="home">' + icon('arrow-left') + '<span>返回首页</span><small>热身指导</small></button>' +
      postureEntryHTML() + studioEntryHTML() +
      '<section class="card warm-ai-card">' +
      '<div class="wac-head"><span class="wac-ico">' + icon('sparkle') + '</span><div><b>AI 定制热身 · 自选部位</b><p>部位可多选：选肩颈 + 腰背就重点活动这两处；不选则按全身安排。时长和器械跟着你的选择走。</p></div></div>' +
      '<div class="warm-row"><span class="warm-row-label">部位</span><div class="chips">' + areaChips + '</div></div>' +
      '<div class="warm-row"><span class="warm-row-label">时长</span><div class="chips">' + minsChips + '</div></div>' +
      '<div class="warm-row"><span class="warm-row-label">器械</span><div class="warm-eq-line">' + icon('dumbbell') + '跟随主页选择：<b>' + eqName + '</b><span> · ' + selText + '</span></div></div>' +
      '<div class="wac-actions"><button type="button" class="btn btn-primary" data-action="warm-gen">' + icon('sparkle') + (state.warmAi ? '重新生成热身' : 'AI 生成热身') + '</button>' +
      (state.warmAi ? '<button type="button" class="btn btn-ghost" data-action="warm-start-ai">' + icon('play') + '开始热身</button>' : '') + '</div>' +
      warmAiResultHTML() + '</section>' +
      '<div class="hub-sec-head"><h2><span class="dot"></span>精选热身套组</h2><span>' + W.ROUTINES.length + ' 套 · 点开看流程</span></div>' +
      '<div class="warm-grid">' + W.ROUTINES.map(warmCardHTML).join('') + '</div>' +
      studioWarmCardsHTML() +
      '<div class="card warm-tips-card"><b>' + icon('bulb') + '热身小常识</b><ul>' + W.TIPS.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></div>' +
      footNote();
  }
  function warmSheetHTML(r) {
    const W = window.FitWarm;
    const eqName = r.equip === 'dumbbell' ? '哑铃' : r.equip === 'band' ? '拉力绳' : '无需器材';
    const areaTags = r.areas.map(function (k) { return '<span class="wsh-tag">' + W.AREAS[k].name + '</span>'; }).join('');
    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div><div class="sheet-panel" role="dialog" aria-modal="true" aria-label="' + esc(r.name) + ' 热身指导">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">热身指导</span><span class="pill accent">约 ' + W.routineMins(r) + ' 分钟</span></div>' +
      '<div class="sheet-scroll">' +
      '<div class="warm-sheet-hero"><span class="wsh-ico">' + icon(r.icon || 'flame') + '</span><div><b>' + r.name + '</b><span>' + r.sub + '</span>' +
      '<div class="wsh-tags">' + areaTags + '<span class="wsh-tag">' + eqName + '</span><span class="wsh-tag">' + r.items.length + ' 个动作 · 共 ' + W.routineSec(r) + ' 秒</span></div></div></div>' +
      '<p class="plan-desc">' + r.intro + '</p>' +
      '<div class="plan-suit">' + icon('info') + '<div><b>热身提示：</b>' + r.tips.join(' ') + '<br>点任意动作可查看动态示范与详细讲解；跟练时跟着计时器与口令做即可。</div></div>' +
      '<div class="ex-sec"><h4><span class="h-ico">' + icon('list') + '</span>热身流程<span class="h-count">' + r.items.length + ' 个动作 · 连续做完</span></h4>' + warmRowsHTML(r) + '</div>' +
      '</div>' +
      '<div class="sheet-cta"><div class="cta-info"><b>' + r.name + '</b><span>约 ' + W.routineMins(r) + ' 分钟 · ' + r.items.length + ' 个动作</span></div>' +
      '<button class="btn btn-primary" data-action="warm-start" data-id="' + r.id + '">' + icon('play') + '开始热身</button></div>' +
      '</div></div>';
  }
  function warmQueue(w) {
    const q = [];
    (w.items || []).forEach(function (it) {
      const ex = exMap[it.ex];
      if (!ex) return;
      const cue = warmCue(it);
      q.push({ type: 'ex', sec: Math.max(15, Number(it.sec) || 30), exId: ex.id, name: ex.name, sub: cue, cues: [cue] });
    });
    return q;
  }
  function startWarmRoutine(id) {
    const W = window.FitWarm;
    const r = W && W.byId(id);
    if (!r) return;
    const q = warmQueue(r);
    if (!q.length) return;
    startSession({ title: '热身 · ' + r.name, queue: q, rate: 3.6, theme: 'amber', meta: { kind: 'warm', id: r.id } });
  }
  function startWarmAi() {
    const r = state.warmAi;
    if (!r) return;
    const q = warmQueue(r);
    if (!q.length) return;
    startSession({ title: r.name, queue: q, rate: 3.6, theme: 'amber', meta: { kind: 'warm-ai', seed: r.seed, areas: r.areas.slice(), mins: r.mins, equip: r.equip } });
  }

  /* ================= 体态训练 · 颈部舒缓 + 按摩小诀窍（js/posture.js） ================= */
  function postureEntryHTML() {
    const P = window.FitPosture;
    if (!P) return '';
    return '<button type="button" class="pt-entry" data-action="nav" data-view="posture">' +
      '<span class="pte-ico">' + icon('heart') + '</span>' +
      '<span class="pte-main"><b>体态训练 · 颈部舒缓手册</b><small>落枕 / 睡觉受风 / 低头僵硬：3–5 分钟跟练 + ' + P.ACU.length + ' 个按摩小诀窍 + 就医信号</small></span>' +
      '<span class="pte-go">进去看看' + icon('arrow-right') + '</span></button>';
  }
  function postureManualText() {
    const P = window.FitPosture;
    if (!P) return '';
    const lines = ['【自在练 FitFree · 颈部舒缓按摩小诀窍】', ''];
    P.ACU.forEach(function (a, i) {
      lines.push((i + 1) + '. ' + a.name + '（' + a.tag + '）');
      lines.push('   在哪：' + a.where);
      lines.push('   怎么按：' + a.how);
      lines.push('   感觉：' + a.feel);
      lines.push('   注意：' + a.care);
    });
    lines.push('', '【手法小窍门】');
    P.TIPS.forEach(function (t, i) { lines.push((i + 1) + '. ' + t.title + '：' + t.text); });
    lines.push('', '【这些情况先去医院】');
    P.REDFLAGS.forEach(function (r, i) { lines.push((i + 1) + '. ' + r); });
    return lines.join('\n');
  }
  function postureStepsHTML(f) {
    return '<ol class="pt-steps">' + f.items.map(function (it, i) {
      const ex = it.ex ? exMap[it.ex] : null;
      return '<li class="pt-step"><span class="pt-step-no">' + (i + 1) + '</span>' +
        '<div class="pt-step-main"><b>' + esc(it.name) + '<em>' + it.sec + ' 秒</em></b>' +
        '<span>' + esc(it.sub || '') + '</span>' +
        (ex ? '<button type="button" class="pt-step-ex" data-action="open-ex" data-id="' + ex.id + '">' + icon('play') + '看「' + ex.name + '」动态示范</button>' : '') +
        '</div></li>';
    }).join('') + '</ol>';
  }
  function postureCardHTML(f) {
    const P = window.FitPosture;
    return '<button type="button" class="pt-card tone-' + f.tone + (state.postureCase === f.id ? ' on' : '') + '" data-action="open-posture" data-id="' + f.id + '">' +
      '<span class="ptc-top"><span class="ptc-ico">' + icon(f.icon) + '</span><span class="ptc-meta">' + P.flowMins(f) + ' 分钟 · ' + f.items.length + ' 步</span></span>' +
      '<b class="ptc-name">' + f.name + '</b>' +
      '<span class="ptc-case">' + f.caseName + '</span>' +
      '<span class="ptc-intro">' + esc(f.intro) + '</span>' +
      '<span class="ptc-go">看流程 · 开始舒缓' + icon('arrow-right') + '</span></button>';
  }
  function acuCardHTML(a) {
    return '<div class="acu-card">' +
      '<div class="acu-head"><b>' + a.name + '</b><span class="acu-tag">' + a.tag + '</span></div>' +
      '<dl class="acu-dl">' +
      '<div><dt>在哪</dt><dd>' + a.where + '</dd></div>' +
      '<div><dt>怎么按</dt><dd>' + a.how + '</dd></div>' +
      '<div><dt>感觉</dt><dd>' + a.feel + '</dd></div>' +
      '<div class="acu-care"><dt>注意</dt><dd>' + a.care + '</dd></div>' +
      '</dl></div>';
  }
  function viewPosture() {
    const P = window.FitPosture;
    if (!P) return topbar({ eyebrow: '体态训练', title: '颈部舒缓', sub: '数据加载中…', right: '' }) + footNote();
    const sel = P.pickFor(state.postureCase);
    const cases = P.FLOWS.map(function (f) {
      const on = f.id === sel.id;
      return '<button type="button" class="pt-case' + (on ? ' active' : '') + '" data-action="posture-case" data-val="' + f.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="ptc-ico">' + icon(f.icon) + '</span><span class="ptcn"><b>' + f.short + '</b><small>' + f.caseName.split(' · ')[1] + '</small></span></button>';
    }).join('');
    const hero = '<section class="card pt-hero tone-' + sel.tone + '">' +
      '<div class="pt-hero-main">' +
      '<span class="pt-hero-tag">' + icon('heart') + '当前情况 · ' + sel.caseName + '</span>' +
      '<h2>' + sel.name + ' · 约 ' + P.flowMins(sel) + ' 分钟</h2>' +
      '<p>' + esc(sel.intro) + '</p>' +
      '<div class="pt-hero-meta"><span>' + icon('timer') + sel.items.length + ' 个步骤 · 共 ' + P.flowSec(sel) + ' 秒</span><span>' + icon('body') + '坐着站着都能做 · 无需器械</span></div>' +
      '<div class="pt-hero-actions"><button type="button" class="btn btn-primary" data-action="posture-start" data-id="' + sel.id + '">' + icon('play') + '开始舒缓</button>' +
      '<button type="button" class="btn btn-ghost" data-action="open-posture" data-id="' + sel.id + '">' + icon('list') + '先看步骤</button></div>' +
      '</div>' +
      '<div class="pt-hero-side"><b>' + icon('bulb') + '1 分钟自测：你更像哪一种？</b><ul>' +
      '<li><span>落枕</span>醒来就卡住，往一侧转头就痛</li>' +
      '<li><span>受风</span>后颈发紧发凉，吹空调 / 湿头发睡醒后加重</li>' +
      '<li><span>低头族</span>下午开始发僵，肩上像背了石头</li>' +
      '<li><span>睡前</span>不太痛但整天紧，想把肩颈松开好入睡</li>' +
      '</ul><em>拿不准就先做「落枕急救」，动作最温和；所有流程都只在不痛的范围内活动。</em></div>' +
      '</section>';
    return topbar({
      eyebrow: '体态训练 · 颈部舒缓',
      title: '脖子僵了，先松一松，再慢慢动',
      sub: '落枕 / 睡觉受风 / 低头僵硬：先选情况，跟着 3–5 分钟流程做；下面这本手册记着不用去医院的按摩小诀窍',
      right: '<span class="pill accent">' + icon('heart') + '无需器械 · 坐着就能做</span>'
    }) +
      '<button type="button" class="train-back" data-action="nav" data-view="home">' + icon('arrow-left') + '<span>返回首页</span><small>体态训练 · 颈部舒缓</small></button>' +
      '<div class="pt-cases">' + cases + '</div>' + hero +
      '<div class="hub-sec-head"><h2><span class="dot"></span>颈部舒缓流程</h2><span>' + P.FLOWS.length + ' 套 · 点开看步骤或直接开始</span></div>' +
      '<div class="pt-grid">' + P.FLOWS.map(postureCardHTML).join('') + '</div>' +
      '<div class="hub-sec-head pt-manual-head"><h2><span class="dot"></span>按摩小诀窍 · 手册</h2>' +
      '<button type="button" class="pt-copy" data-action="posture-print">' + icon('add-square') + '复制手册到备忘录</button></div>' +
      '<div class="acu-grid">' + P.ACU.map(acuCardHTML).join('') + '</div>' +
      '<div class="hub-sec-head"><h2><span class="dot"></span>手法小窍门 · 日常护理</h2><span>' + P.TIPS.length + ' 条 · 不用去医院</span></div>' +
      '<div class="pt-tips">' + P.TIPS.map(function (t) {
        return '<div class="pt-tip"><span class="ptt-ico">' + icon(t.icon) + '</span><div><b>' + t.title + '</b><p>' + t.text + '</p></div></div>';
      }).join('') + '</div>' +
      '<div class="card pt-warn"><b>' + icon('alert') + '这些情况别自己按，先去医院</b><ul>' + P.REDFLAGS.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ul>' +
      '<p class="pt-warn-note">以上是日常自我舒缓的护理建议，不能替代医生诊断；症状明显、反复发作或伴有麻木无力时请及时就医。</p></div>' +
      footNote();
  }
  function postureSheetHTML(f) {
    const P = window.FitPosture;
    const toneCls = ' tone-' + f.tone;
    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div><div class="sheet-panel" role="dialog" aria-modal="true" aria-label="' + esc(f.name) + ' 舒缓流程">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">颈部舒缓</span><span class="pill accent">约 ' + P.flowMins(f) + ' 分钟</span></div>' +
      '<div class="sheet-scroll">' +
      '<div class="pt-sheet-hero' + toneCls + '"><span class="ptc-ico">' + icon(f.icon) + '</span><div><b>' + f.name + '</b><span>' + f.caseName + '</span>' +
      '<div class="wsh-tags"><span class="wsh-tag">' + f.items.length + ' 个步骤 · 共 ' + P.flowSec(f) + ' 秒</span><span class="wsh-tag">无需器械</span></div></div></div>' +
      '<p class="plan-desc">' + esc(f.intro) + '</p>' +
      '<div class="plan-suit">' + icon('info') + '<div><b>舒缓提示：</b>' + f.tips.join(' ') + '</div></div>' +
      '<div class="ex-sec"><h4><span class="h-ico">' + icon('list') + '</span>跟练步骤<span class="h-count">' + f.items.length + ' 个步骤 · 跟着计时器做</span></h4>' + postureStepsHTML(f) + '</div>' +
      '</div>' +
      '<div class="sheet-cta"><div class="cta-info"><b>' + f.name + '</b><span>约 ' + P.flowMins(f) + ' 分钟 · ' + f.items.length + ' 个步骤</span></div>' +
      '<button class="btn btn-primary" data-action="posture-start" data-id="' + f.id + '">' + icon('play') + '开始舒缓</button></div>' +
      '</div></div>';
  }
  function postureQueue(f) {
    const q = [];
    (f.items || []).forEach(function (it) {
      const ex = it.ex ? exMap[it.ex] : null;
      const step = { type: 'ex', sec: Math.max(15, Number(it.sec) || 30), name: it.name, sub: it.sub || '', cues: (it.cues || []).slice(0, 3) };
      if (ex) step.exId = ex.id;
      q.push(step);
    });
    return q;
  }
  function startPostureFlow(id) {
    const P = window.FitPosture;
    const f = P && P.byId(id);
    if (!f) return;
    const q = postureQueue(f);
    if (!q.length) return;
    startSession({ title: '颈部舒缓 · ' + f.name, queue: q, rate: 2.6, theme: 'lime', meta: { kind: 'posture', id: f.id } });
  }

  /* ================= 教练跟练 · 拉伸按摩馆 · 专项热身（js/studio.js → window.FitStudio） ================= */
  function studioEntryHTML() {
    const S = window.FitStudio;
    if (!S) return '';
    const n = S.counts();
    return '<div class="st-entries">' +
      '<button type="button" class="st-entry st-coach" data-action="nav" data-view="coach">' +
        '<span class="ste-ico">' + icon('sparkle') + '</span>' +
        '<span class="ste-main"><b>教练跟练 · ' + n.coaches + ' 位 AI 教练</b><small>' + n.courses + ' 套带练课：体态修复 / 力量增肌 / 燃脂活力 / 康复拉伸 / 拉力绳塑形 / 睡前安神</small></span>' +
        '<span class="ste-go">选教练' + icon('arrow-right') + '</span></button>' +
      '<button type="button" class="st-entry st-relax" data-action="nav" data-view="relax">' +
        '<span class="ste-ico">' + icon('heart') + '</span>' +
        '<span class="ste-main"><b>拉伸按摩馆 · ' + n.relaxAreas + ' 个部位</b><small>颈 · 胸 · 腰 · 背 · 大臂 · 小臂 · 腿：' + n.stretch + ' 个拉伸 + ' + n.massage + ' 个自我按摩手法</small></span>' +
        '<span class="ste-go">去拉伸' + icon('arrow-right') + '</span></button>' +
      '</div>';
  }

  /* ---------- 专项热身（徒手完善 / 拉力绳热身 / 哑铃标准动作校准 / 拉伸热身） ---------- */
  function studioWarmCardsHTML() {
    const S = window.FitStudio;
    if (!S) return '';
    const cards = S.WARM.map(function (r) {
      const eqName = S.EQUIP_NAME[r.equip] || '徒手';
      return '<button type="button" class="sw-card tone-' + r.tone + '" data-action="studio-warm-open" data-id="' + r.id + '">' +
        '<span class="swc-top"><span class="swc-ico">' + icon(r.icon || 'flame') + '</span><span class="swc-eq">' + eqName + '</span><span class="swc-mins">' + icon('timer') + '约 ' + S.warmMins(r) + ' 分钟</span></span>' +
        '<span class="swc-name">' + r.name + '</span>' +
        '<span class="swc-sub">' + r.sub + '</span>' +
        '<span class="swc-foot"><span>' + r.items.length + ' 个动作 · ' + S.warmSec(r) + ' 秒</span><span class="swc-go">看流程' + icon('arrow-right') + '</span></span></button>';
    }).join('');
    return '<div class="hub-sec-head sw-head"><h2><span class="dot"></span>专项热身 · 徒手 / 拉力绳 / 哑铃 / 拉伸</h2><span>' + S.WARM.length + ' 套 · 补全关节与标准动作</span></div>' +
      '<div class="sw-grid">' + cards + '</div>';
  }
  function studioWarmSheetHTML(r) {
    const S = window.FitStudio;
    const eqName = S.EQUIP_NAME[r.equip] || '徒手';
    const rows = r.items.map(function (it, i) {
      const info = S.itemInfo(it.ref || it.ex);
      if (!info) return '';
      const cue = it.cue || info.cues[0] || '';
      const inner = '<span class="ws-no">' + pad2(i + 1) + '</span>' +
        '<span class="ws-main"><b>' + esc(info.name) + ' <i>' + (Number(it.sec) || 30) + ' 秒</i></b><small>' + esc(cue) + '</small></span>';
      return '<li>' + (info.exId ? '<button type="button" class="ws-btn" data-action="open-ex" data-id="' + info.exId + '">' + inner + '<span class="ws-go">' + icon('arrow-right') + '</span></button>' : '<div class="ws-btn">' + inner + '</div>') + '</li>';
    }).join('');
    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div><div class="sheet-panel" role="dialog" aria-modal="true" aria-label="' + esc(r.name) + ' 专项热身">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">专项热身</span><span class="pill accent">约 ' + S.warmMins(r) + ' 分钟</span></div>' +
      '<div class="sheet-scroll">' +
      '<div class="sw-sheet-hero tone-' + r.tone + '"><span class="swc-ico">' + icon(r.icon || 'flame') + '</span><div><b>' + r.name + '</b><span>' + r.sub + '</span>' +
      '<div class="wsh-tags"><span class="wsh-tag">' + eqName + '</span><span class="wsh-tag">' + r.items.length + ' 个动作 · 共 ' + S.warmSec(r) + ' 秒</span></div></div></div>' +
      '<p class="plan-desc">' + r.intro + '</p>' +
      '<div class="plan-suit">' + icon('info') + '<div><b>热身提示：</b>' + r.tips.join(' ') + '</div></div>' +
      '<div class="ex-sec"><h4><span class="h-ico">' + icon('list') + '</span>热身流程<span class="h-count">' + r.items.length + ' 个动作 · 连续做完</span></h4><ol class="warm-steps">' + rows + '</ol></div>' +
      '</div>' +
      '<div class="sheet-cta"><div class="cta-info"><b>' + r.name + '</b><span>约 ' + S.warmMins(r) + ' 分钟 · ' + r.items.length + ' 个动作</span></div>' +
      '<button class="btn btn-primary" data-action="studio-warm-start" data-id="' + r.id + '">' + icon('play') + '开始热身</button></div>' +
      '</div></div>';
  }
  function startStudioWarm(id) {
    const S = window.FitStudio;
    const r = S && S.warmById(id);
    if (!r) return;
    const q = S.warmQueue(r);
    if (!q.length) return;
    startSession({ title: '专项热身 · ' + r.name, queue: q, rate: 3.6, theme: 'amber', meta: { kind: 'studio-warm', id: r.id } });
  }

  /* ---------- 拓展拉力绳动作（难度由低到高） ---------- */
  function studioBandListHTML() {
    const S = window.FitStudio;
    if (!S) return '';
    const groups = [1, 2, 3].map(function (d) {
      const list = S.BAND.filter(function (b) { return b.diff === d; });
      const cards = list.map(function (b) {
        return '<button type="button" class="sb-card" data-action="studio-band-open" data-id="' + b.id + '">' +
          '<span class="sbc-top"><span class="sb-diff d' + b.diff + '">' + S.DIFF_NAME[b.diff] + '</span><span class="sb-part">' + S.PART_NAME[b.part] + '</span><span class="sb-load lv' + b.diff + '">阻力 ' + b.load.level + ' · ' + b.load.kg + ' kg</span></span>' +
          '<b class="sbc-name">' + b.name + '</b><span class="sbc-target">' + b.targets + '</span>' +
          '<span class="sbc-meta"><span>' + icon('band') + '幅度约 ' + b.amp.deg + '°</span><span>' + icon('timer') + b.rec + '</span></span>' +
          '<span class="sbc-go">看标准动作' + icon('arrow-right') + '</span></button>';
      }).join('');
      return '<div class="sb-group"><div class="sb-diff-head"><span class="sb-diff d' + d + '">' + S.DIFF_NAME[d] + '</span><span>' + list.length + ' 个动作</span><i></i></div><div class="sb-grid">' + cards + '</div></div>';
    }).join('');
    return '<div class="sec-head" id="band-plus"><div><h2><span class="dot"></span>拓展拉力绳动作 · 由易到难</h2><div class="sec-sub">在 ' + listByGear('band').length + ' 个基础动作之上再加 ' + S.BAND.length + ' 个：入门 → 进阶 → 高阶逐级加阻力，每个动作都标了阻力与标准幅度</div></div></div>' + groups;
  }
  function studioBandSheetHTML(b) {
    const S = window.FitStudio;
    const steps = b.steps.map(function (s) { return '<li><span>' + s + '</span></li>'; }).join('');
    const cues = b.cues.map(function (c) { return '<li>' + icon('check') + '<span>' + c + '</span></li>'; }).join('');
    const mistakes = b.mistakes.map(function (m) {
      const parts = m.split('→');
      return '<li><span class="m-x">' + icon('x') + '</span><span><b>' + (parts[0] || '').trim() + '</b>' +
        (parts[1] ? ' <span class="m-fix">→ ' + parts.slice(1).join('→').trim() + '</span>' : '') + '</span></li>';
    }).join('');
    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div><div class="sheet-panel" role="dialog" aria-modal="true" aria-label="' + esc(b.name) + ' 标准动作">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">拓展拉力绳动作</span><span class="pill">' + S.DIFF_NAME[b.diff] + '</span></div>' +
      '<div class="sheet-scroll">' +
      '<div class="ex-hero part-' + b.part + '"><div class="eh-glyph">' + icon('band') + '</div>' +
      '<div class="eh-tags"><span class="eh-tag">' + S.PART_NAME[b.part] + '</span><span class="eh-tag">' + S.DIFF_NAME[b.diff] + '</span><span class="eh-tag eh-load">阻力 ' + b.load.level + '</span></div>' +
      '<h2>' + b.name + '</h2><div class="eh-targets">' + b.targets + '</div></div>' +
      '<p class="plan-desc">' + b.intro + '</p>' +
      '<div class="info-grid has-load">' +
      '<div class="info-cell"><div class="ic-label">' + icon('list') + '建议组次</div><div class="ic-val">' + b.rec + '</div></div>' +
      '<div class="info-cell"><div class="ic-label">' + icon('bolt') + '难度</div><div class="ic-val">' + S.DIFF_NAME[b.diff] + '</div></div>' +
      '<div class="info-cell"><div class="ic-label">' + icon('band') + '所需器械</div><div class="ic-val">' + b.gear + '</div></div>' +
      '<div class="info-cell load-cell"><div class="ic-label">' + icon('band') + '建议阻力</div><div class="ic-val">' + b.load.level + ' · ' + b.load.lb + ' lb（约 ' + b.load.kg + ' kg）</div><div class="ic-note">' + b.load.note + '</div></div>' +
      '</div>' +
      '<div class="sb-amp"><span class="sba-no">' + b.amp.deg + '°</span><div><b>标准幅度</b><p>' + b.amp.from + ' → ' + b.amp.to + '</p><small>' + b.amp.note + '</small></div></div>' +
      '<div class="ex-sec"><h4><span class="h-ico">' + icon('list') + '</span>标准动作步骤<span class="h-count">' + b.steps.length + ' 步</span></h4><ol class="steps">' + steps + '</ol></div>' +
      '<div class="ex-sec"><h4><span class="h-ico">' + icon('check') + '</span>发力与标准提示</h4><ul class="cues">' + cues + '</ul></div>' +
      '<div class="ex-sec"><h4><span class="h-ico">' + icon('x') + '</span>常见错误</h4><ul class="mistakes">' + mistakes + '</ul></div>' +
      '<div class="plan-suit">' + icon('info') + '<div><b>呼吸：</b>' + b.breath + '</div></div>' +
      '</div>' +
      '<div class="sheet-cta"><div class="cta-info"><b>' + b.name + '</b><span>' + b.rec + ' · ' + S.DIFF_NAME[b.diff] + '</span></div>' +
      '<button class="btn btn-primary" data-action="studio-band-start" data-id="' + b.id + '">' + icon('play') + '跟练 3 组</button></div>' +
      '</div></div>';
  }
  function startBandMove(id) {
    const S = window.FitStudio;
    const b = S && S.bandById(id);
    if (!b) return;
    const q = [];
    for (let i = 0; i < 3; i++) {
      q.push({ type: 'ex', sec: b.perSet, name: b.name, sub: '第 ' + (i + 1) + ' / 3 组 · ' + b.targets, cues: b.cues.slice(0, 2) });
      if (i < 2) q.push({ type: 'rest', sec: 20, name: '组间休息', sub: '调整呼吸，准备下一组', cues: [b.breath] });
    }
    startSession({ title: b.name + ' · 3 组跟练', queue: q, rate: b.kcal, theme: 'lime', meta: { kind: 'studio-band', id: b.id } });
  }

  /* ---------- 拉伸按摩馆（7 个部位：拉伸 + 自我按摩；20 个拉伸做成可点击卡片页） ---------- */
  /* 20 个拉伸卡片页的单张卡片：点开看步骤弹层（open-relax） */
  function rlXCardHTML(it, no) {
    const hasDemo = it.ex && exMap[it.ex];
    return '<button type="button" class="rl-xcard tone-' + (it.areaTone || 'lime') + '" data-action="open-relax" data-id="' + it.id + '" aria-label="' + esc(it.name) + '，点击看步骤">' +
      '<span class="rlx-top"><i class="rlx-no">' + pad2(no) + '</i><span class="rlx-part">' + icon(it.areaIcon || 'heart') + it.areaName + '</span>' +
      (hasDemo ? '<em class="rlx-demo">' + icon('motion') + '示范</em>' : '') + '</span>' +
      '<b class="rlx-name">' + it.name + '</b>' +
      '<span class="rlx-sub">' + (it.sub || '') + '</span>' +
      '<span class="rlx-foot"><span class="rlx-sec">' + icon('timer') + it.sec + ' 秒</span><span class="rlx-go">看步骤' + icon('arrow-right') + '</span></span>' +
      '</button>';
  }
  /* 部位分区里的动作卡：也改成可点击（open-relax 弹层看步骤） */
  function rlCardHTML(it) {
    const kindName = it.kind === 'massage' ? '自我按摩' : '拉伸';
    const hasDemo = it.ex && exMap[it.ex];
    return '<button type="button" class="rl-card ' + it.kind + '" data-action="open-relax" data-id="' + it.id + '" aria-label="' + esc(it.name) + '，点击看步骤">' +
      '<span class="rl-head"><span class="rl-kind">' + kindName + '</span><b>' + it.name + '</b><span class="rl-sec">' + icon('timer') + it.sec + ' 秒</span></span>' +
      '<span class="rl-sub">' + (it.sub || '') + '</span>' +
      '<span class="rl-foot"><span class="rl-mini">' + it.steps.length + ' 步 · ' + (it.cues ? it.cues.length : 0) + ' 个提示' + (hasDemo ? ' · 带动态示范' : '') + '</span><span class="rl-go">看步骤' + icon('arrow-right') + '</span></span>' +
      '</button>';
  }
  /* 20 个拉伸卡片页：一页看完所有拉伸，点卡片打开步骤弹层 */
  function rlStretchDeckHTML() {
    const S = window.FitStudio;
    const list = S && S.relaxAll ? S.relaxAll('stretch') : [];
    if (!list.length) return '';
    return '<div class="hub-sec-head"><h2><span class="dot"></span>' + list.length + ' 个拉伸 · 点卡片看步骤</h2><span>点任意卡片看分步做法 / 提示 / 感觉，可单独跟练；带动态示范的还能看动作</span></div>' +
      '<div class="rl-deck">' + list.map(function (it, i) { return rlXCardHTML(it, i + 1); }).join('') + '</div>';
  }
  /* 拉伸 / 按摩详情弹层：步骤、注意事项、做到位的感觉、动态示范、跟练这一步 */
  function relaxSheetHTML(it) {
    const S = window.FitStudio;
    const area = (S && S.relaxArea(it.area)) || { name: it.areaName || '', tone: it.areaTone || 'lime', icon: it.areaIcon || 'heart' };
    const kindName = it.kind === 'massage' ? '自我按摩' : '拉伸';
    const hasDemo = it.ex && exMap[it.ex];
    const steps = it.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('');
    const cues = (it.cues || []).map(function (c) { return '<li>' + icon('check') + '<span>' + c + '</span></li>'; }).join('');
    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div><div class="sheet-panel" role="dialog" aria-modal="true" aria-label="' + esc(it.name) + ' ' + kindName + '详情">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">' + kindName + '详情</span><span class="pill accent">' + icon('timer') + it.sec + ' 秒</span></div>' +
      '<div class="sheet-scroll">' +
      '<div class="rls-hero tone-' + area.tone + '">' +
      '<span class="rls-ico">' + icon(area.icon) + '</span>' +
      '<div class="rls-main"><span class="rls-tags"><span class="rls-tag kind ' + it.kind + '">' + kindName + '</span><span class="rls-tag">' + icon('target') + area.name + '</span>' +
      (hasDemo ? '<span class="rls-tag demo">' + icon('motion') + '动态示范</span>' : '') + '</span>' +
      '<h2>' + it.name + '</h2><p>' + (it.sub || '') + '</p></div></div>' +
      '<div class="rls-sec"><h4>' + icon('list') + '怎么做<em>' + it.steps.length + ' 步</em></h4><ol class="rls-steps">' + steps + '</ol></div>' +
      (cues ? '<div class="rls-sec"><h4>' + icon('shield') + '注意事项</h4><ul class="rls-cues">' + cues + '</ul></div>' : '') +
      (it.feel ? '<div class="rls-feel">' + icon('heart') + '<div><b>做到位的感觉</b><span>' + it.feel + '</span></div></div>' : '') +
      '<div class="rls-tip">' + icon('bulb') + '<span>' + (hasDemo ? '点「看示范」先看一遍动态示范，或直接「跟练这一步」跟着计时与口令做；出现刺痛、麻木立即停止。' : '点「跟练这一步」跟着计时与口令做；动作放慢配合呼吸，出现刺痛、麻木立即停止。') + '</span></div>' +
      '</div>' +
      '<div class="sheet-cta"><div class="cta-info"><b>' + it.name + '</b><span>' + area.name + ' · ' + kindName + ' · ' + it.sec + ' 秒</span></div>' +
      (hasDemo ? '<button type="button" class="btn btn-ghost btn-sm" data-action="open-ex" data-id="' + it.ex + '">' + icon('motion') + '看示范</button>' : '') +
      '<button type="button" class="btn btn-primary" data-action="relax-item-start" data-val="' + it.id + '">' + icon('play') + '跟练这一步</button></div>' +
      '</div></div>';
  }
  function viewRelax() {
    const S = window.FitStudio;
    if (!S) return topbar({ eyebrow: '拉伸按摩馆', title: '拉伸与自我按摩', sub: '数据加载中…', right: '' }) + footNote();
    const cur = S.relaxArea(state.relaxArea) || S.RELAX[0];
    const tabs = S.RELAX.map(function (a) {
      const on = a.key === cur.key;
      return '<button type="button" class="rl-tab tone-' + a.tone + (on ? ' active' : '') + '" data-action="relax-area" data-val="' + a.key + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="rlt-ico">' + icon(a.icon) + '</span><b>' + a.name + '</b><em>' + a.items.length + ' 项</em></button>';
    }).join('');
    const m = S.relaxMins(cur);
    const cards = cur.items.map(rlCardHTML).join('');
    return topbar({
      eyebrow: '拉伸按摩馆 · 跟着做就行',
      title: '拉伸 + 自我按摩，按部位来',
      sub: S.RELAX.length + ' 个部位 · ' + S.counts().stretch + ' 个拉伸动作 + ' + S.counts().massage + ' 个按摩手法：每个动作都写清楚怎么做、什么感觉算到位、哪些情况不能按',
      right: '<span class="pill accent">' + icon('heart') + '共 ' + S.counts().relaxItems + ' 个动作</span>'
    }) +
      '<button type="button" class="train-back" data-action="nav" data-view="home">' + icon('arrow-left') + '<span>返回首页</span><small>拉伸按摩馆</small></button>' +
      '<div class="rl-tabs" role="tablist">' + tabs + '</div>' +
      '<section class="rl-hero tone-' + cur.tone + '">' +
      '<div class="rlh-main"><span class="rlh-ico">' + icon(cur.icon) + '</span><div class="rlh-txt"><span class="rlh-en">' + cur.en + '</span><h2>' + cur.name + ' · ' + cur.items.length + ' 个动作</h2><p>' + cur.intro + '</p>' +
      '<ul class="rlh-tips">' + cur.tips.map(function (t) { return '<li>' + icon('check') + '<span>' + t + '</span></li>'; }).join('') + '</ul></div></div>' +
      '<div class="rlh-side"><div class="rlh-time"><b>' + m + '</b><span>分钟 · 整个部位</span></div>' +
      '<button type="button" class="btn btn-primary" data-action="relax-start" data-val="' + cur.key + '">' + icon('play') + '跟练' + cur.name + '全套</button>' +
      '<small>' + cur.items.length + ' 个动作连做 · 约 ' + S.relaxSec(cur) + ' 秒</small></div>' +
      '</section>' +
      rlStretchDeckHTML() +
      '<div class="hub-sec-head"><h2><span class="dot"></span>' + cur.name + ' · 全部动作（点开看步骤）</h2><span>先拉伸再按摩，力度以酸胀不痛为准 · ' + cur.items.length + ' 张卡片</span></div>' +
      '<div class="rl-grid">' + cards + '</div>' +
      '<div class="card rl-notes"><b>' + icon('shield') + '拉伸与按摩通用原则</b><ul>' +
      '<li>拉伸保持 20–30 秒、配合深呼吸，不弹震不硬压；两侧时间对称。</li>' +
      '<li>拉伸感是「拉长、微酸」，出现刺痛、麻木、放射痛立即停止。</li>' +
      '<li>按摩力度由轻到重，以酸胀能忍受为准；酸点按住 3–5 秒再放松。</li>' +
      '<li>急性扭伤、红肿发热、皮肤破损、发热或疑似骨折时不要按摩，先就医。</li>' +
      '<li>孕期、骨质疏松、静脉曲张或正在服抗凝药的人，按摩前请先咨询医生。</li></ul></div>' +
      '<div class="hub-sec-head"><h2><span class="dot"></span>拉伸讲堂 · 先懂再拉</h2><span>' + (S.TEACH ? S.TEACH.length : 0) + ' 个必读小知识：作用 / 方式 / 时机 / 力度 / 顺序 / 误区 / 禁忌 / 久坐急救</span></div>' +
      '<div class="rl-teach">' + (S.TEACH || []).map(function (t) {
        return '<div class="rt-card tone-' + t.tone + '">' +
          '<span class="rt-ico">' + icon(t.icon) + '</span>' +
          '<div class="rt-main"><b>' + t.title + '</b><em>' + t.sub + '</em>' +
          '<ul>' + t.points.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ul></div></div>';
      }).join('') + '</div>' +
      footNote();
  }
  function startRelaxArea(key) {
    const S = window.FitStudio;
    const a = S && S.relaxArea(key);
    if (!a) return;
    const q = S.relaxQueue(key);
    if (!q.length) return;
    startSession({ title: '拉伸按摩 · ' + a.name + '全套', queue: q, rate: 2.6, theme: 'teal', meta: { kind: 'relax-area', id: a.key } });
  }
  function startRelaxItem(id) {
    const S = window.FitStudio;
    const it = S && S.relaxItem(id);
    if (!it) return;
    const q = S.relaxItemQueue(id);
    if (!q.length) return;
    startSession({ title: '拉伸按摩 · ' + it.name, queue: q, rate: 2.4, theme: 'teal', meta: { kind: 'relax-item', id: id } });
  }

  /* ---------- 教练跟练：6 位 AI 教练 × 18 套带练课 ---------- */
  function viewCoach() {
    const S = window.FitStudio;
    if (!S) return topbar({ eyebrow: '教练跟练', title: 'AI 教练陪你练', sub: '数据加载中…', right: '' }) + footNote();
    const c = S.coachById(state.coach) || S.COACHES[0];
    const personaName = window.FitVoice && window.FitVoice.personaById ? window.FitVoice.personaById(c.persona) : '温柔女声';
    const cards = S.COACHES.map(function (x) {
      const on = x.id === c.id;
      return '<button type="button" class="coach-card tone-' + x.tone + (on ? ' active' : '') + '" data-action="coach-pick" data-val="' + x.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="cc-av">' + icon(x.icon) + '</span>' +
        '<span class="cc-main"><b>' + x.name + '</b><span class="cc-title">' + x.title + '</span><span class="cc-tag">' + x.tag + ' · ' + x.courses.length + ' 套课</span></span>' +
        '<span class="cc-pick">' + (on ? icon('check') : '') + '</span></button>';
    }).join('');
    const courses = S.coursesOf(c).map(function (co) {
      const q = S.courseQueue(co.id);
      const names = q.map(function (s) { return s.name; });
      return '<div class="coach-course tone-' + c.tone + '">' +
        '<div class="coc-head"><span class="coc-lv">' + co.level + '</span><div class="coc-title"><b>' + co.name + '</b><span>' + co.mins + ' 分钟 · ' + q.length + ' 个动作 · 约 ' + (Math.round(S.courseSec(co) / 60 * 10) / 10) + ' 分钟带练</span></div></div>' +
        '<p class="coc-desc">' + co.desc + '</p>' +
        '<div class="coc-flow">' + names.map(function (n) { return '<span>' + n + '</span>'; }).join('') + '</div>' +
        '<div class="coc-actions"><button type="button" class="btn btn-primary btn-sm" data-action="coach-start" data-val="' + co.id + '">' + icon('play') + '跟' + c.name + '练这套</button></div>' +
        '</div>';
    }).join('');
    return topbar({
      eyebrow: '教练跟练 · AI 教练团',
      title: '选一位教练，跟着练',
      sub: S.COACHES.length + ' 位 AI 教练各有风格与人设：点教练头像切换，选一套课开始跟练，口令语音会同步换成这位教练的音色',
      right: '<span class="pill accent">' + icon('sparkle') + S.COACHES.length + ' 位教练 · ' + S.counts().courses + ' 套课</span>'
    }) +
      '<button type="button" class="train-back" data-action="nav" data-view="home">' + icon('arrow-left') + '<span>返回首页</span><small>教练跟练</small></button>' +
      '<div class="coach-grid">' + cards + '</div>' +
      '<section class="coach-stage tone-' + c.tone + '">' +
      '<div class="cs-hero"><span class="cs-av">' + icon(c.icon) + '</span>' +
      '<div class="cs-info"><span class="cs-kicker">' + c.title + ' · ' + c.tag + '</span><h2>' + c.name + '</h2>' +
      '<p class="cs-motto">「' + c.motto + '」</p><p class="cs-intro">' + c.intro + '</p>' +
      '<div class="cs-tags"><span>' + icon('voice') + '讲解人：' + personaName + '</span><span>' + icon('target') + '擅长：' + c.good + '</span></div></div></div>' +
      '<div class="cs-hello">' + icon('voice') + '<span>' + c.name + '：' + c.hello + '</span></div>' +
      '<div class="hub-sec-head"><h2><span class="dot"></span>' + c.name + '的跟练课</h2><span>' + c.courses.length + ' 套 · 点开始即进入跟练播放器</span></div>' +
      '<div class="coach-courses">' + courses + '</div>' +
      '</section>' +
      footNote();
  }
  function startCoachCourse(id) {
    const S = window.FitStudio;
    const f = S && S.courseById(id);
    if (!f) return;
    const c = f.coach, co = f.course;
    const q = S.courseQueue(id);
    if (!q.length) return;
    if (window.FitVoice && window.FitVoice.setPersona) {
      try { window.FitVoice.setPersona(c.persona); } catch (err) { /* ignore */ }
    }
    startSession({ title: c.name + '教练 · ' + co.name, queue: q, rate: c.rate, theme: c.theme, meta: { kind: 'coach', id: co.id } });
    if (voiceRead() && voiceAvailable()) {
      if (window.FitVoice.holdCaptions) window.FitVoice.holdCaptions(2800);
      window.FitVoice.say(c.hello);
    }
  }

  /* ================= 知识 ================= */
  function viewKnowledge() {
    const tabs = [
      { key: 'diet', label: '饮食', icon: 'food' },
      { key: 'cards', label: '知识卡片', icon: 'book' },
      { key: 'calc', label: '算一算', icon: 'calc' },
      { key: 'quiz', label: '小测', icon: 'quiz' }
    ].map((t) => '<button class="' + (state.kTab === t.key ? 'active' : '') + '" data-action="k-tab" data-tab="' + t.key + '">' + icon(t.icon) + t.label + '</button>').join('');

    let body = '';
    if (state.kTab === 'diet') body = dietViewHTML();
    else if (state.kTab === 'cards') body = knowledgeCardsHTML();
    else if (state.kTab === 'calc') body = knowledgeCalcHTML();
    else body = knowledgeQuizHTML();

    return topbar({
      eyebrow: '知识 · 身材管理',
      title: '懂原理，才不会被「7 天瘦 10 斤」割韭菜',
      sub: '减脂餐 / 增肌餐搭配 + 12 张知识卡 + 热量计算器 + 5 道小测，全部围绕可持续的身材管理',
      right: ''
    }) + postureEntryHTML() + studioEntryHTML() + '<div class="subtabs">' + tabs + '</div><div id="k-body">' + body + '</div>' + footNote();
  }

  function knowledgeCardsHTML() {
    return '<div class="topics-grid">' + KNOW_TOPICS.map((t, i) => {
      const open = !!state.openTopics[t.id];
      return '<div class="topic' + (open ? ' open' : '') + '" id="topic-' + t.id + '">' +
        '<button class="topic-head" data-action="toggle-topic" data-id="' + t.id + '" aria-expanded="' + open + '">' +
        '<div class="topic-top"><span class="tag">' + t.tag + '</span><span class="t-right">' + t.read + '<span class="topic-chev">' + icon('chevron-down') + '</span></span></div>' +
        '<h3>' + t.title + '</h3><div class="t-summary">' + t.summary + '</div></button>' +
        '<div class="topic-body"><ul>' + t.points.map((p) => '<li><span>' + p + '</span></li>').join('') + '</ul>' +
        '<div class="topic-action"><b>今天就能做：</b>' + t.action + '</div></div></div>';
    }).join('') + '</div>';
  }

  function knowledgeCalcHTML() {
    const u = state.user;
    const acts = [
      [1.2, '久坐 · 几乎不运动'], [1.375, '轻度活动 · 每周 1–3 次训练'], [1.55, '中度活动 · 每周 3–5 次训练'], [1.725, '高度活动 · 每周 6–7 次训练']
    ];
    const segBtn = (key, val, label) => '<button type="button" class="' + (String(u[key]) === String(val) ? 'active' : '') + '" data-action="set-user" data-key="' + key + '" data-val="' + val + '">' + label + '</button>';
    return '<div class="calc-layout">' +
      '<div class="card calc-form"><h3>输入你的身体数据</h3><div class="cf-sub">' + (CLOUD.on ? '只用于估算；登录后随档案同步到你的云端账号，未登录或未开启同步时只保存在本机' : '只用于估算，不会上传到任何服务器') + '</div>' +
      '<div class="field"><label>性别</label><div class="seg">' + segBtn('sex', 'f', '女') + segBtn('sex', 'm', '男') + '</div></div>' +
      '<div class="field-row"><div class="field"><label for="calc-age">年龄</label><div class="input-wrap"><input class="input" id="calc-age" type="number" inputmode="numeric" min="12" max="90" value="' + esc(u.age) + '"><span class="unit">岁</span></div></div>' +
      '<div class="field"><label for="calc-height">身高</label><div class="input-wrap"><input class="input" id="calc-height" type="number" inputmode="decimal" min="120" max="230" value="' + esc(u.height) + '"><span class="unit">cm</span></div></div></div>' +
      '<div class="field-row"><div class="field"><label for="calc-weight">体重</label><div class="input-wrap"><input class="input" id="calc-weight" type="number" inputmode="decimal" min="30" max="250" value="' + esc(u.weight) + '"><span class="unit">kg</span></div></div>' +
      '<div class="field"><label for="calc-activity">日常活动量</label><select class="input" id="calc-activity">' +
      acts.map((a) => '<option value="' + a[0] + '"' + (Math.abs(Number(u.activity) - a[0]) < 0.01 ? ' selected' : '') + '>' + a[1] + '</option>').join('') + '</select></div></div>' +
      '<div class="field" style="margin-bottom:0"><label>你的目标</label><div class="seg">' + segBtn('goal', 'lose', '减脂') + segBtn('goal', 'maintain', '维持') + segBtn('goal', 'gain', '增肌') + '</div></div>' +
      '</div>' +
      '<div class="card calc-result"><h3>你的身材管理数字</h3><div id="calc-result"></div></div></div>';
  }

  function updateCalc() {
    const box = $('#calc-result');
    if (!box) return;
    const age = parseFloat(($('#calc-age') || {}).value);
    const height = parseFloat(($('#calc-height') || {}).value);
    const weight = parseFloat(($('#calc-weight') || {}).value);
    const actEl = $('#calc-activity');
    const activity = actEl ? parseFloat(actEl.value) : state.user.activity;
    if (!isFinite(age) || !isFinite(height) || !isFinite(weight) || age < 12 || age > 90 || height < 120 || height > 230 || weight < 30 || weight > 250) {
      box.innerHTML = '<div class="calc-error">请输入合理的数值：年龄 12–90 岁，身高 120–230 cm，体重 30–250 kg。</div>';
      return;
    }
    const isMale = state.user.sex === 'm';
    const goal = state.user.goal;
    const bmi = weight / Math.pow(height / 100, 2);
    const bmr = isMale ? 10 * weight + 6.25 * height - 5 * age + 5 : 10 * weight + 6.25 * height - 5 * age - 161;
    const tdee = bmr * activity;
    let target, goalTag, goalCls = 'hl';
    if (goal === 'lose') {
      target = round10(Math.max(tdee * 0.8, bmr * 1.05));
      goalTag = '减脂 · 每日缺口约 ' + Math.max(0, Math.round(tdee - target)) + ' 千卡';
    } else if (goal === 'gain') {
      target = round10(tdee * 1.1);
      goalTag = '增肌 · 每日盈余约 ' + Math.round(target - tdee) + ' 千卡';
    } else {
      target = round10(tdee);
      goalTag = '维持当前体重';
    }
    const proteinPerKg = goal === 'lose' ? 1.6 : goal === 'gain' ? 1.8 : 1.2;
    const protein = Math.round(weight * proteinPerKg);
    const fat = Math.round(weight * 0.9);
    let carb = Math.round((target - protein * 4 - fat * 9) / 4);
    if (carb < 50) carb = 50;
    const pCal = protein * 4, fCal = fat * 9, cCal = carb * 4, sumCal = pCal + fCal + cCal;
    const pW = Math.round(pCal / sumCal * 100), fW = Math.round(fCal / sumCal * 100), cW = Math.max(0, 100 - pW - fW);

    let bmiTag, bmiCls = '';
    if (bmi < 18.5) { bmiTag = '偏瘦'; bmiCls = ' blue'; }
    else if (bmi < 24) { bmiTag = '正常范围'; }
    else if (bmi < 28) { bmiTag = '超重'; bmiCls = ' warn'; }
    else { bmiTag = '肥胖'; bmiCls = ' warn'; }

    box.innerHTML =
      '<div class="res-cards">' +
      '<div class="res-card"><div class="rc-label">BMI 身体质量指数</div><div class="rc-val">' + bmi.toFixed(1) + '<small>kg/m²</small></div><span class="rc-tag' + bmiCls + '">' + bmiTag + '</span></div>' +
      '<div class="res-card"><div class="rc-label">基础代谢 BMR</div><div class="rc-val">' + Math.round(bmr) + '<small>千卡/天</small></div><span class="rc-tag blue">静息也要消耗</span></div>' +
      '<div class="res-card"><div class="rc-label">每日总消耗 TDEE</div><div class="rc-val">' + Math.round(tdee) + '<small>千卡/天</small></div><span class="rc-tag">含日常活动与训练</span></div>' +
      '<div class="res-card hl"><div class="rc-label">建议每日摄入</div><div class="rc-val">' + target + '<small>千卡/天</small></div><span class="rc-tag">' + goalTag + '</span></div>' +
      '</div>' +
      '<div class="macro">' +
      '<div style="font-size:12.5px;color:var(--muted);font-weight:700;display:flex;justify-content:space-between"><span>三大营养素分配</span><span style="color:var(--dim);font-weight:600">每日约 ' + sumCal + ' 千卡</span></div>' +
      '<div class="macro-row p"><span class="m-name">蛋白质</span><span class="macro-bar"><i style="width:' + pW + '%"></i></span><span class="m-val">' + protein + ' g · ' + pW + '%</span></div>' +
      '<div class="macro-row f"><span class="m-name">脂肪</span><span class="macro-bar"><i style="width:' + fW + '%"></i></span><span class="m-val">' + fat + ' g · ' + fW + '%</span></div>' +
      '<div class="macro-row c"><span class="m-name">碳水</span><span class="macro-bar"><i style="width:' + cW + '%"></i></span><span class="m-val">' + carb + ' g · ' + cW + '%</span></div>' +
      '</div>' +
      '<div class="calc-note"><b>怎么用这组数字：</b>蛋白质约等于每餐一掌心高蛋白食物（全天分 3–4 餐，每餐约 ' + Math.round(protein / 4) + ' g）；主食约 ' + carb + ' g 碳水 ≈ ' + Math.round(carb / 30) + ' 拳熟米饭的量级。减脂期摄入不要低于基础代谢，每周减重 0.5%–1% 体重最稳妥。<br><b>估算说明：</b>BMR 采用 Mifflin-St Jeor 公式，TDEE = BMR × 活动系数；BMI 采用中国成人标准（正常 18.5–23.9，超重 24–27.9，肥胖 ≥28）。肌肉量高的人 BMI 可能被高估；孕产期、慢病人群、未成年人请先咨询医生或注册营养师。</div>';
  }

  /* ================= 饮食搭配（js/diet-data.js） ================= */
  const DIET_SPLIT = [
    { key: 'breakfast', name: '早餐', kcal: 0.28, protein: 0.25 },
    { key: 'lunch', name: '午餐', kcal: 0.36, protein: 0.30 },
    { key: 'dinner', name: '晚餐', kcal: 0.28, protein: 0.27 },
    { key: 'snack', name: '加餐', kcal: 0.08, protein: 0.18 }
  ];
  function dietData() { return window.FIT_DIET || null; }
  function dietGoalKey() {
    if (state.dietGoal === 'lose' || state.dietGoal === 'maintain' || state.dietGoal === 'gain') return state.dietGoal;
    if (state.user.goal === 'lose' || state.user.goal === 'maintain' || state.user.goal === 'gain') return state.user.goal;
    return 'lose';
  }
  /** 用与热量计算器相同的公式，按指定的饮食目标算出每日目标（数据不合法时退回默认身体数据） */
  function dietTargets(goalKey) {
    let u = state.user;
    let rawAge = parseFloat(u.age), rawHeight = parseFloat(u.height), rawWeight = parseFloat(u.weight), rawAct = parseFloat(u.activity);
    const valid = isFinite(rawAge) && rawAge >= 12 && rawAge <= 90 && isFinite(rawHeight) && rawHeight >= 120 && rawHeight <= 230 &&
      isFinite(rawWeight) && rawWeight >= 30 && rawWeight <= 250;
    if (!valid) u = DEFAULT_USER;
    const age = parseFloat(u.age), height = parseFloat(u.height), weight = parseFloat(u.weight);
    const activity = isFinite(parseFloat(u.activity)) ? parseFloat(u.activity) : 1.375;
    const isMale = u.sex === 'm';
    const goal = goalKey || dietGoalKey();
    const bmi = weight / Math.pow(height / 100, 2);
    const bmr = isMale ? 10 * weight + 6.25 * height - 5 * age + 5 : 10 * weight + 6.25 * height - 5 * age - 161;
    const tdee = bmr * activity;
    let target, delta, deltaLabel;
    if (goal === 'lose') {
      target = round10(Math.max(tdee * 0.8, bmr * 1.05));
      delta = Math.max(0, Math.round(tdee - target));
      deltaLabel = '缺口约 ' + delta + ' 千卡';
    } else if (goal === 'gain') {
      target = round10(tdee * 1.1);
      delta = Math.round(target - tdee);
      deltaLabel = '盈余约 ' + delta + ' 千卡';
    } else {
      target = round10(tdee);
      delta = 0;
      deltaLabel = '收支平衡';
    }
    const proteinPerKg = goal === 'lose' ? 1.6 : goal === 'gain' ? 1.8 : 1.2;
    const protein = Math.round(weight * proteinPerKg);
    const fat = Math.round(weight * 0.9);
    let carb = Math.round((target - protein * 4 - fat * 9) / 4);
    if (carb < 50) carb = 50;
    return {
      valid: valid, goal: goal, age: age, height: height, weight: weight, activity: activity, sex: u.sex,
      bmi: bmi, bmr: Math.round(bmr), tdee: Math.round(tdee), target: target, delta: delta, deltaLabel: deltaLabel,
      protein: protein, fat: fat, carb: carb, proteinPerKg: proteinPerKg
    };
  }
  function menuTotals(menu) {
    let kcal = 0, protein = 0;
    const meals = menu.meals.map(function (m) {
      let k = 0, g = 0;
      m.dishes.forEach(function (d) { k += d.k; g += d.g; });
      kcal += k; protein += g;
      return { key: m.key, name: m.name, time: m.time, dishes: m.dishes, kcal: k, protein: g };
    });
    return { meals: meals, kcal: kcal, protein: protein };
  }
  function dietPickMenu(D, goalKey) {
    const list = (D.menus && D.menus[goalKey]) || [];
    if (!list.length) return null;
    const dayNo = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
    const auto = state.dietMenu < 0;
    const idx = auto ? (dayNo % list.length) : (((state.dietMenu % list.length) + list.length) % list.length);
    const menu = list[idx];
    const t = menuTotals(menu);
    return { menu: menu, idx: idx, auto: auto, total: list.length, meals: t.meals, kcal: t.kcal, protein: t.protein };
  }
  function dietMenuScale(target, kcal) {
    const s = target / Math.max(1, kcal);
    return clamp(Math.round(s * 100) / 100, 0.7, 1.8);
  }
  function dietStatNum(n) { return Math.round(n).toString(); }

  function dietViewHTML() {
    const D = dietData();
    if (!D) return '<div class="card" style="padding:22px">饮食数据加载失败，请刷新页面重试。</div>';
    const goalKey = dietGoalKey();
    const goal = D.goals[goalKey];
    const tg = dietTargets(goalKey);
    const pick = dietPickMenu(D, goalKey);
    const scale = pick ? dietMenuScale(tg.target, pick.kcal) : 1;
    const goalsBar = ['lose', 'maintain', 'gain'].map(function (k) {
      const g = D.goals[k];
      return '<button class="diet-goal' + (k === goalKey ? ' active' : '') + '" data-action="diet-goal" data-goal="' + k + '" aria-pressed="' + (k === goalKey) + '">' +
        '<b>' + g.short + '</b><span>' + esc(g.short2 || g.badge) + '</span></button>';
    }).join('');

    /* 1. 每日目标 */
    const hero = '<div class="diet-hero card">' +
      '<div class="dh-top"><div><span class="dh-eyebrow">DAILY TARGET · 你的每日目标</span>' +
      '<div class="dh-kcal"><b>' + tg.target + '</b><small>千卡 / 天</small></div>' +
      '<p class="dh-sub">' + Math.round(tg.height) + 'cm · ' + Math.round(tg.weight) + 'kg · ' + Math.round(tg.age) + ' 岁 · ' + (tg.sex === 'm' ? '男' : '女') + ' · ' + gChip(goalKey) + ' · ' + esc(tg.deltaLabel) + '</p></div>' +
      '<button class="btn btn-ghost btn-sm" data-action="nav" data-view="knowledge" data-tab="calc">改身体数据</button></div>' +
      '<div class="dh-macros">' +
      '<div class="dh-m p"><b>' + tg.protein + '<small>g</small></b><span>蛋白质</span><em>' + tg.proteinPerKg.toFixed(1) + ' g/kg</em></div>' +
      '<div class="dh-m c"><b>' + tg.carb + '<small>g</small></b><span>碳水</span><em>优先慢碳</em></div>' +
      '<div class="dh-m f"><b>' + tg.fat + '<small>g</small></b><span>脂肪</span><em>好油为主</em></div>' +
      '<div class="dh-m k"><b>' + tg.target + '<small>kcal</small></b><span>每日摄入</span><em>TDEE ' + tg.tdee + '</em></div>' +
      '</div>' +
      '<p class="dh-tip">' + icon('info') + '<span>' + (goalKey === 'lose'
        ? '每天比总消耗少吃约 ' + tg.delta + ' 千卡，每周大约减 0.3–0.5kg 脂肪。蛋白分 4 餐吃，每餐约 ' + Math.round(tg.protein * 0.27) + 'g。'
        : goalKey === 'gain'
          ? '每天比总消耗多吃约 ' + tg.delta + ' 千卡，配合每周 3 次训练，每周增重 0.25–0.5kg。蛋白每餐约 ' + Math.round(tg.protein * 0.26) + 'g。'
          : '吃到总消耗附近即可。每餐一拳主食、一掌心蛋白、两拳蔬菜，蛋白每餐约 ' + Math.round(tg.protein * 0.28) + 'g。') +
      (!tg.valid ? ' 当前身体数据不完整，先按 28 岁女性 165cm / 60kg 估算，去「算一算」改成你的数据更准。' : '') + '</span></p>' +
      (state.dietGoal && state.dietGoal !== state.user.goal
        ? '<p class="dh-warn">' + icon('info') + '<span>你身体数据里的目标是「' + (D.goals[state.user.goal] ? D.goals[state.user.goal].label : state.user.goal) + '」，现在浏览的是「' + goal.label + '」，上面的热量按' + goal.label + '计算。</span></p>' : '') +
      '</div>';

    /* 2. 目标原则 */
    const principle = '<div class="sec-head"><div><h2><span class="dot"></span>' + goal.short + '怎么吃</h2><div class="sec-sub">' + esc(goal.badge) + ' · 先记住 4 条原则</div></div></div>' +
      '<div class="diet-principle card">' +
      '<div class="dp-head"><span class="tag">' + goal.label + '</span><span class="dp-badge">' + esc(goal.badge) + '</span></div>' +
      '<h3>' + esc(goal.title) + '</h3><p class="dp-sub">' + esc(goal.sub) + '</p>' +
      '<div class="dp-points">' + goal.points.map(function (p) {
        return '<div class="dp-point"><b>' + esc(p.k) + '</b><p>' + esc(p.v) + '</p></div>';
      }).join('') + '</div>' +
      '<div class="dp-two"><div class="dp-do"><b>' + icon('check') + '照着做</b><ul>' + goal.do.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="dp-avoid"><b>' + icon('x') + '别这样做</b><ul>' + goal.avoid.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div></div>' +
      '</div>';

    /* 3. 一日餐单 */
    let menuHTML = '';
    if (pick) {
      const mealRows = pick.meals.map(function (m) {
        const mk = Math.round(m.kcal * scale / 10) * 10;
        const mg = Math.round(m.protein * scale);
        return '<div class="dmenu-meal">' +
          '<div class="dmenu-meal-head"><b>' + esc(m.name) + '</b><span class="dmenu-time">' + esc(m.time || '') + '</span><em>' + mk + ' 千卡 · 蛋白 ' + mg + 'g</em></div>' +
          '<ul>' + m.dishes.map(function (d) {
            return '<li><div class="dmenu-dish-main"><b>' + esc(d.n) + '</b>' + (d.p ? '<span>' + esc(d.p) + '</span>' : '') + '</div>' +
              '<em>' + Math.round(d.k * scale) + ' 千卡 · ' + Math.max(0, Math.round(d.g * scale)) + 'g</em></li>';
          }).join('') + '</ul></div>';
      }).join('');
      menuHTML = '<div class="sec-head"><div><h2><span class="dot"></span>今天这样吃</h2><div class="sec-sub">' + goal.short + '示例 · 共 ' + pick.total + ' 套轮换，点「换一套」换口味</div></div></div>' +
        '<div class="diet-menu card">' +
        '<div class="dmenu-top"><div><span class="tag">' + goal.short + (pick.auto ? ' · 今日推荐' : ' · 第 ' + (pick.idx + 1) + ' 套') + '</span>' +
        '<h3>' + esc(pick.menu.title) + '</h3><p>' + esc(pick.menu.desc) + '</p></div>' +
        '<button class="btn btn-ghost btn-sm" data-action="diet-shuffle">' + icon('swap') + '换一套</button></div>' +
        '<div class="dmenu-meta"><span>' + icon('flame') + '基准 ' + pick.kcal + ' 千卡 / 蛋白 ' + Math.round(pick.protein) + 'g</span>' +
        '<span>' + icon('target') + '按你的目标 ×' + scale.toFixed(2) + '</span></div>' +
        '<div class="dmenu-meals">' + mealRows + '</div>' +
        '<p class="dmenu-note">' + icon('info') + '<span>份量按你的每日目标 ×' + scale.toFixed(2) + ' 换算（全天 ' + tg.target + ' 千卡 / 蛋白 ' + tg.protein + 'g）。烹调油按全天 20–25g 计入，饮品默认无糖；聚餐日吃到目标的 80% 左右，第二天正常吃即可，不用断食补偿。</span></p>' +
        '</div>';
    }

    /* 4. 每餐怎么搭 */
    const handTiles = D.hand.map(function (h) {
      return '<div class="diet-hand-tile"><span class="dht-ico">' + icon(h.icon) + '</span><b>' + esc(h.name) + '</b>' +
        '<em>' + esc(h.amount) + '</em><p>' + esc(h.detail) + '</p></div>';
    }).join('');
    const splitRow = DIET_SPLIT.map(function (s) {
      return '<div class="diet-split-item"><span>' + s.name + '</span><b>' + Math.round(tg.target * s.kcal / 10) * 10 + '<small>千卡</small></b><em>蛋白约 ' + Math.round(tg.protein * s.protein) + 'g</em></div>';
    }).join('');
    const handHTML = '<div class="sec-head"><div><h2><span class="dot"></span>每餐怎么搭</h2><div class="sec-sub">没有秤也行：用拳头、手掌和拇指估份量</div></div></div>' +
      '<div class="diet-hand">' + handTiles + '</div>' +
      '<div class="diet-split">' + splitRow + '</div>' +
      '<div class="diet-habits">' + D.habits.map(function (h) {
        return '<div class="diet-habit"><b>' + esc(h.t) + '</b><p>' + esc(h.d) + '</p></div>';
      }).join('') + '</div>';

    /* 5. 3 秒搭一餐 */
    const combosHTML = '<div class="sec-head"><div><h2><span class="dot"></span>3 秒搭一餐</h2><div class="sec-sub">不知道吃什么时，直接照抄这几组</div></div></div>' +
      '<div class="diet-combos">' + D.combos.map(function (c) {
        return '<div class="diet-combo ' + c.tone + '"><b>' + esc(c.t) + '</b><p>' + esc(c.d) + '</p></div>';
      }).join('') + '</div>';

    /* 6. 菜品库 */
    const cats = D.cats.map(function (c) {
      const n = c.key === 'all' ? D.dishes.length : D.dishes.filter(function (d) { return d.cat === c.key; }).length;
      return '<button class="chip' + (state.dietCat === c.key ? ' active' : '') + '" data-action="diet-cat" data-cat="' + c.key + '">' + c.label + ' ' + n + '</button>';
    }).join('');
    const activeCat = D.cats.some(function (c) { return c.key === state.dietCat; }) ? state.dietCat : 'all';
    const dishList = D.dishes.filter(function (d) { return activeCat === 'all' || d.cat === activeCat; });
    const dishesHTML = '<div class="sec-head"><div><h2><span class="dot"></span>菜品库</h2><div class="sec-sub">' + D.dishes.length + ' 种常见食物 · 标准份量的热量与蛋白，附搭配建议</div></div></div>' +
      '<div class="chips diet-cats">' + cats + '</div>' +
      '<div class="diet-dishes">' + dishList.map(function (d) {
        return '<div class="diet-dish"><div class="dish-top"><b>' + esc(d.name) + '</b><span class="dish-unit">' + esc(d.unit) + '</span></div>' +
          '<div class="dish-nums"><span class="dish-k">' + d.k + ' 千卡</span><span class="dish-p">蛋白 ' + d.g + 'g</span></div>' +
          '<p>' + esc(d.note) + '</p></div>';
      }).join('') + '</div>';

    /* 7. 外食场景 */
    const outHTML = '<div class="sec-head"><div><h2><span class="dot"></span>外食怎么点</h2><div class="sec-sub">食堂、外卖、便利店、火锅奶茶，都有更优解</div></div></div>' +
      '<div class="diet-out">' + D.outings.map(function (o) {
        return '<div class="diet-out-card"><div class="do-head"><span class="do-ico">' + icon(o.icon) + '</span><b>' + esc(o.scene) + '</b></div>' +
          '<ul>' + o.picks.map(function (s) { return '<li>' + icon('check') + '<span>' + esc(s) + '</span></li>'; }).join('') + '</ul>' +
          '<p class="do-avoid">' + icon('alert') + '<span>少碰：' + esc(o.avoid) + '</span></p></div>';
      }).join('') + '</div>';

    /* 8. 训练前后 */
    const timingHTML = '<div class="sec-head"><div><h2><span class="dot"></span>训练前后怎么吃</h2><div class="sec-sub">吃对时间，训练状态和恢复都更好</div></div></div>' +
      '<div class="diet-timing">' + D.timing.map(function (t) {
        return '<div class="dt-row"><span class="dt-when">' + esc(t.when) + '</span><div class="dt-main"><b>' + esc(t.what) + '</b><p>' + esc(t.eg) + '</p><em>' + esc(t.note) + '</em></div></div>';
      }).join('') + '</div>';

    /* 9. 增重 / 增肌专题 */
    const gainHTML = '<div class="sec-head"><div><h2><span class="dot"></span>增重 / 增肌专题</h2><div class="sec-sub">瘦子想长肉、增肌期想少长脂肪，看这 6 条</div></div></div>' +
      '<div class="diet-tips">' + D.gainTips.map(function (t, i) {
        return '<div class="diet-tip"><span class="dt-no">' + (i + 1) + '</span><div><b>' + esc(t.t) + '</b><p>' + esc(t.d) + '</p></div></div>';
      }).join('') + '</div>';

    /* 10. 误区 */
    const mythsHTML = '<div class="sec-head"><div><h2><span class="dot"></span>饮食误区</h2><div class="sec-sub">' + D.myths.length + ' 个最容易踩的坑，点开看答案</div></div></div>' +
      '<div class="diet-myths">' + D.myths.map(function (m) {
        return '<details class="diet-myth"><summary><span>' + icon('x') + '</span>' + esc(m.q) + '<em>' + icon('chevron-down') + '</em></summary><p>' + esc(m.a) + '</p></details>';
      }).join('') + '</div>';

    /* 11. 采购清单 */
    const shopHTML = '<div class="sec-head"><div><h2><span class="dot"></span>一周采购清单</h2><div class="sec-sub">照着买，冰箱里永远有能搭出的一餐</div></div></div>' +
      '<div class="diet-shop">' + D.shopping.map(function (g) {
        return '<div class="ds-group"><b>' + esc(g.group) + '</b><div class="ds-items">' + g.items.map(function (it) { return '<span>' + esc(it) + '</span>'; }).join('') + '</div></div>';
      }).join('') + '</div>';

    const disclaimer = '<div class="diet-disclaimer">' + icon('info') + '<span>以上为一般性营养科普与估算值，不能替代医生或注册营养师的专业建议。孕产期 / 哺乳期、未成年人、糖尿病、肾病、痛风、进食障碍等人群请先咨询专业人士；不要长期低于基础代谢进食，也不要盲目服用减肥药或代餐。</span></div>';

    return '<div class="diet-wrap">' +
      '<div class="diet-goals" role="group" aria-label="选择饮食目标">' + goalsBar + '</div>' +
      hero + principle + menuHTML + handHTML + combosHTML + dishesHTML + outHTML + timingHTML + gainHTML + mythsHTML + shopHTML + aiCardHTML() + disclaimer +
      '</div>';
  }
  function gChip(goalKey) {
    return goalKey === 'lose' ? '减脂' : goalKey === 'gain' ? '增肌' : '维持';
  }

  function knowledgeQuizHTML() {
    const ans = state.quiz.answers;
    const answered = Object.keys(ans).length;
    let correct = 0;
    QUIZ.forEach((q, i) => { if (ans[i] === q.answer) correct++; });
    const allDone = answered >= QUIZ.length;
    const doneBanner = allDone
      ? '<div class="topic-action" style="margin-bottom:14px"><b>全部答完：答对 ' + correct + ' / ' + QUIZ.length + ' 题。</b>' + (correct === QUIZ.length ? '身材管理基础很扎实，接下来就是把知识变成每周 3 次的行动。' : correct >= 3 ? '基础不错！把答错的题对照上面的知识卡片再看一遍，效果更好。' : '别着急，回到「知识卡片」把前 4 张读完，再回来挑战一次。') + '</div>'
      : '';
    const items = QUIZ.map((q, i) => {
      const picked = ans[i];
      const has = picked != null;
      const opts = q.options.map((o, j) => {
        let cls = '';
        if (has) {
          if (j === q.answer) cls = ' correct';
          else if (j === picked) cls = ' wrong';
        }
        const mark = has ? '<span class="opt-mark ' + (j === q.answer ? 'ok' : j === picked ? 'no' : '') + '">' + (j === q.answer ? icon('check') : icon('x')) + '</span>' : '';
        return '<button class="quiz-opt' + cls + '" data-action="quiz-answer" data-q="' + i + '" data-o="' + j + '"' + (has ? ' disabled' : '') + '>' +
          '<span class="opt-key">' + 'ABCD'.charAt(j) + '</span><span>' + o + '</span>' + mark + '</button>';
      }).join('');
      return '<div class="quiz-item"><div class="quiz-q"><span class="q-no">' + (i + 1) + '</span><span>' + q.q + '</span></div>' +
        '<div class="quiz-opts">' + opts + '</div>' +
        '<div class="quiz-explain' + (has ? ' show' : '') + '"><b>解析：</b>' + q.explain + '</div></div>';
    }).join('');
    return '<div class="quiz-wrap">' +
      '<div class="card quiz-intro"><div><h3>5 道题，检验你的身材管理常识</h3><p>选完立即出答案与解析，答错不丢人，记住才重要。</p></div>' +
      '<div class="quiz-score"><b>' + correct + '</b>/ ' + QUIZ.length + ' 已答对</div></div>' + doneBanner + items +
      '<div style="margin-top:4px"><button class="btn btn-ghost btn-sm" data-action="quiz-reset">' + icon('rotate') + '重新测一次</button></div></div>';
  }

  /* ================= 我的 ================= */
  function viewMe() {
    const total = state.records.length;
    const totalMin = state.records.reduce((a, r) => a + (r.minutes || 0), 0);
    const totalKcal = state.records.reduce((a, r) => a + (r.kcal || 0), 0);
    const wk = weeklyRecords().length;
    const goal = state.weeklyGoal;
    const streak = streakDays();
    const recs = state.records.slice().sort((a, b) => b.date - a.date).slice(0, 12);
    const goalChips = [2, 3, 4, 5].map((g) => '<button class="chip' + (goal === g ? ' active' : '') + '" data-action="set-goal" data-val="' + g + '">' + g + ' 次</button>').join('');

    const list = recs.length
      ? '<div class="record-list">' + recs.map((r) =>
        '<div class="record"><span class="rec-dot">' + icon('check') + '</span><div class="rec-main"><div class="rec-name">' + esc(r.name) + '</div><div class="rec-date">' + fmtDate(r.date) + '</div></div>' +
        '<div class="rec-nums"><b>' + r.minutes + '</b> 分钟 · ' + r.kcal + ' 千卡</div></div>').join('') + '</div>'
      : '<div class="empty"><b>还没有训练记录</b>完成任意一节跟练课程或单个动作跟练后，记录会自动出现在这里<br><br><button class="btn btn-primary btn-sm" data-action="nav" data-view="plans">' + icon('play') + '去练第一节</button></div>';

    return topbar({
      eyebrow: '我的 · 训练档案',
      title: '我的训练档案',
      sub: !CLOUD.on ? '每一次完成都算数。记录只保存在本机浏览器，不会上传'
        : (CLOUD.user ? '每一次完成都算数。已登录：训练记录、身体档案与打卡自动云端同步，换手机也能恢复'
          : '游客模式：所有功能直接用，数据只保存在本机；登录后解锁云端同步与身体打卡'),
      right: '<span class="pill accent">' + icon('flame') + '连续打卡 ' + streak + ' 天</span>'
    }) +
      '<div class="card profile-card"><div class="avatar">练</div>' +
      '<div class="profile-info"><h2>认真对待身体的你</h2><p>已累计完成 ' + total + ' 次训练 · 本周 ' + wk + ' / ' + goal + ' 次' + (wk >= goal ? ' · 本周目标已达成' : '') + '</p></div>' +
      '<div class="goal-box"><span class="gb-label">每周目标</span><div class="chips">' + goalChips + '</div></div></div>' +
      installCardHTML() +
      hapticsCardHTML() +
      presenterCardHTML() +
      sfxCardHTML() +
      themeCardHTML() +
      castCardHTML() +
      clarityCardHTML() +
      netCardHTML() +
      musicCardHTML() +
      voiceCardHTML() +
      updateCardHTML() +
      cloudCardHTML() +
      accessCardHTML() +
      bodyLogCardHTML() +
      '<div class="profile-stats">' +
      '<div class="ps-item"><div class="ps-val">' + total + '<small>次</small></div><div class="ps-label">累计训练</div></div>' +
      '<div class="ps-item"><div class="ps-val">' + totalMin + '<small>分钟</small></div><div class="ps-label">累计时长</div></div>' +
      '<div class="ps-item"><div class="ps-val">' + totalKcal + '<small>千卡</small></div><div class="ps-label">累计消耗（估算）</div></div>' +
      '<div class="ps-item"><div class="ps-val">' + wk + '<small>/ ' + goal + ' 次</small></div><div class="ps-label">本周进度</div></div></div>' +
      '<div class="sec-head"><div><h2><span class="dot"></span>最近训练</h2><div class="sec-sub">最多展示最近 12 条</div></div></div>' + list +
      '<div class="danger-zone"><div><b>数据管理</b><p>训练记录、计算器参数与小测作答都保存在当前浏览器（localStorage）' +
      (CLOUD.on ? '；登录后还会同步一份到你的云端档案，换设备登录同一账号即可恢复' : '') +
      '。换浏览器或清除站点数据会丢失；清空后无法恢复。</p></div>' +
      '<button class="btn btn-danger btn-sm" data-action="ask-reset">' + icon('trash') + '清空所有记录</button></div>' + footNote();
  }

  /* ============================================================
     手机端原生能力（渐进增强：桌面 / 不支持的浏览器静默降级）
     - Wake Lock：跟练时屏幕常亮，退出或完成自动释放
     - 震动反馈：倒计时、动作切换、训练完成（iOS 不支持则跳过）
     - 后台切换：自动暂停训练，避免锁屏回来计时跳秒
     - 独立窗口返回键：先关弹层 / 暂停训练，再放行退出
     ============================================================ */
  const MOBILE = { wake: null, wantWake: false, haptics: true, guardHash: '' };
  const CAN_WAKE = ('wakeLock' in navigator);
  try { if (localStorage.getItem(STORE_KEY + ':haptics') === '0') MOBILE.haptics = false; } catch (err) { /* 存储不可用 */ }

  function buzz(pattern) {
    if (!MOBILE.haptics || typeof navigator.vibrate !== 'function') return;
    /* Chrome 要求页面至少有过一次用户手势，否则 vibrate 会被拦下并输出控制台错误。
       深链直接进跟练（无手势）时静默跳过，不影响计时与其它功能。 */
    try { if (navigator.userActivation && navigator.userActivation.hasBeenActive === false) return; } catch (err) { /* ignore */ }
    try { navigator.vibrate(pattern); } catch (err) { /* ignore */ }
  }
  function setHaptics(on) {
    MOBILE.haptics = !!on;
    try { localStorage.setItem(STORE_KEY + ':haptics', MOBILE.haptics ? '1' : '0'); } catch (err) { /* ignore */ }
    if (MOBILE.haptics) buzz(40);
    renderView();
    toast(MOBILE.haptics ? '已开启震动提示' : '已关闭震动提示');
  }
  function hapticsCardHTML() {
    const canBuzz = typeof navigator.vibrate === 'function';
    const desc = (CAN_WAKE ? '跟练时屏幕会保持常亮' : '这台设备不支持屏幕常亮，训练时请手动调高自动锁屏时间') +
      (canBuzz ? '，动作切换与倒计时有轻震提示' : '，这台设备不支持震动提示') + '。';
    return '<div class="card install-card mobile-card">' +
      '<span class="ic-badge">' + icon('bolt') + '</span>' +
      '<div class="ic-main"><b>手机跟练体验</b><p>' + desc + '</p></div>' +
      (canBuzz ? '<button class="btn btn-ghost btn-sm" data-action="toggle-haptics">' + (MOBILE.haptics ? '关闭震动' : '开启震动') + '</button>' : '') +
      '</div>';
  }

  function requestWake() {
    MOBILE.wantWake = true;
    if (!CAN_WAKE || document.visibilityState !== 'visible' || MOBILE.wake) return;
    try {
      const pr = navigator.wakeLock.request('screen');
      if (!pr || typeof pr.then !== 'function') return;
      pr.then(function (s) {
        MOBILE.wake = s || null;
        if (s && typeof s.addEventListener === 'function') {
          s.addEventListener('release', function () { MOBILE.wake = null; });
        }
        /* 申请期间用户已退出训练：立即释放 */
        if (!MOBILE.wantWake && MOBILE.wake && typeof MOBILE.wake.release === 'function') {
          try { MOBILE.wake.release(); } catch (err) { /* ignore */ }
          MOBILE.wake = null;
        }
      }).catch(function () { /* 权限 / 省电模式：静默降级 */ });
    } catch (err) { /* 内嵌 WebView 可能同步抛错 */ }
  }
  function releaseWake() {
    MOBILE.wantWake = false;
    const s = MOBILE.wake;
    MOBILE.wake = null;
    if (s && typeof s.release === 'function') { try { s.release(); } catch (err) { /* ignore */ } }
  }

  /* 独立窗口（已装到主屏）里，Android 返回键 / iOS 返回手势默认会直接退出应用。
     压一条哨兵历史：返回时优先收起覆盖层，全部收起后才放行。 */
  let backGuard = false;
  function ensureBackGuard() {
    if (backGuard || !isStandalone()) return;
    try {
      MOBILE.guardHash = location.hash;
      history.pushState({ fitfreeGuard: 1 }, '');
      backGuard = true;
    } catch (err) { /* 受限环境降级 */ }
  }
  /** 统一返回处理：先收起覆盖层，全部收起后返回 false 表示应退出应用。
   *  独立窗口的 popstate 与 Android APK 的 WebView 返回键共用。 */
  function handleBack() {
    if (state.modal) { state.modal = null; renderModal(); return true; }
    /* 层级：弹窗(120) > 全屏播放器(100) > 弹层(80)。从课程弹层里点「开始跟练」后弹层仍留在播放器背后，
       返回时先作用于看得见的播放器（首次暂停、再按退出），而不是悄悄弹掉背后的弹层 */
    if (state.player) {
      const p = state.player;
      if (!p.finished && !p.paused) {
        p.paused = true;
        p.lastTick = performance.now();
        if (window.FitAnim) window.FitAnim.setForcePaused(true);
        renderPlayerControls();
        updatePlayerClock();
        syncMusic();
        toast('训练已暂停，再按一次返回退出训练');
      } else { exitPlayer(); }
      return true;
    }
    if (state.sheetStack.length) { popSheet(); return true; }
    return false;
  }
  window.FitFreeBack = handleBack; /* 供 Android APK 的 WebView 壳 evaluateJavascript 调用 */
  function onPopState() {
    if (!isStandalone()) return;
    backGuard = false; /* 本次返回已消费哨兵 */
    if (location.hash !== MOBILE.guardHash) return; /* hash 真变了：交给 hashchange 处理路由 */
    if (handleBack()) { ensureBackGuard(); return; }
    /* 无覆盖层：不补哨兵，让系统正常退出应用 */
  }
  window.addEventListener('popstate', onPopState);

  /* ================= 全屏手势：边缘内滑「返回上一页」（与手机系统手势同一套逻辑，全部页面通用） =================
     - 界面里不出现任何返回按钮 / 提示胶囊：手指从屏幕左缘（≤ EDGE_BACK.w 像素）向内滑、越过阈值即静默返回上一页，
       越过阈值时轻震一下（可在「我的 → 手机跟练体验」关闭）；未到阈值松手则什么都不发生
     - 从屏幕中间起滑、纵向滑动、距离不足都不会触发，不打扰页面滚动与点按
     - 返回顺序：牛马一分钟等全屏游戏 → 弹窗 / 弹层 / 播放器（首次滑暂停、再滑退出）→ 首页器械训练子页 → 应用内上一页
     - APK 里的系统手势（左右缘内滑 / 返回键）走同一个 handleBack；桌面端鼠标在左缘按住右拖同样生效 */
  const EDGE_BACK = { active: false, id: null, x0: 0, y0: 0, dx: 0, th: 64, w: 24, mouse: false, ticked: false };
  function edgeMetrics() {
    const vw = window.innerWidth || 390;
    EDGE_BACK.w = vw > 900 ? 36 : 24;
    EDGE_BACK.th = Math.round(Math.min(96, Math.max(56, vw * 0.15)));
  }
  /** 边缘内滑的统一返回：与 Android 返回键、系统手势保持同一套语义 */
  function gestureBack() {
    const light = window.FitLightGame;
    if (light && typeof light.isOpen === 'function' && light.isOpen()) { light.close(); return true; }
    const game = window.FitOfficeGame;
    if (game && typeof game.isOpen === 'function' && game.isOpen()) { game.close(); return true; }
    if (handleBack()) return true;   /* 弹窗 / 弹层 / 播放器（暂停 ↔ 退出） */
    if (state.view === 'home' && state.homeSub === 'train') { nav('home'); return true; }
    if (BACK.stack.length) {
      let prev = null;
      while (BACK.stack.length) {
        const p = BACK.stack.pop();
        if (p.view === state.view && (p.sub || '') === (state.homeSub || '')) continue;
        prev = p; break;
      }
      BACK.busy = true;
      if (prev) nav(prev.view, prev.sub || ''); else nav('home');
      BACK.busy = false;
      if (state.view === 'home') BACK.stack.length = 0;   /* 回到首页：清空更早的历史，避免反复回退到别的 tab */
      return true;
    }
    if (state.view !== 'home') { BACK.busy = true; nav('home'); BACK.busy = false; return true; }   /* 深链直达：回首页 */
    return false;
  }
  function edgeBackInit() {
    if (typeof document === 'undefined' || !document.body) return;
    function begin(x, y, id, mouse) {
      if (EDGE_BACK.active) return false;
      edgeMetrics();
      if (!(x >= 0 && x <= EDGE_BACK.w)) return false;
      EDGE_BACK.active = true; EDGE_BACK.id = id; EDGE_BACK.mouse = !!mouse;
      EDGE_BACK.x0 = x; EDGE_BACK.y0 = y; EDGE_BACK.dx = 0; EDGE_BACK.ticked = false;
      document.body.classList.add('eb-drag');
      return true;
    }
    function move(x, y) {
      if (!EDGE_BACK.active) return false;
      const dx = x - EDGE_BACK.x0, dy = y - EDGE_BACK.y0;
      if (Math.abs(dy) > 56 && Math.abs(dy) > dx * 1.25) { finish(false); return false; }   /* 以纵向滑动为主：不拦截滚动 */
      EDGE_BACK.dx = Math.max(0, dx);
      if (!EDGE_BACK.ticked && EDGE_BACK.dx >= EDGE_BACK.th) { EDGE_BACK.ticked = true; buzz(10); }   /* 越过阈值：像系统手势一样只轻震，不显示任何按钮 */
      return EDGE_BACK.dx > 6;
    }
    function finish(done) {
      if (!EDGE_BACK.active) return;
      const fire = done !== false && EDGE_BACK.dx >= EDGE_BACK.th;
      EDGE_BACK.active = false; EDGE_BACK.id = null; EDGE_BACK.mouse = false; EDGE_BACK.dx = 0;
      document.body.classList.remove('eb-drag');
      if (fire) gestureBack();
    }
    function inField(t) {
      return !!(t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]'));
    }
    /* 触摸：左缘起滑（与系统手势一致：起手在边缘、向内横滑越过阈值才生效） */
    document.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || inField(e.target)) return;
      const t = e.touches[0];
      begin(t.clientX, t.clientY, t.identifier, false);
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!EDGE_BACK.active || EDGE_BACK.mouse) return;
      let t = null;
      for (let i = 0; i < e.touches.length; i++) if (e.touches[i].identifier === EDGE_BACK.id) { t = e.touches[i]; break; }
      if (!t) t = e.touches[0];
      if (!t) return;
      if (move(t.clientX, t.clientY) && e.cancelable) e.preventDefault();
    }, { passive: false });
    document.addEventListener('touchend', function (e) {
      if (!EDGE_BACK.active || EDGE_BACK.mouse) return;
      for (let i = 0; i < e.touches.length; i++) if (e.touches[i].identifier === EDGE_BACK.id) return;
      finish(true);
    }, { passive: true });
    document.addEventListener('touchcancel', function () {
      if (!EDGE_BACK.active || EDGE_BACK.mouse) return;
      finish(false);
    }, { passive: true });
    /* 桌面鼠标：左缘按住右拖 */
    document.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0 || inField(e.target)) return;
      begin(e.clientX, e.clientY, 'mouse', true);
    });
    window.addEventListener('pointermove', function (e) {
      if (!EDGE_BACK.active || !EDGE_BACK.mouse) return;
      if (move(e.clientX, e.clientY) && e.cancelable) e.preventDefault();
    });
    window.addEventListener('pointerup', function () {
      if (!EDGE_BACK.active || !EDGE_BACK.mouse) return;
      finish(true);
    });
    window.addEventListener('pointercancel', function () {
      if (!EDGE_BACK.active || !EDGE_BACK.mouse) return;
      finish(false);
    });
  }

  /* 手机锁屏 / 切到后台：setInterval 被节流，回来时 performance.now 差值会一次性
     扣掉几十秒。这里自动暂停并重置 lastTick，回到前台需手动继续。 */
  document.addEventListener('visibilitychange', function () {
    const p = state.player;
    if (document.visibilityState === 'hidden') {
      if (p && !p.finished) {
        p.lastTick = performance.now();
        if (!p.paused) {
          p.paused = true;
          if (window.FitAnim) window.FitAnim.setForcePaused(true);
          renderPlayerControls();
          updatePlayerClock();
          syncMusic();   /* 切后台自动暂停 → 音乐同步淡出 */
          toast('已切到后台，训练自动暂停');
        }
      }
      /* 切后台是热更新的安全窗口：若已检测到新版本，此时静默应用，下次回到前台即是新版 */
      maybeAutoUpdate();
    } else if (document.visibilityState === 'visible') {
      if (p && !p.finished) { p.lastTick = performance.now(); syncMusic(); }
      if (MOBILE.wantWake) requestWake(); /* 系统会在切后台时释放 Wake Lock */
      /* 回到前台：若距上次检查超过 10 分钟，顺手看一眼有没有新版本 */
      if (navigator.onLine !== false && Date.now() - UPDATE.checkedAt > 10 * 60 * 1000) checkUpdate(false);
    }
  });

  /* ================= 跟练播放器 ================= */
  const RING_R = 88;
  const RING_C = 2 * Math.PI * RING_R;

  function buildPlanQueue(plan) {
    const q = [];
    plan.items.forEach((it) => {
      if (it.rest != null) {
        q.push({ type: 'rest', sec: it.rest, name: '休息', sub: '放慢呼吸，准备下一个动作', cues: [] });
      } else {
        const ex = exMap[it.ex];
        if (!ex) return;
        q.push({ type: 'ex', sec: it.sec, exId: ex.id, name: ex.name, sub: ex.targets, cues: ex.cues.slice(0, 2) });
      }
    });
    return q;
  }
  function startPlan(planId) {
    const plan = planMap[planId];
    if (!plan) return;
    const st = planStats(plan);
    const queue = buildPlanQueue(plan);
    if (!queue.length) return;
    startSession({ title: plan.name, queue: queue, rate: plan.rate, theme: plan.theme, meta: { kind: 'plan', id: plan.id } });
  }
  function startExercise(exId) {
    const ex = exMap[exId];
    if (!ex) return;
    const queue = [];
    for (let i = 0; i < 3; i++) {
      queue.push({ type: 'ex', sec: ex.perSet, exId: ex.id, name: ex.name, sub: '第 ' + (i + 1) + ' / 3 组 · ' + ex.targets, cues: ex.cues.slice(0, 2) });
      if (i < 2) queue.push({ type: 'rest', sec: 20, exId: ex.id, name: '组间休息', sub: '调整呼吸，准备下一组', cues: [ex.breath] });
    }
    startSession({ title: ex.name + ' · 单词跟练', queue: queue, rate: exKcalRate(ex), theme: 'lime', meta: { kind: 'ex', id: ex.id } });
  }

  const THEME_GLOW = {
    lime: 'rgba(201,255,61,.16)', cyan: 'rgba(90,190,255,.16)', flame: 'rgba(255,120,60,.18)', violet: 'rgba(150,110,255,.18)',
    amber: 'rgba(255,180,80,.16)', pink: 'rgba(255,110,170,.16)', teal: 'rgba(60,220,190,.15)', indigo: 'rgba(110,125,255,.18)'
  };

  function startSession(o) {
    stopTimer();
    if (state.player && state.player.timer) clearInterval(state.player.timer);
    const first = o.queue[0];
    state.player = {
      title: o.title, queue: o.queue, meta: o.meta, rate: o.rate, theme: o.theme || 'lime',
      idx: 0, remaining: first.sec, paused: false, elapsed: 0, workDone: 0,
      lastTick: performance.now(), beeped: -1, finished: false, timer: null
    };
    state.lastSession = o.meta;
    /* 进入全屏跟练：把焦点从「开始跟练」按钮上挪开，空格 / 媒体键才会作用于播放器 */
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (err) { /* ignore */ }
    renderPlayer();
    requestWake();   /* 手机跟练全程不熄屏 */
    buzz(28);
    syncMusic();     /* 训练音乐：按当前动作节奏起拍；休息 / 动作切换时在 advancePlayer 里换拍 */
    ensureBackGuard();
    state.player.timer = setInterval(playerTick, 200);
    castSend('start', o.meta);
  }
  function stopTimer() {
    if (state.player && state.player.timer) { clearInterval(state.player.timer); state.player.timer = null; }
  }

  /** 播放器里的音量浮层：伴奏 / 讲解两根滑杆（0～100，可拖到 0 静音；顶栏音符 / 喇叭按钮是一键开关） */
  function playerVolHTML() {
    const mv = Math.round(musicVolume() * 100);
    const vv = Math.round((window.FitVoice && window.FitVoice.volume ? window.FitVoice.volume() : 1) * 100);
    return '<div class="pl-vol-panel" id="pl-vol" hidden>' +
      '<div class="pv-row"><span class="pv-ico">' + icon('music') + '</span><span class="pv-name">伴奏</span>' +
      '<input type="range" min="0" max="100" step="5" value="' + mv + '" data-vol="music" aria-label="伴奏音量"><b class="pv-val" data-vol-val="music">' + mv + '%</b></div>' +
      '<div class="pv-row"><span class="pv-ico">' + icon('voice') + '</span><span class="pv-name">讲解</span>' +
      '<input type="range" min="0" max="100" step="5" value="' + vv + '" data-vol="voice" aria-label="讲解音量"><b class="pv-val" data-vol-val="voice">' + vv + '%</b></div>' +
      '<p class="pv-tip">拖到 0 即静音；伴奏与讲解各自独立</p></div>';
  }
  function renderPlayer() {
    const root = $('#player-root');
    const p = state.player;
    if (window.FitAnim) window.FitAnim.destroyIn(root);
    if (!p) { root.innerHTML = ''; document.body.style.overflow = ''; renderUpdateBar(); return; }
    document.body.style.overflow = 'hidden';
    if (p.finished) { renderPlayerDone(); renderUpdateBar(); return; }
    root.innerHTML = '<div class="player' + (state.tv ? ' tv-player' : '') + '" id="player" style="--pl-glow:' + (THEME_GLOW[p.theme] || THEME_GLOW.lime) + '">' +
      '<div class="player-top"><button class="icon-btn" data-action="player-exit" aria-label="结束训练">' + icon('x') + '</button>' +
      '<div class="pt-title"><b>' + esc(p.title) + '</b><span id="pl-block"></span></div>' +
      '<div class="pt-tools">' +
      '<button class="icon-btn vol-btn" data-action="player-volume" aria-label="伴奏与讲解音量" aria-pressed="false">' + icon('volume') + '</button>' +
      '<button class="icon-btn voice-btn' + (voiceRead() ? ' on' : '') + '" data-action="voice-read" aria-pressed="' + (voiceRead() ? 'true' : 'false') + '" aria-label="' + (voiceRead() ? '关闭语音跟读' : '开启语音跟读') + '">' + icon(voiceRead() ? 'voice' : 'voice-off') + '</button>' +
      '<button class="icon-btn music-btn' + (MUSIC.on ? ' on' : '') + '" data-action="music-toggle" aria-pressed="' + (MUSIC.on ? 'true' : 'false') + '" aria-label="' + (MUSIC.on ? '关闭训练音乐' : '开启训练音乐') + '">' + icon(MUSIC.on ? 'music' : 'music-off') + '</button>' +
      '<button class="icon-btn tv-full-btn" data-action="tv-fullscreen" aria-label="全屏显示">' + icon('tv') + '</button>' +
      '</div></div>' +
      '<div class="player-progress"><i id="pl-bar" style="width:0%"></i></div>' +
      playerVolHTML() +
      '<div class="player-stage" id="pl-stage"></div>' +
      '<div id="pl-ctrl"></div></div>';
    renderPlayerStage();
    renderPlayerControls();
    updatePlayerClock();
    mountDemos(root);
    syncMusicBtn();
    syncVoiceUI();
    renderUpdateBar();
  }

  function renderPlayerStage() {
    const p = state.player;
    if (!p) return;
    const stage = $('#pl-stage');
    if (!stage) return;
    if (window.FitAnim) window.FitAnim.destroyIn(stage);
    const cur = p.queue[p.idx];
    const isRest = cur.type === 'rest';
    /* 跟练时同步播放当前动作的动态示范；休息环节不播，避免抢注意力 */
    const demoCard = (!isRest && cur.exId) ? demoCardHTML(cur.exId, 'player') : '';
    stage.classList.toggle('has-demo', !!demoCard);
    const next = p.queue[p.idx + 1];
    const cues = (cur.cues || []).map((c) => '<li>' + icon('check') + '<span>' + c + '</span></li>').join('');
    let nextLine;
    if (!next) nextLine = '这是最后一个环节，坚持住，马上完成';
    else if (next.type === 'rest') nextLine = '接下来：<b>休息 ' + next.sec + ' 秒</b>';
    else nextLine = '下一个：<b>' + next.name + '</b> · ' + next.sec + ' 秒' + (cur.type === 'ex' && cur.exId === next.exId ? ' · 下一组' : '');

    stage.innerHTML = (demoCard ? '<div class="player-demo">' + demoCard + '</div>' : '') +
      '<div class="player-ring' + (isRest ? ' rest' : '') + '"><svg viewBox="0 0 200 200">' +
      '<circle class="pr-track" cx="100" cy="100" r="' + RING_R + '"/>' +
      '<circle class="pr-fill" id="pr-fill" cx="100" cy="100" r="' + RING_R + '" stroke-dasharray="' + RING_C.toFixed(1) + '" stroke-dashoffset="0"/></svg>' +
      '<div class="pr-center"><div class="pr-phase" id="pr-phase">' + (isRest ? 'REST' : 'GO') + '</div><div class="pr-time" id="pr-time">' + Math.ceil(p.remaining) + '</div><div class="pr-unit">秒</div></div></div>' +
      '<div class="player-name">' + cur.name + '</div>' +
      '<div class="player-sub">' + (cur.sub || '') + '</div>' +
      (cues ? '<ul class="player-cues">' + cues + '</ul>' : '') +
      '<div class="player-next">' + nextLine + '</div>';
  }

  function renderPlayerControls() {
    const p = state.player;
    const box = $('#pl-ctrl');
    if (!p || !box) return;
    box.innerHTML = '<div class="player-ctrl">' +
      '<button class="ctrl-btn ghost" data-action="player-exit" aria-label="结束训练">' + icon('x') + '</button>' +
      '<button class="ctrl-btn primary" data-action="player-toggle" aria-label="' + (p.paused ? '继续' : '暂停') + '">' + (p.paused ? icon('play') : icon('pause')) + '</button>' +
      '<button class="ctrl-btn ghost" data-action="player-skip" aria-label="跳到下一个">' + icon('skip') + '</button></div>';
  }

  function updatePlayerClock() {
    const p = state.player;
    if (!p || p.finished) return;
    const cur = p.queue[p.idx];
    const timeEl = $('#pr-time'), fillEl = $('#pr-fill'), barEl = $('#pl-bar'), blockEl = $('#pl-block');
    const left = Math.max(0, p.remaining);
    if (timeEl) timeEl.textContent = Math.ceil(left);
    if (fillEl) {
      const frac = cur.sec > 0 ? clamp(left / cur.sec, 0, 1) : 0;
      fillEl.setAttribute('stroke-dashoffset', (RING_C * (1 - frac)).toFixed(1));
    }
    if (barEl) {
      const doneCount = p.idx + (cur.sec > 0 ? 1 - clamp(left / cur.sec, 0, 1) : 1);
      barEl.style.width = clamp(doneCount / p.queue.length * 100, 0, 100).toFixed(1) + '%';
    }
    if (blockEl) {
      blockEl.textContent = (cur.type === 'rest' ? '休息' : '第 ' + (p.idx + 1) + ' / ' + p.queue.length + ' 个环节') + ' · 已训练 ' + fmtClock(p.elapsed);
    }
  }
  function fmtClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
  }

  function playerTick() {
    const p = state.player;
    if (!p || p.finished) return;
    const now = performance.now();
    /* 手机后台 / 锁屏时定时器被节流，dt 可能高达几十秒；封顶 1 秒避免跳秒 */
    const dt = Math.min(Math.max((now - p.lastTick) / 1000, 0), 1);
    p.lastTick = now;
    if (p.paused) { updatePlayerClock(); return; }
    p.remaining -= dt;
    p.elapsed += dt;
    if (p.remaining <= 0.05) { advancePlayer(); return; }
    const secLeft = Math.ceil(p.remaining);
    if (secLeft <= 3 && secLeft !== p.beeped) { p.beeped = secLeft; beep(660, 0.08); buzz(35); }
    updatePlayerClock();
  }

  function advancePlayer() {
    const p = state.player;
    if (!p || p.finished) return;
    const cur = p.queue[p.idx];
    if (cur.type === 'ex') p.workDone += cur.sec;
    if (p.idx >= p.queue.length - 1) { finishSession(); return; }
    p.idx++;
    p.remaining = p.queue[p.idx].sec;
    p.beeped = -1;
    beep(880, 0.14);
    buzz([0, 55, 55, 90]);   /* 双震：动作 / 休息切换 */
    renderPlayerStage();
    renderPlayerControls();
    updatePlayerClock();
    mountDemos($('#player-root'));
    syncMusic();   /* 动作 / 休息切换：换鼓型与 BPM */
    if (window.FitVoice && window.FitVoice.read() && p.queue[p.idx].type === 'rest') {
      window.FitVoice.say('休息 ' + p.queue[p.idx].sec + ' 秒，调整呼吸，准备下一个动作。');
    }
    castSend('next');
  }

  function finishSession() {
    const p = state.player;
    if (!p || p.finished) return;
    p.finished = true;
    stopTimer();
    releaseWake();
    syncMusic();   /* p.finished 已置位 → 淡出并停止音乐 */
    if (window.FitVoice) window.FitVoice.stop();
    buzz([0, 70, 60, 70, 60, 150]);   /* 完成：三连震 */
    const minutes = Math.max(1, Math.round(p.elapsed / 60));
    const kcal = Math.max(1, Math.round((p.workDone / 60) * p.rate));
    const rec = { id: 'r' + Date.now(), name: p.title, date: Date.now(), minutes: minutes, kcal: kcal, workSec: Math.round(p.workDone), elapsedSec: Math.round(p.elapsed) };
    state.records.push(rec);
    saveState();
    cloudPushRecord(rec);   /* 已登录时把这次完成同步到云端（未登录 / 离线版自动跳过） */
    beep(660, 0.12);
    setTimeout(() => beep(880, 0.14), 160);
    setTimeout(() => beep(1175, 0.2), 320);
    renderPlayerDone();
    renderSidebar();
    renderView();
  }

  function renderPlayerDone() {
    const root = $('#player-root');
    const p = state.player;
    if (window.FitAnim) window.FitAnim.destroyIn(root);
    if (!p) { root.innerHTML = ''; return; }
    const minutes = Math.max(1, Math.round(p.elapsed / 60));
    const kcal = Math.max(1, Math.round((p.workDone / 60) * p.rate));
    const wk = weeklyRecords().length;
    const goal = state.weeklyGoal;
    root.innerHTML = '<div class="player"><div class="player-done">' +
      '<div class="done-badge">' + icon('check') + '</div>' +
      '<h2>训练完成！</h2>' +
      '<p>「' + esc(p.title) + '」已记录到你的训练档案。' + (wk >= goal ? '本周目标已达成，给自己一点掌声。' : '本周已完成 ' + wk + ' / ' + goal + ' 次，离目标又近了一步。') + '</p>' +
      '<div class="done-stats">' +
      '<div class="done-stat"><b>' + fmtClock(p.elapsed) + '</b><span>实际用时</span></div>' +
      '<div class="done-stat"><b>' + kcal + '</b><span>消耗千卡（估算）</span></div>' +
      '<div class="done-stat"><b>' + p.queue.filter((x) => x.type === 'ex').length + '</b><span>完成动作组数</span></div></div>' +
      '<div class="done-actions"><button class="btn btn-primary" data-action="player-home">' + icon('home') + '返回首页</button>' +
      '<button class="btn btn-ghost" data-action="player-again">' + icon('rotate') + '再来一次</button>' +
      '<button class="btn btn-ghost" data-action="player-records">' + icon('list') + '查看记录</button></div>' +
      '</div></div>';
  }

  function exitPlayer() {
    stopTimer();
    releaseWake();
    if (window.FitAnim) window.FitAnim.setForcePaused(false);
    const had = state.player;
    state.player = null;
    syncMusic();
    if (window.FitVoice) window.FitVoice.stop();
    renderPlayer();
    castSend('exit');
    if (had && !had.finished) toast('已结束本次训练，未完成的训练不会记入档案');
  }
  function againPlayer() {
    const meta = state.player ? state.player.meta : state.lastSession;
    if (!meta) { exitPlayer(); return; }
    if (meta.kind === 'plan') startPlan(meta.id);
    else if (meta.kind === 'warm') startWarmRoutine(meta.id);
    else if (meta.kind === 'posture') startPostureFlow(meta.id);
    else if (meta.kind === 'studio-warm') startStudioWarm(meta.id);
    else if (meta.kind === 'studio-band') startBandMove(meta.id);
    else if (meta.kind === 'coach') startCoachCourse(meta.id);
    else if (meta.kind === 'relax-area') startRelaxArea(meta.id);
    else if (meta.kind === 'relax-item') startRelaxItem(meta.id);
    else if (meta.kind === 'warm-ai' && window.FitWarm) {
      state.warmAi = window.FitWarm.ai({ areas: meta.areas, mins: meta.mins, equip: meta.equip, seed: meta.seed });
      startWarmAi();
    } else if (meta.kind === 'office-mini' && window.FitOffice) startOfficeMini(meta.id);
    else startExercise(meta.id);
  }
  function leavePlayerTo(view) {
    stopTimer();
    releaseWake();
    state.player = null;
    syncMusic();
    if (window.FitVoice) window.FitVoice.stop();
    renderPlayer();
    nav(view);
  }
  /** 路由切换到非播放页时收起全屏播放器。
   *  hash 变化（浏览器前进/后退、Android 返回键、手改地址栏）不走 leavePlayerTo，
   *  不清理的话全屏播放器会盖住已经渲染好的目标页。 */
  function dropPlayer() {
    if (!state.player) return;
    stopTimer();
    releaseWake();
    state.player = null;
    syncMusic();
    if (window.FitVoice) window.FitVoice.stop();
    renderPlayer();
  }

  /* ================= PWA：Service Worker 注册 + 安装引导 ================= */
  /* 安装引导状态机（installMode 的返回值）：
     installed  → 已经在主屏独立窗口运行
     prompt     → 浏览器给了 beforeinstallprompt，可一键安装
     wechat     → 微信内置浏览器，只能引导去浏览器打开
     ios        → iOS Safari，走「分享 → 添加到主屏幕」图文步骤
     unsupported→ file:// 或桌面无安装条件：不展示任何安装入口 */
  const PWA = { installEvent: null, installed: false };
  const UA_STR = navigator.userAgent || '';
  const PLATFORM = navigator.platform || '';
  const MAX_TOUCH = navigator.maxTouchPoints || 0;
  const IS_IOS = /iPad|iPhone|iPod/.test(UA_STR) || (PLATFORM === 'MacIntel' && MAX_TOUCH > 1); /* iPadOS 13+ 伪装成 Mac */
  const IS_WECHAT = /MicroMessenger/i.test(UA_STR);
  const IS_ANDROID = /Android/i.test(UA_STR);
  const IS_IOS_SAFARI = IS_IOS && !/CriOS|FxiOS|EdgiOS|OPiOS|MicroMessenger|QQ\//.test(UA_STR);
  /* 只有 http(s) 才启用 Service Worker：file:// 或其它协议静默跳过，避免控制台报错 */
  const CAN_USE_SW = (location.protocol === 'http:' || location.protocol === 'https:');

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    } catch (err) { /* 老浏览器无 matchMedia */ }
    return navigator.standalone === true; /* iOS Safari 的主屏运行标记 */
  }

  function installMode() {
    if (PWA.installed || isStandalone()) return 'installed';
    if (PWA.installEvent) return 'prompt';
    if (IS_WECHAT) return 'wechat';
    if (IS_IOS) return 'ios';
    return 'unsupported';
  }

  /* ================= 热更新（在线版）=================
     1) 启动 1.2s 后 / 回前台 / 恢复联网 / 每 20 分钟：拉 version.json（no-store）比对 APP_VERSION，并 reg.update() 查 sw.js
     2) 发现新版：顶部浮条「发现新版本 → 立即更新」，「我的」版本卡出现「一键更新」；
        已开启推送时再发一条系统通知（带「立即更新 / 稍后提醒」按钮，点通知或按钮都能回到应用一键更新）
     3) 一键更新：通知等待中的 SW skipWaiting → controllerchange → 自动重载；没有等待中的 SW 则清缓存重载
     4) 手机端免操作热更新：切到后台的瞬间静默应用（回前台即是新版）；启动 10 秒内仍有待更新则直接应用一次（60s 防循环）
     5) 点系统通知：SW 给页面发 APPLY_UPDATE（带回执端口），页面立即检查并更新；旧版页面 4.5s 内不回应则由 SW 带 _u 重载该窗口
     本地文件（APK / exe，file://）没有 Service Worker：自动停用，只显示当前版本 */
  const UPDATE = {
    current: APP_VERSION, remote: '', notes: [], ready: false, applying: false, reloading: false,
    dismissed: '', reg: null, checking: null, checkedAt: 0, status: 'idle', bootAt: 0, bootTried: false,
    push: false, notified: '', pushOk: true, notifiedAt: 0
  };
  const UPDATE_POLL_MS = 20 * 60 * 1000;
  const UPDATE_AUTO_KEY = 'fitfree.autoUpdate';
  const UPDATE_PUSH_KEY = STORE_KEY + ':updatePush';
  try { UPDATE.push = localStorage.getItem(UPDATE_PUSH_KEY) === '1'; } catch (err) { UPDATE.push = false; }

  /* ================= 本地离线版（APK / exe）检测线上新版 =================
     本地离线版没有可用的 Service Worker，不能热更新；联网时读取线上 version.json
     （GitHub Pages 镜像，带 CORS）并与本机 APP_VERSION 比较：
       · 线上更新 → 顶部浮条「发现线上新版本 vX · 下载新版」+「我的」版本卡给出更新说明与按钮
       · 下载新版 → 打开 GitHub Releases 最新安装包（APK 对应 FitFree.apk / exe 对应 FitFree.exe）
       · 打开在线版 → 直达线上主站（始终最新，登录后手机与电脑云同步）
     线上版（主站 / 镜像）不走这条路径，仍用上面的 SW 热更新。 */
  const LOCAL_ONLINE_MANIFEST = 'https://esc468.github.io/fitfree/version.json';
  const LOCAL_ONLINE_SITE = 'https://zizailian-fitness.app.workbuddy.host/?sharecode=NQXYNZXRKM';
  const LOCAL_RELEASE_LATEST = 'https://github.com/Esc468/fitfree/releases/latest';
  const LOCAL_RELEASE_APK = 'https://github.com/Esc468/fitfree/releases/latest/download/FitFree.apk';
  const LOCAL_RELEASE_EXE = 'https://github.com/Esc468/fitfree/releases/latest/download/FitFree.exe';
  const LOCAL_DISMISS_KEY = STORE_KEY + ':localUpdateDismissed';
  const LOCAL_MARK = (typeof window !== 'undefined' && window.__FITFREE_LOCAL_BUILD__) || '';
  const LOCALUPD = { status: 'idle', remote: '', notes: [], checkedAt: 0, checking: null, dismissed: '' };
  try { LOCALUPD.dismissed = localStorage.getItem(LOCAL_DISMISS_KEY) || ''; } catch (err) { LOCALUPD.dismissed = ''; }
  /** 是否本地离线版：Android APK（file://）、exe 启动器（注入 __FITFREE_LOCAL_BUILD__）或没有 SW 的环境 */
  function isLocalBuild() { return LOCAL_MARK === 'exe' || LOCAL_MARK === 'apk' || !updateSupported(); }
  function localPlatform() {
    if (LOCAL_MARK === 'exe') return 'exe';
    if (LOCAL_MARK === 'apk' || location.protocol === 'file:') return 'apk';
    return 'web';
  }
  function localDownloadURL() {
    const p = localPlatform();
    if (p === 'exe') return LOCAL_RELEASE_EXE;
    if (p === 'apk') return LOCAL_RELEASE_APK;
    return LOCAL_RELEASE_LATEST;
  }
  /** 站外链接：优先新标签打开；被拦截时退回同页跳转（Android WebView 壳会交给系统浏览器） */
  function openExternal(url) {
    try {
      const w = window.open(url, '_blank', 'noopener');
      if (w) return;
    } catch (err) { /* 继续尝试同页跳转 */ }
    try { location.href = url; } catch (err2) { /* ignore */ }
  }
  function downloadLocalUpdate() {
    const url = localDownloadURL();
    if (typeof toast === 'function') toast('正在打开最新安装包下载页…');
    openExternal(url);
  }
  function openOnlineSite() {
    openExternal(LOCAL_ONLINE_SITE);
  }
  function dismissLocalUpdate() {
    LOCALUPD.dismissed = LOCALUPD.remote || '';
    try { if (LOCALUPD.dismissed) localStorage.setItem(LOCAL_DISMISS_KEY, LOCALUPD.dismissed); } catch (err) { /* ignore */ }
    renderUpdateBar();
    toast('已稍后提醒 · 可在「我的 → 版本与更新」下载新版或打开在线版');
  }
  /** 带超时的轻量 JSON 请求：弱网下不会一直挂着，超时自动放弃并回退离线体验 */
  function fetchJSON(url, ms, opts) {
    let ctrl = null;
    try { if (typeof AbortController === 'function') ctrl = new AbortController(); } catch (err) { /* ignore */ }
    const o = Object.assign({ cache: 'no-store', credentials: 'same-origin' }, opts || {});
    if (ctrl) o.signal = ctrl.signal;
    const timer = setTimeout(function () { try { if (ctrl) ctrl.abort(); } catch (err) { /* ignore */ } }, ms || 4500);
    let p = null;
    try { p = fetch(url, o); } catch (err) { clearTimeout(timer); return Promise.resolve(null); }
    return Promise.resolve(p).then(function (r) {
      clearTimeout(timer);
      return r && r.ok ? r.json() : null;
    }, function () {
      clearTimeout(timer);
      return null;
    }).catch(function () {
      clearTimeout(timer);
      return null;
    });
  }
  /** 本地离线版：联网检查线上 version.json（manual=true 为手动点「检查更新」） */
  function checkLocalUpdate(manual) {
    if (!isLocalBuild()) return Promise.resolve(false);
    if (!manual && NET.lite) return Promise.resolve(false);   /* 省流模式：跳过后台自动检查 */
    if (LOCALUPD.checking) return LOCALUPD.checking;
    /* 明确离线：不发起必然失败的请求 */
    if (typeof navigator.onLine === 'boolean' && !navigator.onLine) {
      LOCALUPD.checkedAt = Date.now();
      if (manual) { LOCALUPD.status = 'offline'; refreshMeForUpdate(); toast('当前没有网络，联网后会自动检查线上新版本'); }
      return Promise.resolve(false);
    }
    if (manual) { LOCALUPD.status = 'checking'; refreshMeForUpdate(); }
    const req = fetchJSON(LOCAL_ONLINE_MANIFEST + '?t=' + Date.now(), 5000, { mode: 'cors', credentials: 'omit' });
    LOCALUPD.checking = req.then(function (data) {
      LOCALUPD.checking = null;
      LOCALUPD.checkedAt = Date.now();
      const remote = data && data.version ? String(data.version) : '';
      const notes = data && data.notes && data.notes.length ? data.notes : [];
      if (!remote) {
        const offline = (typeof navigator.onLine === 'boolean' && !navigator.onLine);
        LOCALUPD.status = offline ? 'offline' : 'error';
        refreshMeForUpdate();
        if (manual) toast(offline ? '当前没有网络，联网后会自动检查线上新版本' : '检查线上新版本失败，请稍后重试');
        return false;
      }
      if (isNewerVersion(remote, UPDATE.current)) {
        LOCALUPD.status = 'new';
        LOCALUPD.remote = remote;
        LOCALUPD.notes = notes;
        if (LOCALUPD.dismissed !== remote) LOCALUPD.dismissed = '';
        renderUpdateBar();
        refreshMeForUpdate();
        if (manual) toast('发现线上新版本 v' + remote);
        return true;
      }
      LOCALUPD.status = 'latest';
      LOCALUPD.remote = '';
      LOCALUPD.notes = [];
      renderUpdateBar();
      refreshMeForUpdate();
      if (manual) toast('已是最新版本 · v' + UPDATE.current);
      return false;
    });
    return LOCALUPD.checking;
  }

  function fmtHm(ts) {
    if (!ts) return '--:--';
    const d = new Date(ts);
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function updateSupported() { return CAN_USE_SW && ('serviceWorker' in navigator); }
  /** 版本号按数字段比较：只有远端「更新」才提示，避免版本回退或格式异常时误报 */
  function verScore(v) {
    return String(v || '').split(/[.\-+_]/).slice(0, 4).map(function (x) { return parseInt(x, 10) || 0; })
      .reduce(function (a, n) { return a * 10000 + n; }, 0);
  }
  function isNewerVersion(remote, current) { return !!remote && verScore(remote) > verScore(current); }

  /* ---------- 新版本系统通知推送（需用户授权；未授权时只走应用内浮条） ---------- */
  function pushPerm() {
    if (!updateSupported()) return 'unsupported';
    if (typeof Notification === 'undefined') return 'unsupported';
    return Notification.permission || 'default';
  }
  /** 浏览器是否具备通过 Service Worker 发系统通知的能力（微信内置浏览器 / 部分 iOS 版本不支持） */
  function pushAvailable() {
    return updateSupported() && typeof Notification !== 'undefined' &&
      typeof ServiceWorkerRegistration !== 'undefined' &&
      ('showNotification' in ServiceWorkerRegistration.prototype);
  }
  function pushStatus() {
    if (!updateSupported()) return { key: 'unsupported', label: '本地离线版（APK / exe）不需要在线更新' };
    if (IS_WECHAT) return { key: 'unsupported', label: '微信内置浏览器收不到系统通知：点右上角「…」选「在浏览器打开」，或添加到主屏幕后再开启推送' };
    if (!pushAvailable()) return { key: 'unsupported', label: '当前浏览器不支持系统通知，新版会显示在应用顶部，点「立即更新」即可' };
    const p = pushPerm();
    if (p === 'denied') return { key: 'denied', label: '系统通知已被浏览器禁止，可在浏览器站点设置里重新允许；新版仍会在应用顶部提示' };
    const offLabel = '开启后，发现新版本会推送系统通知（带「立即更新」按钮），点通知即可一键更新；需联网，不用连电脑';
    if (!UPDATE.push || p !== 'granted') return { key: 'off', label: offLabel };
    if (UPDATE.pushOk === false) return { key: 'on', warn: true, label: '已开启，但上次系统通知没有发出去：当前环境可能不支持通知栏提醒。新版仍会在应用顶部提示，也可以点「测试通知」再试一次' };
    return { key: 'on', label: '已开启：发现新版本会推送系统通知，点通知立即更新；可点「测试通知」确认手机能收到' };
  }
  function setUpdatePush(on) {
    UPDATE.push = !!on;
    if (on) UPDATE.pushOk = true;
    try { localStorage.setItem(UPDATE_PUSH_KEY, UPDATE.push ? '1' : '0'); } catch (err) { /* ignore */ }
    refreshMeForUpdate();
    renderUpdateBar();
  }
  function toggleUpdatePush() {
    if (isLocalBuild()) { toast('本地离线版请用「下载新版」或「打开在线版」更新'); return; }
    if (IS_WECHAT) { toast('微信内置浏览器收不到系统通知：点右上角「…」选「在浏览器打开」后再开启'); refreshMeForUpdate(); return; }
    if (!pushAvailable() || !UPDATE.reg || typeof UPDATE.reg.showNotification !== 'function') {
      toast('当前浏览器不支持系统通知，新版提示会显示在应用顶部');
      refreshMeForUpdate();
      return;
    }
    if (UPDATE.push) { setUpdatePush(false); toast('已关闭新版本推送，发现新版仍会在应用内提示'); return; }
    let settled = false;   /* 旧式浏览器会同时走回调 + Promise，这里保证只处理一次 */
    const grant = function (res) {
      if (settled) return;
      settled = true;
      if (res === 'granted') {
        setUpdatePush(true);
        toast('已开启新版本推送，发现新版会通知你');
        if (UPDATE.ready && UPDATE.remote) { UPDATE.notified = ''; notifyUpdate(); }
      } else if (res === 'denied') {
        toast('通知权限被禁止，请在浏览器站点设置里允许通知');
        refreshMeForUpdate();
      } else {
        toast('未开启通知，随时可以再来打开');
        refreshMeForUpdate();
      }
    };
    try {
      if (Notification.permission === 'granted') { grant('granted'); return; }
      if (Notification.permission === 'denied') { toast('通知权限已被禁止，请在浏览器站点设置里允许通知'); return; }
      const req = Notification.requestPermission(grant);
      if (req && typeof req.then === 'function') req.then(grant).catch(function () { if (!settled) { settled = true; refreshMeForUpdate(); } });
    } catch (err) { settled = true; toast('开启通知失败，可继续使用应用内更新提示'); refreshMeForUpdate(); }
  }
  /** 通知统一配置：带「立即更新 / 稍后提醒」按钮；点通知本体或「立即更新」都会回到应用一键更新 */
  function notifyOpts(body, extra) {
    const icon = new URL('icons/icon-192.png', location.href).href;
    const o = {
      body: body,
      tag: 'fitfree-update',
      renotify: true,
      icon: icon,
      badge: icon,
      dir: 'auto',
      lang: 'zh-CN',
      requireInteraction: false,
      data: { version: UPDATE.remote || UPDATE.current, url: String(location.href).split('#')[0], ts: Date.now() }
    };
    if (extra && extra.test) { o.tag = 'fitfree-update-test'; o.renotify = false; }
    else o.actions = [{ action: 'apply', title: '立即更新' }, { action: 'later', title: '稍后提醒' }];
    return o;
  }
  /** 发现新版本后：如果已授权通知推送，就发一条系统通知（同一版本只提醒一次） */
  function notifyUpdate() {
    if (!UPDATE.ready || !UPDATE.remote) return;
    if (UPDATE.applying || UPDATE.reloading) return;   /* 已在后台静默更新，不必再提示「点了才更新」 */
    if (!UPDATE.push || pushPerm() !== 'granted') return;
    if (IS_WECHAT || !pushAvailable()) return;   /* 微信内置浏览器 / 不支持通知的环境只走应用内浮条 */
    if (UPDATE.notified === UPDATE.remote) return;
    const reg = UPDATE.reg;
    if (!reg || typeof reg.showNotification !== 'function') return;
    UPDATE.notified = UPDATE.remote;
    UPDATE.notifiedAt = Date.now();
    const note = UPDATE.notes[0] || '点一下立即更新，有网就行，不需要连接电脑';
    const ok = function () { UPDATE.pushOk = true; refreshMeForUpdate(); };
    const fail = function () { UPDATE.notified = ''; UPDATE.pushOk = false; refreshMeForUpdate(); };
    try {
      const p = reg.showNotification('自在练有新版本 v' + UPDATE.remote, notifyOpts(note + ' · 点此一键更新'));
      if (p && typeof p.then === 'function') p.then(ok, fail); else ok();
    } catch (err) { fail(); }
  }
  /** 「我的」版本卡：发一条测试通知，确认手机通知栏能收到（排查推送是否被系统拦截） */
  function testUpdatePush() {
    if (isLocalBuild()) { toast('本地离线版请用「下载新版」或「打开在线版」更新'); return; }
    if (IS_WECHAT) { toast('微信内置浏览器收不到系统通知：请用浏览器打开或添加到主屏幕后再试'); refreshMeForUpdate(); return; }
    if (!pushAvailable()) { toast('当前浏览器不支持系统通知，新版会显示在应用顶部'); refreshMeForUpdate(); return; }
    if (!UPDATE.push || pushPerm() !== 'granted') { toast('请先开启「新版本推送」并允许通知权限'); refreshMeForUpdate(); return; }
    const reg = UPDATE.reg;
    if (!reg || typeof reg.showNotification !== 'function') { toast('通知服务还没准备好，稍等片刻再试'); return; }
    const done = function () { UPDATE.pushOk = true; refreshMeForUpdate(); toast('已发送测试通知，请下拉通知栏查看'); };
    const bad = function () { UPDATE.pushOk = false; refreshMeForUpdate(); toast('发送失败：系统或浏览器拦截了通知，新版仍会在应用顶部提示'); };
    try {
      const p = reg.showNotification('自在练 FitFree · 通知测试', notifyOpts('能看到这条，说明推送正常：以后发现新版本，点通知即可一键更新', { test: true }));
      if (p && typeof p.then === 'function') p.then(done, bad); else done();
    } catch (err) { bad(); }
  }

  function renderUpdateBar() {
    renderUpdateBarInner();
    const root = $('#update-bar-root');
    /* 更新提示条出现时给 body 加 has-update：内容整体下压让位，提示条不遮盖顶栏与首屏 */
    document.body.classList.toggle('has-update', !!(root && root.innerHTML));
    syncUpdateFab();
  }

  /* ================= 顶部常驻「更新」胶囊（移动端显眼入口，不用往下翻） =================
     - 有新版：橙色高亮 + 呼吸光晕，点一下立即更新（在线热更新 / 本地版下载新版）
     - 检查中 / 更新中：转圈，不可按
     - 已是最新：变灰不可按
     - 离线 / 检查失败：灰色可点重试
     固定在页面右上角，层级低于弹层（80）与播放器（100），不随内容滚动。 */
  const UFAB = { el: null, last: '' };
  function updateFabState() {
    const cur = 'v' + UPDATE.current;
    if (isLocalBuild()) {
      const st = LOCALUPD.status;
      if (st === 'new' && LOCALUPD.remote) return { key: 'new', b: '新版 v' + LOCALUPD.remote, s: '立即更新', act: 'download' };
      if (st === 'checking') return { key: 'busy', b: '检查中…', s: cur, act: '' };
      if (st === 'offline') return { key: 'retry', b: '当前离线', s: '点此重试', act: 'retry' };
      if (st === 'error') return { key: 'retry', b: '检查失败', s: '点此重试', act: 'retry' };
      return { key: 'latest', b: '已是最新', s: cur, act: '' };
    }
    if (UPDATE.applying || UPDATE.status === 'applying') return { key: 'busy', b: '更新中…', s: '马上刷新', act: '' };
    if (UPDATE.ready) return { key: 'new', b: '新版 v' + (UPDATE.remote || UPDATE.current), s: '立即更新', act: 'apply' };
    if (UPDATE.status === 'checking') return { key: 'busy', b: '检查中…', s: cur, act: '' };
    if (UPDATE.status === 'offline') return { key: 'retry', b: '当前离线', s: '点此重试', act: 'retry' };
    if (UPDATE.status === 'error') return { key: 'retry', b: '检查失败', s: '点此重试', act: 'retry' };
    return { key: 'latest', b: '已是最新', s: cur, act: '' };
  }
  function ensureUpdateFab() {
    if (UFAB.el && document.body && document.body.contains(UFAB.el)) return UFAB.el;
    let el = document.getElementById('update-fab');
    if (!el) {
      el = document.createElement('button');
      el.id = 'update-fab';
      el.type = 'button';
      el.className = 'update-fab';
      el.setAttribute('aria-live', 'polite');
      el.innerHTML = '<span class="uf-ico" aria-hidden="true"></span><span class="uf-txt"><b class="uf-b"></b><em class="uf-s"></em></span>';
      document.body.appendChild(el);
      el.addEventListener('click', function () {
        const st = updateFabState();
        if (!st.act) return;
        if (st.act === 'apply') applyUpdate();
        else if (st.act === 'download') downloadLocalUpdate();
        else if (st.act === 'retry') { if (isLocalBuild()) checkLocalUpdate(true); else checkUpdate(true); }
      });
    }
    UFAB.el = el;
    return el;
  }
  function syncUpdateFab() {
    if (!document.body) return;
    const el = ensureUpdateFab();
    if (!el) return;
    const st = updateFabState();
    const sig = st.key + '|' + st.b + '|' + st.s + '|' + st.act;
    if (sig === UFAB.last) return;
    UFAB.last = sig;
    el.setAttribute('data-state', st.key);
    el.disabled = !st.act;
    el.setAttribute('aria-disabled', st.act ? 'false' : 'true');
    el.setAttribute('aria-label', st.b + ' · ' + st.s + (st.act ? '（点击' + (st.key === 'new' ? '更新' : '重试') + '）' : ''));
    const ib = el.querySelector('.uf-ico'), b = el.querySelector('.uf-b'), sl = el.querySelector('.uf-s');
    if (ib) ib.innerHTML = st.key === 'new' ? icon('sparkle') : st.key === 'busy' ? '<span class="uf-spin"></span>' : st.key === 'retry' ? icon('rotate') : icon('check');
    if (b) b.textContent = st.b;
    if (sl) sl.textContent = st.s;
  }
  function renderUpdateBarInner() {
    const root = $('#update-bar-root');
    if (!root) return;
    /* 本地离线版（APK / exe）：线上有更新时显示「下载新版」浮条；与在线热更新浮条互斥 */
    if (isLocalBuild()) {
      const showLocal = LOCALUPD.status === 'new' && LOCALUPD.remote && LOCALUPD.dismissed !== LOCALUPD.remote &&
        !(state.player && !state.player.finished);
      if (!showLocal) { if (root.innerHTML) root.innerHTML = ''; return; }
      const ln = LOCALUPD.notes[0] || '线上已有新版本，下载新安装包覆盖安装即可，也可以直接打开在线版';
      root.innerHTML = '<div class="update-bar local-new" role="status" aria-live="polite">' +
        '<span class="ub-ico">' + icon('sparkle') + '</span>' +
        '<div class="ub-main"><b>发现线上新版本 v' + esc(LOCALUPD.remote) + '</b>' +
        '<span class="ub-note">' + esc(ln) + '</span></div>' +
        '<button class="btn btn-primary btn-sm" data-action="local-download">下载新版</button>' +
        '<button class="icon-btn ub-x" data-action="dismiss-local-update" aria-label="稍后更新">' + icon('x') + '</button>' +
        '</div>';
      return;
    }
    const applying = UPDATE.applying || UPDATE.status === 'applying';
    const show = UPDATE.ready && CAN_USE_SW && (applying || UPDATE.dismissed !== (UPDATE.remote || UPDATE.current)) &&
      !(state.player && !state.player.finished);
    if (!show) { if (root.innerHTML) root.innerHTML = ''; return; }
    const note = applying ? '马上就好，页面会自动刷新' : (UPDATE.notes[0] || '动作示范、讲解与体验优化');
    root.innerHTML = '<div class="update-bar' + (applying ? ' applying' : '') + '" role="status" aria-live="polite">' +
      '<span class="ub-ico">' + icon(applying ? 'update' : 'sparkle') + '</span>' +
      '<div class="ub-main"><b>' + (applying ? '正在应用新版本…' : '发现新版本 v' + esc(UPDATE.remote || UPDATE.current)) + '</b>' +
      '<span class="ub-note">' + esc(note) + '</span></div>' +
      (applying ? '<span class="ub-spin" aria-hidden="true"></span>'
        : '<button class="btn btn-primary btn-sm" data-action="apply-update">立即更新</button>' +
          '<button class="icon-btn ub-x" data-action="dismiss-update" aria-label="稍后更新">' + icon('x') + '</button>') +
      '</div>';
  }

  function refreshMeForUpdate() {
    if (state.view === 'me' && !state.player && !state.sheetStack.length) renderView();
    syncUpdateFab();
  }
  function markUpdateReady(remote, notes) {
    UPDATE.ready = true;
    UPDATE.remote = remote || UPDATE.remote || UPDATE.current;
    if (notes && notes.length) UPDATE.notes = notes;
    if (UPDATE.remote !== UPDATE.notified) UPDATE.notified = '';
    UPDATE.status = 'ready';
    renderUpdateBar();
    refreshMeForUpdate();
    maybeAutoUpdate();
    notifyUpdate();
  }
  function clearUpdateReady() {
    UPDATE.ready = false;
    UPDATE.remote = '';
    UPDATE.notes = [];
    UPDATE.status = 'latest';
    renderUpdateBar();
    refreshMeForUpdate();
  }

  /** 是否处在可以「静默重载」的安全时机：不在训练中、没有打开的弹层 / 确认框 */
  function canAutoUpdate() {
    if (!UPDATE.ready || UPDATE.applying || UPDATE.reloading) return false;
    if (!updateSupported()) return false;
    if (state.player || state.sheetStack.length || state.modal) return false;
    return true;
  }
  function maybeAutoUpdate() {
    if (!canAutoUpdate()) return;
    /* 切到后台：静默应用，用户切回来时已经是新版（不会看到刷新过程） */
    if (document.visibilityState === 'hidden') { applyUpdate(true); return; }
    /* 刚打开应用的 10 秒内仍有待更新版本：直接应用一次，避免用户每次打开都是旧版。
       用 sessionStorage 记录上一次自动更新的时间，60 秒内不重复，杜绝异常情况下的刷新循环。 */
    if (Date.now() - UPDATE.bootAt < 10000 && !UPDATE.bootTried) {
      let last = 0;
      try { last = Number(sessionStorage.getItem(UPDATE_AUTO_KEY)) || 0; } catch (err) { last = 0; }
      if (Date.now() - last > 60000) {
        UPDATE.bootTried = true;
        try { sessionStorage.setItem(UPDATE_AUTO_KEY, String(Date.now())); } catch (err) { /* ignore */ }
        applyUpdate(true);
      }
    }
  }

  /** 带时间戳重载，绕过浏览器 / HTTP 缓存，确保拿到刚部署的新外壳（保留原查询参数与 hash） */
  function bustHref() {
    try {
      const u = new URL(location.href);
      u.searchParams.set('_u', String(Date.now()));
      return u.toString();
    } catch (err) { return location.href; }
  }
  /** 启动时把 _u 清理掉，保持地址栏干净（收藏、分享链接不受影响） */
  function cleanBustParam() {
    try {
      const u = new URL(location.href);
      if (!u.searchParams.has('_u')) return;
      u.searchParams.delete('_u');
      history.replaceState(history.state, '', u.pathname + (u.search ? u.search : '') + u.hash);
    } catch (err) { /* 老浏览器忽略 */ }
  }

  function hardReload() {
    if (UPDATE.reloading) return;
    UPDATE.reloading = true;
    const go = function () { location.replace(bustHref()); };
    let p = null;
    try {
      if (window.caches && caches.keys) {
        p = caches.keys().then(function (keys) {
          return Promise.all(keys.filter(function (k) { return k.indexOf('fitfree-') === 0; }).map(function (k) { return caches.delete(k); }));
        });
      }
    } catch (err) { p = null; }
    if (p && typeof p.then === 'function') p.then(go, go); else go();
  }

  /** 一键更新（silent=true 为后台静默更新） */
  function applyUpdate(silent) {
    if (UPDATE.applying || UPDATE.reloading) return;
    if (state.player && !state.player.finished) { if (!silent) toast('训练进行中，完成或结束后再更新'); return; }
    if (isLocalBuild()) { if (!silent) toast('本地离线版 v' + UPDATE.current + '：请用「下载新版」或「打开在线版」更新'); return; }
    UPDATE.applying = true;
    UPDATE.status = 'applying';
    renderUpdateBar();
    refreshMeForUpdate();
    if (!silent) toast('正在应用新版本…');
    const reg = UPDATE.reg;
    const finish = function (wt) {
      try {
        wt.postMessage({ type: 'SKIP_WAITING' });
      } catch (err) { hardReload(); return; }
      /* 兜底：3 秒内没等到 controllerchange 就自己清缓存重载 */
      setTimeout(function () { if (UPDATE.applying) hardReload(); }, 3000);
    };
    if (reg && reg.waiting) { finish(reg.waiting); return; }
    if (reg && reg.installing) {
      /* 新 SW 还在安装：等它装好进入 waiting 再跳过等待（最多 8 秒，超时清缓存重载） */
      const w = reg.installing;
      let settled = false;
      const onState = function () {
        if (settled) return;
        if (w.state === 'installed') { settled = true; finish(reg.waiting || w); }
        else if (w.state === 'redundant') { settled = true; hardReload(); }
      };
      w.addEventListener('statechange', onState);
      setTimeout(function () { if (!settled) { settled = true; hardReload(); } }, 8000);
      return;
    }
    hardReload();
  }

  /** 检查更新：manual=true 为「我的」页手动点「检查更新」 */
  function checkUpdate(manual) {
    if (isLocalBuild()) return checkLocalUpdate(manual);   /* 本地离线版：改查线上新版，下载新安装包或打开在线版 */
    if (!manual && NET.lite) return Promise.resolve(false);   /* 省流模式：跳过后台自动检查 */
    UPDATE.checkedAt = Date.now();
    if (!updateSupported()) {
      UPDATE.status = 'local';
      if (manual) toast('当前是本地离线版 · v' + APP_VERSION + '，无需在线更新');
      if (manual) refreshMeForUpdate();
      return Promise.resolve(false);
    }
    if (UPDATE.checking) return UPDATE.checking;
    /* 明确处于离线状态：不发起必然失败的请求，直接给出提示；恢复联网时 online 事件会再检查 */
    if (typeof navigator.onLine === 'boolean' && !navigator.onLine) {
      UPDATE.checkedAt = Date.now();
      if (manual) {
        UPDATE.status = 'offline';
        refreshMeForUpdate();
        toast('当前没有网络，联网后会自动检查更新');
      }
      return Promise.resolve(false);
    }
    if (manual) {
      UPDATE.status = 'checking';
      refreshMeForUpdate();
    }
    const reg = UPDATE.reg;
    const verPromise = fetchJSON('version.json?t=' + Date.now(), 4500, { credentials: 'same-origin' });
    let swP = null;
    try { swP = (reg && reg.update) ? reg.update() : null; } catch (err) { swP = null; }
    const swPromise = (swP && typeof swP.then === 'function') ? swP.catch(function () { return null; }) : Promise.resolve(null);

    UPDATE.checking = Promise.all([verPromise, swPromise]).then(function (res) {
      UPDATE.checking = null;
      const data = res[0];
      const remote = data && data.version ? String(data.version) : '';
      const notes = data && data.notes && data.notes.length ? data.notes : [];
      const waitingNow = !!(UPDATE.reg && UPDATE.reg.waiting);
      const newer = isNewerVersion(remote, UPDATE.current);
      if (newer) {
        markUpdateReady(remote, notes);
        if (manual) toast('发现新版本 v' + remote);
        return true;
      }
      if (waitingNow) {
        markUpdateReady(remote || UPDATE.current, notes);
        if (manual) toast('发现新版本，正在准备更新');
        return true;
      }
      if (!(data && data.version) && !waitingNow && manual) {
        /* 没拿到有效的 version.json：多半是断网或网络不稳，给出明确提示，不误报「已是最新」 */
        const offline = (typeof navigator.onLine === 'boolean' && !navigator.onLine);
        UPDATE.status = offline ? 'offline' : 'error';
        refreshMeForUpdate();
        toast(offline ? '当前没有网络，联网后会自动检查更新' : '检查更新失败，请稍后重试');
        return false;
      }
      UPDATE.ready = false;
      UPDATE.remote = '';
      UPDATE.notes = [];
      UPDATE.notified = '';
      UPDATE.status = 'latest';
      renderUpdateBar();
      if (manual) refreshMeForUpdate();
      if (manual) toast('已是最新版本 · v' + UPDATE.current);
      return false;
    });
    return UPDATE.checking;
  }

  /** 「我的」页版本卡（本地离线版 APK / exe）：当前版本 + 检查线上新版 + 下载新版 / 打开在线版 */
  function localUpdateCardHTML() {
    const st = LOCALUPD.status;
    const isNew = st === 'new' && !!LOCALUPD.remote;
    const plat = localPlatform();
    const where = plat === 'exe' ? 'Windows · exe' : (plat === 'apk' ? 'Android · APK' : '本地打开');
    let status;
    if (isNew) {
      status = '发现线上新版本 v' + LOCALUPD.remote + '：点「下载新版」获取最新安装包（覆盖安装即可，训练记录仍保留在本机）；也可以直接「打开在线版」，始终是最新版本，登录后手机与电脑云同步。';
    } else if (st === 'checking') {
      status = '正在检查线上新版本…';
    } else if (st === 'latest') {
      status = '已是最新版本 · 上次检查 ' + fmtHm(LOCALUPD.checkedAt);
    } else if (st === 'offline') {
      status = '当前没有网络。联网后再点「检查更新」，或等应用自动检查线上新版本。';
    } else if (st === 'error') {
      status = '检查线上新版本失败，可能是网络不稳定。稍后再点「检查更新」重试。';
    } else {
      status = '本地离线版（' + where + '）：不联网也能用。联网时会自动检查线上新版本，发现新版可下载新安装包，或直接打开在线版（始终最新，登录后手机与电脑云同步）。';
    }
    const notes = isNew && LOCALUPD.notes.length
      ? '<ul class="up-notes">' + LOCALUPD.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '';
    const actions = '<div class="up-actions">' +
      (isNew ? '<button class="btn btn-primary btn-sm" data-action="local-download">' + icon('update') + '下载新版</button>' : '') +
      '<button class="btn btn-ghost btn-sm" data-action="check-update"' + (st === 'checking' ? ' disabled' : '') + '>' + icon('rotate') + (st === 'checking' ? '检查中…' : '检查更新') + '</button>' +
      '<button class="btn btn-ghost btn-sm" data-action="local-open-online">' + icon('cloud') + '打开在线版</button>' +
      '</div>';
    return '<div class="card install-card update-card">' +
      '<span class="ic-badge">' + icon('update') + '</span>' +
      '<div class="ic-main"><b>版本与更新 · v' + UPDATE.current + '（本地离线版）</b><p>' + esc(status) + '</p>' + notes + actions + '</div>' +
      '</div>';
  }

  /** 「我的」页版本卡：当前版本 + 检查更新 + 一键更新 + 新版本推送开关 */
  function updateCardHTML() {
    if (isLocalBuild()) return localUpdateCardHTML();
    const online = updateSupported();
    const ready = UPDATE.ready;
    const ps = pushStatus();
    let status;
    if (!online) {
      status = '本地离线版（APK / exe / 本地打开）：不需要联网更新，当前已是 v' + UPDATE.current + '。';
    } else if (ready && UPDATE.applying) {
      status = '正在应用新版本 v' + (UPDATE.remote || UPDATE.current) + '，页面马上自动刷新…';
    } else if (ready) {
      status = '发现新版本 v' + (UPDATE.remote || UPDATE.current) + '：点「一键更新」立即生效，页面会自动刷新；训练记录与设置不受影响。';
    } else if (UPDATE.status === 'checking') {
      status = '正在检查更新…';
    } else if (UPDATE.status === 'latest') {
      status = '已是最新版本 · 上次检查 ' + fmtHm(UPDATE.checkedAt);
    } else if (UPDATE.status === 'offline') {
      status = '当前没有网络。联网后会自动检查并更新，手机有网就能升级，不需要连接电脑。';
    } else if (UPDATE.status === 'error') {
      status = '检查更新失败，可能是网络不稳定。稍后再点「检查更新」，或重新打开应用会自动重试。';
    } else {
      status = '在线版：只要手机有网就能更新，不需要连接电脑。打开应用、回到前台、恢复联网和每 20 分钟都会自动检查；切到后台或下次打开时自动完成升级，也可以点「一键更新」立即生效。';
    }
    const notes = online && ready && UPDATE.notes.length
      ? '<ul class="up-notes">' + UPDATE.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '';
    const actions = online
      ? '<div class="up-actions">' +
        (ready && !UPDATE.applying ? '<button class="btn btn-primary btn-sm" data-action="apply-update">' + icon('update') + '一键更新</button>' : '') +
        '<button class="btn btn-ghost btn-sm" data-action="check-update"' + (UPDATE.status === 'checking' || UPDATE.applying ? ' disabled' : '') + '>' + icon('rotate') + (UPDATE.status === 'checking' ? '检查中…' : '检查更新') + '</button>' +
        '</div>'
      : '';
    const pushBtns = (ps.key === 'denied' || ps.key === 'unsupported') ? ''
      : '<div class="up-push-btns">' +
        '<button class="chip' + (ps.key === 'on' ? ' active' : '') + '" data-action="toggle-update-push" aria-pressed="' + (ps.key === 'on') + '">' + (ps.key === 'on' ? '关闭' : '开启推送') + '</button>' +
        (ps.key === 'on' ? '<button class="chip up-test" data-action="test-update-push">测试通知</button>' : '') +
        '</div>';
    const pushRow = online
      ? '<div class="up-push">' +
        '<span class="up-push-ico">' + icon('bell') + '</span>' +
        '<div class="up-push-txt"><b>新版本推送' + (ps.key === 'on' ? (ps.warn ? ' · 已开启（未送达）' : ' · 已开启') : '') + '</b><span>' + esc(ps.label) + '</span></div>' +
        pushBtns +
        '</div>'
      : '';
    return '<div class="card install-card update-card">' +
      '<span class="ic-badge">' + icon('update') + '</span>' +
      '<div class="ic-main"><b>版本与热更新 · v' + UPDATE.current + '</b><p>' + esc(status) + '</p>' + notes + actions + pushRow + '</div>' +
      '</div>';
  }

  /** 新安装的 SW 进入 waiting → 标记有新版 */
  function bindServiceWorker(reg) {
    const watch = function (worker) {
      if (!worker) return;
      worker.addEventListener('statechange', function () {
        if (worker.state !== 'installed') return;
        if (!navigator.serviceWorker.controller) return; /* 首次安装：没有旧版在管页面，直接启用 */
        markUpdateReady('', []);
        checkUpdate(false); /* 顺手取新版版本号与更新说明 */
      });
    };
    watch(reg.installing);
    reg.addEventListener('updatefound', function () { watch(reg.installing); });
    if (reg.waiting && navigator.serviceWorker.controller) {
      markUpdateReady('', []);
      checkUpdate(false);
    }
  }

  /** 仅在 http(s) 且浏览器支持时注册 Service Worker；失败一律吞掉 */
  function registerServiceWorker() {
    if (!CAN_USE_SW) return;
    if (!('serviceWorker' in navigator)) return;
    try {
      navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (reg) {
        UPDATE.reg = reg;
        bindServiceWorker(reg);
        refreshMeForUpdate();   /* 首屏若直接停在「我的」，注册完成后刷新推送开关状态 */
      }).catch(function () {
        /* 非 https、隐私模式或宿主限制：静默降级，页面照常可用 */
      });
      /* 新 SW 接管页面：只有热更新流程主动触发的才自动刷新（首次安装 claim 不刷新） */
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!UPDATE.applying || UPDATE.reloading) return;
        UPDATE.applying = false;
        UPDATE.reloading = true;
        location.replace(bustHref());
      });
      /* 用户点了系统推送通知（或通知上的「立即更新」按钮）：SW 通知页面「一键更新」。
         带 MessageChannel 端口时回执给 SW，让它知道页面已接手，不必再强制重载 */
      navigator.serviceWorker.addEventListener('message', function (ev) {
        const d = ev.data || {};
        if (d.type !== 'APPLY_UPDATE') return;
        const port = ev.ports && ev.ports[0];
        const reply = function (obj) { try { if (port) port.postMessage(obj); } catch (e) { /* ignore */ } };
        /* 训练进行中：不打断，也不让 SW 4.5 秒后强刷页面 */
        if (state.player && !state.player.finished) {
          reply({ applied: false, deferred: true });
          toast('训练进行中，练完后再点通知即可更新');
          return;
        }
        checkUpdate(false).then(function () {
          if (UPDATE.applying || UPDATE.reloading) { reply({ applied: true }); return; }
          if (UPDATE.ready || (UPDATE.reg && UPDATE.reg.waiting)) {
            reply({ applied: true });
            applyUpdate(true);
          } else {
            reply({ applied: false, latest: true });
            toast('已是最新版本 · v' + UPDATE.current);
          }
        });
      });
    } catch (err) { /* 极少数内嵌 WebView 会同步抛错 */ }
  }

  /** 监听安装相关事件：beforeinstallprompt / appinstalled / display-mode 变化 */
  function bindInstallEvents() {
    window.addEventListener('beforeinstallprompt', function (e) {
      /* 拦下浏览器自带的迷你横幅，改为在首页与「我的」里给入口 */
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      PWA.installEvent = e || null;
      refreshInstallUI();
    });
    window.addEventListener('appinstalled', function () {
      PWA.installEvent = null;
      PWA.installed = true;
      refreshInstallUI();
      toast('已添加到主屏');
    });
    try {
      const mq = window.matchMedia('(display-mode: standalone)');
      const onModeChange = function () {
        PWA.installed = isStandalone();
        refreshInstallUI();
      };
      if (mq && typeof mq.addEventListener === 'function') mq.addEventListener('change', onModeChange);
      else if (mq && typeof mq.addListener === 'function') mq.addListener(onModeChange);
    } catch (err) { /* 不支持则退化成仅启动时检测 */ }
  }

  /** 安装状态变化后刷新当前视图里的安装入口（首页提示条 / 我的安装卡） */
  function refreshInstallUI() {
    if (state.sheetStack.length) return; /* 弹层打开时不打断 */
    if (state.view !== 'home' && state.view !== 'me') return;
    renderView();
  }

  function initPWA() {
    PWA.installed = isStandalone();
    registerServiceWorker();
    bindInstallEvents();
    /* 热更新：启动后轻量检查一次，之后每 20 分钟 & 每次回到前台再查 */
    const localBuild = isLocalBuild();
    UPDATE.status = localBuild ? 'local' : 'idle';
    UPDATE.bootAt = Date.now();
    if (localBuild) {
      /* 本地离线版：启动后同样轻量检查线上新版（只读线上 version.json，不发任何云请求） */
      setTimeout(function () { checkLocalUpdate(false); }, 1200);
      setInterval(function () {
        if (document.visibilityState === 'visible' && !state.player && navigator.onLine !== false) checkLocalUpdate(false);
      }, UPDATE_POLL_MS);
      window.addEventListener('online', function () {
        if (navigator.onLine !== false) checkLocalUpdate(false);
      });
      window.addEventListener('pageshow', function (e) {
        if (e && e.persisted && navigator.onLine !== false) checkLocalUpdate(false);
      });
    } else if (updateSupported()) {
      setTimeout(function () { checkUpdate(false); }, 1200);
      setInterval(function () {
        if (document.visibilityState === 'visible' && !state.player && navigator.onLine !== false) checkUpdate(false);
      }, UPDATE_POLL_MS);
      /* 手机从飞行模式 / 地铁里恢复联网：立刻检查一次，不必等下一次轮询 */
      window.addEventListener('online', function () {
        if (navigator.onLine !== false) checkUpdate(false);
      });
      /* 从浏览器往返缓存（bfcache）恢复页面时补查一次，避免停留在旧外壳 */
      window.addEventListener('pageshow', function (e) {
        if (e && e.persisted && navigator.onLine !== false) checkUpdate(false);
      });
    }
  }

  /** 触发保存下来的安装事件；事件只能用一次，用完立即清空 */
  function runInstallPrompt() {
    const evt = PWA.installEvent;
    if (!evt) { toast('当前环境不支持一键安装，用浏览器菜单「添加到主屏幕」也行'); return; }
    PWA.installEvent = null;
    try {
      if (typeof evt.prompt === 'function') evt.prompt();
      const choice = evt.userChoice;
      if (choice && typeof choice.then === 'function') {
        choice.then(function (res) {
          if (res && res.outcome === 'accepted') toast('正在安装到主屏…');
          refreshInstallUI();
        }).catch(function () { refreshInstallUI(); });
      } else {
        refreshInstallUI();
      }
    } catch (err) { refreshInstallUI(); }
  }

  /** 首页顶部的安装提示条：只在可安装 / iOS Safari 未安装时出现，可永久关闭 */
  function installTipHTML() {
    if (state.installTipDismissed) return '';
    const mode = installMode();
    if (mode !== 'prompt' && mode !== 'ios') return '';
    const canPrompt = mode === 'prompt';
    const tipSub = canPrompt
      ? '装好后全屏打开，没有地址栏，断网也能练'
      : (IS_IOS_SAFARI ? '在 Safari 点「分享」→「添加到主屏幕」' : '用 Safari 打开本页后即可添加到主屏');
    return '<div class="install-tip">' +
      '<span class="it-ico">' + icon('add-square') + '</span>' +
      '<div class="it-text"><b>' + (canPrompt ? '把它装到手机主屏' : '添加到主屏幕') + '</b>' +
      '<span>' + tipSub + '</span></div>' +
      '<button class="btn btn-primary btn-sm" data-action="' + (canPrompt ? 'install-app' : 'open-install-guide') + '">' + (canPrompt ? '立即安装' : '查看步骤') + '</button>' +
      '<button class="icon-btn it-close" data-action="dismiss-install-tip" aria-label="不再提示安装">' + icon('x') + '</button>' +
      '</div>';
  }

  /** 「我的」页的安装卡片：不同环境给不同动作，桌面无安装条件时整块不显示 */
  function installCardHTML() {
    const mode = installMode();
    if (mode === 'unsupported') return '';
    if (mode === 'installed') {
      return '<div class="card install-card installed">' +
        '<span class="ic-badge done">' + icon('shield') + '</span>' +
        '<div class="ic-main"><b>已安装到主屏</b><p>你现在是独立应用的方式在用它：全屏、无地址栏，断网也能照常打开。</p></div>' +
        '<span class="pill accent">' + icon('check') + '可离线使用</span></div>';
    }
    if (mode === 'prompt') {
      const hint = IS_ANDROID
        ? '添加到桌面后像 App 一样全屏打开；也可以在浏览器菜单里选「安装应用」。'
        : '添加到桌面后像 App 一样全屏打开，课程与知识卡离线也能看。';
      return '<div class="card install-card">' +
        '<span class="ic-badge">' + icon('bolt') + '</span>' +
        '<div class="ic-main"><b>安装到手机主屏</b><p>' + hint + '</p></div>' +
        '<button class="btn btn-primary" data-action="install-app">' + icon('add-square') + '一键安装</button></div>';
    }
    if (mode === 'ios') {
      const share = IS_IOS_SAFARI ? '点底部「分享」按钮 → 添加到主屏幕' : '用 Safari 打开后：分享 → 添加到主屏幕';
      return '<div class="card install-card">' +
        '<span class="ic-badge">' + icon('add-square') + '</span>' +
        '<div class="ic-main"><b>添加到主屏幕</b><p>' + share + '，之后从桌面图标进入即可全屏使用。</p></div>' +
        '<button class="btn btn-primary" data-action="open-install-guide">' + icon('share') + '查看步骤</button></div>';
    }
    /* wechat：微信内置浏览器里装不了，只能引导换浏览器 */
    return '<div class="card install-card wechat">' +
      '<span class="ic-badge">' + icon('dots') + '</span>' +
      '<div class="ic-main"><b>想装到主屏？先换个浏览器</b><p>微信里不能直接安装。点右上角 ··· 选择「在浏览器中打开」，再按提示添加到主屏。</p></div></div>';
  }

  /** iOS 添加到主屏幕的图文步骤弹层（复用 .sheet 样式） */
  function installGuideSheetHTML() {
    const steps = [
      '点 Safari 底部中间的「分享」按钮 —— 方框里插着一支向上的箭头。',
      '在弹出的菜单里往下滑，找到并点选「添加到主屏幕」。',
      '名称确认是「自在练」，点右上角「添加」，桌面上就多了一个图标。',
      '以后从桌面图标进入：全屏没有地址栏，断网也能继续练。'
    ];
    const who = IS_WECHAT
      ? '<div class="callout"><span class="co-ico">' + icon('dots') + '</span><div><b>你正在微信里打开</b>' +
        '<p>点右上角 ··· 选择「在浏览器中打开」，再按下面的步骤添加到主屏幕。</p></div></div>'
      : (IS_IOS_SAFARI
        ? '<div class="callout"><span class="co-ico">' + icon('share') + '</span><div><b>完整步骤只有 3 步</b>' +
          '<p>分享 → 添加到主屏幕 → 添加。整个过程不用下载任何东西。</p></div></div>'
        : '<div class="callout"><span class="co-ico">' + icon('info') + '</span><div><b>请用 Safari 打开本页</b>' +
          '<p>iOS 上只有 Safari 支持「添加到主屏幕」；Chrome、Edge 等浏览器在 iOS 上不支持。</p></div></div>');
    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div>' +
      '<div class="sheet-panel" role="dialog" aria-modal="true" aria-label="添加到主屏幕步骤">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">添加到主屏幕</span><span class="pill accent">' + (IS_WECHAT ? '微信内' : (IS_IOS_SAFARI ? 'iOS Safari' : 'iOS')) + '</span></div>' +
      '<div class="sheet-scroll"><div class="install-guide">' +
      '<h2>把它放到手机桌面</h2>' +
      '<p class="ig-sub">添加后自在练会以独立应用的样子打开：没有地址栏、启动更快，训练与知识卡在没有网络时也能看。</p>' +
      who +
      '<ol class="steps">' + steps.map(function (s) { return '<li><span>' + s + '</span></li>'; }).join('') + '</ol>' +
      '<div class="ig-note">' + icon('info') + '<span>装好之后，桌面图标上的名字是「自在练」。训练记录先保存在本机；在在线版登录账号后还会自动同步到你的云端档案。</span></div>' +
      '</div></div>' +
      '<div class="sheet-cta"><div class="cta-info"><b>添加到主屏幕</b><span>Safari · 分享 → 添加到主屏幕</span></div>' +
      '<button class="btn btn-primary" data-action="close-sheet">' + icon('check') + '我知道了</button></div>' +
      '</div></div>';
  }

  /* ================= 渲染：外壳 ================= */
  function renderSidebar() {
    const el = $('#sidebar');
    if (!el) return;
    const wk = weeklyRecords().length;
    const goal = state.weeklyGoal;
    const pct = clamp(wk / goal * 100, 0, 100);
    el.innerHTML =
      '<button class="brand" data-action="nav" data-view="home" aria-label="自在练 首页">' +
      '<span class="brand-mark"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.2 2.5 4.6 13.4c-.3.4 0 1 .5 1h5.1l-1 7.1c-.1.6.7.9 1 .4l8.6-10.9c.3-.4 0-1-.5-1h-5.1l1-7.1c.1-.6-.7-.9-1-.4z"/></svg></span>' +
      '<span class="brand-text"><b>自在练</b><span>徒手 · 器械 · 居家</span></span></button>' +
      '<nav class="nav">' + NAV.map((n) =>
        '<button class="nav-item' + (state.view === n.key ? ' active' : '') + '" data-action="nav" data-view="' + n.key + '">' + icon(n.icon) + '<span>' + n.label + '</span>' +
        (n.key === 'plans' ? '<span class="nav-badge">' + PLANS.length + '</span>' : n.key === 'body' ? '<span class="nav-badge">' + EXERCISES.length + '</span>' : '') + '</button>').join('') + '</nav>' +
      '<div class="side-equip"><span class="se-label">主页选择 · 训练器械</span><div class="se-chips">' + EQUIP.map(function (e) {
        const on = equipKey() === e.key;
        return '<button type="button" class="se-chip' + (on ? ' active' : '') + '" data-action="equip-pick" data-equip="' + e.key + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + icon(e.icon) + '<span>' + e.name + '</span></button>';
      }).join('') + '</div>' +
      '<button type="button" class="side-tv-btn' + (state.view === 'combo' ? ' active' : '') + '" data-action="nav" data-view="combo">' + icon('sparkle') + '<span>套餐选择 · AI 陪练</span></button>' +
      '<button type="button" class="side-tv-btn' + (state.tv ? ' active' : '') + '" data-action="tv-enter">' + icon('tv') + '<span>电视投影大屏</span></button></div>' +
      '<div class="side-card"><b>本周训练进度</b><div class="side-num">' + wk + '<span style="font-size:13px;color:var(--dim);font-weight:600"> / ' + goal + ' 次</span></div>' +
      '<div style="margin:9px 0 11px;height:6px;border-radius:99px;background:rgba(255,255,255,.07);overflow:hidden"><i style="display:block;height:100%;width:' + pct + '%;background:var(--accent);border-radius:99px"></i></div>' +
      (wk >= goal ? '本周目标已达成，保持这份节奏。' : '坚持比强度更重要：每周 3 次、每次 20 分钟，胜过偶尔一次练到趴下。') + '</div>';
  }
  let presenterScheme = 'mirror';
  function renderTabbar() {
    const el = $('#tabbar');
    if (!el) return;
    el.innerHTML = NAV.map((n) =>
      '<button class="tab-item' + (state.view === n.key ? ' active' : '') + '" data-action="nav" data-view="' + n.key + '">' + icon(n.icon) + '<span>' + n.label + '</span></button>').join('');
  }
  function renderView() {
    if (MUSIC_PREVIEW.on && (state.view !== 'me' || state.player)) stopMusicPreview(true);
    const v = $('#view');
    if (!v) return;
    stopMirror(true);
    if (window.FitAnim) window.FitAnim.destroyIn(v);
    if (state.view !== 'presenter' && window.FitPresenter) window.FitPresenter.destroy();
    if (state.view === 'tv') v.innerHTML = viewTv();
    else if (state.view === 'home') v.innerHTML = viewHome();
    else if (state.view === 'body') v.innerHTML = viewBody();
    else if (state.view === 'plans') v.innerHTML = viewPlans();
    else if (state.view === 'combo') v.innerHTML = viewCombo();
    else if (state.view === 'motion') v.innerHTML = viewMotion();
    else if (state.view === 'presenter') v.innerHTML = viewPresenter();
    else if (state.view === 'warm') v.innerHTML = viewWarm();
    else if (state.view === 'office') v.innerHTML = viewOffice();
    else if (state.view === 'posture') v.innerHTML = viewPosture();
    else if (state.view === 'coach') v.innerHTML = viewCoach();
    else if (state.view === 'relax') v.innerHTML = viewRelax();
    else if (state.view === 'knowledge') v.innerHTML = viewKnowledge();
    else v.innerHTML = viewMe();
    if (state.view === 'knowledge' && state.kTab === 'calc') updateCalc();
    mountDemos(v);
    if (state.view === 'motion') mountMotion();
    if (state.view === 'presenter') mountPresenter(v);
    renderUpdateBar();
  }
  function renderAll() {
    renderSidebar();
    renderTabbar();
    renderView();
    renderSheet();
    renderModal();
  }
  /* 应用内返回栈：左缘右滑返回时按访问顺序回退（相邻同一页不重复压栈，最多 40 步） */
  const BACK = { stack: [], busy: false };
  function nav(view, sub) {
    if (!NAV.filter((n) => n.key === view).length && view !== 'combo' && view !== 'warm' && view !== 'office' && view !== 'posture' && view !== 'coach' && view !== 'relax' && view !== 'presenter') view = 'home';
    if (!BACK.busy) {
      const nextSub = (view === 'home' && sub === 'train') ? 'train' : '';
      if (view === 'home' && !nextSub) {
        BACK.stack.length = 0;   /* 回首页 4 项菜单即回到根：清空历史，避免从别的 tab 点回首页后右滑又跳走 */
      } else if (state.view !== view || (state.homeSub || '') !== nextSub) {
        BACK.stack.push({ view: state.view, sub: state.homeSub || '' });
        if (BACK.stack.length > 40) BACK.stack.shift();
      }
    }
    if (window.FitOfficeGame && window.FitOfficeGame.isOpen()) window.FitOfficeGame.close();   /* 离开页面时收起工位游戏 */
    if (window.FitLightGame && window.FitLightGame.isOpen()) window.FitLightGame.close();   /* 离开页面时收起睡前轻健身游戏 */
    if (SPEAK_GUIDE) stopVoiceAll();
    if (typeof MOTION !== 'undefined' && MOTION.session) stopMotion(true);
    stopMirror(true);
    stopMusicPreview(true);
    if (state.tv && view !== 'tv') setTvMode(false, { quiet: true });
    state.view = view;
    /* 主页默认 4 项主菜单；仅从「练哪里 → 器械专区」进入时显示对应器械完整页 */
    state.homeSub = (view === 'home' && sub === 'train') ? 'train' : '';
    state.sheetStack = [];
    renderAll();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ============================================================
     云服务接入（js/cloud.js → window.FitCloud）
     - 账号：邮箱 / 手机验证码与微信 OAuth；会话由 SDK 自己保存，不写 localStorage 伪会话
     - 同步：登录后先拉云端档案与记录合并到本机，再把本机较新的档案与缺少的记录上传
     - 离线 / 本地版（APK、exe、file://、本地预览）：FitCloud.enabled=false，云能力停用，应用照常离线可用
     - AI 饮食建议：FitCloud.askAI 流式生成（system 由应用固定，用户数据只放在 user 消息里）
     ============================================================ */
  const CLOUD = {
    on: false, ready: false, user: null,
    state: 'idle',            /* idle | syncing | ok | error | offline */
    syncing: false, pushingProfile: false, logoutBusy: false, bound: false,
    lastSync: 0, error: '', pending: false,
    login: {
      channel: 'email', email: '', phone: '', qq: '', code: '', sent: false, sentTarget: '',
      verificationId: '', isExistingUser: false, sending: false, verifying: false, wxBusy: false,
      cooldown: 0, timer: null, err: '', notice: ''
    },
    /* 账号审核：open 开放注册 / approved 已通过 / pending 待审核 / rejected 已拒绝 */
    access: { state: 'open', mode: false, admin: false, checked: false, loading: false, err: '' },
    /* 未登录也能提交的「申请开通」表单 */
    apply: { name: '', channel: 'phone', contact: '', note: '', busy: false, err: '', notice: '' },
    /* 管理后台（输入管理口令成为管理员，审核申请、切换审核模式） */
    admin: { code: '', busy: false, err: '', notice: '', rows: [], loading: false, mode: false },
    ai: { busy: false, text: '', err: '', kind: '', stopped: false, ctrl: null },
    /* 身体打卡（登录专属）：表单草稿、加载/保存状态 */
    logsLoading: false, logsErr: '', logSaving: false, logDeleting: '',
    log: { date: '', weight: '', bodyFat: '', waist: '', hip: '', energy: 0, note: '', err: '', notice: '' }
  };
  const PROFILE_AT_KEY = STORE_KEY + ':profileAt';
  let profilePushTimer = null;

  function cloud() { return window.FitCloud || null; }
  function cloudEnabled() { const c = cloud(); return !!(c && c.enabled); }
  function cloudProfileAt() { try { return Number(localStorage.getItem(PROFILE_AT_KEY)) || 0; } catch (e) { return 0; } }
  function cloudSetProfileAt(ts) { try { if (ts) localStorage.setItem(PROFILE_AT_KEY, String(ts)); else localStorage.removeItem(PROFILE_AT_KEY); } catch (e) { /* ignore */ } }
  function cloudUserName() { return (CLOUD.user && (CLOUD.user.name || CLOUD.user.email || CLOUD.user.phone)) || ''; }
  function cloudIsOffline() { return typeof navigator !== 'undefined' && navigator.onLine === false; }

  function maskTarget(s) {
    s = String(s || '');
    if (!s) return '';
    if (s.indexOf('@') > -1) {
      const p = s.split('@');
      return (p[0].length <= 2 ? p[0].charAt(0) + '*' : p[0].slice(0, 2) + '***') + '@' + p[1];
    }
    return s.length >= 7 ? s.slice(0, 3) + '****' + s.slice(-4) : s;
  }
  function cloudIdentity(u) {
    if (!u) return '';
    if (u.name) return u.name;
    if (u.email) return maskTarget(u.email);
    if (u.phone) return maskTarget(u.phone);
    return '已登录的账号';
  }

  /* ---------- 档案 / 记录 数据映射（云端字段 ↔ 本机字段） ---------- */
  function profilePayload(iso) {
    const u = state.user;
    const payload = {
      sex: u.sex === 'm' ? 'm' : 'f',
      age: clamp(Math.round(Number(u.age) || 28), 12, 90),
      height: clamp(Number(u.height) || 165, 120, 230),
      weight: clamp(Number(u.weight) || 60, 30, 250),
      activity: Number(u.activity) || 1.375,
      goal: (u.goal === 'lose' || u.goal === 'maintain' || u.goal === 'gain') ? u.goal : 'lose',
      weekly_goal: clamp(Math.round(Number(state.weeklyGoal) || 3), 1, 7),
      diet_goal: (state.dietGoal === 'lose' || state.dietGoal === 'maintain' || state.dietGoal === 'gain') ? state.dietGoal : null,
      quiz: state.quiz.answers || {},
      updated_at: iso || new Date().toISOString()
    };
    if (state.recordsClearedAt) payload.records_cleared_at = new Date(state.recordsClearedAt).toISOString();
    return payload;
  }
  function applyProfileFromCloud(row) {
    if (!row) return;
    const u = state.user;
    if (row.sex === 'm' || row.sex === 'f') u.sex = row.sex;
    if (row.age != null && isFinite(Number(row.age))) u.age = Number(row.age);
    if (row.height != null && isFinite(Number(row.height))) u.height = Number(row.height);
    if (row.weight != null && isFinite(Number(row.weight))) u.weight = Number(row.weight);
    if (row.activity != null && isFinite(Number(row.activity))) u.activity = Number(row.activity);
    if (row.goal === 'lose' || row.goal === 'maintain' || row.goal === 'gain') u.goal = row.goal;
    if (row.weekly_goal != null) state.weeklyGoal = clamp(Math.round(Number(row.weekly_goal) || 3), 1, 7);
    if (row.diet_goal === 'lose' || row.diet_goal === 'maintain' || row.diet_goal === 'gain') state.dietGoal = row.diet_goal;
    else if (row.diet_goal == null) state.dietGoal = '';
    if (row.quiz && typeof row.quiz === 'object' && !Array.isArray(row.quiz)) state.quiz.answers = row.quiz;
  }
  function recordPayload(r) {
    return {
      local_id: String(r.id),
      name: String(r.name || '训练'),
      minutes: Math.max(1, Math.round(Number(r.minutes) || 1)),
      kcal: Math.max(1, Math.round(Number(r.kcal) || 1)),
      work_sec: Math.max(0, Math.round(Number(r.workSec) || 0)),
      elapsed_sec: Math.max(0, Math.round(Number(r.elapsedSec) || 0)),
      done_at: new Date(Number(r.date) || Date.now()).toISOString()
    };
  }
  function recordFromCloudRow(row) {
    if (!row || !row.local_id) return null;
    const ts = Date.parse(row.done_at);
    return {
      id: String(row.local_id),
      name: String(row.name || '训练'),
      date: isFinite(ts) ? ts : Date.now(),
      minutes: Math.max(1, Math.round(Number(row.minutes) || 1)),
      kcal: Math.max(1, Math.round(Number(row.kcal) || 1)),
      workSec: Math.max(0, Math.round(Number(row.work_sec) || 0)),
      elapsedSec: Math.max(0, Math.round(Number(row.elapsed_sec) || 0))
    };
  }

  /* ---------- 界面刷新：只在相关页面重绘，不打断输入 ---------- */
  function refreshCloudUI() {
    if (state.player) return;
    /* 首页的「使用方式与账号」卡也随登录态 / 同步状态 / 打卡摘要变化，需一起重绘 */
    if (state.view === 'me' || state.view === 'home') { renderView(); return; }
    if (state.view === 'knowledge' && state.kTab === 'diet' && !CLOUD.ai.busy) renderView();
  }

  /* ---------- 同步：拉取 → 合并 → 推送 ---------- */
  function cloudSync(manual) {
    const c = cloud();
    if (!CLOUD.on || !c) { if (manual) toast('当前是本地离线版，云端同步不可用'); return Promise.resolve(false); }
    if (!CLOUD.user) { if (manual) toast('请先登录后再同步'); return Promise.resolve(false); }
    if (!CLOUD.access.checked) { return cloudCheckAccess().then(function () { return cloudSync(manual); }); }
    if (accessBlocked()) {
      if (manual) toast(accessStateText());
      refreshCloudUI();
      return Promise.resolve(false);
    }
    if (CLOUD.syncing) { if (manual) toast('正在同步中，请稍候…'); return Promise.resolve(false); }
    if (cloudIsOffline()) {
      CLOUD.state = 'offline'; CLOUD.error = '当前没有网络，联网后会自动同步'; CLOUD.pending = true;
      refreshCloudUI();
      if (manual) toast('当前没有网络，联网后会自动同步');
      return Promise.resolve(false);
    }
    const name = cloudUserName();
    let remoteProfile = null;
    /* 先用本机缓存的身体打卡兜底显示（离线 / 弱网时也能看到上次数据），随后由云端结果覆盖 */
    if (CLOUD.user && !state.logs.length) { const cachedLogs = logCacheGet(CLOUD.user.id); if (cachedLogs && cachedLogs.length) state.logs = logSortDesc(cachedLogs); }
    CLOUD.syncing = true; CLOUD.state = 'syncing'; CLOUD.error = '';
    refreshCloudUI();
    return c.pullProfile().then(function (p) {
      remoteProfile = p || null;
      return Promise.all([
        c.pullRecords(),
        (typeof c.pullLogs === 'function') ? c.pullLogs().catch(function () { return null; }) : Promise.resolve(null)
      ]);
    }).then(function (res) {
      const remoteRecords = res[0];
      if (Array.isArray(res[1])) { applyLogsFromCloud(res[1]); CLOUD.logsErr = ''; }   /* 身体打卡：以云端为准 */
      /* 1) 清空标记：清空之前的记录不再恢复（取本机与云端较晚的一次） */
      const remoteCleared = remoteProfile && remoteProfile.records_cleared_at ? (Date.parse(remoteProfile.records_cleared_at) || 0) : 0;
      const localCleared = Number(state.recordsClearedAt) || 0;
      const clearedAt = Math.max(remoteCleared, localCleared);
      if (remoteCleared > localCleared) state.recordsClearedAt = remoteCleared;

      /* 2) 档案：云端较新（换设备 / 重装）则采用云端档案；否则用本机档案覆盖云端 */
      const remoteAt = remoteProfile && remoteProfile.updated_at ? (Date.parse(remoteProfile.updated_at) || 0) : 0;
      const localAt = cloudProfileAt();
      let profileChanged = false;
      let needPushProfile = true;
      if (remoteProfile && remoteAt > localAt) {
        applyProfileFromCloud(remoteProfile);
        cloudSetProfileAt(remoteAt);
        profileChanged = true;
        needPushProfile = false;
      }

      /* 3) 记录：以 local_id 去重合并（同一 id 以本机为准，内容一致） */
      const remoteList = [];
      (remoteRecords || []).forEach(function (row) {
        const r = recordFromCloudRow(row);
        if (r && r.date > clearedAt) remoteList.push(r);
      });
      const localIds = {};
      const localList = [];
      let dropped = 0;
      state.records.forEach(function (r) {
        if (r && r.date > clearedAt) { localList.push(r); localIds[r.id] = true; } else dropped++;
      });
      const mergedMap = {};
      remoteList.forEach(function (r) { mergedMap[r.id] = r; });
      localList.forEach(function (r) { mergedMap[r.id] = r; });
      const merged = Object.keys(mergedMap).map(function (k) { return mergedMap[k]; }).sort(function (a, b) { return b.date - a.date; });
      const remoteOnly = remoteList.filter(function (r) { return !localIds[r.id]; });
      const recordsChanged = remoteOnly.length > 0 || dropped > 0 || merged.length !== state.records.length;
      if (recordsChanged || dropped > 0) state.records = merged;

      const payload = profilePayload();
      let pushedCount = 0;
      let chain = Promise.resolve();
      if (needPushProfile) {
        chain = chain.then(function () { return c.pushProfile(payload, name); }).then(function (row) {
          const ts = Date.parse(payload.updated_at) || Date.now();
          cloudSetProfileAt(ts);
          return row;
        });
      }
      chain = chain.then(function () {
        const have = {};
        remoteList.forEach(function (r) { have[r.id] = true; });
        const missing = merged.filter(function (r) { return !have[r.id]; }).map(recordPayload);
        if (!missing.length) return 0;
        return c.pushRecords(missing, name);
      });
      return chain.then(function (n) {
        pushedCount = Number(n) || 0;
        CLOUD.syncing = false; CLOUD.state = 'ok'; CLOUD.error = ''; CLOUD.lastSync = Date.now(); CLOUD.pending = false;
        if (recordsChanged || profileChanged) saveState();
        refreshCloudUI();
        const topSheet = state.sheetStack[state.sheetStack.length - 1];
        if (topSheet && topSheet.type === 'trend') renderSheet();
        if (recordsChanged || profileChanged) {
          renderSidebar();
          if (!state.player) renderView();
        }
        if (manual) toast(pushedCount > 0 ? ('同步完成：已上传 ' + pushedCount + ' 条新记录') : '同步完成，云端与本机已一致');
        return true;
      });
    }).catch(function (err) {
      CLOUD.syncing = false;
      const e = (err && err.message) ? err : (c.explainError ? c.explainError(err) : { message: '云端同步没有成功，请稍后重试' });
      if (e.kind === 'unauthenticated') {
        CLOUD.user = null; CLOUD.state = 'idle'; CLOUD.error = ''; CLOUD.pending = true; cloudDropLogs();
        toast('登录状态已失效，请重新登录');
      } else {
        CLOUD.state = (e.kind === 'network' || e.kind === 'offline') ? 'offline' : 'error';
        CLOUD.error = e.message || '云端同步没有成功，请稍后重试';
        CLOUD.pending = true;
        if (manual) toast(CLOUD.error);
      }
      refreshCloudUI();
      return false;
    });
  }

  /* 档案变更：记下本机修改时间，稍后防抖推送（未登录时只记录时间，登录后自动参与合并） */
  function cloudTouchProfile() {
    cloudSetProfileAt(Date.now());
    if (!CLOUD.on || !CLOUD.user) return;
    CLOUD.pending = true;
    clearTimeout(profilePushTimer);
    profilePushTimer = setTimeout(cloudPushProfile, 1200);
  }
  function cloudPushProfile() {
    const c = cloud();
    if (!CLOUD.on || !c || !CLOUD.user) return;
    if (CLOUD.syncing || CLOUD.pushingProfile) { clearTimeout(profilePushTimer); profilePushTimer = setTimeout(cloudPushProfile, 1200); return; }
    if (cloudIsOffline()) {
      CLOUD.state = 'offline'; CLOUD.error = '当前没有网络，联网后会自动同步'; CLOUD.pending = true;
      refreshCloudUI();
      return;
    }
    CLOUD.pushingProfile = true;
    const payload = profilePayload();
    c.pushProfile(payload, cloudUserName()).then(function () {
      CLOUD.pushingProfile = false;
      cloudSetProfileAt(Date.parse(payload.updated_at) || Date.now());
      CLOUD.pending = false; CLOUD.state = 'ok'; CLOUD.error = ''; CLOUD.lastSync = Date.now();
      refreshCloudUI();
    }).catch(function (err) {
      CLOUD.pushingProfile = false;
      const e = (err && err.message) ? err : { message: '云端档案保存失败' };
      if (e.kind === 'unauthenticated') { CLOUD.user = null; CLOUD.state = 'idle'; CLOUD.error = ''; cloudDropLogs(); }
      else {
        CLOUD.state = (e.kind === 'network' || e.kind === 'offline') ? 'offline' : 'error';
        CLOUD.error = e.message || '云端档案保存失败';
      }
      CLOUD.pending = true;
      refreshCloudUI();
    });
  }
  /* 完成一次训练：立即上传这一条记录（幂等，失败则保留待同步标记，不阻塞本机记录） */
  function cloudPushRecord(rec) {
    const c = cloud();
    if (!CLOUD.on || !c || !CLOUD.user || !rec) return;
    CLOUD.pending = true;
    c.pushRecords([recordPayload(rec)], cloudUserName()).then(function () {
      CLOUD.pending = false; CLOUD.state = 'ok'; CLOUD.error = ''; CLOUD.lastSync = Date.now();
      refreshCloudUI();
    }).catch(function (err) {
      const e = (err && err.message) ? err : { message: '云端同步没有成功' };
      CLOUD.pending = true;
      if (e.kind === 'unauthenticated') { CLOUD.user = null; CLOUD.state = 'idle'; CLOUD.error = ''; cloudDropLogs(); }
      else {
        CLOUD.state = (e.kind === 'network' || e.kind === 'offline') ? 'offline' : 'error';
        CLOUD.error = e.message || '云端同步没有成功，稍后会自动重试';
      }
      refreshCloudUI();
    });
  }
  /* 清空记录：本机清空后同步删除云端记录，并把清空时间写入档案（其它设备合并时不会把旧记录带回来） */
  function cloudClearRecords() {
    const c = cloud();
    if (!CLOUD.on || !c || !CLOUD.user) return;
    const uid = CLOUD.user.id;
    CLOUD.pending = true;
    c.clearRecords(uid).then(function () {
      const payload = profilePayload();
      return c.pushProfile(payload, cloudUserName()).then(function () {
        cloudSetProfileAt(Date.parse(payload.updated_at) || Date.now());
      });
    }).then(function () {
      CLOUD.pending = false; CLOUD.state = 'ok'; CLOUD.error = ''; CLOUD.lastSync = Date.now();
      refreshCloudUI();
    }).catch(function (err) {
      const e = (err && err.message) ? err : { message: '云端记录清空失败' };
      if (e.kind === 'unauthenticated') { CLOUD.user = null; CLOUD.state = 'idle'; CLOUD.error = ''; cloudDropLogs(); }
      else {
        CLOUD.state = (e.kind === 'network' || e.kind === 'offline') ? 'offline' : 'error';
        CLOUD.error = e.message || '云端记录清空失败，稍后会自动重试';
      }
      CLOUD.pending = true;
      refreshCloudUI();
    });
  }

  /* ---------- 登录面板（邮箱 / 手机验证码 + 微信） ---------- */
  function stopLoginCooldown() {
    const L = CLOUD.login;
    if (L.timer) { clearInterval(L.timer); L.timer = null; }
    L.cooldown = 0;
  }
  function startLoginCooldown() {
    stopLoginCooldown();
    const L = CLOUD.login;
    L.cooldown = 60;
    L.timer = setInterval(function () {
      L.cooldown = Math.max(0, L.cooldown - 1);
      if (L.cooldown <= 0) stopLoginCooldown();
      syncLoginUI();
    }, 1000);
  }
  function cloudResetLogin() {
    stopLoginCooldown();
    const L = CLOUD.login;
    L.channel = 'email'; L.email = ''; L.phone = ''; L.qq = ''; L.code = '';
    L.sent = false; L.sentTarget = ''; L.verificationId = ''; L.isExistingUser = false;
    L.sending = false; L.verifying = false; L.wxBusy = false; L.err = ''; L.notice = '';
  }
  function cloudLoginTarget() {
    const L = CLOUD.login;
    if (L.channel === 'phone') return L.phone.trim();
    if (L.channel === 'qq') return L.qq.trim() ? L.qq.trim() + '@qq.com' : '';   /* QQ 登录 = QQ 邮箱验证码 */
    return L.email.trim();
  }
  function syncLoginUI() {
    const L = CLOUD.login;
    const msg = $('#cloud-login-msg');
    if (msg) {
      msg.textContent = L.err || L.notice || '';
      msg.className = 'cl-msg' + (L.err ? ' err' : (L.notice ? ' ok' : ''));
    }
    const send = $('#cloud-send-btn');
    if (send) {
      if (L.sending) { send.textContent = '发送中…'; send.disabled = true; }
      else if (L.cooldown > 0) { send.textContent = '重新获取（' + L.cooldown + 's）'; send.disabled = true; }
      else { send.textContent = L.sent ? '重新获取验证码' : '获取验证码'; send.disabled = false; }
    }
    const verify = $('#cloud-verify-btn');
    if (verify) {
      verify.disabled = !!L.verifying;
      verify.innerHTML = icon('login') + (L.verifying ? '登录中…' : '登录 / 注册');
    }
    const wx = $('#cloud-wx-btn');
    if (wx) wx.disabled = !!L.wxBusy;
    const target = $('#cloud-target');
    if (target) target.disabled = !!(L.sending || L.verifying);
    const code = $('#cloud-code');
    if (code) code.disabled = !!L.verifying;
  }
  function cloudSendCode() {
    const L = CLOUD.login;
    if (L.sending || L.cooldown > 0) return;
    const c = cloud();
    if (!CLOUD.on || !c) { L.err = '当前是本地离线版，云端登录不可用'; L.notice = ''; syncLoginUI(); return; }
    const ch = L.channel;
    const target = cloudLoginTarget();
    if (ch === 'phone') {
      if (!/^1\d{10}$/.test(target)) { L.err = '请输入正确的 11 位手机号'; L.notice = ''; syncLoginUI(); return; }
    } else if (ch === 'qq') {
      if (!/^[1-9]\d{4,11}$/.test((L.qq || '').trim())) { L.err = '请输入正确的 QQ 号（5–12 位数字）'; L.notice = ''; syncLoginUI(); return; }
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(target)) {
      L.err = '请输入正确的邮箱地址'; L.notice = ''; syncLoginUI(); return;
    }
    if (cloudIsOffline()) { L.err = '当前没有网络，请检查网络后重试'; L.notice = ''; syncLoginUI(); return; }
    L.sending = true; L.err = ''; L.notice = '';
    syncLoginUI();
    c.sendCode(ch === 'phone' ? { phone: target } : { email: target }).then(function (r) {
      L.sending = false;
      if (!r || !r.ok) {
        L.err = (r && r.error && r.error.message) || '验证码发送失败，请稍后重试';
        L.notice = '';
        syncLoginUI();
        return;
      }
      L.verificationId = r.data.verificationId;
      L.isExistingUser = r.data.isExistingUser === true;
      L.sent = true; L.sentTarget = target;
      L.code = '';
      const codeEl = $('#cloud-code');
      if (codeEl) codeEl.value = '';
      L.notice = '验证码已发送至 ' + maskTarget(target) + '，5 分钟内有效';
      L.err = '';
      startLoginCooldown();
      syncLoginUI();
    }).catch(function () {
      L.sending = false;
      L.err = '验证码发送失败，请稍后重试'; L.notice = '';
      syncLoginUI();
    });
  }
  function cloudVerify() {
    const L = CLOUD.login;
    if (L.verifying) return;
    const c = cloud();
    if (!CLOUD.on || !c) { L.err = '当前是本地离线版，云端登录不可用'; L.notice = ''; syncLoginUI(); return; }
    const target = cloudLoginTarget();
    if (!L.sent || !L.verificationId || L.sentTarget !== target) {
      L.err = '请先点击「获取验证码」获取验证码'; L.notice = ''; syncLoginUI(); return;
    }
    const token = String(L.code || '').trim();
    if (!/^\d{4,8}$/.test(token)) { L.err = '请输入收到的验证码'; L.notice = ''; syncLoginUI(); return; }
    if (cloudIsOffline()) { L.err = '当前没有网络，请检查网络后重试'; L.notice = ''; syncLoginUI(); return; }
    L.verifying = true; L.err = ''; L.notice = '';
    syncLoginUI();
    c.verifyCode({ channel: L.channel, target: target, verificationId: L.verificationId, isExistingUser: L.isExistingUser }, token).then(function (r) {
      L.verifying = false;
      if (!r || !r.ok) {
        L.err = (r && r.error && r.error.message) || '登录失败，请稍后重试';
        L.notice = '';
        syncLoginUI();
        return;
      }
      cloudLoginDone(r.session);
    }).catch(function () {
      L.verifying = false;
      L.err = '登录失败，请稍后重试'; L.notice = '';
      syncLoginUI();
    });
  }
  function cloudLoginDone(session) {
    stopLoginCooldown();
    const L = CLOUD.login;
    L.sending = false; L.verifying = false; L.wxBusy = false; L.sent = false; L.sentTarget = '';
    L.verificationId = ''; L.isExistingUser = false; L.code = ''; L.err = ''; L.notice = '';
    CLOUD.user = session; CLOUD.ready = true; CLOUD.state = 'idle'; CLOUD.error = ''; CLOUD.pending = false;
    CLOUD.access = { state: 'open', mode: false, admin: false, checked: false, loading: false, err: '' };
    if (CLOUD.ai.kind === 'login_required' || CLOUD.ai.kind === 'pending_access') { CLOUD.ai.err = ''; CLOUD.ai.kind = ''; }
    closeSheet();
    refreshCloudUI();
    toast('登录成功，正在同步云端数据…');
    cloudSync(false);
  }
  function cloudWechatLogin() {
    const c = cloud(); const L = CLOUD.login;
    if (!CLOUD.on || !c) { L.err = '当前是本地离线版，云端登录不可用'; L.notice = ''; syncLoginUI(); return; }
    if (L.wxBusy) return;
    if (cloudIsOffline()) { L.err = '当前没有网络，请检查网络后重试'; L.notice = ''; syncLoginUI(); return; }
    L.wxBusy = true; L.err = ''; L.notice = '';
    syncLoginUI();
    c.startWechatLogin().then(function (r) {
      L.wxBusy = false;
      if (!r || !r.ok || !r.url) {
        L.err = (r && r.error && r.error.message) || '微信登录暂时不可用，请稍后重试';
        L.notice = '';
        syncLoginUI();
        return;
      }
      location.assign(r.url);
    }).catch(function () {
      L.wxBusy = false;
      L.err = '微信登录暂时不可用，请稍后重试'; L.notice = '';
      syncLoginUI();
    });
  }
  function cloudLogout() {
    const c = cloud();
    if (!CLOUD.on || !c || CLOUD.logoutBusy) return;
    CLOUD.logoutBusy = true;
    c.signOut().then(function (r) {
      CLOUD.logoutBusy = false;
      if (r && r.ok === false) { toast((r.error && r.error.message) || '退出失败，请稍后重试'); return; }
      clearTimeout(profilePushTimer);
      CLOUD.user = null; CLOUD.state = 'idle'; CLOUD.error = ''; CLOUD.pending = false; CLOUD.lastSync = 0; cloudDropLogs();
      CLOUD.access = { state: 'open', mode: false, admin: false, checked: false, loading: false, err: '' };
      cloudSetProfileAt(0);   /* 下次登录时以云端档案为准，避免退出期间的旧本机状态覆盖云端 */
      toast('已退出登录，训练记录仍保存在本机');
      refreshCloudUI();
    }).catch(function () {
      CLOUD.logoutBusy = false;
      toast('退出失败，请稍后重试');
    });
  }

  /* ---------- 启动：处理 OAuth 回调 → 读取会话 → 监听登录态变化 ---------- */
  function initCloud() {
    const c = cloud();
    if (!c) { CLOUD.on = false; CLOUD.ready = true; return; }
    CLOUD.on = !!c.enabled;
    CLOUD.ready = !CLOUD.on;
    if (!CLOUD.bound) {
      CLOUD.bound = true;
      window.addEventListener('online', function () {
        if (!CLOUD.on || !CLOUD.user || CLOUD.syncing) return;
        if (CLOUD.pending || CLOUD.state === 'offline' || CLOUD.state === 'error') cloudSync(false);
      });
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState !== 'visible') return;
        if (!CLOUD.on || !CLOUD.user || CLOUD.syncing) return;
        if (CLOUD.pending || CLOUD.state === 'offline' || CLOUD.state === 'error') cloudSync(false);
      });
    }
    if (!CLOUD.on) return;
    if (typeof c.onAuthChange === 'function') {
      c.onAuthChange(function (evt, session) {
        if (evt === 'SIGNED_OUT') {
          if (CLOUD.user) {
            CLOUD.user = null; CLOUD.state = 'idle'; CLOUD.error = ''; CLOUD.pending = false; CLOUD.lastSync = 0; CLOUD.ready = true; cloudDropLogs();
            CLOUD.access = { state: 'open', mode: false, admin: false, checked: false, loading: false, err: '' };
            refreshCloudUI();
          }
          return;
        }
        if (!session || !session.id) return;
        const isNew = !CLOUD.user || CLOUD.user.id !== session.id;
        CLOUD.user = session; CLOUD.ready = true;
        if (isNew) {
          CLOUD.state = 'idle'; CLOUD.error = ''; CLOUD.access = { state: 'open', mode: false, admin: false, checked: false, loading: false, err: '' }; cloudSync(false);
          /* 其它标签页 / 登录面板还没关时收到登录态：顺手收起登录面板，避免停在已登录的登录表单上 */
          const topSheet = state.sheetStack[state.sheetStack.length - 1];
          if (topSheet && topSheet.type === 'login') {
            stopLoginCooldown();
            const L = CLOUD.login;
            L.sending = false; L.verifying = false; L.wxBusy = false; L.err = ''; L.notice = '';
            closeSheet();
            toast('登录成功，正在同步云端数据…');
          }
        }
        refreshCloudUI();
      });
    }
    if (typeof c.hasOAuthCallback === 'function' && c.hasOAuthCallback()) {
      /* 微信 / WorkBuddy 授权回跳：用一次性 code 换会话，然后立刻清掉地址栏里的回调参数 */
      Promise.resolve(c.handleOAuthCallback()).then(function (r) {
        if (typeof c.clearAuthParams === 'function') c.clearAuthParams();
        CLOUD.ready = true;
        if (r && r.ok && r.session) {
          CLOUD.user = r.session; CLOUD.state = 'idle'; CLOUD.error = '';
          CLOUD.access = { state: 'open', mode: false, admin: false, checked: false, loading: false, err: '' };
          refreshCloudUI();
          toast('登录成功，正在同步云端数据…');
          cloudSync(false);
        } else if (r && r.handled && r.error) {
          CLOUD.state = 'error'; CLOUD.error = r.error.message || '登录未完成，请重试';
          refreshCloudUI();
          toast(CLOUD.error);
        } else {
          cloudLoadSession();
        }
      }).catch(function () {
        if (typeof c.clearAuthParams === 'function') c.clearAuthParams();
        cloudLoadSession();
      });
      return;
    }
    cloudLoadSession();
  }
  function cloudLoadSession() {
    const c = cloud();
    if (!c || !CLOUD.on) return;
    c.getSession().then(function (r) {
      CLOUD.ready = true;
      if (r && r.ok) {
        CLOUD.user = r.session || null;
        CLOUD.access = { state: 'open', mode: false, admin: false, checked: false, loading: false, err: '' };
        if (CLOUD.user) cloudSync(false);
        else if (CLOUD.state !== 'error') CLOUD.state = cloudIsOffline() ? 'offline' : 'idle';
      } else if (r && r.error) {
        CLOUD.state = r.error.kind === 'network' ? 'offline' : 'error';
        CLOUD.error = r.error.message || '';
      }
      refreshCloudUI();
    }).catch(function () {
      CLOUD.ready = true;
      refreshCloudUI();
    });
  }

  /* ---------- 「我的」页：云端同步卡 ---------- */
  function cloudCardHTML() {
    const c = cloud();
    let title = '云端同步', status = '', actions = '', badge = 'cloud', done = false;
    if (!CLOUD.on) {
      title = '游客模式 · 本地离线版'; badge = 'user';
      status = (c && c.isWeb)
        ? '当前地址不是线上发布地址（本地预览），云端能力已自动停用；跟练、教学、饮食与本地记录照常可用，数据只保存在这台设备。从线上地址打开并登录后，可开启云端同步与身体打卡。'
        : '当前从本地打开（APK / exe / 本地文件），游客模式下所有功能照常可用，训练记录只保存在这台设备上；从线上地址打开并登录后，记录会自动云端同步，并解锁身体打卡。';
    } else if (!CLOUD.ready) {
      status = '正在检查登录状态…';
    } else if (!CLOUD.user) {
      title = '游客模式 · 本地使用'; badge = 'user';
      status = '未登录也能正常使用：跟练、动作教学、饮食搭配、AI 饮食建议与本地训练记录全部可用，数据只保存在这台设备。登录后可开启云端同步（训练记录与身体档案），并解锁身体打卡与身体变化趋势。支持邮箱 / 手机验证码与微信登录。';
      actions = '<div class="up-actions"><button class="btn btn-primary btn-sm" data-action="cloud-open-login">' + icon('login') + '登录 / 注册</button></div>' +
        (CLOUD.error ? '<p class="cloud-warn">' + icon('alert') + '<span>' + esc(CLOUD.error) + '</span></p>' : '');
    } else {
      title = '云端同步 · 已登录'; done = true;
      let line;
      if (CLOUD.syncing) line = '正在同步云端数据…';
      else if (CLOUD.state === 'offline') line = '当前没有网络，联网后会自动同步' + (CLOUD.pending ? '（有改动待上传）' : '');
      else if (CLOUD.state === 'error') line = '同步失败：' + (CLOUD.error || '请稍后重试') + (CLOUD.pending ? '（本机改动已保留，稍后自动重试）' : '');
      else if (CLOUD.pending) line = '有改动正在上传…';
      else if (CLOUD.lastSync) line = '已同步 · ' + fmtHm(CLOUD.lastSync);
      else line = '已登录，点「立即同步」拉取或上传云端数据';
      status = '账号：' + esc(cloudIdentity(CLOUD.user)) + '。' + esc(line);
      actions = '<div class="up-actions">' +
        '<button class="btn btn-primary btn-sm" data-action="cloud-sync"' + (CLOUD.syncing ? ' disabled' : '') + '>' + icon('rotate') + (CLOUD.syncing ? '同步中…' : '立即同步') + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="cloud-logout">' + icon('logout') + '退出登录</button></div>';
    }
    return '<div class="card install-card update-card cloud-card" id="cloud-card">' +
      '<span class="ic-badge' + (done ? ' done' : '') + '">' + icon(badge) + '</span>' +
      '<div class="ic-main"><b>' + esc(title) + '</b><p>' + status + '</p>' + actions + '</div></div>';
  }

  function loginSheetHTML() {
    const L = CLOUD.login;
    const ch = L.channel === 'phone' ? 'phone' : (L.channel === 'qq' ? 'qq' : 'email');
    const isPhone = ch === 'phone', isQq = ch === 'qq';
    const val = isQq ? L.qq : (isPhone ? L.phone : L.email);
    const label = isQq ? 'QQ 号' : (isPhone ? '手机号' : '邮箱');
    const type = (isPhone || isQq) ? 'tel' : 'email';
    const mode = (isPhone || isQq) ? 'numeric' : 'email';
    const max = isQq ? 12 : (isPhone ? 11 : 60);
    const auto = (isPhone || isQq) ? 'tel' : 'email';
    const ph = isQq ? 'QQ 号（如 123456789）' : (isPhone ? '11 位手机号' : 'name@example.com');
    const chan = function (k, ico, txt) {
      return '<button type="button" class="' + (ch === k ? 'active' : '') + '" data-action="cloud-login-channel" data-ch="' + k + '">' + icon(ico) + txt + '</button>';
    };
    const note = isQq
      ? '<p class="cl-note">QQ 登录通过你的 QQ 号对应的 QQ 邮箱（QQ 号@qq.com）接收验证码，请确认已在 QQ 邮箱中开通并绑定；未开通 QQ 邮箱请改用手机号或邮箱登录。</p>'
      : '<p class="cl-note">未注册的邮箱或手机号会自动创建账号，验证码 5 分钟内有效。登录即表示你同意仅将上述数据用于云端同步与 AI 饮食建议。</p>';
    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div>' +
      '<div class="sheet-panel" role="dialog" aria-modal="true" aria-label="登录以开启云端同步">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">云端同步</span><span class="pill accent">' + icon('cloud') + '账号</span></div>' +
      '<div class="sheet-scroll"><div class="cloud-login">' +
      '<h2>登录，换手机也不丢记录</h2>' +
      '<p class="cl-sub">登录后，训练记录、身体数据、小测作答与饮食偏好会保存到只属于你的云端档案；换一台设备登录同一账号即可恢复。</p>' +
      '<div class="seg cl-seg" role="group" aria-label="选择登录方式">' +
      chan('email', 'mail', '邮箱') + chan('phone', 'phone', '手机号') + chan('qq', 'chat', 'QQ 登录') + '</div>' +
      '<div class="field"><label for="cloud-target">' + label + '</label>' +
      '<input class="input" id="cloud-target" type="' + type + '" inputmode="' + mode + '" maxlength="' + max + '" autocomplete="' + auto + '" placeholder="' + ph + '" value="' + esc(val) + '"></div>' +
      '<button class="btn btn-ghost btn-block cl-send" id="cloud-send-btn" data-action="cloud-send-code">' + (L.sent ? '重新获取验证码' : '获取验证码') + '</button>' +
      '<div class="field"><label for="cloud-code">验证码</label>' +
      '<input class="input" id="cloud-code" type="text" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="输入 6 位验证码" value="' + esc(L.code) + '"></div>' +
      '<div class="cl-msg' + (L.err ? ' err' : (L.notice ? ' ok' : '')) + '" id="cloud-login-msg" role="status" aria-live="polite">' + esc(L.err || L.notice || '') + '</div>' +
      '<button class="btn btn-primary btn-block cl-verify" id="cloud-verify-btn" data-action="cloud-verify">' + icon('login') + '登录 / 注册</button>' +
      '<div class="cloud-or"><span>或</span></div>' +
      '<button class="btn btn-ghost btn-block cl-wx" id="cloud-wx-btn" data-action="cloud-wechat-login">' + icon('chat') + '微信登录</button>' +
      note +
      '<div class="cl-extra"><button type="button" class="link-btn" data-action="access-open-apply">没有账号？申请开通</button><i>·</i><button type="button" class="link-btn" data-action="access-open-admin">管理后台</button></div>' +
      '</div></div></div></div>';
  }

  /* ---------- 账号申请、审核状态与管理后台 ---------- */
  function atTopSheet(type) {
    const top = state.sheetStack[state.sheetStack.length - 1];
    return !!(top && top.type === type);
  }
  function accessBlocked() {
    const A = CLOUD.access;
    return !!(CLOUD.user && A.checked && A.mode && (A.state === 'pending' || A.state === 'rejected'));
  }
  function accessStateText() {
    const A = CLOUD.access;
    if (A.state === 'pending') return '账号申请已提交，等待后台审核通过后即可开启云端同步';
    if (A.state === 'rejected') return '账号申请未通过，可重新提交申请或联系管理员';
    return '';
  }
  function cloudContactOf(u) { return (u && (u.email || u.phone)) || ''; }
  function cloudChannelOf(u) {
    if (u && u.email) return 'email';
    if (u && u.phone) return 'phone';
    if (u && u.name) return 'wechat';
    return '';
  }
  function accessApply(r) {
    const A = CLOUD.access;
    A.mode = !!(r && r.mode); A.admin = !!(r && r.admin);
    if (A.admin) { A.state = 'approved'; return; }
    if (!A.mode) { A.state = 'open'; return; }
    const st = (r && r.status) || '';
    A.state = st === 'approved' ? 'approved' : (st === 'rejected' ? 'rejected' : 'pending');
  }
  /* 登录后核对审核状态：开放注册 → open；开启审核 → 首次自动登记为 pending，管理员或已通过的申请 → approved */
  function cloudCheckAccess() {
    const c = cloud(); const A = CLOUD.access;
    if (!CLOUD.on || !c || !CLOUD.user || typeof c.myAccess !== 'function') { A.state = 'open'; A.checked = true; return Promise.resolve(false); }
    A.loading = true;
    return c.myAccess().then(function (r) {
      A.loading = false; A.checked = true;
      if (!r || !r.ok) { A.err = (r && r.error && r.error.message) || ''; A.state = 'open'; A.mode = false; return false; }
      A.err = '';
      if (!r.admin && r.mode && !r.status && typeof c.requestAccess === 'function') {
        return c.requestAccess({ name: cloudUserName(), contact: cloudContactOf(CLOUD.user), channel: cloudChannelOf(CLOUD.user), note: '' }).then(function (rr) {
          if (rr && rr.ok) { accessApply(rr); return true; }
          A.mode = r.mode; A.admin = r.admin; A.state = 'pending'; return true;
        });
      }
      accessApply(r);
      return true;
    }).catch(function () { A.loading = false; A.checked = true; A.state = 'open'; return false; }).then(function (ok) {
      refreshCloudUI();
      return ok;
    });
  }
  function applyReset() {
    CLOUD.apply = { name: '', channel: 'phone', contact: '', note: '', busy: false, err: '', notice: '' };
  }
  function applySubmit() {
    const A = CLOUD.apply; const c = cloud();
    if (A.busy) return;
    if (!CLOUD.on || !c || typeof c.submitApplication !== 'function') { A.err = '当前是本地离线版，暂不能提交申请'; renderSheet(); return; }
    const name = String(A.name || '').trim();
    const contact = String(A.contact || '').trim();
    if (!name) { A.err = '请填写称呼'; renderSheet(); return; }
    let ok = !!contact;
    if (A.channel === 'phone') ok = /^1\d{10}$/.test(contact);
    else if (A.channel === 'email') ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact);
    else if (A.channel === 'qq') ok = /^[1-9]\d{4,11}$/.test(contact);
    if (!ok) { A.err = '请填写正确的' + ({ phone: ' 11 位手机号', email: '邮箱地址', qq: ' QQ 号', wechat: '微信号' }[A.channel] || '联系方式'); renderSheet(); return; }
    if (cloudIsOffline()) { A.err = '当前没有网络，请检查网络后重试'; renderSheet(); return; }
    A.busy = true; A.err = ''; A.notice = '';
    renderSheet();
    c.submitApplication({ name: name, channel: A.channel, contact: contact, note: A.note }).then(function (r) {
      A.busy = false;
      if (r && r.ok) {
        A.notice = '申请已提交，请等待后台审核；通过后用该方式登录即可。';
        A.name = ''; A.contact = ''; A.note = '';
      } else A.err = (r && r.error && r.error.message) || '提交失败，请稍后重试';
      if (atTopSheet('apply')) renderSheet();
    }).catch(function () { A.busy = false; A.err = '提交失败，请稍后重试'; if (atTopSheet('apply')) renderSheet(); });
  }
  function adminReset() {
    CLOUD.admin = { code: '', busy: false, err: '', notice: '', rows: [], loading: false, mode: CLOUD.access.mode };
  }
  function adminLoad() {
    const c = cloud(); const A = CLOUD.admin;
    if (!CLOUD.on || !c || !CLOUD.user || typeof c.listRequests !== 'function') { A.loading = false; if (atTopSheet('admin')) renderSheet(); return; }
    A.loading = true; A.err = '';
    const p0 = typeof c.myAccess === 'function' ? c.myAccess() : Promise.resolve(null);
    p0.then(function (r) {
      if (r && r.ok) {
        CLOUD.access.admin = r.admin === true; CLOUD.access.mode = r.mode === true; A.mode = r.mode === true;
        if (r.admin && CLOUD.access.checked) CLOUD.access.state = 'approved';
      }
      if (!CLOUD.access.admin) { A.rows = []; A.loading = false; if (atTopSheet('admin')) renderSheet(); return null; }
      return c.listRequests().then(function (lr) {
        A.loading = false;
        if (lr && lr.ok) A.rows = lr.rows || []; else A.err = (lr && lr.error && lr.error.message) || '加载申请列表失败';
        if (atTopSheet('admin')) renderSheet();
      });
    }).catch(function () { A.loading = false; if (atTopSheet('admin')) renderSheet(); });
  }
  function adminClaim() {
    const c = cloud(); const A = CLOUD.admin;
    if (A.busy) return;
    if (!CLOUD.on || !c || !CLOUD.user || typeof c.claimAdmin !== 'function') { A.err = CLOUD.user ? '当前是本地离线版，云端账号不可用' : '请先登录账号，再输入管理口令'; renderSheet(); return; }
    if (!String(A.code || '').trim()) { A.err = '请输入管理口令'; renderSheet(); return; }
    A.busy = true; A.err = ''; A.notice = '';
    renderSheet();
    c.claimAdmin(A.code).then(function (r) {
      A.busy = false;
      if (r && r.ok) {
        CLOUD.access.admin = true; CLOUD.access.state = 'approved'; A.notice = '口令正确，你已成为管理员'; A.code = '';
        refreshCloudUI(); adminLoad();
      } else A.err = (r && r.error && r.error.message) || '验证失败，请稍后重试';
      if (atTopSheet('admin')) renderSheet();
    }).catch(function () { A.busy = false; A.err = '验证失败，请稍后重试'; if (atTopSheet('admin')) renderSheet(); });
  }
  function adminReview(id, status) {
    const c = cloud(); const A = CLOUD.admin;
    if (A.busy || !c || typeof c.reviewRequest !== 'function') return;
    A.busy = true; A.err = ''; A.notice = '';
    renderSheet();
    c.reviewRequest(id, status).then(function (r) {
      A.busy = false;
      if (r && r.ok) { A.notice = status === 'approved' ? '已通过申请' : (status === 'rejected' ? '已拒绝申请' : '已改回待审核'); adminLoad(); }
      else A.err = (r && r.error && r.error.message) || '操作失败，请稍后重试';
      if (atTopSheet('admin')) renderSheet();
    }).catch(function () { A.busy = false; A.err = '操作失败，请稍后重试'; if (atTopSheet('admin')) renderSheet(); });
  }
  function adminSetMode(on) {
    const c = cloud(); const A = CLOUD.admin;
    if (A.busy || !c || typeof c.setReviewMode !== 'function') return;
    A.busy = true; A.err = ''; A.notice = '';
    renderSheet();
    c.setReviewMode(on).then(function (r) {
      A.busy = false;
      if (r && r.ok) {
        A.mode = r.mode === true; CLOUD.access.mode = r.mode === true;
        A.notice = r.mode ? '已开启审核：新账号登录后需后台通过才能开启云端同步' : '已关闭审核：新账号登录后可直接使用云端同步';
        if (!r.mode && CLOUD.access.state === 'pending') CLOUD.access.state = 'open';
        refreshCloudUI();
      } else A.err = (r && r.error && r.error.message) || '操作失败，请稍后重试';
      if (atTopSheet('admin')) renderSheet();
    }).catch(function () { A.busy = false; A.err = '操作失败，请稍后重试'; if (atTopSheet('admin')) renderSheet(); });
  }
  function applySheetHTML() {
    const A = CLOUD.apply;
    const chs = [['phone', '手机号'], ['email', '邮箱'], ['qq', 'QQ 号'], ['wechat', '微信号']];
    const seg = chs.map(function (c) { return '<button type="button" class="' + (A.channel === c[0] ? 'active' : '') + '" data-action="apply-channel" data-ch="' + c[0] + '">' + c[1] + '</button>'; }).join('');
    const label = { phone: '手机号', email: '邮箱', qq: 'QQ 号', wechat: '微信号' }[A.channel] || '联系方式';
    const ph = { phone: '11 位手机号', email: 'name@example.com', qq: 'QQ 号（如 123456789）', wechat: '微信号' }[A.channel] || '';
    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div>' +
      '<div class="sheet-panel" role="dialog" aria-modal="true" aria-label="申请开通账号">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">申请开通账号</span><span class="pill accent">' + icon('user') + '账号申请</span></div>' +
      '<div class="sheet-scroll"><div class="cloud-login">' +
      '<h2>申请开通账号</h2>' +
      '<p class="cl-sub">填写你准备用来登录的联系方式，提交后由后台审核。通过后用同一方式（手机号 / 邮箱验证码 / QQ 邮箱 / 微信）登录即可开启云端同步。</p>' +
      '<div class="field"><label for="apply-name">称呼</label>' +
      '<input class="input" id="apply-name" type="text" maxlength="30" placeholder="怎么称呼你（如：小练）" value="' + esc(A.name) + '"></div>' +
      '<div class="seg cl-seg" role="group" aria-label="选择开通方式">' + seg + '</div>' +
      '<div class="field"><label for="apply-contact">' + label + '</label>' +
      '<input class="input" id="apply-contact" type="text" maxlength="80" placeholder="' + ph + '" value="' + esc(A.contact) + '"></div>' +
      '<div class="field"><label for="apply-note">申请说明（选填）</label>' +
      '<input class="input" id="apply-note" type="text" maxlength="200" placeholder="例如：想同步手机和电脑的训练记录" value="' + esc(A.note) + '"></div>' +
      '<div class="cl-msg' + (A.err ? ' err' : (A.notice ? ' ok' : '')) + '" role="status" aria-live="polite">' + esc(A.err || A.notice || '') + '</div>' +
      '<button class="btn btn-primary btn-block" data-action="apply-submit"' + (A.busy ? ' disabled' : '') + '>' + icon('check') + (A.busy ? '提交中…' : '提交申请') + '</button>' +
      '<p class="cl-note">仅收集你填写的称呼与联系方式用于账号开通审核，不会用于其它用途。提交申请不会自动开通账号，需管理员在管理后台通过。</p>' +
      '</div></div></div></div>';
  }
  function adminSheetHTML() {
    const A = CLOUD.admin;
    let body;
    if (!CLOUD.on) {
      body = '<p class="cl-sub">当前是本地离线版，管理后台需从线上地址打开并登录后使用。</p>';
    } else if (!CLOUD.user) {
      body = '<p class="cl-sub">管理后台需要先登录一个账号（管理员凭口令绑定到当前账号）。</p>' +
        '<button class="btn btn-primary btn-block" data-action="cloud-open-login">' + icon('login') + '先去登录</button>';
    } else if (!CLOUD.access.admin) {
      body = '<p class="cl-sub">首次使用请输入管理口令，口令正确即把当前账号设为管理员，可审核账号申请、切换审核模式。</p>' +
        '<div class="field"><label for="admin-code">管理口令</label>' +
        '<input class="input" id="admin-code" type="text" maxlength="60" autocomplete="off" placeholder="输入管理口令" value="' + esc(A.code) + '"></div>' +
        '<div class="cl-msg' + (A.err ? ' err' : (A.notice ? ' ok' : '')) + '" role="status" aria-live="polite">' + esc(A.err || A.notice || '') + '</div>' +
        '<button class="btn btn-primary btn-block" data-action="admin-claim"' + (A.busy ? ' disabled' : '') + '>' + icon('shield') + (A.busy ? '验证中…' : '验证并成为管理员') + '</button>' +
        '<p class="cl-note">管理口令只保存在云服务设置表里，不写在前端代码里；重置口令需在云服务数据库中修改 fitfree_settings.admin_code。</p>';
    } else {
      const rows = A.rows || [];
      const statusLabel = { pending: '待审核', approved: '已通过', rejected: '已拒绝' };
      const chLabel = { phone: '手机号', email: '邮箱', qq: 'QQ 号', wechat: '微信号' };
      const srcLabel = { apply: '申请表单', signup: '登录登记' };
      const items = rows.length ? rows.map(function (r) {
        const st = String(r.status || 'pending');
        const dt = r.created_at ? String(r.created_at).slice(0, 16).replace('T', ' ') : '';
        return '<div class="adm-row is-' + esc(st) + '">' +
          '<div class="adm-main"><b>' + esc(r.name || '未填写称呼') + '<span class="adm-badge ' + esc(st) + '">' + (statusLabel[st] || st) + '</span></b>' +
          '<p>' + (chLabel[r.channel] || esc(r.channel || '方式')) + '：' + esc(r.contact || '—') + ' · ' + (srcLabel[r.source] || '申请') + (dt ? ' · ' + dt : '') + '</p>' +
          (r.note ? '<p class="adm-note">' + esc(r.note) + '</p>' : '') + '</div>' +
          '<div class="adm-acts">' +
          (st !== 'approved' ? '<button class="btn btn-primary btn-sm" data-action="admin-review" data-id="' + esc(r.id) + '" data-status="approved"' + (A.busy ? ' disabled' : '') + '>通过</button>' : '') +
          (st !== 'rejected' ? '<button class="btn btn-ghost btn-sm" data-action="admin-review" data-id="' + esc(r.id) + '" data-status="rejected"' + (A.busy ? ' disabled' : '') + '>拒绝</button>' : '') +
          '</div></div>';
      }).join('') : '<div class="empty"><b>暂无申请记录</b>线下提交的申请与开启审核后的新账号登记会出现在这里</div>';
      body = '<div class="adm-mode"><div><b>注册审核：' + (A.mode ? '已开启（新账号需后台通过）' : '已关闭（开放注册）') + '</b>' +
        '<p>' + (A.mode ? '新账号登录后自动登记为「待审核」，通过前不能云端同步与用 AI 建议。' : '任何验证码/微信登录的账号都可直接使用云端同步。开启后新账号需通过审核。') + '</p></div>' +
        '<button class="btn ' + (A.mode ? 'btn-ghost' : 'btn-primary') + ' btn-sm" data-action="admin-mode" data-on="' + (A.mode ? '0' : '1') + '"' + (A.busy ? ' disabled' : '') + '>' + (A.mode ? '关闭审核' : '开启审核') + '</button></div>' +
        '<div class="cl-msg' + (A.err ? ' err' : (A.notice ? ' ok' : '')) + '" role="status" aria-live="polite">' + esc(A.err || A.notice || '') + '</div>' +
        '<div class="adm-head"><span>账号申请（' + rows.length + '）</span><button class="link-btn" data-action="admin-refresh">' + (A.loading ? '刷新中…' : '刷新') + '</button></div>' +
        '<div class="adm-list">' + items + '</div>';
    }
    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div>' +
      '<div class="sheet-panel" role="dialog" aria-modal="true" aria-label="账号申请管理后台">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">管理后台</span><span class="pill accent">' + icon('shield') + '审核</span></div>' +
      '<div class="sheet-scroll"><div class="cloud-login">' +
      '<h2>账号申请管理</h2>' + body +
      '</div></div></div></div>';
  }

  function accessCardHTML() {
    const A = CLOUD.access;
    let status = '', actions = '', done = false;
    if (!CLOUD.on) {
      status = '当前是本地离线版；账号申请与后台审核在线上版使用，本地模式照常可用。';
    } else if (!CLOUD.user) {
      status = '还没有账号？可以提交开通申请，后台审核通过后用对应的手机号 / 邮箱 / QQ 邮箱 / 微信登录。也可以先用游客模式，全部功能直接用。';
      actions = '<div class="up-actions"><button class="btn btn-primary btn-sm" data-action="access-open-apply">申请开通</button><button class="btn btn-ghost btn-sm" data-action="access-open-admin">管理后台</button></div>';
    } else if (accessBlocked()) {
      const pending = A.state === 'pending';
      status = pending ? '账号申请已提交，等待后台审核通过；通过后即可开启云端同步与 AI 饮食建议（本地跟练、记录照常可用）。' : '申请未通过，可重新提交申请或联系管理员。';
      actions = '<div class="up-actions"><button class="btn btn-primary btn-sm" data-action="access-refresh"' + (A.loading ? ' disabled' : '') + '>' + (A.loading ? '查询中…' : '刷新审核状态') + '</button><button class="btn btn-ghost btn-sm" data-action="access-open-admin">管理后台</button></div>';
    } else if (A.checked) {
      done = true;
      status = (A.admin ? '你是管理员，可在管理后台审核账号申请。' : '已通过 / 可直接使用云端功能。') + '当前注册模式：' + (A.mode ? '开启审核（新账号需后台通过）' : '开放注册') + '。';
      actions = '<div class="up-actions"><button class="btn btn-ghost btn-sm" data-action="access-open-admin">管理后台' + (A.admin ? '（管理员）' : '') + '</button></div>';
    } else {
      status = '正在读取账号审核状态…';
    }
    return '<div class="card install-card access-card" id="access-card">' +
      '<span class="ic-badge' + (done ? ' done' : '') + '">' + icon('shield') + '</span>' +
      '<div class="ic-main"><b>账号申请与后台审核</b><p>' + esc(status) + '</p>' + actions + '</div></div>';
  }

  /* ---------- 饮食页：AI 饮食建议（云端大模型流式生成） ---------- */
  function aiCardHTML() {
    const A = CLOUD.ai;
    let body;
    if (!CLOUD.on) {
      body = '<p class="ai-sub">AI 饮食建议由云端大模型生成。当前是本地离线版或本地预览，云端能力已停用；从线上地址打开后即可使用。</p>';
    } else {
      body = '<p class="ai-sub">由云端大模型结合你的身体数据与今日餐单，给出个性化点评与可执行的小建议。通用营养科普，不能替代医生或注册营养师。</p>' +
        '<div class="ai-actions">' +
        '<button class="btn btn-primary btn-sm" data-action="cloud-ai-ask"' + (A.busy ? ' disabled' : '') + '>' + icon('sparkle') + (A.busy ? '生成中…' : (A.text ? '重新生成' : '生成 AI 建议')) + '</button>' +
        (A.busy ? '<button class="btn btn-ghost btn-sm" data-action="cloud-ai-stop">' + icon('stop') + '停止</button>' : '') +
        '<span class="ai-tag">云端 AI · 流式生成</span></div>' +
        ((A.text || A.busy) ? '<div class="ai-out" id="cloud-ai-out" aria-live="polite">' + (A.text ? esc(A.text) : '<span class="ai-wait">正在结合你的数据与餐单思考…</span>') + '</div>' : '') +
        (A.stopped && !A.busy ? '<div class="ai-note">已停止生成' + (A.text ? '，以上是已生成的内容' : '') + '</div>' : '') +
        (A.err ? '<div class="ai-err" role="alert">' + icon('alert') + '<span>' + esc(A.err) + '</span>' +
          (A.kind === 'login_required' ? '<button class="btn btn-ghost btn-sm" data-action="cloud-open-login">去登录</button>' : '') + '</div>' : '');
    }
    return '<div class="diet-ai card" id="diet-ai-card">' +
      '<div class="ai-head"><span class="ai-ico">' + icon('sparkle') + '</span><div><b>AI 饮食建议</b><span>结合你的身体数据与今日餐单</span></div></div>' +
      body + '</div>';
  }
  function cloudAiPatch() {
    if (state.view !== 'knowledge' || state.kTab !== 'diet') return;
    const card = $('#diet-ai-card');
    if (!card || !card.parentNode) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = aiCardHTML();
    if (tmp.firstChild) card.parentNode.replaceChild(tmp.firstChild, card);
  }
  function cloudAiAsk() {
    const c = cloud(); const A = CLOUD.ai;
    if (A.busy) return;
    if (!CLOUD.on || !c) { toast('当前是本地离线版，AI 饮食建议不可用'); return; }
    if (accessBlocked()) { A.err = accessStateText(); A.kind = 'pending_access'; A.stopped = false; cloudAiPatch(); return; }
    if (cloudIsOffline()) { A.err = '当前没有网络，联网后再试'; A.kind = 'network'; A.stopped = false; cloudAiPatch(); return; }
    const D = dietData();
    const goalKey = dietGoalKey();
    const tg = dietTargets(goalKey);
    const pick = dietPickMenu(D, goalKey);
    const goalLabel = { lose: '减脂', maintain: '维持体重', gain: '增肌' }[goalKey] || '健康饮食';
    let prompt = '我的身体数据：' + (tg.sex === 'm' ? '男' : '女') + '，' + Math.round(tg.age) + ' 岁，身高 ' + Math.round(tg.height) + 'cm，体重 ' + (Math.round(tg.weight * 10) / 10) + 'kg；目标：' + goalLabel + '。\n';
    prompt += '每日目标：约 ' + tg.target + ' 千卡，蛋白质 ' + tg.protein + 'g，碳水 ' + tg.carb + 'g，脂肪 ' + tg.fat + 'g。\n';
    if (pick && pick.menu && pick.meals && pick.meals.length) {
      prompt += '我今天的餐单（' + (pick.menu.title || goalLabel + '示例餐单') + '，估算约 ' + Math.round(pick.kcal) + ' 千卡）：\n';
      pick.meals.forEach(function (m) {
        prompt += '- ' + m.name + (m.time ? '（' + m.time + '）' : '') + '：' + m.dishes.map(function (d) { return d.n; }).join('、') + '\n';
      });
    } else {
      prompt += '我还没有确定今天的餐单，请按这个目标给我一日三餐的搭配思路。\n';
    }
    prompt += '请用简体中文回答：先用一句话点评我今天的餐单或目标，再给 3 条具体、今天就能照着做的改进建议；总字数控制在 180 字以内，不要用表格或 Markdown 标题。';
    const sys = '你是「自在练 FitFree」的注册运动营养顾问，回答务实、友善、可执行。只提供一般性营养科普，不做疾病诊断，不推荐药物、代餐或极端节食；遇到孕产期、未成年人、糖尿病、肾病、痛风、进食障碍等特殊情况，提醒先咨询医生或注册营养师。';
    A.busy = true; A.text = ''; A.err = ''; A.kind = ''; A.stopped = false;
    A.ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    cloudAiPatch();
    c.askAI({
      system: sys, prompt: prompt, temperature: 0.6,
      signal: A.ctrl ? A.ctrl.signal : undefined,
      onDelta: function (delta, text) {
        A.text = text;
        const out = $('#cloud-ai-out');
        if (out) out.textContent = text;
      }
    }).then(function (r) {
      A.busy = false; A.ctrl = null;
      if (r && typeof r.text === 'string' && r.text) A.text = r.text;
      if (r && r.ok) { A.err = ''; A.kind = ''; A.stopped = false; }
      else if (r && r.aborted) { A.err = ''; A.kind = ''; A.stopped = true; }
      else {
        A.err = (r && r.error && r.error.message) || 'AI 生成失败，请稍后重试';
        A.kind = (r && r.error && r.error.kind) || '';
        if (A.kind === 'login_required') A.err = '登录后即可使用 AI 建议';
      }
      cloudAiPatch();
    }).catch(function () {
      A.busy = false; A.ctrl = null; A.stopped = false;
      A.err = 'AI 生成失败，请稍后重试'; A.kind = 'unknown';
      cloudAiPatch();
    });
  }
  function cloudAiStop() {
    const A = CLOUD.ai;
    if (A.ctrl) { try { A.ctrl.abort(); } catch (e) { /* ignore */ } }
  }

  /* ============================================================
     游客模式 & 身体打卡（登录专属）
     - 游客模式 = 未登录：训练 / 跟练 / 饮食 / AI 饮食建议 / 本地记录全部可用，数据只存本机
     - 登录账号：额外解锁云端同步 +「身体打卡」（按日记录体重、体脂、围度、状态）+「身体变化」曲线
     - 打卡数据存云端 fitfree_body_logs（RLS 按 auth.uid() 隔离）；本机仅按账号 id 缓存一份供离线查看，退出即清理
     ============================================================ */
  const LOG_CACHE_PREFIX = STORE_KEY + ':logs:';
  const BLOG_ENERGY = ['', '很累', '有点累', '一般', '不错', '很好'];

  function logCacheGet(uid) { try { const raw = localStorage.getItem(LOG_CACHE_PREFIX + uid); const arr = raw ? JSON.parse(raw) : null; return Array.isArray(arr) ? arr : null; } catch (e) { return null; } }
  function logCacheSet(uid, logs) { try { if (uid) localStorage.setItem(LOG_CACHE_PREFIX + uid, JSON.stringify(logs || [])); } catch (e) { /* ignore */ } }
  function logCacheClearAll() { try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.indexOf(LOG_CACHE_PREFIX) === 0) localStorage.removeItem(k); } } catch (e) { /* ignore */ } }
  function logNum(v) { if (v === null || v === undefined || v === '') return null; const n = Number(v); return isFinite(n) ? n : null; }
  function logDateKey(ts) {
    const d = new Date(ts || Date.now());
    const p = (n) => (n < 10 ? '0' + n : '' + n);
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function logToday() { return logDateKey(Date.now()); }
  function logFromCloudRow(row) {
    if (!row || !row.log_date) return null;
    const date = String(row.log_date).slice(0, 10);
    return { date: date, weight: logNum(row.weight), bodyFat: logNum(row.body_fat), waist: logNum(row.waist), hip: logNum(row.hip), chest: logNum(row.chest), arm: logNum(row.arm), thigh: logNum(row.thigh), energy: logNum(row.energy) || 0, note: row.note ? String(row.note) : '', updatedAt: row.updated_at || '' };
  }
  function logSortDesc(list) { return (list || []).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); }
  function logLoggedIn() { return !!(CLOUD.on && CLOUD.user); }
  function logFind(date) { for (let i = 0; i < state.logs.length; i++) if (state.logs[i].date === date) return state.logs[i]; return null; }
  function applyLogsFromCloud(rows) {
    const map = {};
    (rows || []).forEach((row) => { const l = logFromCloudRow(row); if (l) map[l.date] = l; });
    state.logs = logSortDesc(Object.keys(map).map((k) => map[k]));
    if (CLOUD.user && CLOUD.user.id) logCacheSet(CLOUD.user.id, state.logs);
  }
  /* 退出登录 / 会话失效：清掉身体打卡缓存，关闭打卡相关弹层（游客模式下不保留任何打卡数据） */
  function cloudDropLogs() {
    logCacheClearAll();
    state.logs = [];
    CLOUD.logsErr = ''; CLOUD.logsLoading = false; CLOUD.logSaving = false; CLOUD.logDeleting = '';
    const before = state.sheetStack.length;
    state.sheetStack = state.sheetStack.filter((s) => s.type !== 'bodylog' && s.type !== 'trend');
    if (state.sheetStack.length !== before) renderSheet();
  }
  function cloudOpenLogin() {
    if (!CLOUD.on) { toast('当前是本地离线版，请从线上地址打开后再登录'); return; }
    cloudResetLogin();
    pushSheet({ type: 'login' });
  }
  function logStats() {
    const list = state.logs || [];
    const withW = list.filter((l) => l.weight != null).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const wLatest = withW.length ? withW[withW.length - 1] : null;
    const wFirst = withW.length ? withW[0] : null;
    let streak = 0;
    if (list.length) {
      const day = 86400000;
      let t = new Date(logToday() + 'T00:00:00').getTime();
      if (!logFind(logToday())) t -= day;   /* 今天还没打卡时从昨天往前数 */
      for (let i = 0; i < 400; i++) {
        if (logFind(logDateKey(t))) { streak++; t -= day; } else break;
      }
    }
    let minW = null, maxW = null;
    withW.forEach((l) => { if (minW == null || l.weight < minW) minW = l.weight; if (maxW == null || l.weight > maxW) maxW = l.weight; });
    return {
      count: list.length, latest: list[0] || null, wLatest: wLatest, wFirst: wFirst, withWCount: withW.length,
      delta: (wLatest && wFirst && withW.length > 1) ? (wLatest.weight - wFirst.weight) : 0, minW: minW, maxW: maxW, streak: streak
    };
  }
  function blogDeltaText(d) { return (d > 0 ? '+' : '') + (Math.round(d * 10) / 10) + 'kg'; }

  /* ---------- 体重变化曲线（纯 SVG，零依赖） ---------- */
  function logChartSVG() {
    const pts = (state.logs || []).filter((l) => l.weight != null).slice().sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-30);
    if (pts.length < 2) return '';
    const W = 640, H = 210, PL = 42, PR = 18, PT = 22, PB = 28;
    const toT = (d) => new Date(d + 'T00:00:00').getTime();
    const t0 = toT(pts[0].date), t1 = toT(pts[pts.length - 1].date);
    const spanT = Math.max(1, t1 - t0);
    let min = Math.min.apply(null, pts.map((p) => p.weight));
    let max = Math.max.apply(null, pts.map((p) => p.weight));
    if (max - min < 1) { const c = (max + min) / 2; min = c - 0.5; max = c + 0.5; }
    const pad = (max - min) * 0.15;
    min -= pad; max += pad;
    const X = (p) => PL + (toT(p.date) - t0) / spanT * (W - PL - PR);
    const Y = (w) => PT + (max - w) / (max - min) * (H - PT - PB);
    const line = pts.map((p) => X(p).toFixed(1) + ',' + Y(p.weight).toFixed(1)).join(' ');
    const baseY = (H - PB).toFixed(1);
    const area = line + ' ' + X(pts[pts.length - 1]).toFixed(1) + ',' + baseY + ' ' + X(pts[0]).toFixed(1) + ',' + baseY;
    const grid = [0, 0.5, 1].map((r) => {
      const gy = (PT + r * (H - PT - PB)).toFixed(1);
      const val = (max - r * (max - min)).toFixed(1);
      return '<line class="grid" x1="' + PL + '" y1="' + gy + '" x2="' + (W - PR) + '" y2="' + gy + '"/>' +
        '<text x="' + (PL - 7) + '" y="' + (Number(gy) + 4).toFixed(1) + '" text-anchor="end">' + val + '</text>';
    }).join('');
    const last = pts[pts.length - 1];
    const dots = pts.map((p) => '<circle class="dot' + (p === last ? ' last' : '') + '" cx="' + X(p).toFixed(1) + '" cy="' + Y(p.weight).toFixed(1) + '" r="' + (p === last ? 4.6 : 3) + '"/>').join('');
    const lx = X(last), ly = Y(last.weight);
    const anchor = lx > W - 92 ? 'end' : (lx < PL + 40 ? 'start' : 'middle');
    const md = (d) => { const a = d.split('-'); return (+a[1]) + '/' + (+a[2]); };
    return '<svg class="blog-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="体重变化曲线">' +
      grid + '<polygon class="area" points="' + area + '"/>' +
      '<polyline class="line" points="' + line + '"/>' + dots +
      '<text class="last" x="' + Math.min(W - PR, Math.max(PL, lx)).toFixed(1) + '" y="' + Math.max(13, ly - 11).toFixed(1) + '" text-anchor="' + anchor + '">' + last.weight + 'kg</text>' +
      '<text class="axis" x="' + PL + '" y="' + (H - 9) + '" text-anchor="start">' + md(pts[0].date) + '</text>' +
      '<text class="axis" x="' + (W - PR) + '" y="' + (H - 9) + '" text-anchor="end">' + md(last.date) + '</text>' +
      '</svg>';
  }

  /* ---------- 「我的」页 · 身体打卡卡片（游客只显示登录引导，不影响其它功能） ---------- */
  function bodyLogCardHTML() {
    let title, text, actions = '', badge = 'heart', done = false;
    if (!CLOUD.on) {
      title = '身体打卡 · 需登录账号';
      text = '登录账号后，可以每天记录体重、体脂与围度，自动生成身体变化曲线。当前是本地离线版（' + ((cloud() && cloud().isWeb) ? '本地预览' : 'APK / exe / 本地文件') + '），打卡功能不可用；训练、饮食等其它功能照常使用。';
    } else if (!CLOUD.user) {
      title = '身体打卡 · 登录后可用';
      text = '每天记录体重、体脂与腰围，按日打卡并生成身体变化曲线。游客模式下不提供这项记录，也不影响其它功能的使用；登录账号即可解锁（同时开启云端同步）。';
      actions = '<div class="up-actions"><button class="btn btn-primary btn-sm" data-action="cloud-open-login">' + icon('login') + '登录 / 注册</button></div>';
    } else {
      const st = logStats();
      done = st.count > 0;
      title = '身体打卡 · 记录身体变化';
      if (!st.count) text = '还没有打卡记录。记下今天的体重，之后每天打卡就能看到身体变化曲线。';
      else {
        let s = '已累计打卡 ' + st.count + ' 天' + (st.streak > 0 ? '，连续 ' + st.streak + ' 天' : '') + '。';
        if (st.wLatest) {
          s += '最近 ' + st.wLatest.date + '：' + st.wLatest.weight + 'kg';
          if (st.withWCount > 1) s += '，较首次 ' + blogDeltaText(st.delta);
          s += '。';
        }
        text = s;
      }
      if (CLOUD.logsErr) text += '（云端读取失败：' + CLOUD.logsErr + '）';
      const today = logFind(logToday());
      actions = '<div class="up-actions">' +
        '<button class="btn btn-primary btn-sm" data-action="blog-open">' + icon('add-square') + (today ? '更新今日打卡' : '今日打卡') + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-action="blog-trend">' + icon('trend-up') + '身体变化' + (st.count ? '（' + st.count + '）' : '') + '</button></div>';
    }
    return '<div class="card install-card update-card cloud-card blog-card" id="blog-card">' +
      '<span class="ic-badge' + (done ? ' done' : '') + '">' + icon(badge) + '</span>' +
      '<div class="ic-main"><b>' + esc(title) + '</b><p>' + esc(text) + '</p>' + actions + '</div></div>';
  }

  /* ---------- 打卡表单弹层 ---------- */
  function bodyLogSheetHTML() {
    const L = CLOUD.log;
    const today = logToday();
    const date = (L.date && L.date <= today) ? L.date : today;
    const exist = logFind(date);
    const energyChips = [1, 2, 3, 4, 5].map((v) => '<button type="button" class="chip' + (L.energy === v ? ' active' : '') + '" data-action="blog-energy" data-v="' + v + '">' + BLOG_ENERGY[v] + '</button>').join('');
    const v = (x) => (x == null ? '' : esc(String(x)));
    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div>' +
      '<div class="sheet-panel" role="dialog" aria-modal="true" aria-label="身体打卡">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">身体打卡</span><span class="pill accent">' + icon('heart') + '登录专属</span></div>' +
      '<div class="sheet-scroll"><div class="blog-form">' +
      '<h2>记录今天的身体状态</h2>' +
      '<p class="blog-sub">每天一条。体重会同步更新到你的身体数据并一起云端保存；保存后自动生成变化曲线。</p>' +
      '<div class="field"><label for="blog-date">日期</label><input class="input" id="blog-date" type="date" max="' + today + '" min="' + logDateKey(Date.now() - 364 * 86400000) + '" value="' + esc(date) + '"></div>' +
      '<div class="field"><label for="blog-weight">体重（必填）</label><div class="input-wrap"><input class="input" id="blog-weight" type="number" inputmode="decimal" step="0.1" min="20" max="300" placeholder="例如 58.5" value="' + v(L.weight) + '"><span class="unit">kg</span></div></div>' +
      '<div class="field-row">' +
      '<div class="field"><label for="blog-bodyfat">体脂率</label><div class="input-wrap"><input class="input" id="blog-bodyfat" type="number" inputmode="decimal" step="0.1" min="3" max="70" placeholder="选填" value="' + v(L.bodyFat) + '"><span class="unit">%</span></div></div>' +
      '<div class="field"><label for="blog-waist">腰围</label><div class="input-wrap"><input class="input" id="blog-waist" type="number" inputmode="decimal" step="0.1" min="30" max="200" placeholder="选填" value="' + v(L.waist) + '"><span class="unit">cm</span></div></div>' +
      '</div>' +
      '<div class="field"><label>今天的状态</label><div class="chips blog-energy">' + energyChips + '</div></div>' +
      '<div class="field"><label for="blog-note">备注</label><input class="input" id="blog-note" type="text" maxlength="80" placeholder="选填，如：晨起空腹 / 练后 / 生理期" value="' + esc(L.note || '') + '"></div>' +
      (exist ? '<p class="blog-exist">' + icon('info') + '<span>' + esc(date) + ' 已有打卡，保存会更新为这次填写的值。</span></p>' : '') +
      '<div class="cl-msg' + (L.err ? ' err' : (L.notice ? ' ok' : '')) + '" id="blog-msg" role="status" aria-live="polite">' + esc(L.err || L.notice || '') + '</div>' +
      '<button class="btn btn-primary btn-block blog-save" id="blog-save" data-action="blog-save"' + (CLOUD.logSaving ? ' disabled' : '') + '>' + icon('check') + (CLOUD.logSaving ? '保存中…' : (exist ? '更新打卡' : '保存打卡')) + '</button>' +
      '<p class="cl-note">打卡记录保存在你的云端账号下（只有你自己能读写）；游客模式不记录、退出登录后本机也不再保留。</p>' +
      '</div></div></div></div>';
  }

  /* ---------- 身体变化弹层（统计 + 曲线 + 历史 + 删除） ---------- */
  function trendSheetHTML() {
    const st = logStats();
    const list = state.logs || [];
    const rows = list.slice(0, 60).map(function (l, i) {
      const prev = list[i + 1];
      let delta = '';
      if (l.weight != null && prev && prev.weight != null) {
        const d = Math.round((l.weight - prev.weight) * 10) / 10;
        delta = '<span class="bl-delta ' + (d > 0 ? 'up' : d < 0 ? 'down' : '') + '">' + (d > 0 ? '+' : '') + d + '</span>';
      }
      const parts = [];
      if (l.bodyFat != null) parts.push('体脂 ' + l.bodyFat + '%');
      if (l.waist != null) parts.push('腰围 ' + l.waist + 'cm');
      if (l.hip != null) parts.push('臀围 ' + l.hip + 'cm');
      if (l.energy) parts.push('状态 ' + BLOG_ENERGY[l.energy]);
      if (l.note) parts.push(l.note);
      const d = new Date(l.date + 'T00:00:00');
      const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
      return '<div class="bl-row">' +
        '<div class="bl-date"><b>' + (d.getMonth() + 1) + '月' + d.getDate() + '日</b><span>周' + wd + '</span></div>' +
        '<div class="bl-main"><div class="bl-w"><b>' + (l.weight != null ? l.weight + ' kg' : '未记体重') + '</b>' + delta + '</div>' +
        (parts.length ? '<div class="bl-sub">' + esc(parts.join(' · ')) + '</div>' : '') + '</div>' +
        '<button class="icon-btn bl-del" data-action="blog-del" data-date="' + esc(l.date) + '" aria-label="删除这天的打卡"' + (CLOUD.logDeleting === l.date ? ' disabled' : '') + '>' + icon('trash') + '</button>' +
        '</div>';
    }).join('');
    let summary = '';
    if (st.count) {
      summary = '<div class="blog-sum">' +
        '<div><span>打卡</span><b>' + st.count + '<small>天</small></b></div>' +
        '<div><span>最新体重</span><b>' + (st.wLatest ? st.wLatest.weight + '<small>kg</small>' : '—') + '</b></div>' +
        '<div><span>较首次</span><b>' + (st.withWCount > 1 ? (st.delta > 0 ? '+' : '') + (Math.round(st.delta * 10) / 10) + '<small>kg</small>' : '—') + '</b></div>' +
        '<div><span>连续打卡</span><b>' + st.streak + '<small>天</small></b></div></div>';
    }
    const chart = logChartSVG();
    return '<div class="sheet"><div class="sheet-backdrop" data-action="close-sheet"></div>' +
      '<div class="sheet-panel" role="dialog" aria-modal="true" aria-label="身体变化">' +
      '<div class="sheet-top"><button class="icon-btn" data-action="sheet-back" aria-label="返回">' + icon('arrow-left') + '</button>' +
      '<span class="st-title">身体变化</span><span class="pill accent">' + icon('heart') + '登录专属</span></div>' +
      '<div class="sheet-scroll"><div class="blog-trend">' +
      (!st.count
        ? '<div class="empty"><b>还没有打卡记录</b>记下第一天的体重，开始积累身体变化<br><br><button class="btn btn-primary btn-sm" data-action="blog-open">' + icon('add-square') + '今日打卡</button></div>'
        : summary +
          (chart
            ? '<div class="blog-chart">' + chart + '<p class="blog-chart-note">体重变化曲线（按日期，最近 ' + Math.min(30, st.withWCount) + ' 次体重记录' + (st.minW != null ? ' · 最低 ' + st.minW + ' / 最高 ' + st.maxW + ' kg' : '') + '）</p></div>'
            : '<p class="blog-chart-empty">' + icon('info') + '<span>记录 2 次以上体重后，这里会画出变化曲线。</span></p>') +
          '<div class="blog-hist"><div class="sec-head"><div><h2><span class="dot"></span>打卡记录</h2><div class="sec-sub">共 ' + list.length + ' 天' + (list.length > 60 ? '，展示最近 60 条' : '') + '</div></div></div>' + rows + '</div>' +
          '<button class="btn btn-primary btn-block blog-save" data-action="blog-open">' + icon('add-square') + (logFind(logToday()) ? '更新今日打卡' : '今日打卡') + '</button>') +
      '</div></div></div></div>';
  }

  /* ---------- 打卡 / 读取 / 删除：都要求已登录（游客不写任何打卡数据） ---------- */
  function logFillDraft(date) {
    const L = CLOUD.log;
    const l = logFind(date);
    const st = logStats();
    L.date = date; L.err = ''; L.notice = '';
    if (l) {
      L.weight = l.weight == null ? '' : l.weight;
      L.bodyFat = l.bodyFat == null ? '' : l.bodyFat;
      L.waist = l.waist == null ? '' : l.waist;
      L.hip = l.hip == null ? '' : l.hip;
      L.energy = l.energy || 0;
      L.note = l.note || '';
    } else {
      L.weight = (st.wLatest && st.wLatest.weight != null) ? st.wLatest.weight : (state.user.weight || '');
      L.bodyFat = ''; L.waist = ''; L.hip = ''; L.energy = 0; L.note = '';
    }
  }
  function cloudOpenLog() {
    const cur = state.sheetStack[state.sheetStack.length - 1];
    if (cur && cur.type === 'bodylog') { renderSheet(); return; }
    logFillDraft(logToday());
    pushSheet({ type: 'bodylog' });
  }
  function syncLogUI() {
    const L = CLOUD.log;
    const msg = $('#blog-msg');
    if (msg) { msg.textContent = L.err || L.notice || ''; msg.className = 'cl-msg' + (L.err ? ' err' : (L.notice ? ' ok' : '')); }
    const btn = $('#blog-save');
    if (btn) { btn.disabled = !!CLOUD.logSaving; btn.innerHTML = icon('check') + (CLOUD.logSaving ? '保存中…' : (logFind(L.date || logToday()) ? '更新打卡' : '保存打卡')); }
  }
  function cloudRefreshLogs() {
    const c = cloud();
    if (!logLoggedIn() || !c) return;
    const uid = CLOUD.user.id;
    if (cloudIsOffline()) { const cached = logCacheGet(uid); if (cached && !state.logs.length) state.logs = logSortDesc(cached); return; }
    CLOUD.logsLoading = true;
    c.pullLogs().then(function (rows) {
      CLOUD.logsLoading = false; CLOUD.logsErr = '';
      applyLogsFromCloud(rows);
      const top = state.sheetStack[state.sheetStack.length - 1];
      if (top && top.type === 'trend') renderSheet();
      refreshCloudUI();
    }).catch(function (err) {
      CLOUD.logsLoading = false;
      const e = (err && err.message) ? err : { message: '打卡记录读取失败' };
      if (e.kind === 'unauthenticated') { CLOUD.user = null; cloudDropLogs(); toast('登录状态已失效，请重新登录'); refreshCloudUI(); return; }
      if (e.kind === 'network' || e.kind === 'offline') { const cached = logCacheGet(uid); if (cached && !state.logs.length) state.logs = logSortDesc(cached); }
      CLOUD.logsErr = e.message || '打卡记录读取失败';
      const top = state.sheetStack[state.sheetStack.length - 1];
      if (top && top.type === 'trend') renderSheet();
      refreshCloudUI();
    });
  }
  function cloudSaveLog() {
    const c = cloud(); const L = CLOUD.log;
    if (CLOUD.logSaving) return;
    if (!logLoggedIn() || !c) { L.err = '请先登录账号后再打卡'; L.notice = ''; syncLogUI(); return; }
    if (cloudIsOffline()) { L.err = '当前没有网络，联网后再打卡保存'; L.notice = ''; syncLogUI(); return; }
    const today = logToday();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(L.date || '') ? L.date : today;
    if (date > today) { L.err = '打卡日期不能晚于今天'; L.notice = ''; syncLogUI(); return; }
    const weight = parseFloat(L.weight);
    if (!isFinite(weight) || weight < 20 || weight > 300) { L.err = '请填写正确的体重（20–300 kg）'; L.notice = ''; syncLogUI(); return; }
    const row = { log_date: date, weight: Math.round(weight * 10) / 10, updated_at: new Date().toISOString() };
    if (L.bodyFat !== '' && L.bodyFat != null) {
      const v = parseFloat(L.bodyFat);
      if (!isFinite(v) || v < 3 || v > 70) { L.err = '体脂率请填写 3–70 之间的数字'; L.notice = ''; syncLogUI(); return; }
      row.body_fat = Math.round(v * 10) / 10;
    }
    if (L.waist !== '' && L.waist != null) {
      const v = parseFloat(L.waist);
      if (!isFinite(v) || v < 30 || v > 200) { L.err = '腰围请填写 30–200 cm 之间的数字'; L.notice = ''; syncLogUI(); return; }
      row.waist = Math.round(v * 10) / 10;
    }
    if (L.hip !== '' && L.hip != null) {
      const v = parseFloat(L.hip);
      if (!isFinite(v) || v < 40 || v > 200) { L.err = '臀围请填写 40–200 cm 之间的数字'; L.notice = ''; syncLogUI(); return; }
      row.hip = Math.round(v * 10) / 10;
    }
    if (L.energy) row.energy = Math.round(Number(L.energy)) || 0;
    if (L.note && String(L.note).trim()) row.note = String(L.note).trim().slice(0, 80);
    CLOUD.logSaving = true; L.err = ''; L.notice = '';
    syncLogUI();
    c.pushLog(row, cloudUserName()).then(function () {
      CLOUD.logSaving = false;
      const saved = {
        date: date, weight: row.weight,
        bodyFat: row.body_fat == null ? null : row.body_fat, waist: row.waist == null ? null : row.waist, hip: row.hip == null ? null : row.hip,
        chest: null, arm: null, thigh: null, energy: row.energy || 0, note: row.note || '', updatedAt: row.updated_at
      };
      /* 同一天更新时，这次没填的可选项沿用该日旧值（云端 upsert 也不会清空未发送的列） */
      const old = logFind(date);
      if (old) ['bodyFat', 'waist', 'hip', 'chest', 'arm', 'thigh'].forEach(function (k) { if (saved[k] == null && old[k] != null) saved[k] = old[k]; });
      state.logs = logSortDesc(state.logs.filter(function (l) { return l.date !== date; }).concat([saved]));
      if (CLOUD.user && CLOUD.user.id) logCacheSet(CLOUD.user.id, state.logs);
      /* 打卡体重同步为「当前体重」，并推送云端档案 */
      if (Math.abs((Number(state.user.weight) || 0) - row.weight) >= 0.05) { state.user.weight = row.weight; saveState(); cloudTouchProfile(); }
      L.notice = '已保存';
      /* 保存后切到「身体变化」，立刻能看到曲线更新 */
      const base = state.sheetStack.filter(function (s) { return s.type !== 'bodylog' && s.type !== 'trend'; });
      state.sheetStack = base.concat([{ type: 'trend' }]);
      renderSheet();
      refreshCloudUI();
      toast('已记录 ' + date + ' 的打卡 · ' + row.weight + ' kg');
    }).catch(function (err) {
      CLOUD.logSaving = false;
      const e = (err && err.message) ? err : { message: '打卡保存失败，请稍后重试' };
      if (e.kind === 'unauthenticated') { CLOUD.user = null; cloudDropLogs(); toast('登录状态已失效，请重新登录'); refreshCloudUI(); return; }
      L.err = e.message || '打卡保存失败，请稍后重试';
      L.notice = '';
      syncLogUI();
    });
  }
  function cloudDeleteLog(date) {
    const c = cloud(); const uid = CLOUD.user && CLOUD.user.id;
    if (!logLoggedIn() || !c || !date || CLOUD.logDeleting) return;
    if (cloudIsOffline()) { toast('当前没有网络，联网后再删除'); return; }
    CLOUD.logDeleting = date;
    const top = state.sheetStack[state.sheetStack.length - 1];
    if (top && top.type === 'trend') renderSheet();
    c.deleteLog(date).then(function () {
      CLOUD.logDeleting = '';
      state.logs = state.logs.filter(function (l) { return l.date !== date; });
      if (uid) logCacheSet(uid, state.logs);
      const t2 = state.sheetStack[state.sheetStack.length - 1];
      if (t2 && t2.type === 'trend') renderSheet();
      refreshCloudUI();
      toast('已删除 ' + date + ' 的打卡');
    }).catch(function (err) {
      CLOUD.logDeleting = '';
      const e = (err && err.message) ? err : { message: '删除失败，请稍后重试' };
      if (e.kind === 'unauthenticated') { CLOUD.user = null; cloudDropLogs(); toast('登录状态已失效，请重新登录'); refreshCloudUI(); return; }
      const t2 = state.sheetStack[state.sheetStack.length - 1];
      if (t2 && t2.type === 'trend') renderSheet();
      toast(e.message || '删除失败，请稍后重试');
    });
  }

  /* ================= 用户操作：动作路由 ================= */
  function handleAction(action, el) {
    switch (action) {
      case 'nav': {
        const v = el.dataset.view;
        if (v === 'knowledge' && el.dataset.tab) state.kTab = el.dataset.tab;
        nav(v);
        break;
      }
      case 'goto-part': {
        const part = el.dataset.part;
        if (!PARTS[part]) break;
        state.bodyPart = part;
        if (PARTS[part].side) state.bodySide = PARTS[part].side;
        state.search = '';
        state.diffFilter = 0;
        state.bodyDemo = '';
        nav('body');
        break;
      }
      case 'goto-topic': {
        const id = el.dataset.topic;
        state.openTopics[id] = true; saveState();
        state.kTab = 'cards';
        nav('knowledge');
        setTimeout(() => {
          const node = document.getElementById('topic-' + id);
          if (node) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 60);
        break;
      }
      case 'set-side':
        state.bodySide = el.dataset.side === 'back' ? 'back' : 'front';
        renderView();
        break;
      case 'set-part':
        setPart(el.dataset.part);
        break;
      case 'part-demo':
        state.bodyDemo = el.dataset.id || '';
        renderView();
        break;
      case 'demo-angle': {
        /* 多角度讲解：点视角说明 → 上方示范卡切到对应视角并把卡片滚回视野 */
        const v = el.dataset.view;
        const panel = el.closest('.sheet') || document;
        const card = $('.ex-demo-sec .demo-card', panel) || $('.demo-card', panel);
        if (!card || !window.FitAnim) break;
        if (window.FitAnim.setAutoIn) window.FitAnim.setAutoIn(panel, false);   /* 手动选视角 → 锁定为手动，想恢复自动再点「自动视角」 */
        window.FitAnim.setViewIn(panel, v);
        syncAngleNotes(panel);
        const r = card.getBoundingClientRect();
        if (r.top < 56 || r.bottom > window.innerHeight - 20) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        /* 开着「字幕跟读」时，切视角顺手把该视角的讲解读出来 */
        const topItem = state.sheetStack[state.sheetStack.length - 1];
        const curEx = topItem && topItem.type === 'ex' ? exMap[topItem.id] : null;
        if (curEx && voiceRead() && voiceAvailable()) {
          const txt = angleText(curEx, v);
          if (txt) window.FitVoice.say('已切到' + (ANGLE_NAME[v] || '') + '视角。' + txt);
        }
        break;
      }
      case 'diff-filter':
        state.diffFilter = Number(el.dataset.diff) || 0;
        refreshBodyList();
        break;
      case 'plan-filter':
        state.planFilter = el.dataset.filter || 'all';
        renderView();
        break;
      case 'home-level': {
        const lv = ['1', '2', '3'].indexOf(el.dataset.level || '') > -1 ? el.dataset.level : '1';
        state.planFilter = lv;
        nav('plans');
        break;
      }
      case 'open-ex':
        if (exMap[el.dataset.id]) pushSheet({ type: 'ex', id: el.dataset.id });
        break;
      case 'open-plan':
        if (planMap[el.dataset.id]) pushSheet({ type: 'plan', id: el.dataset.id });
        break;
      case 'sheet-back':
        popSheet();
        break;
      case 'close-sheet':
        closeSheet();
        break;
      case 'start-plan':
        if (planMap[el.dataset.id]) { beep(880, 0.06); startPlan(el.dataset.id); }
        break;
      case 'office-cat':
        state.officeCat = el.dataset.val || 'all';
        renderView();
        break;
      case 'office-start':
        if (window.FitOffice && window.FitOffice.byId(el.dataset.id)) { beep(880, 0.06); startOfficeMini(el.dataset.id); }
        break;
      case 'office-game-pick':
        if (window.FitOffice && el.dataset.id) {
          state.officeGame = window.FitOffice.game(el.dataset.id).id;
          saveState();
          beep(880, 0.05);
          renderView();
        }
        break;
      case 'office-game-open':
        openOfficeGame(state.officeGame);
        break;
      case 'light-open':
        openLightGame(el.dataset.id || 'bridge');
        break;
      case 'warm-area': {
        const k = el.dataset.val;
        if (!window.FitWarm || !window.FitWarm.AREAS[k]) break;
        const at = state.warmAreas.indexOf(k);
        if (at > -1) state.warmAreas.splice(at, 1); else state.warmAreas.push(k);
        state.warmAi = null;
        saveState();
        renderView();
        break;
      }
      case 'warm-mins': {
        const m = Number(el.dataset.val);
        if ([3, 5, 8].indexOf(m) < 0) break;
        state.warmMins = m;
        state.warmAi = null;
        saveState();
        renderView();
        break;
      }
      case 'warm-gen': {
        if (!window.FitWarm) break;
        state.warmSeed = (state.warmSeed || 0) + 1;
        state.warmAi = window.FitWarm.ai({ areas: state.warmAreas, mins: state.warmMins, equip: equipKey(), seed: state.warmSeed });
        saveState();
        beep(880, 0.06);
        renderView();
        const node = document.getElementById('warm-ai-res');
        if (node) setTimeout(function () { node.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
        toast('AI 已排好：' + state.warmAi.name + '（约 ' + state.warmAi.totalMins + ' 分钟）');
        break;
      }
      case 'warm-start-ai':
        if (!window.FitWarm) break;
        if (!state.warmAi) {
          state.warmSeed = (state.warmSeed || 0) + 1;
          state.warmAi = window.FitWarm.ai({ areas: state.warmAreas, mins: state.warmMins, equip: equipKey(), seed: state.warmSeed });
          saveState();
        }
        beep(880, 0.06);
        startWarmAi();
        break;
      case 'posture-case':
        if (window.FitPosture && window.FitPosture.byId(el.dataset.val)) {
          state.postureCase = el.dataset.val; saveState(); beep(760, 0.05); renderView();
        }
        break;
      case 'open-posture':
        if (window.FitPosture && window.FitPosture.byId(el.dataset.id)) pushSheet({ type: 'posture', id: el.dataset.id });
        break;
      case 'posture-print':   /* 把按摩手册复制成文字，方便存到备忘录 / 发给家人 */
        if (window.FitPosture && navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(postureManualText()).then(function () { toast('按摩小诀窍已复制，可以贴到备忘录里'); }, function () { toast('复制失败，请长按选择文字复制'); });
        } else toast('当前环境不支持一键复制，可长按选择文字');
        break;
      case 'posture-start':
        if (window.FitPosture && window.FitPosture.byId(el.dataset.id)) { closeSheet(); beep(880, 0.06); startPostureFlow(el.dataset.id); }
        break;
      case 'open-warm':
        if (window.FitWarm && window.FitWarm.byId(el.dataset.id)) pushSheet({ type: 'warm', id: el.dataset.id });
        break;
      case 'studio-warm-open':
        if (window.FitStudio && window.FitStudio.warmById(el.dataset.id)) pushSheet({ type: 'studio-warm', id: el.dataset.id });
        break;
      case 'studio-warm-start':
        if (window.FitStudio && window.FitStudio.warmById(el.dataset.id)) { closeSheet(); beep(880, 0.06); startStudioWarm(el.dataset.id); }
        break;
      case 'studio-band-open':
        if (window.FitStudio && window.FitStudio.bandById(el.dataset.id)) pushSheet({ type: 'studio-band', id: el.dataset.id });
        break;
      case 'studio-band-start':
        if (window.FitStudio && window.FitStudio.bandById(el.dataset.id)) { closeSheet(); beep(880, 0.06); startBandMove(el.dataset.id); }
        break;
      case 'coach-pick':
        if (window.FitStudio && window.FitStudio.coachById(el.dataset.val)) {
          state.coach = el.dataset.val; saveState(); beep(760, 0.05);
          renderView(); window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        break;
      case 'coach-start':
        { beep(880, 0.06); startCoachCourse(el.dataset.val); }
        break;
      case 'open-relax':
        if (window.FitStudio && window.FitStudio.relaxItem(el.dataset.id)) pushSheet({ type: 'relax', id: el.dataset.id });
        break;
      case 'relax-area':
        if (window.FitStudio && window.FitStudio.relaxArea(el.dataset.val)) {
          state.relaxArea = el.dataset.val; saveState(); beep(760, 0.05);
          renderView(); window.scrollTo({ top: 0, behavior: 'auto' });
        }
        break;
      case 'relax-start':
        { beep(880, 0.06); startRelaxArea(el.dataset.val); }
        break;
      case 'relax-item-start':
        { if (state.sheetStack.length) closeSheet(); beep(880, 0.06); startRelaxItem(el.dataset.val); }
        break;
      case 'warm-start':
        if (window.FitWarm && window.FitWarm.byId(el.dataset.id)) { closeSheet(); beep(880, 0.06); startWarmRoutine(el.dataset.id); }
        break;
      case 'figure-style': {
        const fv = el.dataset.val;
        if (fv !== 'guide' && fv !== 'classic') break;
        state.figureStyle = fv; saveState();
        if (window.FitMotion && window.FitMotion.setFigureStyle) window.FitMotion.setFigureStyle(fv);
        const root = document.getElementById('motion-root'); if (root) root.setAttribute('data-figure', fv);
        document.querySelectorAll('.fig-switch button').forEach(function (b) { b.classList.toggle('on', b.dataset.val === fv); });
        if (!MOTION.session) mountMotion();   /* 待机预览是一次性绘制，切角色后立刻重画；训练中由每帧 draw 自动生效、不打断会话 */
        toast(fv === 'guide' ? '角色方案：讲解骨架（动态讲解方案同款）' : '已切到备用方案：Q 版骷髅');
        break;
      }
      case 'motion-filter': {
        const fv = el.dataset.val;
        if (!MOTION_FILTERS.some(function (f) { return f.key === fv; })) break;
        state.motionFilter = fv;
        const root = document.getElementById('motion-root'); if (root) root.setAttribute('data-filter', fv);
        document.querySelectorAll('.motion-filter .mf-chip').forEach(function (b) { b.classList.toggle('on', b.dataset.val === fv); });
        break;
      }
      case 'motion-compact': {
        state.motionCompact = !state.motionCompact;
        const root = document.getElementById('motion-root');
        if (root) root.setAttribute('data-compact', state.motionCompact ? '1' : '0');
        el.classList.toggle('on', !state.motionCompact);
        el.textContent = state.motionCompact ? '展开卡片详情' : '收起卡片详情';
        break;
      }
      case 'motion-note-toggle': {
        const n = document.querySelector('.motion-note');
        if (n) { n.classList.toggle('open'); el.textContent = n.classList.contains('open') ? '收起玩法说明' : '展开玩法说明'; }
        break;
      }
      case 'presenter-go': {
        const id = el.dataset.id;
        if (window.FitPresenter && window.FitPresenter.SCHEMES.some(function (x) { return x.id === id; })) {
          presenterScheme = id;
          if (location.hash === '#presenter/' + id) { nav('presenter'); }
          else location.hash = '#presenter/' + id;
        }
        break;
      }
      case 'motion-mode': {
        const mv = el.dataset.val;
        if (!MOTION_MODES.some(function (m) { return m.key === mv; })) break;
        if (MOTION.session) stopMotion(true);
        state.motionMode = mv; saveState();
        if (state.view === 'motion') { renderView(); window.scrollTo({ top: 0, behavior: 'auto' }); }
        toast('体感方式：' + motionModeMeta(mv).name + ' · ' + motionModeMeta(mv).desc);
        break;
      }
      case 'motion-start':
        startMotion(el.dataset.id || MOTION.game);
        break;
      case 'motion-stop':
        if (MOTION.session) stopMotion();
        else toast('当前没有进行中的体感训练');
        break;
      case 'motion-calib':
        if (MOTION.session && typeof MOTION.session.calibrate === 'function') {
          MOTION.session.calibrate();
          setMotionText('mo-prox-txt', '待校准');
          toast('已重新校准远近：做一次「靠近 → 远离」即可');
        } else {
          toast('先点「开始体感训练」，再校准远近');
        }
        break;
      case 'motion-close': {
        MOTION.result = null;
        const mr = document.getElementById('mo-result'); if (mr) mr.innerHTML = '';
        const c2 = document.getElementById('motion-stage');
        if (c2 && window.FitMotion) window.FitMotion.preview(c2, MOTION.game || (motionGames()[0] && motionGames()[0].id) || 'squat');
        break;
      }
      /* ---------------- 动态指导图：原版动态 / 体感跟练 ---------------- */
      case 'guide-mode': {
        const gm = el.dataset.val === 'motion' ? 'motion' : 'anim';
        if (state.guideMode === gm) break;
        state.guideMode = gm; saveState(); applyGuideModeClass();
        if (gm !== 'motion') stopMirror(true);
        $$('.demo-card-wrap[data-guide-deco]').forEach(function (c) { applyGuideCard(c, gm); });
        toast(gm === 'motion' ? '动态指导图：体感跟练 · 开启摄像头后角色跟着你的动作动' : '动态指导图：原版动态示范');
        break;
      }
      case 'mirror-toggle': {
        const card = el.closest ? el.closest('.demo-card-wrap') : null;
        if (!card) break;
        if (MIRROR.card === card && MIRROR.ctrl) stopMirror(false); else startMirror(card);
        break;
      }
      /* ---------------- 排行榜 ---------------- */
      case 'rank-tab': {
        const rv = el.dataset.val === 'streak' ? 'streak' : 'form';
        if (RANK.tab === rv) break;
        RANK.tab = rv; refreshRankUI();
        break;
      }
      case 'rank-refresh':
        loadRank(true);
        toast('正在刷新排行榜…');
        break;
      case 'rank-name': {
        const inp = document.getElementById('rank-nick');
        const nm = inp ? String(inp.value || '').trim().slice(0, 12) : '';
        state.nickname = nm; saveState(); refreshRankUI(); cloudPushLeaderboard();
        toast(nm ? '昵称已保存：' + nm : '已恢复默认昵称「我」');
        break;
      }
      case 'start-ex':
        if (exMap[el.dataset.id]) { beep(880, 0.06); startExercise(el.dataset.id); }
        break;
      /* ---------------- 套餐选择 & AI 陪练 ---------------- */
      case 'combo-tab':
        state.comboTab = el.dataset.val === 'ai' ? 'ai' : 'pack';
        renderView();
        window.scrollTo({ top: 0, behavior: 'auto' });
        break;
      case 'combo-preset': {
        const pr = COMBO_PRESETS.filter(function (p) { return p.key === el.dataset.val; })[0];
        if (!pr) break;
        state.combo.preset = pr.key;
        state.combo.perDay = pr.perDay;
        state.combo.daysPerWeek = pr.daysPerWeek;
        state.combo.level = pr.level;
        saveState();
        renderView();
        toast('已套用「' + pr.name + '」：' + pr.desc + '，仍可继续微调');
        break;
      }
      case 'combo-set': {
        const key = el.dataset.key, val = el.dataset.val;
        if (['perDay', 'daysPerWeek', 'level', 'minutes'].indexOf(key) > -1) state.combo[key] = Number(val);
        else if (['equip', 'part', 'goal'].indexOf(key) > -1) state.combo[key] = val;
        state.combo.preset = '';
        if (key === 'level') state.comboTab = 'ai';
        saveState();
        renderView();
        break;
      }
      case 'combo-pick': {
        const pid = el.dataset.id;
        if (!planMap[pid] && !/^ai-/.test(String(pid))) break;
        const i = state.combo.picks.indexOf(pid);
        if (i > -1) state.combo.picks.splice(i, 1);
        else state.combo.picks.push(pid);
        saveState();
        renderView();
        break;
      }
      case 'ai-shuffle':
        state.combo.aiSeed = (state.combo.aiSeed + 1) % 999;
        saveState();
        renderView();
        toast('AI 陪练已换一批动作');
        break;
      case 'ai-start': {
        const se = coach() ? coach().makeSession({
          level: state.combo.level, equip: state.combo.equip, part: state.combo.part,
          goal: state.combo.goal, minutes: state.combo.minutes, seed: state.combo.aiSeed, exList: EXERCISES
        }) : null;
        if (se) { beep(880, 0.06); startComboSession({ kind: 'ai', session: se }); }
        break;
      }
      case 'combo-start': {
        const wk = comboWeek(), d = wk[Number(el.dataset.day)];
        const sess = d && d.sessions[Number(el.dataset.slot)];
        if (sess) { beep(880, 0.06); startComboSession(sess); }
        break;
      }
      case 'combo-day-all': {
        const d = comboWeek()[Number(el.dataset.day)];
        if (d) { beep(880, 0.06); startComboDayAll(d); }
        break;
      }
      case 'toggle-topic': {
        const id = el.dataset.id;
        const open = !state.openTopics[id];
        if (open) state.openTopics[id] = true; else delete state.openTopics[id];
        saveState();
        const card = el.closest('.topic');
        if (card) { card.classList.toggle('open', open); el.setAttribute('aria-expanded', open ? 'true' : 'false'); }
        break;
      }
      case 'k-tab':
        state.kTab = el.dataset.tab || 'cards';
        renderView();
        break;
      case 'diet-goal': {
        const dg = el.dataset.goal;
        if (dg !== 'lose' && dg !== 'maintain' && dg !== 'gain') break;
        state.dietGoal = dg;
        state.dietMenu = -1;   /* 换目标回到「今日推荐」 */
        saveState();
        cloudTouchProfile();
        renderView();
        break;
      }
      case 'diet-shuffle': {
        const DM = dietData();
        const list = (DM && DM.menus && DM.menus[dietGoalKey()]) || [];
        if (!list.length) break;
        const cur = dietPickMenu(DM, dietGoalKey());
        state.dietMenu = cur ? (cur.idx + 1) % list.length : 0;
        saveState();
        renderView();
        break;
      }
      case 'diet-cat':
        state.dietCat = el.dataset.cat || 'all';
        saveState();
        renderView();
        break;
      case 'set-user': {
        const key = el.dataset.key, val = el.dataset.val;
        if (key === 'sex' || key === 'goal') { state.user[key] = val; saveState(); cloudTouchProfile(); renderView(); }
        break;
      }
      case 'set-goal':
        state.weeklyGoal = clamp(Number(el.dataset.val) || 3, 1, 7);
        saveState();
        cloudTouchProfile();
        renderView();
        toast('每周目标已设为 ' + state.weeklyGoal + ' 次');
        break;
      case 'quiz-answer': {
        const qi = Number(el.dataset.q), oi = Number(el.dataset.o);
        if (state.quiz.answers[qi] != null) break;
        state.quiz.answers[qi] = oi;
        saveState();
        cloudTouchProfile();
        renderView();
        break;
      }
      case 'quiz-reset':
        state.quiz.answers = {};
        saveState();
        cloudTouchProfile();
        renderView();
        break;
      case 'ask-reset':
        state.modal = { title: '清空所有训练记录？', text: '将删除全部 ' + state.records.length + ' 条训练记录，且无法恢复。体重参数与设置会保留。', confirmText: '确认清空', cancelText: '再想想' };
        renderModal();
        break;
      case 'modal-cancel':
        state.modal = null;
        renderModal();
        break;
      case 'tv-enter': {
        setTvMode(true, { full: true });
        break;
      }
      case 'tv-exit':
        setTvMode(false);
        break;
      case 'tv-fullscreen':
        tvFullscreen();
        break;
      case 'tv-pick-equip': {
        TV.equip = el.dataset.val || 'all';
        TV.focus = 0;
        renderView();
        break;
      }
      case 'tv-focus': {
        TV.focus = Number(el.dataset.val) || 0;
        renderView();
        castFocus();
        break;
      }
      case 'tv-start': {
        const list = tvPlans();
        const cur = list[TV.focus];
        if (cur) startPlan(cur.id);
        break;
      }
      case 'cast-open':
        state.modal = { kind: 'cast' };
        CAST_TAB = 'mirror';
        renderModal();
        break;
      case 'cast-tab':
        CAST_TAB = el.dataset.val === 'web' ? 'web' : el.dataset.val === 'hdmi' ? 'hdmi' : 'mirror';
        renderModal();
        break;
      case 'cast-close':
        state.modal = null;
        renderModal();
        break;
      case 'cast-refresh':
        if (window.FitCast) window.FitCast.refreshCode();
        renderModal();
        toast('投屏码已更新');
        break;
      case 'cast-copy': {
        const cu = window.FitCast ? window.FitCast.tvUrl() : (String(location.href).split('#')[0] + '#tv');
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(cu).then(function () { toast('送屏链接已复制'); }, function () { toast('请手动复制上方链接'); });
        } else toast('请手动复制上方链接');
        break;
      }
      case 'cast-sync':
        castSend('sync');
        toast('已把当前画面同步到电视大屏');
        break;
      case 'cast-code-apply': {
        const inp = $('#cast-code-input');
        const raw = String((inp && inp.value) || '').replace(/\D/g, '').slice(0, 6);
        if (!/^\d{6}$/.test(raw)) { toast('请输入 6 位数字投屏码'); break; }
        if (window.FitCast) window.FitCast.setCode(raw);
        renderModal();
        toast('已切换到投屏码 ' + raw.slice(0, 3) + ' ' + raw.slice(3) + '，正在寻找大屏');
        break;
      }
      case 'cast-reconnect':
        if (window.FitCast) window.FitCast.setRole(state.tv ? 'screen' : 'control');
        renderModal();
        toast('已重新广播心跳，正在重连大屏');
        break;
      case 'net-lite-toggle':
        setNetLite(!NET.lite);
        break;
      case 'clarity-toggle':
        applyClarity(!state.clarity);
        break;
      case 'modal-confirm': {
        state.records = [];
        state.recordsClearedAt = Date.now();
        state.modal = null;
        saveState();
        cloudSetProfileAt(Date.now());
        renderModal();
        renderSidebar();
        renderView();
        toast('训练记录已清空');
        cloudClearRecords();   /* 已登录时同步删除云端记录，其它设备也不会再把旧记录带回来 */
        break;
      }
      case 'player-toggle': {
        const p = state.player;
        if (!p || p.finished) break;
        playerSetPaused(!p.paused);
        break;
      }
      case 'player-skip':
        advancePlayer();
        break;
      case 'player-exit':
        exitPlayer();
        break;
      case 'player-home':
        leavePlayerTo('home');
        break;
      case 'player-records':
        leavePlayerTo('me');
        break;
      case 'player-again':
        againPlayer();
        break;
      case 'toggle-haptics':
        setHaptics(!MOBILE.haptics);
        break;
      case 'toggle-sfx':
        setSfx(!SFX.on);
        break;
      case 'music-toggle':
        setMusic(!MUSIC.on);
        break;
      case 'music-style': {
        const sv = el.dataset.val || '';
        MUSIC.style = (sv && window.FitMusic && window.FitMusic.hasStyle(sv)) ? sv : '';
        try { localStorage.setItem(STORE_KEY + ':musicStyle', MUSIC.style); } catch (err) { /* ignore */ }
        if (MUSIC_PREVIEW.on) { startMusicPreview(MUSIC.style); break; }   /* 正在试听：不经过跟练同步，直接换成新风格接着听 */
        syncMusic();
        renderView();
        toast(MUSIC.style && window.FitMusic ? '训练音乐风格：' + window.FitMusic.styleName(MUSIC.style) : '训练音乐风格：随课程主题自动切换');
        break;
      }
      case 'music-preview': {
        if (MUSIC_PREVIEW.on) { stopMusicPreview(false); toast('已停止试听'); }
        else startMusicPreview(MUSIC.style || '');
        break;
      }
      case 'voice-read':
        setVoiceRead(!voiceRead());
        break;
      case 'voice-test':
        voiceTestToggle();
        break;
      case 'voice-engine': {
        if (!window.FitVoice || !window.FitVoice.setEngine) break;
        const eid = el.dataset.val || 'auto';
        window.FitVoice.setEngine(eid);
        renderView();
        toast('声音来源：' + window.FitVoice.engineLabel());
        window.FitVoice.say(eid === 'system' ? '已切到系统语音。' : eid === 'online' ? '已切到仅在线语音，百度女声为你讲解。' : '已切到自动模式，优先用在线语音讲解。');
        break;
      }
      case 'voice-persona': {
        if (!window.FitVoice) break;
        const id = el.dataset.val || 'warm';
        window.FitVoice.setPersona(id);
        renderView();
        const line = {
          warm: '换成温柔女声。别急，我们一句一句来，先把动作做舒服。',
          calm: '换成沉稳男声。节奏稳住，注意力放在发力的那一拍上。',
          lively: '元气助教上线。跟上节奏，一组一组来，做完记得拉伸。'
        }[id] || '讲解人已切换。';
        window.FitVoice.say(line);
        toast('讲解人：' + window.FitVoice.personaName());
        break;
      }
      case 'voice-rate': {
        if (!window.FitVoice) break;
        window.FitVoice.setRate(Number(el.dataset.val) || 1.0);
        renderView();
        const picked = window.FitVoice.rateLabel();
        window.FitVoice.say(picked === '慢' ? '语速调慢了，听不清的地方可以回看示范。' : picked === '快' ? '语速调快了，跟不上的时候按暂停就行。' : '语速调到适中，听起来最自然。');
        toast('语速：' + picked);
        break;
      }
      case 'lecture-mode': {
        state.lectureMode = el.dataset.val || 'full';
        saveState();
        stopVoiceAll();
        const topL = state.sheetStack[state.sheetStack.length - 1];
        const exL = topL && topL.type === 'ex' ? exMap[topL.id] : null;
        const box = el.closest('.lec-box');
        if (exL && box) {
          const tmpL = document.createElement('div');
          tmpL.innerHTML = lectureHTML(exL, (window.FitAnim && window.FitAnim.currentView) ? (window.FitAnim.currentView(box.closest('.sheet') || document) || 'side') : 'side');
          if (tmpL.firstChild) box.parentNode.replaceChild(tmpL.firstChild, box);
        }
        toast('讲解方式：' + lectureMeta(state.lectureMode).name);
        break;
      }
      case 'theme-pick': {
        const tk = el.dataset.themeKey;
        if (!THEMES.some(function (t) { return t.key === tk; })) break;
        const tt = applyTheme(tk);
        renderView();
        toast('已切换配色：' + tt.name + ' · ' + tt.desc);
        break;
      }
      case 'home-equip-page':
      case 'equip-pick': {
        const k = el.dataset.equip;
        if (!EQUIP.some(function (e) { return e.key === k; })) break;
        state.equip = k;
        /* 器械筛选跟着专区选择走：无器材=全部 / 哑铃=只看哑铃 / 拉力绳=只看拉力绳 */
        state.gearFilter = k === 'dumbbell' ? 'dumbbell' : k === 'band' ? 'band' : 'all';
        saveState();
        castSend('equip', { key: k });
        /* 从「练哪里 → 器械专区」进入该器械的完整页面，顶部有「返回首页」回 4 项主菜单 */
        nav('home', 'train');
        toast(k === 'none' ? '已进入：无器材专区' : '已进入：' + equipMeta(k).name + '专区');
        break;
      }
      case 'home-train':
        nav('home', 'train');
        break;
      case 'home-back':
        nav('home');
        break;
      case 'goto-rank': {
        nav('motion');
        setTimeout(function () {
          const card = document.getElementById('rank-card') || document.getElementById('rank-wrap');
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 450);
        break;
      }
      case 'scroll-to': {
        const node = el.dataset.target ? document.getElementById(el.dataset.target) : null;
        if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
        break;
      }
      case 'speak-guide':
        speakGuide(el);
        break;
      case 'gear-filter': {
        state.gearFilter = el.dataset.gear || 'all';
        saveState();
        refreshBodyList();
        $$('.gear-chip').forEach((c) => c.classList.toggle('active', c.getAttribute('data-gear') === state.gearFilter));
        break;
      }
      case 'speak-detail': {
        const topItem = state.sheetStack[state.sheetStack.length - 1];
        const curEx = topItem && topItem.type === 'ex' ? exMap[topItem.id] : null;
        if (curEx) speakDetail(curEx, el);
        break;
      }
      case 'stop-voice':
        stopVoiceAll();
        break;
      case 'music-vol': {
        const mv = clamp(Number(el.dataset.val) || 0, 0, 2);
        MUSIC.vol = mv;
        MUSIC.level = MUSIC_VOL_PCT[mv];
        try {
          localStorage.setItem(STORE_KEY + ':musicVol', String(mv));
          localStorage.setItem(STORE_KEY + ':musicPct', String(MUSIC.level));
        } catch (err) { /* ignore */ }
        if (window.FitMusic) window.FitMusic.setVolume(musicVolume());
        renderView();
        toast('训练音乐音量：' + MUSIC_VOL_LABEL[mv]);
        break;
      }
      case 'voice-vol': {
        if (!window.FitVoice) break;
        const vi = clamp(Number(el.dataset.val) || 0, 0, VOICE_VOLS.length - 1);
        window.FitVoice.setVolume(VOICE_VOLS[vi]);
        renderView();
        const lbl = VOICE_VOL_LABEL[vi];
        toast('讲解音量：' + lbl);
        if (VOICE_VOLS[vi] > 0) window.FitVoice.say('讲解音量调到' + lbl + '。');
        break;
      }
      case 'player-volume': {
        const pan = document.getElementById('pl-vol');
        if (!pan) break;
        const opening = pan.hasAttribute('hidden');
        if (opening) {
          /* 打开时把滑杆同步成当前音量（可能刚在「我的」里改过） */
          const ms = pan.querySelector('input[data-vol="music"]'), vs = pan.querySelector('input[data-vol="voice"]');
          const mv = Math.round(musicVolume() * 100), vv = Math.round((window.FitVoice && window.FitVoice.volume ? window.FitVoice.volume() : 1) * 100);
          if (ms) ms.value = String(mv);
          if (vs) vs.value = String(vv);
          const ml = pan.querySelector('[data-vol-val="music"]'), vl = pan.querySelector('[data-vol-val="voice"]');
          if (ml) ml.textContent = mv + '%';
          if (vl) vl.textContent = vv + '%';
          pan.removeAttribute('hidden');
          el.classList.add('on'); el.setAttribute('aria-pressed', 'true');
        } else {
          pan.setAttribute('hidden', '');
          el.classList.remove('on'); el.setAttribute('aria-pressed', 'false');
        }
        break;
      }
      case 'check-update':
        checkUpdate(true);
        break;
      case 'local-download':
        downloadLocalUpdate();
        break;
      case 'local-open-online':
        openOnlineSite();
        break;
      case 'dismiss-local-update':
        dismissLocalUpdate();
        break;
      case 'apply-update':
        applyUpdate(false);
        break;
      case 'toggle-update-push':
        toggleUpdatePush();
        break;
      case 'test-update-push':
        testUpdatePush();
        break;
      case 'dismiss-update':
        UPDATE.dismissed = UPDATE.remote || UPDATE.current;
        renderUpdateBar();
        toast('已稍后提醒 · 下次切到后台或重新打开时会自动更新');
        break;
      case 'install-app':
        runInstallPrompt();
        break;
      case 'open-install-guide':
        pushSheet({ type: 'install' });
        break;
      case 'dismiss-install-tip': {
        state.installTipDismissed = true;
        saveState();
        const tip = el.closest('.install-tip');
        if (tip && tip.parentNode) tip.parentNode.removeChild(tip);
        break;
      }
      /* ---------------- 首页：游客模式 / 用户登录（账号与同步仍在云服务模块） ---------------- */
      case 'home-guest':
        state.guestMode = true;
        saveState();
        renderView();
        toast('已进入游客模式：全部功能直接用，数据只保存在本机');
        break;
      case 'home-mode-reset':
        state.guestMode = false;
        saveState();
        renderView();
        break;
      /* ---------------- 云服务：登录 / 同步 / AI 饮食建议 ---------------- */
      case 'cloud-open-login':
        if (!CLOUD.on) { toast('当前是本地离线版，请从线上地址打开后再登录'); break; }
        cloudResetLogin();
        pushSheet({ type: 'login' });
        break;
      case 'cloud-login-channel': {
        const ch = el.dataset.ch === 'phone' ? 'phone' : (el.dataset.ch === 'qq' ? 'qq' : 'email');
        const L = CLOUD.login;
        if (L.channel === ch) break;
        stopLoginCooldown();
        L.channel = ch; L.code = ''; L.sent = false; L.sentTarget = '';
        L.verificationId = ''; L.isExistingUser = false; L.err = ''; L.notice = '';
        L.sending = false; L.verifying = false; L.wxBusy = false;
        renderSheet();
        break;
      }
      case 'cloud-send-code':
        cloudSendCode();
        break;
      case 'cloud-verify':
        cloudVerify();
        break;
      case 'cloud-wechat-login':
        cloudWechatLogin();
        break;
      case 'access-open-apply':
        if (!CLOUD.on) { toast('当前是本地离线版，申请开通需从线上地址打开'); break; }
        applyReset();
        pushSheet({ type: 'apply' });
        break;
      case 'access-open-admin':
        adminReset();
        pushSheet({ type: 'admin' });
        adminLoad();
        break;
      case 'apply-channel': {
        const ch = ['phone', 'email', 'qq', 'wechat'].indexOf(el.dataset.ch) > -1 ? el.dataset.ch : 'phone';
        CLOUD.apply.channel = ch; CLOUD.apply.err = ''; CLOUD.apply.notice = '';
        renderSheet();
        break;
      }
      case 'apply-submit':
        applySubmit();
        break;
      case 'admin-claim':
        adminClaim();
        break;
      case 'admin-review':
        adminReview(el.dataset.id, el.dataset.status);
        break;
      case 'admin-mode':
        adminSetMode(el.dataset.on === '1');
        break;
      case 'admin-refresh':
        adminLoad();
        break;
      case 'access-refresh': {
        if (!CLOUD.user) break;
        CLOUD.access.checked = false;
        CLOUD.access.loading = true;
        refreshCloudUI();
        cloudCheckAccess().then(function () {
          if (!accessBlocked() && CLOUD.user) { toast('审核已通过，正在同步云端数据…'); cloudSync(false); }
          else if (accessBlocked()) toast(accessStateText());
        });
        break;
      }
      case 'cloud-logout':
        cloudLogout();
        break;
      case 'cloud-sync':
        cloudSync(true);
        break;
      case 'cloud-ai-ask':
        cloudAiAsk();
        break;
      case 'cloud-ai-stop':
        cloudAiStop();
        break;
      /* ---------------- 身体打卡（仅登录账号可用；游客只看到登录引导） ---------------- */
      case 'blog-open':
        if (!logLoggedIn()) { toast(CLOUD.on ? '登录账号后即可使用身体打卡' : '当前是本地离线版，登录账号后可用身体打卡'); if (CLOUD.on) cloudOpenLogin(); break; }
        cloudOpenLog();
        break;
      case 'blog-trend':
        if (!logLoggedIn()) { toast(CLOUD.on ? '登录账号后即可查看身体变化' : '当前是本地离线版，登录账号后可用身体打卡'); if (CLOUD.on) cloudOpenLogin(); break; }
        pushSheet({ type: 'trend' });
        cloudRefreshLogs();
        break;
      case 'blog-energy': {
        const v = Number(el.dataset.v) || 0;
        CLOUD.log.energy = CLOUD.log.energy === v ? 0 : v;
        CLOUD.log.err = '';
        renderSheet();
        break;
      }
      case 'blog-save':
        cloudSaveLog();
        break;
      case 'blog-del':
        cloudDeleteLog(el.dataset.date || '');
        break;
      default:
        break;
    }
  }

  /* ================= 全局事件 ================= */
  /* 自动视角切换（anim.js 定时切换后派发 fitfree:demo-view）：只同步「多角度讲解」选中态与讲解词，不打断朗读 */
  document.addEventListener('fitfree:demo-view', function (e) {
    if (!e.detail || !e.detail.auto) return;
    const panel = (e.target && e.target.closest && e.target.closest('.sheet')) || document;
    syncAngleNotes(panel);
  });
  /* 点按可爱音效：捕获阶段监听 pointerdown，点到可交互控件就「啵」一声（不拦事件、不值当的不响） */
  document.addEventListener('pointerdown', function (e) {
    const k = sfxKind(e.target);
    if (k) sfxPlay(k);
  }, true);
  document.addEventListener('click', function (e) {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const region = t.closest('.region');
    if (region && region.dataset.part) {
      const part = region.dataset.part;
      if (state.bodyPart !== part) setPart(part);
      return;
    }
    /* 示范卡自带的语音按钮：统一切换全局「字幕跟读」开关 */
    if (t.closest('[data-demo-act="voice"]')) {
      setVoiceRead(!voiceRead());
      return;
    }
    /* 自动视角切换（anim.js 内部定时切换后派发）：只同步选中态与讲解词，不打断正在进行的朗读 */
    if (t.closest && t.closest('.demo-stage')) {
      const autoPanel = t.closest('.sheet') || document;
      setTimeout(function () { syncAngleNotes(autoPanel); }, 0);
    }
    /* 示范卡自带的视角按钮（anim.js 内部处理切换）：同步「多角度讲解」列表选中态，并在跟读开启时朗读视角讲解 */
    if (t.closest('[data-demo-act="view"]')) {
      const vbtn = t.closest('[data-demo-act="view"]');
      const demoPanel = t.closest('.sheet');
      if (demoPanel) syncAngleNotes(demoPanel);
      const topItem = state.sheetStack[state.sheetStack.length - 1];
      const curEx = topItem && topItem.type === 'ex' ? exMap[topItem.id] : null;
      if (curEx && voiceRead() && voiceAvailable()) {
        const v = vbtn.getAttribute('data-view');
        const txt = angleText(curEx, v);
        if (txt) window.FitVoice.say('已切到' + (ANGLE_NAME[v] || '') + '视角。' + txt);
      }
      return;
    }
    const el = t.closest('[data-action]');
    if (!el) return;
    if (el.disabled) return;
    handleAction(el.dataset.action, el);
  });

  /* 音量滑杆（播放器浮层里的伴奏 / 讲解）：拖动即时生效 */
  document.addEventListener('input', function (e) {
    const t = e.target;
    if (!(t instanceof Element) || !t.matches || !t.matches('input[data-vol]')) return;
    const kind = t.getAttribute('data-vol');
    const val = clamp(Number(t.value) || 0, 0, 100);
    if (kind === 'music') {
      setMusicLevel(val);
      const lab = t.parentNode ? t.parentNode.querySelector('[data-vol-val="music"]') : null;
      if (lab) lab.textContent = val + '%';
    } else if (kind === 'voice') {
      if (window.FitVoice) window.FitVoice.setVolume(val / 100);
      const lab = t.parentNode ? t.parentNode.querySelector('[data-vol-val="voice"]') : null;
      if (lab) lab.textContent = val + '%';
    }
  });
  document.addEventListener('pointermove', function (e) {
    const tip = $('#bm-hover');
    if (!tip) return;
    const stage = $('#bm-stage');
    const region = e.target instanceof Element ? e.target.closest('.region') : null;
    if (region && stage) {
      const rect = stage.getBoundingClientRect();
      tip.textContent = region.dataset.label || '';
      tip.style.left = (e.clientX - rect.left) + 'px';
      tip.style.top = (e.clientY - rect.top) + 'px';
      tip.classList.add('show');
    } else {
      tip.classList.remove('show');
    }
  });

  document.addEventListener('input', function (e) {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t.id === 'ex-search') {
      state.search = t.value || '';
      const list = $('#ex-list');
      if (list) list.innerHTML = exerciseListHTML();
      return;
    }
    if (t.id === 'calc-age' || t.id === 'calc-height' || t.id === 'calc-weight') {
      const key = t.id === 'calc-age' ? 'age' : t.id === 'calc-height' ? 'height' : 'weight';
      state.user[key] = t.value;
      saveState();
      cloudTouchProfile();
      updateCalc();
      return;
    }
    /* 登录面板：只更新内存里的输入值与错误提示，不整块重绘，避免输入框失焦 */
    if (t.id === 'cloud-target') {
      const L = CLOUD.login;
      if (L.channel === 'phone') L.phone = t.value; else if (L.channel === 'qq') L.qq = t.value; else L.email = t.value;
      if (L.err || L.notice) { L.err = ''; L.notice = ''; syncLoginUI(); }
      return;
    }
    if (t.id === 'cloud-code') {
      const L = CLOUD.login;
      L.code = t.value;
      if (L.err) { L.err = ''; syncLoginUI(); }
    }
    /* 账号申请 / 管理后台表单：只更新草稿，不整块重绘 */
    if (t.id === 'apply-name') { CLOUD.apply.name = t.value; return; }
    if (t.id === 'apply-contact') { CLOUD.apply.contact = t.value; return; }
    if (t.id === 'apply-note') { CLOUD.apply.note = t.value; return; }
    if (t.id === 'admin-code') { CLOUD.admin.code = t.value; return; }
    /* 身体打卡表单：只更新草稿并清错误，不整块重绘，避免输入框失焦 */
    if (t.id === 'blog-weight' || t.id === 'blog-bodyfat' || t.id === 'blog-waist' || t.id === 'blog-hip' || t.id === 'blog-note') {
      const key = t.id === 'blog-weight' ? 'weight' : t.id === 'blog-bodyfat' ? 'bodyFat' : t.id === 'blog-waist' ? 'waist' : t.id === 'blog-hip' ? 'hip' : 'note';
      CLOUD.log[key] = t.value;
      if (CLOUD.log.err) { CLOUD.log.err = ''; syncLogUI(); }
      return;
    }
  });

  document.addEventListener('change', function (e) {
    const t = e.target;
    if (t instanceof Element && t.id === 'calc-activity') {
      state.user.activity = parseFloat(t.value) || 1.375;
      saveState();
      cloudTouchProfile();
      updateCalc();
    }
    if (t instanceof Element && t.id === 'blog-date') {
      /* 切换打卡日期：用该日已有记录（或最近体重）回填表单 */
      if (!CLOUD.logSaving) { logFillDraft(t.value || logToday()); renderSheet(); }
    }
  });

  document.addEventListener('keydown', function (e) {
    /* 媒体键：任何时候都能控制（电脑键盘 / 蓝牙耳机） */
    const mk = e.key || '';
    if (mk === 'MediaPlayPause' || mk === 'MediaPlay') { if (state.player && !state.player.finished) { e.preventDefault(); if (mk === 'MediaPlay') playerSetPaused(false); else playerSetPaused(!state.player.paused); } return; }
    if (mk === 'MediaTrackNext') { e.preventDefault(); cycleMusicStyle(1); return; }
    if (mk === 'MediaTrackPrevious') { e.preventDefault(); cycleMusicStyle(-1); return; }
    if (mk === 'MediaStop') { e.preventDefault(); playerSetPaused(true); return; }
    if (e.key === 'Escape') {
      if (state.modal) { state.modal = null; renderModal(); return; }
      if (state.tv) { if (state.player) exitPlayer(); else setTvMode(false); return; }
      if (state.sheetStack.length) { popSheet(); return; }
      if (state.view === 'motion' && MOTION.session) { stopMotion(); return; }
      if (state.player && state.player.finished) { exitPlayer(); }
      return;
    }
    /* 电视遥控器 / 大屏键盘：方向键选课程与分类，确认键开始 / 暂停，返回键退出，F 全屏 */
    const tvTarget = e.target;
    if (state.tv && !state.modal && !(tvTarget && tvTarget.closest && tvTarget.closest('input, textarea, select, [contenteditable="true"]'))) {
      const k = e.key || '';
      if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        if (state.player && !state.player.finished) {
          if (k === 'ArrowRight' || k === 'ArrowDown') advancePlayer();
          else playerJumpStep(-1);
        } else if (!state.player) {
          if (k === 'ArrowUp' || k === 'ArrowDown') {
            const eqs = ['all', 'none', 'dumbbell', 'band'];
            const i = eqs.indexOf(TV.equip);
            TV.equip = eqs[(i + (k === 'ArrowDown' ? 1 : eqs.length - 1)) % eqs.length];
            TV.focus = 0;
            renderView();
          } else {
            const n = tvPlans().length;
            if (n) { TV.focus = (TV.focus + (k === 'ArrowRight' ? 1 : n - 1)) % n; renderView(); castFocus(); }
          }
        }
        return;
      }
      if (k === 'Enter' || k === 'NumpadEnter' || k === 'OK' || k === 'Accept') {
        e.preventDefault();
        if (state.player && !state.player.finished) playerSetPaused(!state.player.paused);
        else if (!state.player) { const cur = tvPlans()[TV.focus]; if (cur) startPlan(cur.id); }
        return;
      }
      if (k === 'Backspace' || k === 'GoBack') {
        e.preventDefault();
        if (state.player) exitPlayer(); else setTvMode(false);
        return;
      }
      if (k === 'f' || k === 'F') { e.preventDefault(); tvFullscreen(); return; }
      if (k === 'c' || k === 'C') { e.preventDefault(); state.modal = { kind: 'cast' }; renderModal(); return; }
    }
    /* 跟练中的键盘快捷键（不在输入框里时生效；全屏播放器盖在详情页之上，所以不看 sheetStack） */
    const p = state.player;
    if (!p || p.finished || state.modal) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.code === 'Space' && !(t && t.closest && t.closest('button'))) { e.preventDefault(); playerSetPaused(!p.paused); return; }
    if (e.key === 'm' || e.key === 'M') { e.preventDefault(); setMusic(!MUSIC.on); return; }
    if (e.key === '[') { e.preventDefault(); cycleMusicStyle(-1); return; }
    if (e.key === ']') { e.preventDefault(); cycleMusicStyle(1); return; }
  });

  /* ================= 深链：#body/back、#ex/pushup-standard、#plan/core、#knowledge/calc、#play/hiit ================= */
  let pendingPlay = null;
  function applyHash() {
    const h = decodeURIComponent((location.hash || '').replace(/^#\/?/, ''));
    if (!h) return false;
    const seg = h.split('/');
    const v = seg[0], arg = seg[1];
    let ok = false;
    if (v === 'tv') {
      state.tv = true;
      state.view = 'tv';
      state.sheetStack = [];
      if (arg === 'plan' && seg[2] && planMap[seg[2]]) pendingPlay = { kind: 'plan', id: seg[2] };
      else if (arg === 'ex' && seg[2] && exMap[seg[2]]) pendingPlay = { kind: 'ex', id: seg[2] };
      ok = true;
    }
    else if (v === 'cast') { state.modal = { kind: 'cast' }; return true; }
    else if (v === 'presenter') { state.view = 'presenter'; state.homeSub = ''; state.sheetStack = [];
      if (arg && window.FitPresenter && window.FitPresenter.SCHEMES.some(function (x) { return x.id === arg; })) presenterScheme = arg;
      ok = true; }
    else if (v === 'home' || v === 'plans' || v === 'me' || v === 'combo' || v === 'motion') { state.view = v; state.homeSub = ''; state.sheetStack = []; if (v === 'combo') state.comboTab = arg === 'ai' ? 'ai' : 'pack'; ok = true; }
    else if (v === 'office') {
      state.view = 'office'; state.homeSub = ''; state.sheetStack = [];
      if (arg === 'game') {
        const gid = seg[2] && window.FitOffice ? window.FitOffice.game(seg[2]) : null;
        if (seg[2] && window.FitOffice && window.FitOffice.GAMES.some(function (g) { return g.id === seg[2]; })) state.officeGame = seg[2];
        pendingPlay = { kind: 'office-game', id: state.officeGame };
      }
      ok = true;
    }
    else if (v === 'warm') { state.view = 'warm'; state.sheetStack = []; if (arg && window.FitWarm && window.FitWarm.byId(arg)) state.sheetStack = [{ type: 'warm', id: arg }]; ok = true; }
    else if (v === 'posture') { state.view = 'posture'; state.homeSub = ''; state.sheetStack = []; if (arg && window.FitPosture && window.FitPosture.byId(arg)) { state.postureCase = arg; state.sheetStack = [{ type: 'posture', id: arg }]; } ok = true; }
    else if (v === 'coach') { state.view = 'coach'; state.homeSub = ''; state.sheetStack = []; if (arg && window.FitStudio && window.FitStudio.coachById(arg)) state.coach = arg; ok = true; }
    else if (v === 'relax') { state.view = 'relax'; state.homeSub = ''; state.sheetStack = []; if (arg && window.FitStudio && window.FitStudio.relaxArea(arg)) state.relaxArea = arg; ok = true; }
    else if (v === 'light') {
      state.view = 'motion'; state.homeSub = ''; state.sheetStack = [];
      const lid = arg && window.FitLight && window.FitLight.GAMES.some(function (g) { return g.id === arg; }) ? arg : 'bridge';
      pendingPlay = { kind: 'light', id: lid };
      ok = true;
    }
    else if (v === 'knowledge') { state.view = 'knowledge'; state.sheetStack = []; if (['diet', 'cards', 'calc', 'quiz'].indexOf(arg) > -1) state.kTab = arg; ok = true; }
    else if (v === 'body') {
      state.view = 'body'; state.sheetStack = [];
      if (arg && PARTS[arg]) { if (arg !== state.bodyPart) state.bodyDemo = ''; state.bodyPart = arg; state.bodySide = PARTS[arg].side || state.bodySide; }
      ok = true;
    }
    else if (v === 'ex' && exMap[arg]) { state.view = 'body'; state.sheetStack = [{ type: 'ex', id: arg }]; ok = true; }
    else if (v === 'plan' && planMap[arg]) { state.view = 'plans'; state.sheetStack = [{ type: 'plan', id: arg }]; ok = true; }
    /* 播放路由：直接交给 runPendingPlay → startSession 替换旧 session，这里不能清播放器 */
    else if (v === 'play' && planMap[arg]) { state.view = 'plans'; state.sheetStack = []; pendingPlay = { kind: 'plan', id: arg }; return true; }
    if (!ok) return false;
    dropPlayer();
    return true;
  }
  function runPendingPlay() {
    if (!pendingPlay) return;
    const m = pendingPlay;
    pendingPlay = null;
    if (m.kind === 'plan') startPlan(m.id);
    else if (m.kind === 'ex') startExercise(m.id);
    else if (m.kind === 'office-game') openOfficeGame(m.id);
    else if (m.kind === 'light') openLightGame(m.id);
  }
  window.addEventListener('hashchange', function () {
    if (applyHash()) { renderAll(); runPendingPlay(); window.scrollTo(0, 0); }
  });
  /* 体感舞台尺寸变化（旋转屏幕 / 窗口缩放）时重画待机预览 */
  window.addEventListener('resize', function () {
    if (state.view === 'motion' && !MOTION.session) mountMotion();
  });

  /* ================= 启动 ================= */
  loadState();
  applyTheme(readSavedTheme());   /* 首屏已由 index.html 内联脚本套用，这里补一次并同步浏览器地址栏颜色 */
  if (state.clarity) document.documentElement.setAttribute('data-clarity', '1');
  if (state.tv) document.documentElement.setAttribute('data-tv', '1');
  cleanBustParam();
  initPWA();
  applyHash();
  if (state.tv) document.documentElement.setAttribute('data-tv', '1');
  renderAll();
  if (state.tv) tvLockLandscape(true);
  edgeBackInit();   /* 全屏手势：边缘内滑返回上一页（无按钮、静默，全部页面通用） */
  initMediaSession();   /* 手机锁屏 / 通知栏 / 电脑媒体键控制伴奏 */
  initCloud();   /* 云服务：处理登录回调、恢复会话、已登录则自动合并同步 */
  initCast();    /* 电视投影：投屏码配对与跨窗口遥控 */
  initNet();     /* 网络状态感知与省流模式 */
  runPendingPlay();
})();
