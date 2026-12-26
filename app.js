/* ============================================================
   Ownly app.js —— 自動生成檔案，唔准手改！
   源碼喺 src/ 入面按模組拆開（清單見 src/modules.txt）。
   改完模組要跑：python3 tools/build.py
   模組：00-boot-sound.js, 01-core-state.js, 02-utils-relationships.js, 03-personality.js, 04-pixel-editor.js, 05-height.js, 06-creator.js, 07-guide-roster.js, 07b-parallel-worlds.js, 08-shop.js, 08b-buildings.js, 08c-saves-start.js, 09-scene-render.js, 10-resident-behaviour.js, 11-main-loop.js
   源碼 sha256（前16位）：e017e3ea52475e45
   ============================================================ */
(() => {
  const STORAGE_KEY = 'pixel_island_life_save_v1';
  // 音效（assets/sound 本地檔案）
  let soundMuted = localStorage.getItem('ownly_sound_muted') === '1';
  let bgmVolume = Number(localStorage.getItem('ownly_bgm_volume') ?? 60);
  let sfxVolume = Number(localStorage.getItem('ownly_sfx_volume') ?? 70);
  const sfxCache = {};
  function playSfx(name, volume = 0.5) {
    if (soundMuted) return;
    try {
      const a = new Audio('assets/sound/' + name + '.ogg');
      a.volume = Math.min(1, volume * 1.4 * (sfxVolume / 70));
      a.play().catch(() => {});
    } catch (_) {}
  }
  // BGM：Relaxing Happy Gaming Music (JoelFazhari, Pixabay)，loop 播放
  const bgmAudio = new Audio('assets/sound/bgm.mp3');
  bgmAudio.loop = true;
  bgmAudio.preload = 'auto';
  window.__bgmAudio = bgmAudio;
  const startBgm = () => {
    bgmAudio.volume = soundMuted ? 0 : bgmVolume / 100 * 0.5;
    bgmAudio.play().catch(() => {});
  };
  document.addEventListener('pointerdown', startBgm, { once: true });
  document.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn || btn.id === 'btnSoundToggle') return;
    if (btn.id === 'btnShowMenu') { playSfx(document.body.classList.contains('menu-hidden') ? 'menu-close' : 'menu-open', 0.45); return; }
    if (btn.classList.contains('primary') && btn.id !== 'btnOpenCreator') { playSfx('confirm', 0.45); return; }
    if (/關閉|取消|返回/.test(btn.textContent)) { playSfx('tap', 0.4); return; }
    playSfx('click', 0.35);
  });
  const stripTitles = rootEl => rootEl.querySelectorAll && rootEl.querySelectorAll('[title]').forEach(el => {
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.getAttribute('title'));
    el.removeAttribute('title');
  });
  stripTitles(document);
  document.querySelectorAll('button').forEach(btn => {
    if (!btn.getAttribute('aria-label') && btn.textContent.trim().length <= 2) btn.setAttribute('aria-label', btn.textContent.trim());
  });
  new MutationObserver(mutations => mutations.forEach(m => m.addedNodes.forEach(node => {
    if (node.nodeType === 1) { if (node.hasAttribute && node.hasAttribute('title')) node.removeAttribute('title'); stripTitles(node); }
  }))).observe(document.body, { childList: true, subtree: true });

  /* =========================================================
     1. 核心狀態與資料結構
  ========================================================= */
  const residents = [];
  const droppedItems = [];
  const buildings = [];
  const roads = [];
  const landEdits = [];
  const bridges = [];
  const terrainUndoStack = []; // 只記今次地形編輯，撳完成即清空
  let customBlueprints = [];
  let interiorTemplates = [];
  const logs = [];
  let groups = []; // 平行島分組；全民島 'all' 永遠包含所有居民，不存入 groups
  let currentWorldId = 'all';
  let coins = 500;
  let inventory = {};
  let lastCoinTopUpDate = '';
  let hasPlayerSelf = false;
  let perfMode = null; // 'high' | 'low'，null = 未揀（第一次入 game 喺歡迎版面揀）
  const PERF_RESIDENT_CAPS = { low: 24, standard: 40, high: 60 };
  function residentCap() { return PERF_RESIDENT_CAPS[perfMode] || PERF_RESIDENT_CAPS.standard; }
  function residentCapMessage() {
    const mode = perfMode || recommendedPerfMode();
    return mode === 'high'
      ? `已達到居民人數上限（${residentCap()} 位），這已是最高配置。`
      : `已達到${perfModeLabel(mode)}的居民上限（${residents.length} 位）。如裝置效能夠，可在存檔管理改為較高配置。`;
  }
  function recommendedPerfMode() {
    const cores = navigator.hardwareConcurrency || 8;
    const mem = navigator.deviceMemory || 8;
    return (cores <= 4 || mem <= 4) ? 'low' : (cores >= 12 ? 'high' : 'standard');
  }
  function perfModeLabel(mode) {
    const names = { low: '低配置', standard: '標準配置', high: '高配置' };
    const key = PERF_RESIDENT_CAPS[mode] ? mode : 'standard';
    return `${names[key]}（最多 ${PERF_RESIDENT_CAPS[key]} 位居民）`;
  }
  let creatingSelfMode = false;
  let editingResidentId = null;
  let editorPersonalityDirty = false;
  let editingGroupId = null;
  let followedResidentId = null;
  const gameAlertQueue = [];
  function gameAlert(message) {
    gameAlertQueue.push(String(message));
    if (gameAlertQueue.length > 1) return;
    const showNext = () => {
      const msg = gameAlertQueue[0];
      if (msg === undefined) return;
      let overlay = document.getElementById('gameAlertOverlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'gameAlertOverlay';
        overlay.innerHTML = '<div class="game-alert-card" role="alertdialog" aria-live="polite"><p id="gameAlertText"></p><button type="button" class="pixel-btn primary" id="gameAlertOk">知道了</button></div>';
        document.body.appendChild(overlay);
        overlay.querySelector('#gameAlertOk').addEventListener('click', () => {
          gameAlertQueue.shift();
          overlay.classList.remove('visible');
          showNext();
        });
      }
      overlay.querySelector('#gameAlertText').textContent = msg;
      overlay.classList.add('visible');
    };
    showNext();
  }
  function sparkleBurst(el) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    for (let i = 0; i < 10; i++) {
      const p = document.createElement('span');
      p.className = 'sparkle-particle';
      p.textContent = i % 2 ? '★' : '♥';
      p.style.left = (r.left + r.width / 2) + 'px';
      p.style.top = (r.top + r.height / 2) + 'px';
      p.style.setProperty('--dx', (Math.random() * 90 - 45) + 'px');
      p.style.setProperty('--dy', (Math.random() * -70 - 10) + 'px');
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 750);
    }
  }
  document.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (btn && /匯出|匯入|儲存|保存/.test(btn.textContent)) sparkleBurst(btn);
  });
  let selectedResidentId = null;
  let petModeResidentId = null;
  let residentTouchDrag = null;
  const heartParticles = [];
  let buildingEditMode = false;
  let islandLevel = 0;
  let uiHidden = false;
  function showHint(text){ let h=document.getElementById('hideUiHint'); if(!h){h=document.createElement('div');h.id='hideUiHint';document.body.appendChild(h);} h.textContent=text; h.classList.add('show'); clearTimeout(h._t); h._t=setTimeout(()=>h.classList.remove('show'),1400); }
  let logStyle = 'book';
  let logPage = 0;
  let logToastTimer = null;
  let suppressLogToasts = false;
  let selectedBuildingUids = [];
  let placingGiftId = null;
  let placingBuilding = null;
  let placingBuildingGroup = null;
  let buildingBoxSelectMode = false;
  let buildingBoxSelect = null;
  let selectedLandUids = [];
  let landDrag = null;
  let landBoxSelect = null;
  let placementPointerWorld = null;
  let gameMinutes = 8 * 60;
  let timeMode = 'device';
  let fixedTimeMinutes = 10 * 60 + 30;

  const camera = {
    x: 0,
    y: 0,
    zoom: 2.2,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    camStartX: 0,
    camStartY: 0
  };

  // 長按拖曳居民配對狀態
  let longPressTimer = null;
  let longPressStartPos = null;
  let draggedResidentId = null;

  // 拖曳道具投放狀態
  let draggingGift = null;

  // 像素畫布狀態（含 Undo / Redo）
  let gridW = 16;
  let gridH = 16;
  let pixelGrid = createEmptyGrid(gridW, gridH);
  let pixelLayers = [{ name: '圖層 1', visible: true, grid: pixelGrid }];
  let activeLayerIndex = 0;
  let undoStack = [];
  let redoStack = [];
  let currentTool = 'pen';
  let lastMoveCell = null;
  let currentColor = '#ff595e';
  let mirrorMode = false;
  let selectedPronoun = 'she';
  let selectedAttractions = new Set(['women']);
  let selectedFavoriteFoods = new Set();
  let selectedDislikedFoods = new Set();
  let selectedMoveStyle = 'normal';
  const MOVE_STYLES = [{id:'normal',name:'🚶 正常行走'},{id:'hop',name:'🐰 跳住行'},{id:'float',name:'🪽 飛住行'}];
  function normalizeMoveStyle(v){return MOVE_STYLES.some(m=>m.id===v)?v:'normal';}
  let selectedGroupIds = new Set();

  let editorZoom = 1;
  let editorPanX = 0;
  let editorPanY = 0;
  let isDrawingStroke = false;
  let activePointers = new Map();
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let pinchStartMid = { x: 0, y: 0 };
  let pinchStartPan = { x: 0, y: 0 };

  const PALETTE = [
    '#2b2122', '#ffffff', '#ff595e', '#ff924c', '#ffca3a',
    '#8ac926', '#1982c4', '#6a4c93', '#ff8fab', '#f4a261',
    '#e9c46a', '#2a9d8f', '#8d5524', '#c68642', '#f1c27d', '#ffdbac'
  ];

  const GIFTS = [
    { id: 'chips', icon: '🥔', name: '薯片', type: 'food', price: 25, mood: 16, hunger: 18, desc: '香脆可口，一打開便停不下來' },
    { id: 'melonpan', icon: '🍍', name: '菠蘿麵包', type: 'food', price: 30, mood: 15, hunger: 30, desc: '香甜酥脆的剛出爐麵包' },
    { id: 'boba', icon: '🧋', name: '珍珠奶茶', type: 'food', mood: 20, hunger: 20, price: 40, desc: '冰涼消暑的黑糖珍珠奶茶' },
    { id: 'onigiri', icon: '🍙', name: '海苔飯糰', type: 'food', mood: 10, hunger: 35, price: 35, desc: '飽足感十足的手作三角飯糰' },
    { id: 'guitar', name: '木吉他', type: 'toy', price: 120, mood: 25, hunger: 0, desc: '能彈奏出悠揚旋律的樂器' },
    { id: 'ball', name: '彩色沙灘球', type: 'toy', price: 80, mood: 22, hunger: 0, desc: '適合在草地與沙灘拍打玩耍' },
    { id: 'book', name: '精裝故事書', type: 'toy', price: 60, mood: 18, hunger: 0, desc: '寫滿奇幻冒險故事的書本' }
  ];
  const FOOD_ITEMS = GIFTS.filter(g => g.type === 'food');
  const BUILDING_PRESETS = [
    { id: 'cottage', name: '溫馨小屋', desc: '紅瓦屋頂、暖黃窗光，最基本的住所。', w: 76, h: 68 },
    { id: 'cafe', name: '海邊咖啡店', desc: '條紋遮陽棚同招牌，適合居民聚腳。', w: 88, h: 66 },
    { id: 'lighthouse', name: '燈塔', desc: '夜晚會掃出光束，守住小島海岸。', w: 52, h: 104 },
    { id: 'windmill', name: '風車', desc: '葉片會慢慢轉，帶住田園氣息。', w: 74, h: 96 },
    { id: 'greenhouse', name: '玻璃溫室', desc: '透光玻璃裡面種滿植物。', w: 86, h: 62 },
    { id: 'shrine', name: '小神社', desc: '鳥居同石燈籠，安靜又有儀式感。', w: 84, h: 72 },
    { id: 'compatibility', name: '心心相印館', desc: '查看居民合拍程度與成為戀人的機會。', w: 92, h: 76 },
    { id: 'photo_studio', name: '像素照相館', desc: '選居民與背景，一起拍合照並下載。', w: 92, h: 76 }
  ];
  const DECOR_PRESETS = [
    { id: 'decor_tree', name: '圓樹', desc: '島上常見的圓形樹冠。', w: 44, h: 58 },
    { id: 'decor_pine', name: '松樹', desc: '高高尖尖的松樹。', w: 40, h: 64 },
    { id: 'decor_palm', name: '棕櫚樹', desc: '適合放在沙灘旁邊。', w: 52, h: 62 },
    { id: 'decor_bush', name: '灌木', desc: '圓圓的綠色灌木。', w: 42, h: 30 },
    { id: 'decor_rock', name: '石頭', desc: '自然的灰色岩石。', w: 42, h: 28 },
    { id: 'decor_flowers', name: '花叢', desc: '彩色小花聚在一起。', w: 48, h: 28 }
  ];
  function buildingPresetById(id) {
    return BUILDING_PRESETS.find(b => b.id === id) || DECOR_PRESETS.find(b => b.id === id) || null;
  }
  function isDecorBuilding(building) {
    return !!(building && (building.isDecor || (building.presetId && building.presetId.startsWith('decor_'))));
  }
  function isPlayerFacilityBuilding(building) {
    return building?.presetId === 'compatibility' || building?.presetId === 'photo_studio';
  }
  function canResidentEnterBuilding(building) {
    return !!building && !isDecorBuilding(building) && !isPlayerFacilityBuilding(building);
  }
  function buildingFootprint(building) {
    if (building.kind === 'custom') {
      return { w: Math.max(36, (building.gridW || 24) * 3), h: Math.max(30, (building.gridH || 24) * 3) };
    }
    const preset = buildingPresetById(building.presetId);
    return preset ? { w: preset.w, h: preset.h } : { w: 64, h: 64 };
  }
  GIFTS.forEach(g => { inventory[g.id] = 0; });

  function giftById(id) {
    return GIFTS.find(g => g.id === id) || null;
  }

  function normalizeFoodList(list, legacy) {
    const values = Array.isArray(list) ? list : (legacy ? [legacy] : []);
    return [...new Set(values.filter(id => FOOD_ITEMS.some(f => f.id === id)))];
  }
  function residentFavoriteFoods(r) { return normalizeFoodList(r.favoriteFoods, r.favoriteFood); }
  function residentDislikedFoods(r) {
    const favorites = residentFavoriteFoods(r);
    return normalizeFoodList(r.dislikedFoods, r.dislikedFood).filter(id => !favorites.includes(id));
  }
  function favoriteFoodName(id) {
    const food = giftById(id);
    return food ? food.name : '食物';
  }
  function foodListLabel(ids, emptyText) {
    return ids.length ? ids.map(id => { const f = giftById(id); return `${f.icon || '🍽️'} ${f.name}`; }).join('、') : emptyText;
  }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function currentWorldName() {
    if (currentWorldId === 'all') return '全民島';
    const group = groups.find(g => g.id === currentWorldId);
    return group ? group.name : '全民島';
  }

  function isResidentInWorld(resident, worldId = currentWorldId) {
    if (worldId === 'all') return true;
    const group = groups.find(g => g.id === worldId);
    return Boolean(group && group.memberIds.includes(resident.id));
  }

  function visibleResidents() {
    return residents.filter(r => isResidentInWorld(r));
  }

  function residentGroupNames(resident) {
    return groups.filter(g => g.memberIds.includes(resident.id)).map(g => g.name);
  }

  function syncResidentWorldState() {
    residents.forEach(r => {
      if (!r.worldPositions) r.worldPositions = {};
      if (!r.worldRelationships) r.worldRelationships = {};
      if (isResidentInWorld(r)) {
        r.worldPositions[currentWorldId] = { x: r.x, y: r.y };
        r.worldRelationships[currentWorldId] = { ...(r.relationships || {}) };
      }
    });
  }

  function applyResidentWorldState(worldId) {
    residents.forEach(r => {
      if (!r.worldPositions) r.worldPositions = {};
      if (!r.worldRelationships) r.worldRelationships = {};
      const fallback = r.worldPositions.all || { x: r.x || 0, y: r.y || 0 };
      const pos = r.worldPositions[worldId] || fallback;
      r.x = pos.x;
      r.y = pos.y;
      r.targetX = pos.x;
      r.targetY = pos.y;
      r.relationships = { ...(r.worldRelationships[worldId] || {}) };
      r.state = 'idle';
      r.stateTimer = 1 + Math.random() * 2;
      r.targetItem = null;
    });
  }

  function updateCoinBadges() {
    const badge = document.getElementById('coinBadge');
    if (badge) badge.textContent = `🪙 ${coins}`;
    const shopText = document.getElementById('shopCoinText');
    if (shopText) shopText.textContent = `🪙 島幣：${coins}`;
  }

  // 每日島幣補底（金錢系統定案）：餘額低於門檻時每日補回門檻，
  // 基本食物永遠買得起，不會卡關；只補底、不累積，避免刷錢。
  const COIN_DAILY_FLOOR = 100;
  let lastCoinTopUpCheckAt = 0;
  function applyDailyCoinTopUp() {
    if (Date.now() - lastCoinTopUpCheckAt < 60000 && lastCoinTopUpDate) return false;
    lastCoinTopUpCheckAt = Date.now();
    const now = new Date();
    const today = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    if (lastCoinTopUpDate === today) return false;
    lastCoinTopUpDate = today;
    if (coins >= COIN_DAILY_FLOOR) return false;
    coins = COIN_DAILY_FLOOR;
    updateCoinBadges();
    addLog(`🪙 每日島幣補底：餘額已補回 ${COIN_DAILY_FLOOR} 島幣，基本食物隨時買得起。`);
    saveIslandState();
    return true;
  }

  /* =========================================================
     2. 工具函式、關係系統與離線進度
  ========================================================= */
  function createEmptyGrid(w, h) {
    return Array.from({ length: h }, () => Array(w).fill(null));
  }

  function cloneGrid(grid) {
    return grid.map(row => [...row]);
  }

  // 全局自動描邊：所有繪畫場景（居民／建築／之後的服裝、食物）共用。
  // 在輪廓外一格的透明位置填上描邊色（八方向），不覆蓋已有像素。
  // 回傳 { grid, added }；added 為 0 代表無可描邊位置（空白或貼滿畫布）。
  // 全局填色：所有繪畫場景共用，就地修改 grid
  function floodFillGrid(grid, startX, startY, replacement) {
    const h = grid.length, w = h ? grid[0].length : 0;
    if (startX < 0 || startX >= w || startY < 0 || startY >= h) return;
    const target = grid[startY][startX];
    if (target === replacement) return;
    const stack = [[startX, startY]];
    while (stack.length) {
      const [x, y] = stack.pop();
      if (x < 0 || x >= w || y < 0 || y >= h || grid[y][x] !== target) continue;
      grid[y][x] = replacement;
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
  }
  function outlineGrid(grid, color) {
    const h = grid.length, w = h ? grid[0].length : 0;
    const out = cloneGrid(grid);
    let added = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (grid[y][x]) continue;
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < w && ny >= 0 && ny < h && grid[ny][nx]) { near = true; break; }
      }
      if (near) { out[y][x] = color; added++; }
    }
    return { grid: out, added };
  }

  function getPronounLabel(p) {
    if (p === 'he') return '他';
    if (p === 'she') return '她';
    if (p === 'they') return '他們';
    if (p === 'divine') return '祂';
    return '牠／它';
  }

  function getPronounWord(p) {
    if (p === 'he') return '他';
    if (p === 'she') return '她';
    if (p === 'they') return '他們';
    if (p === 'divine') return '祂';
    return '牠';
  }

  function normalizeAttractions(attrs) {
    if (!Array.isArray(attrs)) return [];
    // 舊存檔的 'none'（無取向／隨緣）一律視為無取向，即空陣列
    return attrs.filter(a => a === 'men' || a === 'women' || a === 'nonbinary');
  }

  function getAttractionsLabel(attrs) {
    const normalized = normalizeAttractions(attrs);
    if (normalized.length === 0) return '性取向：無取向';
    const map = { men: '喜歡男性', women: '喜歡女性', nonbinary: '喜歡非二元者' };
    return '性取向：' + normalized.map(a => map[a]).join('、');
  }

  function attractionTargetForPronoun(p) {
    if (p === 'he') return 'men';
    if (p === 'she') return 'women';
    // 他／她以外（他們、祂、牠／它）一律歸納為非二元者，按取向戀愛
    return 'nonbinary';
  }
  function isAttractedTo(a, b) {
    if (!a || !b) return false;
    return normalizeAttractions(a.attractions).includes(attractionTargetForPronoun(b.pronoun));
  }

  // 生日／年齡／星座（只作記錄顯示，不影響性格與關係）
  // birth = { year, month, day, yearKnown }；yearKnown=false 代表玩家只填年齡，
  // year 為推算出生年，年齡仍隨生日增長。month/day 可為 null（只填年齡）。
  function normalizeBirth(b) {
    if (!b || typeof b !== 'object') return null;
    const year = Number.isInteger(b.year) ? b.year : null;
    let month = Number.isInteger(b.month) && b.month >= 1 && b.month <= 12 ? b.month : null;
    let day = Number.isInteger(b.day) && b.day >= 1 && b.day <= 31 ? b.day : null;
    if (month && day) {
      const maxDay = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
      if (day > maxDay) day = maxDay;
    } else { month = null; day = null; }
    if (year === null && month === null) return null;
    return { year, month, day, yearKnown: Boolean(b.yearKnown && year !== null) };
  }
  function residentAge(r, today = new Date()) {
    const b = normalizeBirth(r && r.birth);
    if (!b || b.year === null) return null;
    let age = today.getFullYear() - b.year;
    if (b.month && (today.getMonth() + 1 < b.month || (today.getMonth() + 1 === b.month && today.getDate() < b.day))) age--;
    return Math.max(0, age);
  }
  function zodiacFor(month, day) {
    if (!month || !day) return null;
    const names = ['摩羯座','水瓶座','雙魚座','白羊座','金牛座','雙子座','巨蟹座','獅子座','處女座','天秤座','天蠍座','射手座','摩羯座'];
    const starts = [20, 19, 21, 20, 21, 22, 23, 23, 23, 24, 23, 22];
    return day < starts[month - 1] ? names[month - 1] : names[month];
  }
  function birthLabel(r) {
    const b = normalizeBirth(r && r.birth);
    if (!b) return '生日：未設定';
    const age = residentAge(r);
    const zodiac = zodiacFor(b.month, b.day);
    const date = b.month ? `${b.yearKnown ? b.year + '年' : ''}${b.month}月${b.day}日` : '';
    return `🎂 ${date}${age !== null ? ` · ${age}歲` : ''}${zodiac ? ` · ${zodiac}` : ''}`.replace('🎂  ·', '🎂 ');
  }
  function isBirthdayToday(r, today = new Date()) {
    const b = normalizeBirth(r && r.birth);
    return Boolean(b && b.month === today.getMonth() + 1 && b.day === today.getDate());
  }

  function getDisplayName(resident) {
    return resident.isSelf ? '你' : resident.name;
  }

  function getRelationshipStage(score) {
    if (score >= 75) return '戀人';
    if (score >= 50) return '曖昧／摯友';
    if (score >= 25) return '好朋友';
    return '初識';
  }

  function canRomance(a, b) {
    return isAttractedTo(a, b) && isAttractedTo(b, a);
  }

  // 單向階段：取向唔符合嗰一方唔會進入曖昧，只會係摯友；
  // 符合嗰一方可以單向曖昧。戀人必須雙向取向都符合。
  function getRelationshipStageFor(a, b, score) {
    if (!a || !b) return getRelationshipStage(score);
    if (score >= 75 && canRomance(a, b)) return '戀人';
    if (score >= 50) {
      if (canRomance(a, b)) return '曖昧／摯友';
      return isAttractedTo(a, b) ? '單向曖昧' : '摯友';
    }
    if (score >= 25) return '好朋友';
    return '初識';
  }
  // 雙人共用顯示（合拍館、日誌）：唔偏向任何一方
  function getRelationshipStagePair(a, b, score) {
    if (!a || !b) return getRelationshipStage(score);
    if (score >= 75 && canRomance(a, b)) return '戀人';
    if (score >= 50) {
      if (canRomance(a, b)) return '曖昧／摯友';
      return (isAttractedTo(a, b) || isAttractedTo(b, a)) ? '單向曖昧／摯友' : '摯友';
    }
    if (score >= 25) return '好朋友';
    return '初識';
  }

  const relationshipTheatreQueue = [];
  let relationshipTheatreOpen = false;
  function relationshipMetaFor(a, b) {
    if (!a.relationshipMeta) a.relationshipMeta = {};
    if (!b.relationshipMeta) b.relationshipMeta = {};
    if (!a.relationshipMeta[b.id]) a.relationshipMeta[b.id] = { firstMetAt: Date.now(), interactions: 0, theatreStages: [] };
    if (!b.relationshipMeta[a.id]) b.relationshipMeta[a.id] = { ...a.relationshipMeta[b.id], theatreStages: [...(a.relationshipMeta[b.id].theatreStages || [])] };
    return a.relationshipMeta[b.id];
  }
  function relationshipPace(a, b) {
    const ta = a.traits || (a.personality && a.personality.traits) || {};
    const tb = b.traits || (b.personality && b.personality.traits) || {};
    const social = ((ta.social ?? 5) + (tb.social ?? 5)) / 10;
    const express = ((ta.express ?? 5) + (tb.express ?? 5)) / 10;
    const speechGap = Math.abs((ta.speech ?? 4) - (tb.speech ?? 4));
    const logicGap = Math.abs((ta.logic ?? 5) - (tb.logic ?? 5));
    return Math.max(0.45, Math.min(1.25, 0.55 + social * 0.35 + express * 0.2 - speechGap * 0.035 - logicGap * 0.025));
  }
  function relationshipGate(a, b, meta) {
    const days = (Date.now() - (meta.firstMetAt || Date.now())) / 86400000;
    const pace = relationshipPace(a, b);
    if (days >= 10 / pace && meta.interactions >= 32 && canRomance(a, b)) return 100;
    if (days >= 5 / pace && meta.interactions >= 18) return 74.9;
    if (days >= 2 / pace && meta.interactions >= 8) return 49.9;
    return 24.9;
  }
  function queueRelationshipTheatre(a, b, stage, meta) {
    if (!['好朋友','戀人'].includes(stage)) return;
    if ((meta.theatreStages || []).includes(stage)) return;
    meta.theatreStages = [...(meta.theatreStages || []), stage];
    if (b.relationshipMeta && b.relationshipMeta[a.id]) b.relationshipMeta[a.id].theatreStages = [...meta.theatreStages];
    const days = Math.max(1, Math.round((Date.now() - meta.firstMetAt) / 86400000));
    const sharedFoodId = residentFavoriteFoods(a).find(id => residentFavoriteFoods(b).includes(id));
    const sharedFood = Boolean(sharedFoodId);
    const event = stage === '戀人'
      ? (sharedFood ? `他們因為都喜歡${favoriteFoodName(sharedFoodId)}，常常在海邊分享同一份小吃。` : '他們在一次黃昏散步時聊到忘記時間，發現彼此的步調意外合拍。')
      : (sharedFood ? `共同喜歡${favoriteFoodName(sharedFoodId)}，成了他們每次見面都聊不完的話題。` : '幾次在島上偶遇、聊天和一起看海之後，他們慢慢記住了彼此的習慣。');
    relationshipTheatreQueue.push({ a, b, stage, days, interactions: meta.interactions, event });
    showNextRelationshipTheatre();
  }
  function showNextRelationshipTheatre() {
    if (relationshipTheatreOpen || !relationshipTheatreQueue.length) return;
    const item = relationshipTheatreQueue.shift();
    relationshipTheatreOpen = true;
    document.getElementById('theatreTitle').textContent = item.stage === '戀人'
      ? `💞 ${getDisplayName(item.a)} 與 ${getDisplayName(item.b)} 成為戀人`
      : `🌼 ${getDisplayName(item.a)} 與 ${getDisplayName(item.b)} 成為好朋友`;
    document.getElementById('theatreStory').textContent = `相識約 ${item.days} 日、互動 ${item.interactions} 次之後，關係才慢慢走到這一步。${item.event} ${item.stage === '戀人' ? '這一次不是一見鍾情，而是多次相處後，兩人同時發現：原來最想一起散步的人，一直都在身邊。' : '從初識到好朋友，他們花了時間了解彼此，也學會了在對方需要時剛好出現。'}`;
    [['theatreCanvasA', item.a], ['theatreCanvasB', item.b]].forEach(([id, resident]) => {
      const canvas = document.getElementById(id), ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 96, 96);
      drawPixelSprite(ctx, resident.grid, resident.gridW, resident.gridH, 8, 8, 80, 80);
    });
    document.getElementById('relationshipTheatre').classList.add('visible');
    spawnHearts(item.a, 5); spawnHearts(item.b, 5);
  }
  document.getElementById('btnCloseTheatre').addEventListener('click', () => {
    document.getElementById('relationshipTheatre').classList.remove('visible');
    relationshipTheatreOpen = false;
    setTimeout(showNextRelationshipTheatre, 350);
  });
  function adjustRelationship(a, b, delta) {
    if (!a.relationships) a.relationships = {};
    if (!b.relationships) b.relationships = {};
    const prevA = a.relationships[b.id] || 0;
    const prevB = b.relationships[a.id] || 0;
    const meta = relationshipMetaFor(a, b);
    const isFirstMeeting = delta > 0 && prevA <= 0 && !(meta.interactions > 0);
    if (delta > 0) meta.interactions = (meta.interactions || 0) + 1;
    if (isFirstMeeting) addLog(`🌱 <strong>${getDisplayName(a)}</strong> 與 <strong>${getDisplayName(b)}</strong> 第一次認識彼此。`);
    if (b.relationshipMeta && b.relationshipMeta[a.id]) b.relationshipMeta[a.id].interactions = meta.interactions;
    const romanticBonus = canRomance(a, b) ? 1.05 : 0.8;
    const pace = relationshipPace(a, b);
    const gate = delta > 0 ? relationshipGate(a, b, meta) : 100;
    const uncapped = prevA + delta * romanticBonus * pace;
    const nextScore = Math.max(0, Math.min(100, gate, Math.round(uncapped * 10) / 10));
    a.relationships[b.id] = nextScore;
    b.relationships[a.id] = nextScore;

    const prevStage = getRelationshipStagePair(a, b, prevA);
    const nextStage = getRelationshipStagePair(a, b, nextScore);
    if (prevStage !== nextStage && ['好朋友','戀人'].includes(nextStage)) {
      addLog(nextStage === '戀人'
        ? `💞 <strong>${getDisplayName(a)}</strong> 與 <strong>${getDisplayName(b)}</strong> 成為戀人。`
        : `🌼 <strong>${getDisplayName(a)}</strong> 與 <strong>${getDisplayName(b)}</strong> 成為好朋友。`);
      queueRelationshipTheatre(a, b, nextStage, meta);
    }
    return nextScore;
  }

  function effectiveGameMinutes() {
    if (timeMode === 'device') {
      const now = new Date();
      return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    }
    if (timeMode === 'reversed') {
      const now = new Date();
      return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60 + 720;
    }
    if (timeMode === 'fixed') return fixedTimeMinutes;
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  }

  function timeModeLabel() {
    return { device: '裝置', reversed: '顛倒', fixed: '固定' }[timeMode] || '裝置';
  }

  let lastClockUiText = '';
  function updateClockUI() {
    const minutes = effectiveGameMinutes();
    const hh = String(Math.floor(minutes / 60) % 24).padStart(2, '0');
    const mm = String(Math.floor(minutes % 60)).padStart(2, '0');
    const period = (Math.floor(minutes / 60) % 24) < 12 ? '上午' : '下午';
    const text = `${period} ${hh}:${mm}|${timeModeLabel()}`;
    if (text === lastClockUiText) return;
    lastClockUiText = text;
    const clock = document.getElementById('clockText');
    if (clock) clock.textContent = `${period} ${hh}:${mm}`;
    const badge = document.getElementById('timeModeBadge');
    if (badge) badge.textContent = timeModeLabel();
    const computerClock = document.getElementById('computerClock');
    if (computerClock) computerClock.textContent = `${hh}:${mm}`;
  }

  function logCategory(text) {
    const plain = text.replace(/<[^>]*>/g, '');
    if (/建築|道路|地形|填海|挖走|擴展|小屋|咖啡店|燈塔|風車|溫室|神社|藍圖/.test(plain)) return 'building';
    if (/商店|購買|島幣|薯片|菠蘿|珍珠|飯糰|食物|餵|背包|投放/.test(plain)) return 'shop';
    if (/關係|互動|摸頭|居民|拖到|交流|認識|喜歡|愛/.test(plain)) return 'social';
    return 'system';
  }

  function isDiaryMilestone(text) {
    return /第一次認識|成為好朋友|成為戀人|第一次加入小島|第一次建成/.test(String(text).replace(/<[^>]*>/g, ''));
  }
  function addLog(text) {
    if (!isDiaryMilestone(text)) return;
    const effective = effectiveGameMinutes();
    const hh = String(Math.floor(effective / 60) % 24).padStart(2, '0');
    const mm = String(Math.floor(effective % 60)).padStart(2, '0');
    logs.unshift({ time: `${hh}:${mm}`, text });
    if (logs.length > 80) logs.pop();
    renderLogs();
    if (!suppressLogToasts) showLogToast(logs[0]);
    saveIslandState();
  }

  function showLogToast(item) {
    playSfx('notify', 0.45);
    const ticker = document.getElementById('logTicker');
    const diary = document.getElementById('logDiaryModal');
    if (!ticker || !item || (diary && diary.classList.contains('open'))) return;
    ticker.innerHTML = `<div class="log-toast-label">📖 小島新消息</div><div class="log-entry"><span class="log-time">[${item.time}]</span>${item.text}</div>`;
    ticker.classList.add('visible');
    if (logToastTimer) clearTimeout(logToastTimer);
    logToastTimer = setTimeout(() => ticker.classList.remove('visible'), 4500);
  }

  function renderLogs() {
    const ticker = document.getElementById('logTicker');
    if (ticker && !ticker.classList.contains('visible')) ticker.innerHTML = '';
    const box = document.getElementById('logDiaryEntries');
    if (!box) return;
    const search = (document.getElementById('logSearchInput')?.value || '').trim().toLowerCase();
    const filter = document.getElementById('logFilterSelect')?.value || 'all';
    document.getElementById('logDiaryWindow')?.classList.toggle('personality-mode', filter === 'personality');
    if (filter === 'personality') {
      residents.forEach(r => { if (r.traits) r.personality = classifyPersonality(r.traits); });
      const quadrantCounts = PERSONALITY_QUADRANTS.map(q => residents.filter(r => r.personality.quadrant === q.id).length);
      const vibe = residents.length ? PERSONALITY_QUADRANTS[quadrantCounts.indexOf(Math.max(...quadrantCounts))] : null;
      const quadrantHtml = q => `<section class="personality-quadrant ${q.id}">
          <h3>${q.name}<small>${q.en}</small></h3>
          <div class="personality-type-grid">${q.types.map(([type, desc]) => {
            const members = residents.filter(r => r.personality.type === type);
            return `<button type="button" class="personality-pill ${members.length ? 'occupied' : ''}" data-personality-type="${type}" title="${escapeHtml(desc)}">
              <span class="personality-pill-label">${type}</span>
              ${members.length ? `<b class="personality-count">${members.length}</b>` : ''}
            </button>`;
          }).join('')}</div>
        </section>`;
      box.innerHTML = `<div class="diary-spread personality-spread">
        <div class="diary-page personality-page">${quadrantHtml(PERSONALITY_QUADRANTS[0])}${quadrantHtml(PERSONALITY_QUADRANTS[1])}</div>
        <div class="diary-page personality-page">${quadrantHtml(PERSONALITY_QUADRANTS[2])}${quadrantHtml(PERSONALITY_QUADRANTS[3])}
        </div>
      </div>`;
      box.querySelectorAll('[data-personality-type]').forEach(button => {
        button.addEventListener('click', () => {
          const type = button.dataset.personalityType;
          const quadrant = PERSONALITY_QUADRANTS.find(q => q.types.some(([name]) => name === type));
          const def = quadrant.types.find(([name]) => name === type);
          const members = residents.filter(r => r.personality.type === type);
          box.innerHTML = `<div class="diary-spread personality-detail-spread">
            <div class="diary-page personality-detail-intro ${quadrant.id}">
              <button type="button" class="pixel-btn small" id="btnBackPersonalityChart">← 返回性格圖</button>
              <div class="personality-detail-kicker">${quadrant.name} · ${quadrant.en}</div>
              <h3>${type}</h3>
              <p>${escapeHtml(def[1])}</p>
              <div class="personality-detail-count">${members.length} 位居民</div>
            </div>
            <div class="diary-page personality-detail-members">
              <h3>屬於「${type}」的居民</h3>
              ${members.length ? `<div class="personality-member-rows large">${members.map(r=>`<figure><canvas class="personality-sprite" data-resident-id="${r.id}" width="84" height="84"></canvas><figcaption>${escapeHtml(getDisplayName(r))}</figcaption></figure>`).join('')}</div>` : '<div class="log-diary-empty">暫時沒有居民屬於這個派別。</div>'}
            </div>
          </div>`;
          box.querySelectorAll('.personality-sprite').forEach(canvas => {
            const resident = residents.find(r => r.id === canvas.dataset.residentId);
            if (resident) drawPixelSprite(canvas.getContext('2d'), resident.grid, resident.gridW, resident.gridH, 7, 5, 70, 74);
          });
          document.getElementById('btnBackPersonalityChart').addEventListener('click', renderLogs);
          const info = document.getElementById('logPageInfo');
          if (info) info.textContent = `${type} · 居民列表`;
        });
      });
      const info = document.getElementById('logPageInfo');
      if (info) info.textContent = `小島氛圍：${vibe ? `${vibe.name}小島` : '尚未有居民'}`;
      const prev = document.getElementById('btnLogPrevPage');
      const next = document.getElementById('btnLogNextPage');
      if (prev) prev.disabled = true;
      if (next) next.disabled = true;
      return;
    }
    const visible = logs.filter(item => {
      const plain = item.text.replace(/<[^>]*>/g, '').toLowerCase();
      return isDiaryMilestone(item.text) && (!search || plain.includes(search));
    });
    const perSpread = 6;
    const totalPages = Math.max(1, Math.ceil(visible.length / perSpread));
    logPage = Math.max(0, Math.min(totalPages - 1, logPage));
    const shown = visible.slice(logPage * perSpread, logPage * perSpread + perSpread);
    const entryHtml = item => `<article class="log-diary-entry social"><span class="log-time">${item.time}</span><div>${item.text}</div></article>`;
    box.innerHTML = shown.length
      ? `<div class="diary-spread"><div class="diary-page">${shown.slice(0,3).map(entryHtml).join('')}</div><div class="diary-page">${shown.slice(3,6).map(entryHtml).join('') || '<div class="log-diary-empty">這一頁暫時空白。</div>'}</div></div>`
      : '<div class="diary-spread"><div class="diary-page"><div class="log-diary-empty">暫時未有重要關係記錄。</div></div><div class="diary-page"><div class="log-diary-empty">居民第一次認識、成為好朋友或戀人時，才會寫進日誌。</div></div></div>';
    const info = document.getElementById('logPageInfo');
    if (info) info.textContent = `第 ${logPage + 1} / ${totalPages} 頁`;
    const prev = document.getElementById('btnLogPrevPage');
    const next = document.getElementById('btnLogNextPage');
    if (prev) prev.disabled = logPage <= 0;
    if (next) next.disabled = logPage >= totalPages - 1;
    const left = document.getElementById('bookPageLeft');
    const right = document.getElementById('bookPageRight');
    if (left) left.textContent = `— ${logPage * 2 + 1} —`;
    if (right) right.textContent = `— ${logPage * 2 + 2} —`;
  }

  function setLogStyle(style) {
    logStyle = 'book';
    const windowEl = document.getElementById('logDiaryWindow');
    if (windowEl) {
      windowEl.classList.toggle('book', logStyle === 'book');
      windowEl.classList.toggle('computer', logStyle === 'computer');
    }
    document.getElementById('btnLogStyleBook')?.classList.toggle('active', logStyle === 'book');
    document.getElementById('btnLogStyleComputer')?.classList.toggle('active', logStyle === 'computer');
    const subtitle = document.getElementById('logDiarySubtitle');
    if (subtitle) subtitle.textContent = logStyle === 'book' ? '翻開日誌書，慢慢回顧小島發生過的事情' : 'ISLAND_OS // resident_life.log';
  }

  function openLogDiary() {
    logPage = 0;
    setLogStyle(logStyle);
    renderLogs();
    document.getElementById('logTicker')?.classList.remove('visible');
    document.getElementById('logDiaryModal').classList.add('open');
  }

  function encodeGridForSave(grid) {
    if (!Array.isArray(grid) || !grid.length) return grid || null;
    const palette = [];
    const indexByColor = new Map();
    const cells = [];
    grid.forEach(row => (Array.isArray(row) ? row : []).forEach(color => {
      if (!color) { cells.push(-1); return; }
      if (!indexByColor.has(color)) { indexByColor.set(color, palette.length); palette.push(color); }
      cells.push(indexByColor.get(color));
    }));
    return { __grid: 1, w: grid[0]?.length || 0, h: grid.length, palette, cells: cells.join(',') };
  }
  function decodeGridFromSave(grid) {
    if (Array.isArray(grid) || !grid || grid.__grid !== 1) return grid || null;
    const values = String(grid.cells || '').split(',').map(Number);
    return Array.from({ length: grid.h || 0 }, (_, y) =>
      Array.from({ length: grid.w || 0 }, (_, x) => {
        const value = values[y * grid.w + x];
        return value >= 0 ? (grid.palette[value] || null) : null;
      }));
  }
  function encodeInteriorForSave(building) {
    if (!building.interior) return null;
    const interior = { ...building.interior, grid: encodeGridForSave(building.interior.grid) };
    if (interior.photoBackground) {
      try { localStorage.setItem(`${STORAGE_KEY}_photo_${building.uid}`, interior.photoBackground); } catch (_) {}
      delete interior.photoBackground;
      interior.hasPhotoBackground = true;
    }
    return interior;
  }
  let saveIslandTimer = null;
  let saveFailureWarned = false;
  let suppressSaveOnUnload = false;
  function saveIslandState() {
    if (suppressSaveOnUnload) return;
    if (saveIslandTimer) clearTimeout(saveIslandTimer);
    saveIslandTimer = setTimeout(flushSaveIslandState, 350);
  }
  function flushSaveIslandState(suppressWarning = false) {
    if (suppressSaveOnUnload) return;
    if (saveIslandTimer) { clearTimeout(saveIslandTimer); saveIslandTimer = null; }
    try {
      syncResidentWorldState();
      const payload = {
        version: 4,
        lastSavedAt: Date.now(),
        gameMinutes,
        hasPlayerSelf,
        perfMode,
        coins,
        lastCoinTopUpDate,
        inventory,
        groups,
        currentWorldId,
        buildings: buildings.map(b => ({
          uid: b.uid,
          kind: b.kind,
          presetId: b.presetId || null,
          blueprintId: b.blueprintId || null,
          name: b.name,
          x: b.x,
          y: b.y,
          worldId: b.worldId || 'all',
          grid: encodeGridForSave(b.grid),
          gridW: b.gridW || null,
          gridH: b.gridH || null,
          isDecor: Boolean(b.isDecor),
          interior: encodeInteriorForSave(b)
        })),
        customBlueprints: customBlueprints.map(b => ({ ...b, grid: encodeGridForSave(b.grid) })),
        interiorTemplates: interiorTemplates.map(t => ({ ...t, grid: encodeGridForSave(t.grid) })),
        roads: roads.map(road => ({ ...road })),
        islandLevel,
        logStyle,
        timeMode,
        fixedTimeMinutes,
        landEdits: landEdits.map(edit => ({ ...edit })),
        bridges: bridges.map(bridge => ({ ...bridge })),
        droppedItems: droppedItems.map(item => ({
          uid: item.uid,
          id: item.id,
          x: item.x,
          y: item.y,
          worldId: item.worldId || 'all'
        })),
        residents: residents.map(r => ({
          id: r.id,
          name: r.name,
          isSelf: r.isSelf,
          pronoun: r.pronoun,
          attractions: normalizeAttractions(r.attractions),
          favoriteFoods: residentFavoriteFoods(r),
          dislikedFoods: residentDislikedFoods(r),
          moveStyle: normalizeMoveStyle(r.moveStyle),
          heightCm: r.heightCm,
          birth: normalizeBirth(r.birth),
          personality: r.personality,
          traits: r.traits || (r.personality && r.personality.traits) || null,
          grid: encodeGridForSave(r.grid),
          gridW: r.gridW,
          gridH: r.gridH,
          x: r.x,
          y: r.y,
          worldPositions: r.worldPositions || {},
          worldRelationships: r.worldRelationships || {},
          mood: r.mood,
          hunger: r.hunger,
          relationships: r.relationships || {},
          relationshipMeta: r.relationshipMeta || {},
          insideBuildingUid: r.insideBuildingUid || null,
          insideTimer: r.insideTimer || 0
        })),
        logs: logs.slice(0, 30)
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (firstError) {
        // 空間不足時先犧牲舊日誌重試，保住居民、建築與地形
        payload.logs = [];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        if (!suppressWarning && !saveFailureWarned) {
          saveFailureWarned = true;
          gameAlert('瀏覽器存檔空間不足，已優先保存居民、建築與地形，舊日誌未能一併保存。');
        }
        return;
      }
      saveFailureWarned = false;
    } catch (_) {
      if (!suppressWarning && !saveFailureWarned) {
        saveFailureWarned = true;
        gameAlert('存檔失敗：瀏覽器儲存空間可能已滿。請勿立即關閉頁面，先清理瀏覽器資料或匯出重要內容。');
      }
    }
  }

  window.addEventListener('pagehide', () => flushSaveIslandState(true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSaveIslandState(true); });

  function loadAndSimulateOffline() {
    suppressLogToasts = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        updateCoinBadges();
        refreshWorldUI();
        return;
      }
      const data = JSON.parse(raw);

      hasPlayerSelf = Boolean(data.hasPlayerSelf);
      perfMode = ['high','low'].includes(data.perfMode) ? data.perfMode : null;
      gameMinutes = typeof data.gameMinutes === 'number' ? data.gameMinutes : 8 * 60;
      coins = Number.isFinite(data.coins) ? Math.max(0, Math.floor(data.coins)) : 500;
      lastCoinTopUpDate = typeof data.lastCoinTopUpDate === 'string' ? data.lastCoinTopUpDate : '';
      GIFTS.forEach(g => {
        inventory[g.id] = Math.max(0, Math.floor(Number(data.inventory && data.inventory[g.id]) || 0));
      });
      groups = Array.isArray(data.groups)
        ? data.groups.filter(g => g && g.id && g.id !== 'all').map(g => ({
            id: String(g.id),
            name: String(g.name || '平行島'),
            memberIds: Array.isArray(g.memberIds) ? g.memberIds.map(String) : []
          }))
        : [];
      currentWorldId = groups.some(g => g.id === data.currentWorldId) ? data.currentWorldId : 'all';
      (data.logs || []).forEach(l => logs.push(l));

      const savedResidents = Array.isArray(data.residents) ? data.residents : [];
      savedResidents.forEach(rd => {
        const worldPositions = rd.worldPositions && typeof rd.worldPositions === 'object' ? rd.worldPositions : {};
        if (!worldPositions.all) worldPositions.all = { x: rd.x || 0, y: rd.y || 0 };
        const worldRelationships = rd.worldRelationships && typeof rd.worldRelationships === 'object' ? rd.worldRelationships : {};
        if (!worldRelationships.all) worldRelationships.all = { ...(rd.relationships || {}) };
        residents.push({
          ...rd,
          grid: decodeGridFromSave(rd.grid),
          attractions: normalizeAttractions(rd.attractions),
          favoriteFoods: residentFavoriteFoods(rd),
          dislikedFoods: residentDislikedFoods(rd),
          moveStyle: normalizeMoveStyle(rd.moveStyle),
          birth: normalizeBirth(rd.birth),
          traits: rd.traits || (rd.personality && rd.personality.traits) || null,
          personality: (rd.traits || (rd.personality && rd.personality.traits)) ? classifyPersonality(rd.traits || rd.personality.traits) : rd.personality,
          worldPositions,
          worldRelationships,
          vx: 0,
          vy: 0,
          targetX: rd.x || 0,
          targetY: rd.y || 0,
          state: 'idle',
          stateTimer: 1.5,
          actionText: '正在小島上生活',
          speechBubble: '',
          speechTimer: 0,
          bouncePhase: Math.random() * Math.PI * 2,
          relationships: { ...(worldRelationships.all || {}) }
        });
      });

      // 清理已不存在居民的分組成員
      const residentIds = new Set(residents.map(r => r.id));
      groups.forEach(g => { g.memberIds = g.memberIds.filter(id => residentIds.has(id)); });

      (Array.isArray(data.droppedItems) ? data.droppedItems : []).forEach(saved => {
        const gift = giftById(saved.id);
        if (!gift) return;
        droppedItems.push({
          uid: saved.uid || 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
          ...gift,
          x: Number(saved.x) || 0,
          y: Number(saved.y) || 0,
          worldId: saved.worldId === 'all' || groups.some(g => g.id === saved.worldId) ? saved.worldId : 'all',
          claimedBy: null
        });
      });

      customBlueprints = (Array.isArray(data.customBlueprints) ? data.customBlueprints : [])
        .filter(b => b && b.id && (Array.isArray(b.grid) || b.grid?.__grid === 1))
        .map(b => {
          const grid = decodeGridFromSave(b.grid);
          return {
            id: String(b.id),
            name: String(b.name || '自訂建築'),
            grid,
            gridW: Number(b.gridW) || (grid[0] ? grid[0].length : 24),
            gridH: Number(b.gridH) || grid.length,
            isDecor: Boolean(b.isDecor)
          };
        });
      (Array.isArray(data.buildings) ? data.buildings : []).forEach(saved => {
        const isCustom = saved.kind === 'custom' && (Array.isArray(saved.grid) || saved.grid?.__grid === 1);
        const preset = buildingPresetById(saved.presetId);
        if (!isCustom && !preset) return;
        buildings.push({
          uid: saved.uid || 'building_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          kind: isCustom ? 'custom' : 'preset',
          presetId: isCustom ? null : saved.presetId,
          blueprintId: saved.blueprintId || null,
          name: String(saved.name || (preset ? preset.name : '自訂建築')),
          x: Number(saved.x) || 0,
          y: Number(saved.y) || 0,
          worldId: saved.worldId === 'all' || groups.some(g => g.id === saved.worldId) ? saved.worldId : 'all',
          grid: isCustom ? decodeGridFromSave(saved.grid) : null,
          gridW: isCustom ? (Number(saved.gridW) || 24) : null,
          gridH: isCustom ? (Number(saved.gridH) || 24) : null,
          isDecor: Boolean(saved.isDecor),
          interior: saved.interior ? {
            ...saved.interior,
            grid: decodeGridFromSave(saved.interior.grid),
            photoBackground: saved.interior.photoBackground || (saved.interior.hasPhotoBackground ? localStorage.getItem(`${STORAGE_KEY}_photo_${saved.uid}`) : null)
          } : null
        });
      });

      interiorTemplates = (Array.isArray(data.interiorTemplates) ? data.interiorTemplates : [])
        .filter(t => t && t.id && t.name)
        .map(t => ({ ...t, grid: decodeGridFromSave(t.grid), furniture: Array.isArray(t.furniture) ? t.furniture : [] }));
      (Array.isArray(data.roads) ? data.roads : []).forEach(saved => {
        const from = buildings.find(b => b.uid === saved.fromUid);
        const to = buildings.find(b => b.uid === saved.toUid);
        if (!from || !to || from.uid === to.uid) return;
        roads.push({
          uid: saved.uid || 'road_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          fromUid: from.uid,
          toUid: to.uid,
          worldId: saved.worldId === 'all' || groups.some(g => g.id === saved.worldId) ? saved.worldId : (from.worldId || 'all'),
          mode: saved.mode === 'parent-child' ? 'parent-child' : 'chain'
        });
      });

      islandLevel = Math.max(0, Math.min(4, Number(data.islandLevel) || 0));
      logStyle = 'book';
      fixedTimeMinutes = Number.isFinite(data.fixedTimeMinutes) ? Math.max(0, Math.min(1439, data.fixedTimeMinutes)) : ({ day: 630, dusk: 1090, night: 1290 }[data.timeMode] ?? 630);
      timeMode = ['device','reversed','fixed'].includes(data.timeMode) ? data.timeMode : (['day','dusk','night'].includes(data.timeMode) ? 'fixed' : 'device');
      (Array.isArray(data.landEdits) ? data.landEdits : []).forEach(saved => {
        if (!saved || (saved.type !== 'add' && saved.type !== 'remove')) return;
        landEdits.push({
          uid: saved.uid || 'land_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          strokeId: saved.strokeId || saved.uid || 'legacy',
          type: saved.type,
          x: Number(saved.x) || 0,
          y: Number(saved.y) || 0,
          r: Math.max(14, Math.min(80, Number(saved.r) || 40)),
          mode: saved.mode || (saved.type === 'add' ? 'raised' : 'all'),
          deleted: Boolean(saved.deleted),
          deletedUids: Array.isArray(saved.deletedUids) ? saved.deletedUids : []
        });
      });
      (Array.isArray(data.bridges) ? data.bridges : []).forEach(saved => { if(saved) bridges.push({uid:saved.uid||'bridge_'+Date.now(),x1:Number(saved.x1)||0,y1:Number(saved.y1)||0,x2:Number(saved.x2)||0,y2:Number(saved.y2)||0}); });
      if (residents.length > 0) {
        document.getElementById('guideModal').classList.remove('open');
      }

      // 離線關係發展以全民島為準，之後再切回上次所在世界
      const elapsedSec = Math.max(0, (Date.now() - (data.lastSavedAt || Date.now())) / 1000);
      const offlineSteps = Math.min(24, Math.floor(elapsedSec / 10));
      if (offlineSteps > 0 && residents.length >= 2) {
        gameMinutes += offlineSteps * 15;
        for (let i = 0; i < offlineSteps; i++) {
          const a = residents[Math.floor(Math.random() * residents.length)];
          const b = residents[Math.floor(Math.random() * residents.length)];
          if (a.id !== b.id) {
            adjustRelationship(a, b, 0.8 + Math.random() * 1.2);
          }
        }
      }
      residents.forEach(r => {
        r.worldRelationships.all = { ...(r.relationships || {}) };
      });
      applyResidentWorldState(currentWorldId);

      updatePopulationBadge();
      updateCoinBadges();
      refreshWorldUI();
      renderLogs();
    } catch (_) {
      updateCoinBadges();
      refreshWorldUI();
    } finally {
      suppressLogToasts = false;
    }
  }

  /* =========================================================
     3. 《Tomodachi Life》性格診斷邏輯
  ========================================================= */
  const PERSONALITY_QUADRANTS = [
    { id:'considerate', name:'體貼型', en:'Considerate', types:[
      ['甜心','溫柔體貼，總會先留意別人的感受。'],['打氣者','樂觀鼓舞人心，喜歡替朋友加油。'],['好夥伴','可靠親切，是大家想一起相處的人。'],['夢想家','溫和浪漫，腦海常有柔軟的想像。']]},
    { id:'outgoing', name:'外向型', en:'Outgoing', types:[
      ['魅力者','自然吸引目光，聊天時很有感染力。'],['行動派','想到就做，精力與執行力都很強。'],['歡樂製造者','喜歡熱鬧，總能把氣氛炒熱。'],['活力引擎','節奏明快，走到哪裏都充滿能量。']]},
    { id:'reserved', name:'沉靜型', en:'Reserved', types:[
      ['策略家','冷靜分析，喜歡先想清楚再行動。'],['完美主義者','細心認真，對細節有自己的要求。'],['觀察者','安靜留意身邊變化，洞察力敏銳。'],['思考者','喜歡獨處沉思，想法深入而穩定。']]},
    { id:'ambitious', name:'進取型', en:'Ambitious', types:[
      ['成就者','目標清晰，享受一步步完成事情。'],['遠見者','眼光長遠，常想到別人未想到的方向。'],['特立獨行者','有主見，不太跟隨別人的步伐。'],['開拓者','敢於嘗試新事物，喜歡走自己的路。']]}
  ];
  function classifyPersonality(traits = {}) {
    const speed = Number(traits.speed ?? 4), speech = Number(traits.speech ?? 4);
    const express = Number(traits.express ?? 4), logic = Number(traits.logic ?? 4), social = Number(traits.social ?? 4);
    const outgoingScore = social * 1.35 + express * 1.15 + speed * 0.45;
    const considerateScore = (9 - speech) * 1.25 + social * 0.75 + (9 - speed) * 0.25;
    const ambitiousScore = speed * 0.9 + logic * 0.65 + speech * 0.75;
    let quadrant;
    if (outgoingScore >= 12.5 && ambitiousScore >= 10) quadrant = PERSONALITY_QUADRANTS[1];
    else if (outgoingScore < 10.5 && ambitiousScore < 10) quadrant = PERSONALITY_QUADRANTS[2];
    else if (ambitiousScore >= considerateScore + 1.5) quadrant = PERSONALITY_QUADRANTS[3];
    else quadrant = PERSONALITY_QUADRANTS[0];
    let index = 0;
    if (quadrant.id === 'considerate') index = logic >= 6 ? 3 : express >= 6 ? 1 : social >= 6 ? 2 : 0;
    if (quadrant.id === 'outgoing') index = speed >= 7 && express >= 6 ? 3 : social >= 7 && express >= 6 ? 2 : speed >= 6 ? 1 : 0;
    if (quadrant.id === 'reserved') index = logic >= 7 ? 0 : speech >= 6 ? 1 : social <= 2 ? 2 : 3;
    if (quadrant.id === 'ambitious') index = logic >= 7 ? 1 : social <= 3 && speech >= 6 ? 2 : speed >= 7 ? 3 : 0;
    const [type, desc] = quadrant.types[index];
    return { type, desc, quadrant: quadrant.id, quadrantName: quadrant.name,
      speedFactor: Math.max(0.68, Math.min(1.42, 0.72 + speed * 0.085)),
      socialFreq: Math.max(0.55, Math.min(1.55, 0.58 + social * 0.11 + express * 0.035)),
      traits: { speed, speech, express, logic, social } };
  }
  function calculatePersonality() {
    const personality = classifyPersonality({
      speed: Number(document.getElementById('traitSpeed').value),
      speech: Number(document.getElementById('traitSpeech').value),
      express: Number(document.getElementById('traitExpress').value),
      logic: Number(document.getElementById('traitLogic').value),
      social: Number(document.getElementById('traitSocial').value)
    });
    const typeNameEl = document.getElementById('personalityTypeName');
    const typeDescEl = document.getElementById('personalityTypeDesc');
    if (typeNameEl) typeNameEl.textContent = personality.type;
    if (typeDescEl) typeDescEl.textContent = personality.desc;
    return personality;
  }

  document.querySelectorAll('.trait-slider').forEach(slider => {
    slider.addEventListener('input', () => {
      if (editingResidentId) editorPersonalityDirty = true;
      calculatePersonality();
    });
  });

  /* =========================================================
     4. 像素繪圖器（復原/下一筆、即時紅色對稱線、放大畫布、雙指縮放）
  ========================================================= */
  const drawCanvas = document.getElementById('drawCanvas');
  const drawCtx = drawCanvas.getContext('2d');
  const canvasViewport = document.getElementById('canvasViewport');

  function syncActiveLayerGrid() { if (pixelLayers[activeLayerIndex]) pixelLayers[activeLayerIndex].grid = pixelGrid; }
  function compositePixelGrid() {
    syncActiveLayerGrid();
    const out = createEmptyGrid(gridW, gridH);
    pixelLayers.forEach(layer => {
      if (!layer.visible) return;
      for (let y = 0; y < gridH; y++) for (let x = 0; x < gridW; x++) if (layer.grid[y] && layer.grid[y][x]) out[y][x] = layer.grid[y][x];
    });
    return out;
  }
  function renderLayerList() {
    const list = document.getElementById('layerList');
    if (!list) return;
    list.innerHTML = pixelLayers.map((layer, index) => `
      <div class="layer-row ${index === activeLayerIndex ? 'active' : ''}" data-layer="${index}">
        <button type="button" class="layer-eye" data-layer-eye="${index}" title="顯示／隱藏">${layer.visible ? '◉' : '◎'}</button>
        <span>${layer.name}</span>
      </div>`).reverse().join('');
    list.querySelectorAll('.layer-row').forEach(row => row.addEventListener('click', () => {
      syncActiveLayerGrid();
      activeLayerIndex = Number(row.dataset.layer);
      pixelGrid = pixelLayers[activeLayerIndex].grid;
      undoStack = []; redoStack = [];
      renderLayerList(); renderDrawCanvas();
    }));
    list.querySelectorAll('[data-layer-eye]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      const layer = pixelLayers[Number(btn.dataset.layerEye)];
      layer.visible = !layer.visible;
      renderLayerList(); renderDrawCanvas();
    }));
  }
  document.getElementById('btnAddLayer').addEventListener('click', () => {
    syncActiveLayerGrid();
    const grid = createEmptyGrid(gridW, gridH);
    pixelLayers.push({ name: `圖層 ${pixelLayers.length + 1}`, visible: true, grid });
    activeLayerIndex = pixelLayers.length - 1;
    pixelGrid = grid; undoStack = []; redoStack = [];
    renderLayerList(); renderDrawCanvas();
  });
  document.getElementById('btnDeleteLayer').addEventListener('click', () => {
    if (pixelLayers.length <= 1) { gameAlert('至少要保留一個圖層。'); return; }
    pixelLayers.splice(activeLayerIndex, 1);
    activeLayerIndex = Math.max(0, activeLayerIndex - 1);
    pixelGrid = pixelLayers[activeLayerIndex].grid;
    undoStack = []; redoStack = [];
    renderLayerList(); renderDrawCanvas();
  });
  const moveActiveLayer = delta => {
    const next = activeLayerIndex + delta;
    if (next < 0 || next >= pixelLayers.length) return;
    syncActiveLayerGrid();
    [pixelLayers[activeLayerIndex], pixelLayers[next]] = [pixelLayers[next], pixelLayers[activeLayerIndex]];
    activeLayerIndex = next;
    pixelGrid = pixelLayers[activeLayerIndex].grid;
    renderLayerList(); renderDrawCanvas();
  };
  document.getElementById('btnLayerUp').addEventListener('click', () => moveActiveLayer(1));
  document.getElementById('btnLayerDown').addEventListener('click', () => moveActiveLayer(-1));
  function initPalette() {
    const container = document.getElementById('paletteContainer');
    const picker = document.getElementById('customColorPicker');
    PALETTE.forEach((hex, idx) => {
      const swatch = document.createElement('div');
      swatch.className = 'color-swatch' + (idx === 2 ? ' selected' : ''); swatch.dataset.color = hex;
      swatch.style.backgroundColor = hex;
      swatch.addEventListener('click', () => {
        currentColor = hex;
        setTool('pen');
        document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
        swatch.classList.add('selected');
      });
      container.insertBefore(swatch, picker.closest('.custom-color-swatch') || picker);
    });

    picker.addEventListener('input', (e) => {
      currentColor = e.target.value;
      setTool('pen');
      document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
    });
  }

  function syncPaletteSelection(color) {
    const norm = String(color).toLowerCase();
    let matched = false;
    document.querySelectorAll('#paletteContainer .color-swatch').forEach(sw => {
      const isMatch = (sw.dataset.color || '').toLowerCase() === norm;
      sw.classList.toggle('selected', isMatch);
      if (isMatch) matched = true;
    });
    const picker = document.getElementById('customColorPicker');
    if (picker) picker.value = norm;
    const wrap = picker && picker.closest('.custom-color-swatch');
    if (wrap) wrap.classList.toggle('selected', !matched);
  }
  function setTool(tool) {
    currentTool = tool;
    drawCanvas.dataset.tool = tool;
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
  }

  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => setTool(btn.dataset.tool));
  });
  function transformActiveLayer(fn) {
    undoStack.push(cloneGrid(pixelGrid)); redoStack = [];
    pixelGrid = fn(pixelGrid);
    if (pixelLayers[activeLayerIndex]) pixelLayers[activeLayerIndex].grid = pixelGrid;
    renderDrawCanvas();
  }
  document.getElementById('btnFlipH').addEventListener('click', () => transformActiveLayer(g => g.map(row => [...row].reverse())));
  document.getElementById('btnFlipV').addEventListener('click', () => transformActiveLayer(g => [...g].reverse().map(row => [...row])));
  function scaleActiveLayer(factor) {
    transformActiveLayer(g => {
      let minX = gridW, minY = gridH, maxX = -1, maxY = -1;
      g.forEach((row, y) => row.forEach((v, x) => { if (v) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); } }));
      if (maxX < 0) return g;
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      const out = createEmptyGrid(gridW, gridH);
      for (let y = 0; y < gridH; y++) for (let x = 0; x < gridW; x++) {
        const sx = Math.round(cx + (x - cx) / factor), sy = Math.round(cy + (y - cy) / factor);
        if (sx >= 0 && sx < gridW && sy >= 0 && sy < gridH) out[y][x] = g[sy][sx];
      }
      return out;
    });
  }
  function resetCanvasView() { editorZoom = 1; editorPanX = 0; editorPanY = 0; applyEditorTransform(); }
  document.getElementById('btnResetCanvasView').addEventListener('click', resetCanvasView);
  document.getElementById('layerToolRail').addEventListener('pointerdown', e => e.stopPropagation());
  document.getElementById('canvasHelpPanel').addEventListener('pointerdown', e => e.stopPropagation());
  document.getElementById('btnCanvasHelp').addEventListener('click', () => {
    const panel = document.getElementById('canvasHelpPanel');
    panel.style.display = panel.style.display === 'none' ? '' : 'none';
  });
  document.getElementById('btnCloseCanvasHelp').addEventListener('click', () => document.getElementById('canvasHelpPanel').style.display = 'none');
  let twoFingerTapAt = 0;
  let lastMiddleClickAt = 0, lastCanvasTapAt = 0, canvasLongPressTimer = null, altPicking = false;
  canvasViewport.addEventListener('pointerdown', e => {
    if (e.button === 1) {
      const now = Date.now();
      if (now - lastMiddleClickAt < 400) resetCanvasView();
      lastMiddleClickAt = now;
    }
    if (e.pointerType === 'touch') {
      const now = Date.now();
      if (now - lastCanvasTapAt < 350 && activePointers.size <= 1) resetCanvasView();
      lastCanvasTapAt = now;
      clearTimeout(canvasLongPressTimer);
      canvasLongPressTimer = setTimeout(() => {
        if (isDrawingStroke) {
          if (undoStack.length) { pixelGrid = undoStack.pop(); syncActiveLayerGrid(); }
          isDrawingStroke = false;
          const rect = drawCanvas.getBoundingClientRect();
          const gx = Math.floor((e.clientX - rect.left) / rect.width * gridW);
          const gy = Math.floor((e.clientY - rect.top) / rect.height * gridH);
          const picked = compositePixelGrid()[gy] && compositePixelGrid()[gy][gx];
          if (picked) { currentColor = picked; syncPaletteSelection(picked); }
          renderDrawCanvas();
        }
      }, 450);
    }
  });
  canvasViewport.addEventListener('pointerup', () => clearTimeout(canvasLongPressTimer));
  canvasViewport.addEventListener('pointermove', () => clearTimeout(canvasLongPressTimer));
  document.addEventListener('keydown', e => {
    const creatorOpen = document.getElementById('creatorModal') && document.getElementById('creatorModal').classList.contains('open');
    if (!creatorOpen) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      document.getElementById(e.shiftKey ? 'btnRedo' : 'btnUndo').click();
    }
    if (e.key === 'Alt') { altPicking = true; drawCanvas.dataset.tool = 'picker'; }
  });
  document.addEventListener('keyup', e => { if (e.key === 'Alt') { altPicking = false; drawCanvas.dataset.tool = currentTool; } });
  document.getElementById('btnRailSide').addEventListener('click', () => {
    document.getElementById('layerToolRail').classList.toggle('left');
    document.getElementById('drawingToolsArea').classList.toggle('left'); const pal=document.getElementById('paletteContainer'); if(pal) pal.classList.toggle('left');
  });
  // 工具搬入畫框，與圖層工具同一邊
  (() => {
    const area = document.getElementById('drawingToolsArea');
    canvasViewport.appendChild(area);
    area.addEventListener('pointerdown', e => e.stopPropagation());
    const pageBtn = document.createElement('button');
    pageBtn.type = 'button'; pageBtn.id = 'btnToolPage'; pageBtn.className = 'rail-btn';
    pageBtn.setAttribute('aria-label', '切換工具頁');
    pageBtn.textContent = '⇥';
    let page = 0;
    area.dataset.page = '0';
    const pageNames = ['工具', '顏色', '圖層'];
    const syncPageBtn = () => pageBtn.setAttribute('aria-label', `目前係${pageNames[page]}頁，撳掣切換去${pageNames[(page + 1) % 3]}頁`);
    syncPageBtn();
    pageBtn.addEventListener('click', () => { page = (page + 1) % 3; area.dataset.page = String(page); syncPageBtn(); });
    area.appendChild(pageBtn);
    // 電腦版：顏色放底部中間；圖層變成最頂純色圖標掣，撳開圖層頁
    if (window.matchMedia('(min-width: 821px)').matches) {
      const palette = document.getElementById('paletteContainer');
      palette.classList.add('palette-bottom');
      canvasViewport.appendChild(palette);
      palette.addEventListener('pointerdown', e => e.stopPropagation()); palette.addEventListener('wheel', e => e.stopPropagation(), {passive:true});
      const layerPanel = area.querySelector('.layer-panel');
      layerPanel.classList.add('layer-popup');
      layerPanel.style.display = 'none';
      canvasViewport.appendChild(layerPanel);
      layerPanel.addEventListener('pointerdown', e => e.stopPropagation());
      const layerBtn = document.createElement('button');
      layerBtn.type = 'button'; layerBtn.id = 'btnOpenLayers'; layerBtn.className = 'rail-btn';
      layerBtn.setAttribute('aria-label', '圖層');
      layerBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5z" fill="#f07d12"/><path d="M3 13l9 5 9-5" fill="none" stroke="#f07d12" stroke-width="2.4" stroke-linejoin="round"/></svg>';
      layerBtn.addEventListener('click', () => {
        layerPanel.style.display = layerPanel.style.display === 'none' ? '' : 'none';
        layerPanel.classList.toggle('left', document.getElementById('layerToolRail').classList.contains('left'));
      });
      const rail = document.getElementById('layerToolRail');
      rail.insertBefore(layerBtn, rail.firstChild);
      const hideBtn = document.createElement('button');
      hideBtn.type = 'button'; hideBtn.id = 'btnHideCreatorTools'; hideBtn.className = 'rail-btn'; hideBtn.setAttribute('aria-label', '隱藏顏色與工具欄');
      hideBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2.5 12C5 7.5 8.4 5 12 5s7 2.5 9.5 7c-2.5 4.5-5.9 7-9.5 7s-7-2.5-9.5-7z" fill="none" stroke="#e86a00" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="#e86a00"/><path d="M4 4l16 16" stroke="#e86a00" stroke-width="2.2" stroke-linecap="round"/></svg>';
      hideBtn.addEventListener('click', () => { document.body.classList.add('creator-tools-hidden'); showHint('工具欄已隱藏，雙擊畫布即可恢復'); });
      document.getElementById('canvasViewport').addEventListener('dblclick', () => document.body.classList.remove('creator-tools-hidden'));
      rail.appendChild(hideBtn);
      const sizeControls = document.querySelector('.size-controls');
      sizeControls.classList.add('size-popup');
      sizeControls.style.display = 'none';
      canvasViewport.appendChild(sizeControls);
      sizeControls.addEventListener('pointerdown', e => e.stopPropagation());
      const sizeBtn = document.createElement('button');
      sizeBtn.type = 'button'; sizeBtn.className = 'rail-btn'; sizeBtn.setAttribute('aria-label', '畫布尺寸');
      sizeBtn.textContent = '▦';
      sizeBtn.addEventListener('click', () => {
        sizeControls.style.display = sizeControls.style.display === 'none' ? '' : 'none';
        sizeControls.classList.toggle('left', rail.classList.contains('left'));
      });
      rail.insertBefore(sizeBtn, hideBtn);
    }
  })();

  // 點擊左右對稱立即顯示或隱藏正中央紅色對稱線
  document.getElementById('btnToggleMirror').addEventListener('click', (e) => {
    mirrorMode = !mirrorMode;
    e.target.classList.toggle('active', mirrorMode);
    renderDrawCanvas();
  });

  // 自動描邊：以所有可見圖層合成的輪廓為準，描邊寫入目前圖層，顏色用目前選取色
  document.getElementById('btnAutoOutline').addEventListener('click', () => {
    const composite = compositePixelGrid();
    const { grid: outlined, added } = outlineGrid(composite, currentColor);
    if (!added) { showHint('沒有可描邊的位置：請先繪製內容，並在輪廓外留一格空間'); return; }
    undoStack.push(cloneGrid(pixelGrid)); redoStack = [];
    const next = cloneGrid(pixelGrid);
    for (let y = 0; y < gridH; y++) for (let x = 0; x < gridW; x++) {
      if (!composite[y][x] && outlined[y][x]) next[y][x] = outlined[y][x];
    }
    pixelGrid = next; syncActiveLayerGrid();
    if (pixelLayers[activeLayerIndex] && !pixelLayers[activeLayerIndex].visible) {
      pixelLayers[activeLayerIndex].visible = true; renderLayerList();
    }
    renderDrawCanvas();
  });

  // 復原（Undo）與下一筆（Redo）
  document.getElementById('btnUndo').addEventListener('click', () => {
    if (undoStack.length > 0) {
      redoStack.push(cloneGrid(pixelGrid));
      pixelGrid = undoStack.pop(); syncActiveLayerGrid();
      renderDrawCanvas();
    }
  });

  document.getElementById('btnRedo').addEventListener('click', () => {
    if (redoStack.length > 0) {
      undoStack.push(cloneGrid(pixelGrid));
      pixelGrid = redoStack.pop(); syncActiveLayerGrid();
      renderDrawCanvas();
    }
  });

  document.getElementById('btnClearCanvas').addEventListener('click', () => {
    undoStack.push(cloneGrid(pixelGrid));
    redoStack = [];
    pixelGrid = createEmptyGrid(gridW, gridH); syncActiveLayerGrid();
    renderDrawCanvas();
  });

  function resizePixelGrid(newW, newH) {
    newW = Math.max(8, Math.min(32, Math.floor(newW)));
    newH = Math.max(8, Math.min(32, Math.floor(newH)));
    const nextGrid = createEmptyGrid(newW, newH);
    const offsetX = Math.floor((newW - gridW) / 2);
    const offsetY = Math.floor((newH - gridH) / 2);

    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const nx = x + offsetX;
        const ny = y + offsetY;
        if (nx >= 0 && nx < newW && ny >= 0 && ny < newH) {
          nextGrid[ny][nx] = pixelGrid[y][x];
        }
      }
    }
    syncActiveLayerGrid();
    pixelLayers.forEach(layer => {
      const resized = createEmptyGrid(newW, newH);
      for (let y = 0; y < gridH; y++) for (let x = 0; x < gridW; x++) {
        const nx = x + offsetX, ny = y + offsetY;
        if (nx >= 0 && nx < newW && ny >= 0 && ny < newH) resized[ny][nx] = layer.grid[y][x];
      }
      layer.grid = resized;
    });
    gridW = newW;
    gridH = newH;
    pixelGrid = pixelLayers[activeLayerIndex].grid;
    undoStack = [];
    redoStack = [];

    document.getElementById('customWidthInput').value = gridW;
    document.getElementById('customHeightInput').value = gridH;
    document.querySelectorAll('.size-preset').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.w) === gridW && Number(btn.dataset.h) === gridH);
    });

    fitDrawCanvasToViewport();
    renderDrawCanvas();
  }

  document.querySelectorAll('.size-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      resizePixelGrid(Number(btn.dataset.w), Number(btn.dataset.h));
    });
  });

  document.getElementById('btnApplyCustomSize').addEventListener('click', () => {
    const w = Number(document.getElementById('customWidthInput').value) || 16;
    const h = Number(document.getElementById('customHeightInput').value) || 16;
    resizePixelGrid(w, h);
  });

  function fitDrawCanvasToViewport() {
    const rect = canvasViewport.getBoundingClientRect();
    // 手機版：頂部橫排工具（約58px）同底部工具橫條（約124px）唔可以遮畫布，
    // 預留嗰啲空間，畫布喺剩餘範圍正中；桌面版維持原本置中。
    const mobile = window.matchMedia('(max-width: 820px)').matches;
    const reserveTop = mobile ? 66 : 0;
    const reserveBottom = mobile ? 132 : 0;
    drawCanvas.style.marginTop = reserveTop + 'px';
    drawCanvas.style.marginBottom = reserveBottom + 'px';
    const availW = Math.max(160, rect.width - 24);
    const availH = Math.max(160, rect.height - reserveTop - reserveBottom - 8);
    const cellSize = Math.max(6, Math.floor(Math.min(availW / gridW, availH / gridH)));
    drawCanvas.width = gridW * cellSize;
    drawCanvas.height = gridH * cellSize;
    applyEditorTransform();
  }

  function applyEditorTransform() {
    editorZoom = Math.max(0.8, Math.min(4.5, editorZoom));
    drawCanvas.style.transform = `translate(${editorPanX}px, ${editorPanY}px) scale(${editorZoom})`;
  }

  document.getElementById('btnExpandCanvas').addEventListener('click', () => {
    document.getElementById('creatorModal').classList.add('expanded-canvas-mode');
    setTimeout(() => {
      fitDrawCanvasToViewport();
      renderDrawCanvas();
    }, 30);
  });

  document.getElementById('btnCollapseCanvas').addEventListener('click', () => {
    document.getElementById('creatorModal').classList.remove('expanded-canvas-mode');
    editorZoom = 1;
    editorPanX = 0;
    editorPanY = 0;
    setTimeout(() => {
      fitDrawCanvasToViewport();
      renderDrawCanvas();
    }, 30);
  });

  function renderDrawCanvas() {
    const cw = drawCanvas.width;
    const ch = drawCanvas.height;
    const cellW = cw / gridW;
    const cellH = ch / gridH;

    drawCtx.clearRect(0, 0, cw, ch);

    const composite = compositePixelGrid();
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        if (composite[y][x]) {
          drawCtx.fillStyle = composite[y][x];
          drawCtx.fillRect(Math.floor(x * cellW), Math.floor(y * cellH), Math.ceil(cellW), Math.ceil(cellH));
        }
      }
    }

    if (currentTool === 'move') {
      const bb = layerBBox();
      if (bb) {
        drawCtx.strokeStyle = '#ff5d8f'; drawCtx.lineWidth = 2; drawCtx.setLineDash([6, 4]);
        drawCtx.strokeRect(bb.minX * cellW, bb.minY * cellH, (bb.maxX - bb.minX + 1) * cellW, (bb.maxY - bb.minY + 1) * cellH);
        drawCtx.setLineDash([]);
        drawCtx.fillStyle = '#ff5d8f';
        drawCtx.fillRect((bb.maxX + 1) * cellW - 7, (bb.maxY + 1) * cellH - 7, 14, 14);
        drawCtx.fillStyle = '#fff'; drawCtx.font = 'bold 11px sans-serif'; drawCtx.textAlign = 'center';
        drawCtx.fillText('↘', (bb.maxX + 1) * cellW, (bb.maxY + 1) * cellH + 4);
      }
    }
    drawCtx.strokeStyle = 'rgba(61, 44, 46, 0.16)';
    drawCtx.lineWidth = 1;
    for (let x = 0; x <= gridW; x++) {
      drawCtx.beginPath();
      drawCtx.moveTo(x * cellW, 0);
      drawCtx.lineTo(x * cellW, ch);
      drawCtx.stroke();
    }
    for (let y = 0; y <= gridH; y++) {
      drawCtx.beginPath();
      drawCtx.moveTo(0, y * cellH);
      drawCtx.lineTo(cw, y * cellH);
      drawCtx.stroke();
    }

    // 啟用左右對稱時立即在正中央繪製紅色對稱線
    if (mirrorMode) {
      drawCtx.save();
      drawCtx.strokeStyle = '#ff1e42';
      drawCtx.lineWidth = 2.5;
      drawCtx.beginPath();
      drawCtx.moveTo(cw / 2, 0);
      drawCtx.lineTo(cw / 2, ch);
      drawCtx.stroke();
      drawCtx.restore();
    }
  }


  function layerBBox() {
    let minX = gridW, minY = gridH, maxX = -1, maxY = -1;
    pixelGrid.forEach((row, y) => row.forEach((v, x) => { if (v) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); } }));
    return maxX < 0 ? null : { minX, minY, maxX, maxY };
  }
  let transformDrag = null;
  function handleLayerTransformDrag(gx, gy) {
    const layer = pixelLayers[activeLayerIndex];
    if (!layer.overflow) layer.overflow = {};
    if (!transformDrag) {
      const bb = layerBBox(); if (!bb) return;
      const onHandle = gx >= bb.maxX && gy >= bb.maxY;
      transformDrag = { mode: onHandle ? 'scale' : 'move', startX: gx, startY: gy, bb,
        snapshot: cloneGrid(pixelGrid), overflowSnapshot: { ...layer.overflow } };
      return;
    }
    const dx = gx - transformDrag.startX, dy = gy - transformDrag.startY;
    if (transformDrag.mode === 'move') {
      const all = {};
      transformDrag.snapshot.forEach((row, y) => row.forEach((v, x) => { if (v) all[(x + dx) + ',' + (y + dy)] = v; }));
      Object.entries(transformDrag.overflowSnapshot).forEach(([k, v]) => { const [x, y] = k.split(',').map(Number); all[(x + dx) + ',' + (y + dy)] = v; });
      const out = createEmptyGrid(gridW, gridH); const overflow = {};
      Object.entries(all).forEach(([k, v]) => { const [x, y] = k.split(',').map(Number);
        if (x >= 0 && x < gridW && y >= 0 && y < gridH) out[y][x] = v; else overflow[k] = v; });
      pixelGrid = out; layer.grid = out; layer.overflow = overflow;
    } else {
      const bb = transformDrag.bb;
      const w0 = bb.maxX - bb.minX + 1, h0 = bb.maxY - bb.minY + 1;
      const factor = Math.max(0.2, Math.min(3, (w0 + dx) / w0));
      const out = createEmptyGrid(gridW, gridH); const overflow = {};
      const nw = Math.max(1, Math.round(w0 * factor)), nh = Math.max(1, Math.round(h0 * factor));
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
        const sx = bb.minX + Math.floor(x / factor), sy = bb.minY + Math.floor(y / factor);
        const v = transformDrag.snapshot[sy] && transformDrag.snapshot[sy][sx];
        if (!v) continue;
        const tx = bb.minX + x, ty = bb.minY + y;
        if (tx < gridW && ty < gridH) out[ty][tx] = v; else overflow[tx + ',' + ty] = v;
      }
      pixelGrid = out; layer.grid = out; layer.overflow = overflow;
    }
    renderDrawCanvas();
  }
  function applyPaintAtClientPoint(clientX, clientY) {
    const rect = drawCanvas.getBoundingClientRect();
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    const gx = Math.floor(relX * gridW);
    const gy = Math.floor(relY * gridH);
    if (gx < 0 || gx >= gridW || gy < 0 || gy >= gridH) return;

    if (currentTool === 'move') {
      handleLayerTransformDrag(gx, gy);
      return;
    }
    if (currentTool === 'picker' || altPicking) {
      const picked = compositePixelGrid()[gy][gx];
      if (picked) {
        currentColor = picked; syncPaletteSelection(picked);
        document.getElementById('customColorPicker').value = picked;
        setTool('pen');
      }
      return;
    }

    if (currentTool === 'fill') {
      floodFillGrid(pixelGrid, gx, gy, currentColor);
      renderDrawCanvas();
      return;
    }

    const paintVal = currentTool === 'eraser' ? null : currentColor;
    pixelGrid[gy][gx] = paintVal;
    if (mirrorMode) {
      const mx = gridW - 1 - gx;
      pixelGrid[gy][mx] = paintVal;
    }
    renderDrawCanvas();
  }

  let middlePan = null;
  canvasViewport.addEventListener('wheel', e => {
    e.preventDefault();
    editorZoom += e.deltaY < 0 ? 0.2 : -0.2;
    applyEditorTransform();
  }, { passive: false });
  canvasViewport.addEventListener('pointerdown', (e) => {
    if (e.button === 1) { e.preventDefault(); middlePan = { x: e.clientX, y: e.clientY, panX: editorPanX, panY: editorPanY }; return; }
    if (e.target.closest('#layerToolRail') || e.target.closest('#canvasHelpPanel') || e.target.closest('#btnExpandCanvas')) return;
    canvasViewport.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      isDrawingStroke = true;
      undoStack.push(cloneGrid(pixelGrid));
      redoStack = [];
      if (undoStack.length > 25) undoStack.shift();
      applyPaintAtClientPoint(e.clientX, e.clientY);
    } else if (activePointers.size === 2) {
      if (isDrawingStroke && undoStack.length > 0) {
        pixelGrid = undoStack.pop(); syncActiveLayerGrid();
        renderDrawCanvas();
      }
      isDrawingStroke = false;
      lastMoveCell = null;
      transformDrag = null;
      const pts = Array.from(activePointers.values());
      pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      pinchStartZoom = editorZoom;
      pinchStartMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      pinchStartPan = { x: editorPanX, y: editorPanY };
      twoFingerTapAt = Date.now();
    }
  });

  canvasViewport.addEventListener('pointermove', (e) => {
    if (middlePan) { editorPanX = middlePan.panX + e.clientX - middlePan.x; editorPanY = middlePan.panY + e.clientY - middlePan.y; applyEditorTransform(); return; }
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1 && isDrawingStroke) {
      applyPaintAtClientPoint(e.clientX, e.clientY);
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      editorZoom = pinchStartZoom * (dist / pinchStartDist);
      editorPanX = pinchStartPan.x + (mid.x - pinchStartMid.x);
      editorPanY = pinchStartPan.y + (mid.y - pinchStartMid.y);
      applyEditorTransform();
    }
  });

  function handlePointerEnd(e) {
    middlePan = null;
    if (twoFingerTapAt && Date.now() - twoFingerTapAt < 300 && activePointers.size <= 2) {
      twoFingerTapAt = 0;
      document.getElementById('btnUndo').click();
    }
    activePointers.delete(e.pointerId);
    if (activePointers.size === 0) {
      isDrawingStroke = false;
      transformDrag = null;
    }
  }
  canvasViewport.addEventListener('pointerup', handlePointerEnd);
  canvasViewport.addEventListener('pointercancel', handlePointerEnd);

  canvasViewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    editorZoom += e.deltaY < 0 ? 0.25 : -0.25;
    applyEditorTransform();
  }, { passive: false });

  /* =========================================================
     5. 身高精準校準＋居民同框身高對比框
  ========================================================= */
  const heightSlider = document.getElementById('heightSlider');
  const heightDisplayVal = document.getElementById('heightDisplayVal');
  const heightCompareCanvas = document.getElementById('heightCompareCanvas');
  const heightCompareCtx = heightCompareCanvas.getContext('2d');

  function renderHeightComparison() {
    const newHeightCm = Number(heightSlider.value);
    heightDisplayVal.textContent = `${newHeightCm} cm`;

    const cw = heightCompareCanvas.width;
    const ch = heightCompareCanvas.height;
    heightCompareCtx.clearRect(0, 0, cw, ch);

    const maxScaleCm = 240;
    const groundY = ch - 18;
    const usableH = ch - 30;

    [50, 100, 150, 200].forEach(cm => {
      const y = Math.round(groundY - (cm / maxScaleCm) * usableH);
      heightCompareCtx.strokeStyle = 'rgba(61, 44, 46, 0.2)';
      heightCompareCtx.lineWidth = 1;
      heightCompareCtx.beginPath();
      heightCompareCtx.moveTo(0, y);
      heightCompareCtx.lineTo(cw, y);
      heightCompareCtx.stroke();

      heightCompareCtx.fillStyle = '#6e5d5f';
      heightCompareCtx.font = '10px "Noto Sans TC", sans-serif';
      heightCompareCtx.fillText(`${cm}cm`, 4, y - 2);
    });

    const existingSample = visibleResidents().filter(r => r.id !== editingResidentId).sort((a,b) => Math.abs(a.heightCm - newHeightCm) - Math.abs(b.heightCm - newHeightCm)).slice(0, 2);
    const hintEl = document.getElementById('heightCompareHint');
    if (existingSample.length === 0) {
      hintEl.textContent = '目前島上尚無其他居民，此處顯示標準公分刻度';
    } else {
      hintEl.textContent = `最多同框三人：${existingSample.length} 位現有居民＋正在設定的一位；人多時自動挑身高最接近的 2 位`;
    }

    const items = [
      ...existingSample.map(r => ({
        label: getDisplayName(r),
        heightCm: r.heightCm,
        grid: r.grid,
        w: r.gridW,
        h: r.gridH,
        isNew: false
      })),
      {
        label: editingResidentId ? '編輯中' : (creatingSelfMode ? '你（新）' : '新居民'),
        heightCm: newHeightCm,
        grid: compositePixelGrid(),
        w: gridW,
        h: gridH,
        isNew: true
      }
    ];

    const slotW = (cw - 44) / items.length;
    items.forEach((item, idx) => {
      const centerX = 38 + slotW * idx + slotW / 2;
      const drawH = Math.max(16, Math.round((item.heightCm / maxScaleCm) * usableH));
      const aspect = item.w / item.h;
      const drawW = Math.max(14, Math.round(drawH * aspect));
      const drawX = Math.round(centerX - drawW / 2);
      const drawY = Math.round(groundY - drawH);

      if (item.isNew) {
        heightCompareCtx.strokeStyle = '#ff8c42';
        heightCompareCtx.lineWidth = 2;
        heightCompareCtx.strokeRect(drawX - 3, drawY - 3, drawW + 6, drawH + 5);
      }

      drawPixelSprite(heightCompareCtx, item.grid, item.w, item.h, drawX, drawY, drawW, drawH);

      heightCompareCtx.fillStyle = item.isNew ? '#d97706' : '#2b2122';
      heightCompareCtx.font = 'bold 10px "Noto Sans TC", sans-serif';
      heightCompareCtx.textAlign = 'center';
      const shortLabel = item.label.length > 5 ? item.label.slice(0,5) + '…' : item.label;
      heightCompareCtx.fillText(`${shortLabel} ${item.heightCm}cm`, centerX, ch - 4);
    });
    heightCompareCtx.textAlign = 'left';
  }

  heightSlider.addEventListener('input', renderHeightComparison);

  const pixelSpriteCache = new WeakMap();
  function cachedPixelSprite(grid, gw, gh) {
    if (!Array.isArray(grid) || !gw || !gh) return null;
    const cached = pixelSpriteCache.get(grid);
    if (cached && cached.gw === gw && cached.gh === gh) return cached.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = gw; canvas.height = gh;
    const c = canvas.getContext('2d');
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const col = grid[y]?.[x];
      if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); }
    }
    pixelSpriteCache.set(grid, { gw, gh, canvas });
    return canvas;
  }
  function drawPixelSprite(ctx, grid, gw, gh, dx, dy, dw, dh) {
    const sprite = cachedPixelSprite(grid, gw, gh);
    if (!sprite) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, Math.floor(dx), Math.floor(dy), Math.max(1, Math.ceil(dw)), Math.max(1, Math.ceil(dh)));
  }

  /* =========================================================
     6. 角色建立流程（含性取向多選）
  ========================================================= */
  const creatorModal = document.getElementById('creatorModal');

  function setTraitSliders(traits) {
    const values = traits || { speed: 4, speech: 4, express: 5, logic: 5, social: 5 };
    document.getElementById('traitSpeed').value = values.speed ?? 4;
    document.getElementById('traitSpeech').value = values.speech ?? 4;
    document.getElementById('traitExpress').value = values.express ?? 5;
    document.getElementById('traitLogic').value = values.logic ?? 5;
    document.getElementById('traitSocial').value = values.social ?? 5;
  }

  function syncCanvasSizeControls() {
    document.querySelectorAll('.size-preset').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.w) === gridW && Number(btn.dataset.h) === gridH);
    });
    document.getElementById('customWidthInput').value = gridW;
    document.getElementById('customHeightInput').value = gridH;
  }

  function renderFoodMultiSelect(containerId, selected, other, emptyText, onChange) {
    const container = document.getElementById(containerId);
    const summary = selected.size === 0 ? emptyText : selected.size === 1 ? (() => { const f = giftById([...selected][0]); return `${f.icon || '🍽️'} ${f.name}`; })() : `多選（${selected.size}樣）`;
    container.innerHTML = `<button type="button" class="food-multi-button"><span>${escapeHtml(summary)}</span><b>▾</b></button>
      <div class="food-multi-panel">${FOOD_ITEMS.map(food => `<label class="food-multi-option ${other.has(food.id) ? 'disabled' : ''}">
        <input type="checkbox" value="${food.id}" ${selected.has(food.id) ? 'checked' : ''} ${other.has(food.id) ? 'disabled' : ''}>
        <span class="food-option-icon">${food.icon || '🍽️'}</span><span>${escapeHtml(food.name)}</span>
      </label>`).join('')}</div>`;
    container.querySelector('.food-multi-button').addEventListener('click', event => {
      event.stopPropagation();
      document.querySelectorAll('.food-multi-select.open').forEach(item => { if (item !== container) item.classList.remove('open'); });
      container.classList.toggle('open');
    });
    container.querySelectorAll('input[type="checkbox"]').forEach(input => input.addEventListener('change', () => {
      if (input.checked) { selected.add(input.value); other.delete(input.value); }
      else selected.delete(input.value);
      onChange();
    }));
  }
  function renderFavoriteFoodPills() {
    renderFoodMultiSelect('favoriteFoodSelect', selectedFavoriteFoods, selectedDislikedFoods, '沒有特別喜歡', renderFavoriteFoodPills);
    renderFoodMultiSelect('dislikedFoodSelect', selectedDislikedFoods, selectedFavoriteFoods, '沒有特別討厭', renderFavoriteFoodPills);
  }
  document.addEventListener('click', event => { if (!event.target.closest('.food-multi-select')) document.querySelectorAll('.food-multi-select.open').forEach(item => item.classList.remove('open')); });
  function renderMoveStylePills() {
    const container = document.getElementById('moveStyleGroup');
    container.innerHTML = MOVE_STYLES.map(style => `<div class="radio-pill move-pill ${style.id === selectedMoveStyle ? 'active' : ''}" data-move="${style.id}">${style.name}</div>`).join('');
    container.querySelectorAll('.move-pill').forEach(pill => pill.addEventListener('click', () => { selectedMoveStyle = pill.dataset.move; renderMoveStylePills(); }));
  }
  function renderResidentGroupChoices() {
    const container = document.getElementById('residentGroupList');
    if (groups.length === 0) {
      container.innerHTML = '<span class="empty-note">尚未有平行島；可以在底部「平行島分組」建立。</span>';
      return;
    }
    container.innerHTML = groups.map(group => `
      <label class="checkbox-pill">
        <input type="checkbox" data-resident-group="${escapeHtml(group.id)}" ${selectedGroupIds.has(group.id) ? 'checked' : ''} />
        ${escapeHtml(group.name)}
      </label>
    `).join('');
    container.querySelectorAll('[data-resident-group]').forEach(input => {
      input.addEventListener('change', () => {
        if (input.checked) selectedGroupIds.add(input.dataset.residentGroup);
        else selectedGroupIds.delete(input.dataset.residentGroup);
      });
    });
  }

  function applySelectedGroupsToResident(residentId) {
    groups.forEach(group => {
      const shouldInclude = selectedGroupIds.has(group.id);
      const included = group.memberIds.includes(residentId);
      if (shouldInclude && !included) group.memberIds.push(residentId);
      if (!shouldInclude && included) group.memberIds = group.memberIds.filter(id => id !== residentId);
    });
  }

  function equalizeCreatorRails() {
    // 轉方向／視窗大小改變時，畫布要跟住新尺寸重新置中（手機同桌面都係）
    if (creatorModal.classList.contains('open')) { fitDrawCanvasToViewport(); renderDrawCanvas(); }
    if (!window.matchMedia('(min-width: 821px)').matches) return;
    const rail = document.getElementById('layerToolRail');
    const area = document.getElementById('drawingToolsArea');
    if (!rail || !area) return;
    rail.style.height = 'auto'; area.style.height = 'auto';
    const h = Math.max(rail.offsetHeight, area.offsetHeight);
    rail.style.height = h + 'px'; area.style.height = h + 'px';
  }
  window.addEventListener('resize', equalizeCreatorRails);
  function openCreator(isSelf = false, residentToEdit = null) {
    editingResidentId = residentToEdit ? residentToEdit.id : null;
    editorPersonalityDirty = false;
    creatingSelfMode = residentToEdit ? Boolean(residentToEdit.isSelf) : isSelf;
    creatorModal.classList.toggle('expanded-canvas-mode', !residentToEdit);
    creatorModal.classList.add('open');
    setTimeout(() => { fitDrawCanvasToViewport(); renderDrawCanvas(); equalizeCreatorRails(); }, 40);

    const titleEl = document.getElementById('creatorModalTitle');
    const nameLabel = document.getElementById('nameLabel');
    const nameInput = document.getElementById('residentNameInput');
    const finishBtn = document.getElementById('btnFinishCreate');

    if (residentToEdit) {
      titleEl.textContent = `✏️ 編輯居民：${residentToEdit.name}`;
      nameLabel.textContent = residentToEdit.isSelf ? '你的名字（旁白將以「你」稱呼）' : '居民名稱';
      nameInput.placeholder = '請輸入名稱';
      finishBtn.textContent = '💾 儲存修改';
    } else if (creatingSelfMode) {
      titleEl.textContent = '✨ 創造你自己';
      nameLabel.textContent = '你的名字（旁白將以「你」稱呼）';
      nameInput.placeholder = '請輸入你的名字';
      finishBtn.textContent = '🏝️ 完成並入住小島！';
    } else {
      titleEl.textContent = '🎨 創造新居民';
      nameLabel.textContent = '居民名稱';
      nameInput.placeholder = '請輸入居民名稱（例如：小星、阿橘）';
      finishBtn.textContent = '🏝️ 完成並入住小島！';
    }

    nameInput.value = residentToEdit ? residentToEdit.name : '';
    gridW = residentToEdit ? residentToEdit.gridW : 16;
    gridH = residentToEdit ? residentToEdit.gridH : 16;
    pixelGrid = residentToEdit ? cloneGrid(residentToEdit.grid) : createEmptyGrid(16, 16);
    pixelLayers = [{ name: '圖層 1', visible: true, grid: pixelGrid }];
    activeLayerIndex = 0;
    renderLayerList();
    undoStack = [];
    redoStack = [];
    editorZoom = 1;
    editorPanX = 0;
    editorPanY = 0;
    heightSlider.value = residentToEdit ? residentToEdit.heightCm : 160;
    setTraitSliders(residentToEdit ? (residentToEdit.traits || (residentToEdit.personality && residentToEdit.personality.traits)) : null);
    syncCanvasSizeControls();

    // 預設女性；編輯舊居民時載入其原本設定
    selectedPronoun = residentToEdit ? residentToEdit.pronoun : 'she';
    syncPronounPills();
    selectedAttractions = new Set(residentToEdit ? normalizeAttractions(residentToEdit.attractions) : ['women']);
    syncAttractionPills();
    selectedFavoriteFoods = new Set(residentToEdit ? residentFavoriteFoods(residentToEdit) : []);
    selectedDislikedFoods = new Set(residentToEdit ? residentDislikedFoods(residentToEdit) : []);
    renderFavoriteFoodPills();
    selectedMoveStyle = residentToEdit ? normalizeMoveStyle(residentToEdit.moveStyle) : 'normal';
    renderMoveStylePills();
    setBirthInputs(residentToEdit ? residentToEdit.birth : null);
    selectedGroupIds = new Set(residentToEdit
      ? groups.filter(g => g.memberIds.includes(residentToEdit.id)).map(g => g.id)
      : (currentWorldId !== 'all' ? [currentWorldId] : []));
    renderResidentGroupChoices();

    switchCreatorStep(1);
    setTimeout(() => {
      fitDrawCanvasToViewport();
      renderDrawCanvas();
      calculatePersonality();
    }, 20);
  }

  function openResidentEditor(residentId) {
    const resident = residents.find(r => r.id === residentId);
    if (!resident) return;
    document.getElementById('rosterModal').classList.remove('open');
    openCreator(false, resident);
  }

  function setBirthInputs(birth) {
    const b = normalizeBirth(birth);
    document.getElementById('birthYearInput').value = b && b.yearKnown ? b.year : '';
    document.getElementById('birthMonthInput').value = b && b.month ? b.month : '';
    document.getElementById('birthDayInput').value = b && b.day ? b.day : '';
    document.getElementById('ageInput').value = b && !b.yearKnown ? (residentAge({ birth: b }) ?? '') : '';
    syncBirthPreview();
  }
  // 回傳 { birth } 或 { error }；全部留空 = 未設定
  function readBirthInputs() {
    const yearRaw = document.getElementById('birthYearInput').value.trim();
    const monthRaw = document.getElementById('birthMonthInput').value.trim();
    const dayRaw = document.getElementById('birthDayInput').value.trim();
    const ageRaw = document.getElementById('ageInput').value.trim();
    if (!yearRaw && !monthRaw && !dayRaw && !ageRaw) return { birth: null };
    const month = monthRaw ? Number(monthRaw) : null;
    const day = dayRaw ? Number(dayRaw) : null;
    if ((month === null) !== (day === null)) return { error: '生日月份與日期請一併填寫，或兩者都留空。' };
    if (month !== null && (month < 1 || month > 12 || day < 1 || day > [31,29,31,30,31,30,31,31,30,31,30,31][month-1])) {
      return { error: '生日日期不正確，請檢查月份與日期。' };
    }
    const today = new Date();
    if (yearRaw) {
      const year = Number(yearRaw);
      if (!Number.isInteger(year) || year < 1900 || year > today.getFullYear()) return { error: '出生年份不正確。' };
      return { birth: normalizeBirth({ year, month, day, yearKnown: true }) };
    }
    if (ageRaw) {
      const age = Number(ageRaw);
      if (!Number.isInteger(age) || age < 0 || age > 150) return { error: '年齡請填 0–150 之間的整數。' };
      // 推算出生年：今年生日未到就再減一年，之後年齡隨生日自動增長
      const passed = month !== null && (today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day));
      const year = today.getFullYear() - age - (month !== null && !passed ? 1 : 0);
      return { birth: normalizeBirth({ year, month, day, yearKnown: false }) };
    }
    // 只填生日月日亦可：年齡不顯示，星座照計
    return { birth: normalizeBirth({ year: null, month, day, yearKnown: false }) };
  }
  function syncBirthPreview() {
    const el = document.getElementById('birthPreview');
    const { birth, error } = readBirthInputs();
    el.textContent = error ? '' : (birth ? birthLabel({ birth }) : '');
  }
  ['birthYearInput','birthMonthInput','birthDayInput','ageInput'].forEach(id => {
    document.getElementById(id).addEventListener('input', syncBirthPreview);
  });

  function syncAttractionPills() {
    document.querySelectorAll('.attr-pill').forEach(p => {
      p.classList.toggle('active', selectedAttractions.has(p.dataset.attr));
    });
  }

  document.querySelectorAll('.attr-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      const val = pill.dataset.attr;
      if (selectedAttractions.has(val)) {
        selectedAttractions.delete(val);
      } else {
        selectedAttractions.add(val);
      }
      // 三項都不選 = 無取向，容許空集合
      syncAttractionPills();
    });
  });

  function syncPronounPills() {
    document.querySelectorAll('#pronounGroup .radio-pill').forEach(p => {
      p.classList.toggle('active', p.dataset.val === selectedPronoun);
    });
  }

  function switchCreatorStep(step) {
    const s1 = document.getElementById('step1Section');
    const s2 = document.getElementById('step2Section');
    const t1 = document.getElementById('tabStep1');
    const t2 = document.getElementById('tabStep2');

    if (step === 1) {
      s1.style.display = 'block';
      s2.style.display = 'none';
      t1.classList.add('active');
      t2.classList.remove('active');
      fitDrawCanvasToViewport();
      renderDrawCanvas();
    } else {
      s1.style.display = 'none';
      s2.style.display = 'block';
      t1.classList.remove('active');
      t2.classList.add('active');
      renderHeightComparison();
      calculatePersonality();
    }
  }

  document.getElementById('tabStep1').addEventListener('click', () => switchCreatorStep(1));
  document.getElementById('tabStep2').addEventListener('click', () => switchCreatorStep(2));
  document.getElementById('btnNextToStep2').addEventListener('click', () => switchCreatorStep(2));
  document.getElementById('btnBackToStep1').addEventListener('click', () => switchCreatorStep(1));
  document.getElementById('btnCloseCreator').addEventListener('click', () => {
    creatorModal.classList.remove('open', 'expanded-canvas-mode');
    editingResidentId = null;
    pendingResidentImports.length = 0;
  });

  document.querySelectorAll('#pronounGroup .radio-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      selectedPronoun = pill.dataset.val;
      syncPronounPills();
    });
  });

  function hasAnyPixel(grid) {
    return grid.some(row => row.some(cell => cell !== null));
  }

  document.getElementById('btnFinishCreate').addEventListener('click', () => {
    const finalGrid = compositePixelGrid();
    if (!hasAnyPixel(finalGrid)) {
      gameAlert('請先在畫布上畫出角色的外觀！');
      switchCreatorStep(1);
      return;
    }

    const rawName = document.getElementById('residentNameInput').value.trim();
    const heightCm = Number(heightSlider.value);
    const calculatedPersonality = calculatePersonality();
    const attractionsArr = Array.from(selectedAttractions);
    const birthResult = readBirthInputs();
    if (birthResult.error) { gameAlert(birthResult.error); return; }

    if (editingResidentId) {
      const resident = residents.find(r => r.id === editingResidentId);
      if (!resident) return;
      const oldName = resident.name;
      resident.name = rawName || oldName;
      resident.pronoun = selectedPronoun;
      resident.attractions = attractionsArr;
      resident.favoriteFoods = [...selectedFavoriteFoods];
      resident.dislikedFoods = [...selectedDislikedFoods];
      delete resident.favoriteFood; delete resident.dislikedFood;
      resident.moveStyle = selectedMoveStyle;
      resident.heightCm = heightCm;
      resident.birth = birthResult.birth;
      // 舊存檔未有性格滑桿數值；未郁過滑桿就保留原本性格，避免一開編輯就被改寫
      if (editorPersonalityDirty || resident.traits) {
        resident.personality = calculatedPersonality;
        resident.traits = calculatedPersonality.traits;
      }
      resident.grid = cloneGrid(finalGrid);
      resident.gridW = gridW;
      resident.gridH = gridH;
      applySelectedGroupsToResident(resident.id);
      editingResidentId = null;
      creatorModal.classList.remove('open', 'expanded-canvas-mode');
      refreshWorldUI();
      if (displayResidentId()) {
        const displayed = residents.find(r => r.id === displayResidentId());
        if (!displayed || !isResidentInWorld(displayed)) {
          releaseSelectedResident();
          followedResidentId = null;
          document.getElementById('followCard').classList.remove('visible');
        } else {
          updateFollowCard();
        }
      }
      addLog(`✏️ 已更新居民「<strong>${escapeHtml(resident.name)}</strong>」的資料。`);
      saveIslandState();
      return;
    }

    if (residents.length >= residentCap()) {
      gameAlert(residentCapMessage());
      return;
    }
    const finalName = rawName || (creatingSelfMode ? '我' : `居民${residents.length + 1}號`);
    const personality = calculatedPersonality;
    const startPoint = randomIslandPoint(0.68);
    const startX = startPoint.x;
    const startY = startPoint.y;
    const newResident = {
      id: 'res_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      name: finalName,
      isSelf: creatingSelfMode,
      pronoun: selectedPronoun,
      attractions: attractionsArr,
      favoriteFoods: [...selectedFavoriteFoods],
      dislikedFoods: [...selectedDislikedFoods],
      moveStyle: selectedMoveStyle,
      heightCm,
      birth: birthResult.birth,
      personality,
      traits: personality.traits,
      grid: cloneGrid(finalGrid),
      gridW,
      gridH,
      x: startX,
      y: startY,
      worldPositions: { all: { x: startX, y: startY } },
      worldRelationships: { all: {} },
      vx: 0,
      vy: 0,
      targetX: startX,
      targetY: startY,
      state: 'idle',
      stateTimer: 1.5,
      actionText: '剛來到小島，正在好奇地四處張望',
      speechBubble: creatingSelfMode ? '終於來到我的小島了！' : `大家好，我是${finalName}！`,
      speechTimer: 4.5,
      mood: 85,
      hunger: 80,
      bouncePhase: Math.random() * Math.PI * 2,
      relationships: {}
    };
    if (currentWorldId !== 'all') {
      newResident.worldPositions[currentWorldId] = { x: startX, y: startY };
      newResident.worldRelationships[currentWorldId] = {};
    }

    if (creatingSelfMode) {
      hasPlayerSelf = true;
    }

    residents.push(newResident);
    applySelectedGroupsToResident(newResident.id);
    updatePopulationBadge();
    refreshWorldUI();
    creatorModal.classList.remove('open', 'expanded-canvas-mode');
    if (!isResidentInWorld(newResident)) switchWorld('all');
    followResident(newResident.id);

    if (newResident.isSelf) {
      addLog(`✨ <strong>你</strong>第一次加入小島，正式成為像素小島的居民！`);
    } else {
      addLog(`🏝️ <strong>${escapeHtml(newResident.name)}</strong>第一次加入小島，成為小島的新居民！`);
    }
    saveIslandState();
    if (pendingResidentImports.length) {
      const next = pendingResidentImports.shift();
      setTimeout(() => applyResidentImport(next.name, next.data), 60);
    }
  });

  function updatePopulationBadge() {
    const visibleCount = visibleResidents().length;
    document.getElementById('popBadge').textContent = currentWorldId === 'all'
      ? `居民：${residents.length} 人`
      : `${currentWorldName()}：${visibleCount}／全民島 ${residents.length} 人`;
  }

  /* =========================================================
     7. 開場引導與居民名單
  ========================================================= */
  let guidePerfChoice = null;
  function syncPerfPills() {
    const current = guidePerfChoice || perfMode || recommendedPerfMode();
    document.querySelectorAll('#perfModeGroup .radio-pill').forEach(p => p.classList.toggle('active', p.dataset.perf === current));
    document.querySelectorAll('#perfModeGroupSave .radio-pill').forEach(p => p.classList.toggle('active', p.dataset.perf === (perfMode || recommendedPerfMode())));
    const rec = document.getElementById('perfRecommendText');
    if (rec) rec.textContent = `按你的裝置估計，推薦${perfModeLabel(recommendedPerfMode())}。`;
    const cur = document.getElementById('perfCurrentText');
    if (cur) cur.textContent = `目前居民 ${residents.length} 位；${perfMode ? '目前為' + perfModeLabel(perfMode) : '尚未選擇配置，預設按推薦'}。改為低配置不會刪除現有居民，只會限制新增。`;
  }
  document.querySelectorAll('#perfModeGroup .radio-pill').forEach(p => {
    p.addEventListener('click', () => { guidePerfChoice = p.dataset.perf; syncPerfPills(); });
  });
  document.querySelectorAll('#perfModeGroupSave .radio-pill').forEach(p => {
    p.addEventListener('click', () => { perfMode = p.dataset.perf; guidePerfChoice = perfMode; syncPerfPills(); saveIslandState(); });
  });
  function commitGuidePerfChoice() {
    perfMode = guidePerfChoice || perfMode || recommendedPerfMode();
    syncPerfPills(); saveIslandState();
  }
  syncPerfPills();

  document.getElementById('btnGuideCreateSelf').addEventListener('click', () => {
    commitGuidePerfChoice();
    document.getElementById('guideModal').classList.remove('open');
    openCreator(true);
  });

  document.getElementById('btnGuideCreateOther').addEventListener('click', () => {
    commitGuidePerfChoice();
    document.getElementById('guideModal').classList.remove('open');
    openCreator(false);
  });

  document.getElementById('btnOpenCreator').addEventListener('click', () => {
    if (residents.length >= residentCap()) {
      gameAlert(residentCapMessage());
      return;
    }
    openCreator(false);
  });

  const rosterModal = document.getElementById('rosterModal');

  function openRosterModal() {
    const banner = document.getElementById('selfMissingBanner');
    banner.style.display = hasPlayerSelf ? 'none' : 'flex';

    const container = document.getElementById('rosterContainer');
    if (residents.length === 0) {
      container.innerHTML = '<p style="color:#6e5d5f; grid-column:1/-1; text-align:center;">小島目前沒有任何居民，點擊下方「繪製新居民」開始創造吧！</p>';
    } else {
      container.innerHTML = residents.map(r => {
        const rels = Object.entries(r.relationships || {})
          .map(([otherId, score]) => {
            const other = residents.find(x => x.id === otherId);
            return other ? `${getDisplayName(other)}：${getRelationshipStageFor(r, other, score)}` : null;
          })
          .filter(Boolean)
          .slice(0, 2)
          .join('、');

        return `
          <div class="resident-card" onclick="window.__followResident('${r.id}')" title="跟隨並查看居民資料">
            <canvas id="roster_cv_${r.id}" width="48" height="48"></canvas>
            <div style="font-weight:900; font-size:15px;">
              ${r.isSelf ? `⭐ 你（${escapeHtml(r.name)}）` : escapeHtml(r.name)}
            </div>
            <div style="font-size:12px; color:#6e5d5f;">
              ${getPronounLabel(r.pronoun)} · ${r.heightCm} cm${normalizeBirth(r.birth) ? `<br>${birthLabel(r)}` : ''}
            </div>
            <div style="font-size:11px; color:#ff5d8f; font-weight:700;">
              ${getAttractionsLabel(r.attractions)}
            </div>
            <div style="font-size:11px; color:#9a5b13; font-weight:700;">
              🍽️ 喜歡：${escapeHtml(foodListLabel(residentFavoriteFoods(r), '沒有特別喜歡'))} · 🚫 討厭：${escapeHtml(foodListLabel(residentDislikedFoods(r), '沒有特別討厭'))}${residentGroupNames(r).length ? ` · 🌀 ${escapeHtml(residentGroupNames(r).join('、'))}` : ''}
            </div>
            <div style="font-size:11px; color:#3d2c2e; min-height:16px;">
              ${rels ? '💞 ' + rels : '尚未建立深厚關係'}
            </div>
            <div class="resident-card-actions">
              <button class="pixel-btn small info" onclick="window.__followResident('${r.id}')">🎥 跟隨</button>
              <button class="pixel-btn small primary" onclick="event.stopPropagation(); window.__editResident('${r.id}')">✏️ 編輯</button>
            </div>
          </div>
        `;
      }).join('');

      residents.forEach(r => {
        const cv = document.getElementById(`roster_cv_${r.id}`);
        if (cv) {
          const ctx = cv.getContext('2d');
          drawPixelSprite(ctx, r.grid, r.gridW, r.gridH, 4, 4, 40, 40);
        }
      });
    }
    rosterModal.classList.add('open');
  }

  window.__followResident = (id) => {
    rosterModal.classList.remove('open');
    const resident = residents.find(r => r.id === id);
    if (resident && !isResidentInWorld(resident)) switchWorld('all');
    followResident(id);
  };
  window.__editResident = (id) => openResidentEditor(id);

  function displayResidentId() {
    return selectedResidentId || followedResidentId;
  }

  function stopResidentForInteraction(resident) {
    resident.state = 'idle';
    resident.stateTimer = 999;
    resident.targetItem = null;
    resident.actionText = '已被你叫停，靜靜等待摸頭';
    if (resident.claimedItem) resident.claimedItem.claimedBy = null;
    droppedItems.forEach(item => {
      if (item.claimedBy === resident.id) item.claimedBy = null;
    });
  }

  function setMenuHidden(hidden) {
    document.body.classList.toggle('menu-hidden', hidden);
    if (hidden) { const sp = document.getElementById('soundPanel'); if (sp) sp.style.display = 'none'; }
  }

  let uiHintTimer = null;
  function setUiHidden(hidden, showHint = false) {
    uiHidden = hidden;
    document.body.classList.toggle('ui-hidden', hidden);
    const hint = document.getElementById('uiHiddenHint');
    if (hint) {
      hint.classList.toggle('visible', hidden && showHint);
      if (uiHintTimer) clearTimeout(uiHintTimer);
      if (hidden && showHint) uiHintTimer = setTimeout(() => hint.classList.remove('visible'), 1200);
    }
  }

  let pausedCompanionForPet = null;
  function releaseSelectedResident() {
    const wasPetMode = Boolean(petModeResidentId);
    if (wasPetMode && pausedCompanionForPet) {
      const a = residents.find(r => r.id === pausedCompanionForPet.aId);
      const b = residents.find(r => r.id === pausedCompanionForPet.bId);
      if (a && b && !a.insideBuildingUid && !b.insideBuildingUid) {
        a.companionId = b.id; b.companionId = a.id;
        a.companionUntil = b.companionUntil = performance.now() + pausedCompanionForPet.remainingMs;
        a.state = b.state = 'companion';
        a.stateTimer = b.stateTimer = 2;
      }
      pausedCompanionForPet = null;
    }
    const previous = residents.find(r => r.id === selectedResidentId);
    if (previous && !previous.pendingCompanionId && !previous.companionId) {
      previous.state = 'idle';
      previous.stateTimer = 1.2;
      previous.actionText = '繼續在小島上生活';
    }
    selectedResidentId = null;
    petModeResidentId = null;
    residentTouchDrag = null;
    if (wasPetMode) {
      document.body.classList.remove('pet-mode');
      setUiHidden(false);
      camera.zoom = Math.min(camera.zoom, 2.8);
    }
  }

  function selectResident(id, enterPetMode = false) {
    const target = residents.find(r => r.id === id);
    if (!target) return;
    if (selectedResidentId && selectedResidentId !== id) releaseSelectedResident();
    selectedResidentId = id;
    petModeResidentId = enterPetMode ? id : null;
    if (enterPetMode) {
      const partner = target.companionId ? residents.find(r => r.id === target.companionId) : null;
      if (partner) {
        pausedCompanionForPet = {
          aId: target.id, bId: partner.id,
          remainingMs: Math.max(8000, (target.companionUntil || performance.now()) - performance.now())
        };
        target.companionId = null; partner.companionId = null;
        stopResidentForInteraction(partner);
        partner.actionText = '陪伴暫停，等待摸頭結束';
      }
      stopResidentForInteraction(target);
      followedResidentId = null;
      camera.x = target.x;
      camera.y = target.y - 24;
      camera.zoom = 5.6;
      document.body.classList.add('pet-mode'); showHint('摸頭模式：雙擊空白處即可退出');
      target.speechBubble = '嗯？要摸我的頭嗎？';
      target.speechTimer = 2.5;
    }
    updateFollowCard();
    document.getElementById('followCard').classList.add('visible');
  }

  function followResident(id) {
    const target = residents.find(r => r.id === id);
    if (!target) return;
    if (selectedResidentId && selectedResidentId !== id) releaseSelectedResident();
    selectedResidentId = id;
    petModeResidentId = null;
    setUiHidden(false);
    setMenuHidden(true);
    followedResidentId = id;
    target.actionText = '被你跟隨觀察中，繼續自由活動';
    camera.zoom = Math.max(camera.zoom, 2.8);
    updateFollowCard();
    document.getElementById('followCard').classList.add('visible');
    if (target.insideBuildingUid) {
      const building = buildings.find(b => b.uid === target.insideBuildingUid);
      if (building && canResidentEnterBuilding(building)) {
        window.__followInteriorUid = building.uid;
        openBuildingDetails(building, true);
      }
    }
  }

  function updateFollowCard() {
    const r = residents.find(res => res.id === displayResidentId());
    if (!r) {
      followedResidentId = null;
      selectedResidentId = null;
      petModeResidentId = null;
      document.getElementById('followCard').classList.remove('visible');
      return;
    }
    document.getElementById('followName').textContent = r.isSelf ? `⭐ 你（${r.name}）` : r.name;
    document.getElementById('followMeta').textContent = `${getPronounLabel(r.pronoun)} · ${r.heightCm}cm${normalizeBirth(r.birth) ? ' · ' + birthLabel(r) : ''}`;
    document.getElementById('followAttrText').textContent = getAttractionsLabel(r.attractions);
    const groupNames = residentGroupNames(r);
    document.getElementById('followExtraText').textContent =
      `🍽️ 喜歡：${foodListLabel(residentFavoriteFoods(r), '沒有特別喜歡')} · 🚫 討厭：${foodListLabel(residentDislikedFoods(r), '沒有特別討厭')}${groupNames.length ? ` · 🌀 平行島：${groupNames.join('、')}` : ' · 🌀 只在全民島'}`;
    document.getElementById('followActionText').textContent = r.actionText;
    document.getElementById('followMoodVal').textContent = `${Math.round(r.mood)}%`;
    document.getElementById('followMoodBar').style.width = `${Math.round(r.mood)}%`;
    document.getElementById('followHungerVal').textContent = `${Math.round(r.hunger)}%`;
    document.getElementById('followHungerBar').style.width = `${Math.round(r.hunger)}%`;

    const relBox = document.getElementById('followRelationships');
    const relEntries = Object.entries(r.relationships || {});
    if (relEntries.length === 0) {
      relBox.innerHTML = '<div style="color:#6e5d5f;">目前尚無互動關係紀錄</div>';
    } else {
      relBox.innerHTML = '<div style="font-weight:700; margin-bottom:2px;">💞 人際關係：</div>' +
        relEntries.map(([otherId, score]) => {
          const other = residents.find(x => x.id === otherId);
          if (!other) return '';
          return `<div class="rel-item"><span>${getDisplayName(other)}</span><strong>${getRelationshipStageFor(r, other, score)} (${score})</strong></div>`;
        }).join('');
    }

    document.getElementById('btnPetResident').textContent = petModeResidentId === r.id ? '✓ 摸頭模式中' : '🖐️ 摸頭模式';
    document.getElementById('btnFollowResident').textContent = followedResidentId === r.id ? '✓ 跟隨中' : '🎥 跟隨';

    const prev = document.getElementById('followPreviewCanvas');
    const pctx = prev.getContext('2d');
    pctx.clearRect(0, 0, 32, 32);
    drawPixelSprite(pctx, r.grid, r.gridW, r.gridH, 2, 2, 28, 28);
  }

  document.getElementById('popBadge').addEventListener('click', openRosterModal);
  document.getElementById('btnCloseRoster').addEventListener('click', () => rosterModal.classList.remove('open'));
  document.getElementById('btnCreateSelfFromRoster').addEventListener('click', () => {
    rosterModal.classList.remove('open');
    openCreator(true);
  });
  document.getElementById('btnStopFollow').addEventListener('click', () => {
    releaseSelectedResident();
    followedResidentId = null;
    document.getElementById('followCard').classList.remove('visible');
  });
  document.getElementById('btnPetResident').addEventListener('click', () => {
    const id = displayResidentId();
    if (id) selectResident(id, true);
  });
  document.getElementById('btnFollowResident').addEventListener('click', () => {
    const id = displayResidentId();
    if (!id) return;
    if (followedResidentId === id) {
      followedResidentId = null;
      selectResident(id, false);
    } else {
      followResident(id);
    }
  });
  document.getElementById('btnEditFollowed').addEventListener('click', () => {
    const id = displayResidentId();
    if (id) openResidentEditor(id);
  });
  document.getElementById('btnFeedFollowed').addEventListener('click', () => {
    openShop(displayResidentId());
  });

  /* =========================================================
     7B. 平行島分組：全民島 + 自訂平行世界
  ========================================================= */
  const groupModal = document.getElementById('groupModal');

  function refreshWorldUI() {
    const label = document.getElementById('currentWorldLabel');
    if (label) label.textContent = currentWorldName();
    const list = document.getElementById('worldPickerList');
    if (list) {
      const worlds = [
        { id: 'all', icon: '🌍', name: '全民島', detail: `全部 ${residents.length} 位居民` },
        ...groups.map(g => ({ id: g.id, icon: '🌀', name: g.name, detail: `${g.memberIds.length} 位居民 · 平行世界` }))
      ];
      list.innerHTML = worlds.map(world => `
        <button class="world-picker-choice ${world.id === currentWorldId ? 'active' : ''}" data-world-id="${escapeHtml(world.id)}">
          <span class="world-picker-icon">${world.icon}</span>
          <span><strong>${escapeHtml(world.name)}</strong><small>${escapeHtml(world.detail)}</small></span>
          <span class="world-picker-check">${world.id === currentWorldId ? '✓ 目前' : '前往 →'}</span>
        </button>`).join('');
      list.querySelectorAll('[data-world-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          switchWorld(btn.dataset.worldId);
          document.getElementById('worldPickerModal').classList.remove('open');
        });
      });
    }
    updatePopulationBadge();
  }

  function switchWorld(worldId) {
    if (worldId !== 'all' && !groups.some(g => g.id === worldId)) worldId = 'all';
    if (worldId === currentWorldId) {
      refreshWorldUI();
      return;
    }
    syncResidentWorldState();
    currentWorldId = worldId;
    applyResidentWorldState(currentWorldId);
    selectedBuildingUids = [];
    updateBuildingEditPanel();
    cancelPlacement();
    if (selectedResidentId) {
      const selected = residents.find(r => r.id === selectedResidentId);
      if (!selected || !isResidentInWorld(selected)) {
        selectedResidentId = null;
        petModeResidentId = null;
      }
    }
    if (followedResidentId) {
      const followed = residents.find(r => r.id === followedResidentId);
      if (!followed || !isResidentInWorld(followed)) {
        followedResidentId = null;
      }
    }
    if (followedResidentId || selectedResidentId) updateFollowCard();
    else document.getElementById('followCard').classList.remove('visible');
    camera.x = 0;
    camera.y = 0;
    refreshWorldUI();
    addLog(`🌀 已切換到「<strong>${escapeHtml(currentWorldName())}</strong>」。`);
    saveIslandState();
  }

  function renderGroupMemberChoices(selectedIds = new Set()) {
    const container = document.getElementById('groupMemberList');
    if (residents.length === 0) {
      container.innerHTML = '<span class="empty-note">未有居民，先創造居民再分組。</span>';
      return;
    }
    container.innerHTML = residents.map(r => `
      <label class="checkbox-pill">
        <input type="checkbox" data-group-member="${escapeHtml(r.id)}" ${selectedIds.has(r.id) ? 'checked' : ''} />
        ${r.isSelf ? '⭐ ' : ''}${escapeHtml(r.name)}
      </label>
    `).join('');
  }

  function renderGroupList() {
    const container = document.getElementById('groupList');
    if (groups.length === 0) {
      container.innerHTML = '<p class="shop-hint">尚未有平行島。在上方輸入名稱並選擇居民，即可建立第一個。</p>';
      return;
    }
    container.innerHTML = groups.map(group => {
      const members = group.memberIds
        .map(id => residents.find(r => r.id === id))
        .filter(Boolean)
        .map(r => escapeHtml(r.name))
        .join('、') || '未有居民';
      return `
        <div class="group-card ${group.id === currentWorldId ? 'current' : ''}">
          <div>
            <div class="group-card-name">🌀 ${escapeHtml(group.name)}${group.id === currentWorldId ? '（目前世界）' : ''}</div>
            <div class="group-card-members">${group.memberIds.length} 人：${members}</div>
          </div>
          <div class="group-card-actions">
            <button class="pixel-btn small info" data-group-enter="${escapeHtml(group.id)}">進入</button>
            <button class="pixel-btn small" data-group-edit="${escapeHtml(group.id)}">編輯</button>
            <button class="pixel-btn small" data-group-delete="${escapeHtml(group.id)}">刪除</button>
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-group-enter]').forEach(btn => {
      btn.addEventListener('click', () => {
        groupModal.classList.remove('open');
        switchWorld(btn.dataset.groupEnter);
      });
    });
    container.querySelectorAll('[data-group-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const group = groups.find(g => g.id === btn.dataset.groupEdit);
        if (!group) return;
        editingGroupId = group.id;
        document.getElementById('groupNameInput').value = group.name;
        document.getElementById('btnSaveGroup').textContent = '💾 儲存平行島修改';
        document.getElementById('btnCancelGroupEdit').style.display = '';
        renderGroupMemberChoices(new Set(group.memberIds));
      });
    });
    container.querySelectorAll('[data-group-delete]').forEach(btn => {
      btn.addEventListener('click', () => {
        const group = groups.find(g => g.id === btn.dataset.groupDelete);
        if (!group) return;
        if (!confirm(`刪除平行島「${group.name}」？居民不會消失，仍會留在全民島；這個世界的位置與關係記錄會一併刪除。`)) return;
        const wasCurrent = currentWorldId === group.id;
        if (wasCurrent) syncResidentWorldState();
        groups = groups.filter(g => g.id !== group.id);
        residents.forEach(r => {
          if (r.worldPositions) delete r.worldPositions[group.id];
          if (r.worldRelationships) delete r.worldRelationships[group.id];
        });
        for (let i = droppedItems.length - 1; i >= 0; i--) {
          if (droppedItems[i].worldId === group.id) droppedItems.splice(i, 1);
        }
        for (let i = buildings.length - 1; i >= 0; i--) {
          if (buildings[i].worldId === group.id) buildings.splice(i, 1);
        }
        for (let i = roads.length - 1; i >= 0; i--) {
          if (roads[i].worldId === group.id) roads.splice(i, 1);
        }
        if (editingGroupId === group.id) resetGroupEditor();
        if (wasCurrent) {
          currentWorldId = 'all';
          applyResidentWorldState('all');
        }
        refreshWorldUI();
        renderGroupList();
        addLog(`🗑️ 已刪除平行島「<strong>${escapeHtml(group.name)}</strong>」，居民仍留在全民島。`);
        saveIslandState();
      });
    });
  }

  function resetGroupEditor() {
    editingGroupId = null;
    document.getElementById('groupNameInput').value = '';
    document.getElementById('btnSaveGroup').textContent = '＋ 建立平行島';
    document.getElementById('btnCancelGroupEdit').style.display = 'none';
    renderGroupMemberChoices(new Set(displayResidentId() ? [displayResidentId()] : []));
  }

  function openGroupModal() {
    resetGroupEditor();
    renderGroupList();
    groupModal.classList.add('open');
  }

  document.getElementById('btnOpenWorldPicker').addEventListener('click', () => {
    refreshWorldUI();
    document.getElementById('worldPickerModal').classList.add('open');
  });
  document.getElementById('btnCloseWorldPicker').addEventListener('click', () => {
    document.getElementById('worldPickerModal').classList.remove('open');
  });
  document.getElementById('btnOpenGroups').addEventListener('click', openGroupModal);
  document.getElementById('btnCloseGroups').addEventListener('click', () => groupModal.classList.remove('open'));
  document.getElementById('btnCancelGroupEdit').addEventListener('click', resetGroupEditor);
  document.getElementById('btnSaveGroup').addEventListener('click', () => {
    const name = document.getElementById('groupNameInput').value.trim();
    if (!name) {
      gameAlert('請先輸入平行島名稱。');
      return;
    }
    const memberIds = Array.from(document.querySelectorAll('[data-group-member]:checked')).map(input => input.dataset.groupMember);
    if (memberIds.length === 0) {
      gameAlert('請至少選擇一位居民加入這個平行島。');
      return;
    }
    if (editingGroupId) {
      const group = groups.find(g => g.id === editingGroupId);
      if (!group) return;
      group.name = name;
      group.memberIds = memberIds;
      addLog(`🌀 已更新平行島「<strong>${escapeHtml(name)}</strong>」（${memberIds.length} 人）。`);
    } else {
      const group = {
        id: 'world_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name,
        memberIds
      };
      groups.push(group);
      residents.forEach(r => {
        if (!memberIds.includes(r.id)) return;
        if (!r.worldPositions) r.worldPositions = {};
        if (!r.worldRelationships) r.worldRelationships = {};
        if (!r.worldPositions[group.id]) {
          const allPos = r.worldPositions.all || { x: r.x, y: r.y };
          r.worldPositions[group.id] = { ...allPos };
        }
        if (!r.worldRelationships[group.id]) r.worldRelationships[group.id] = {};
      });
      addLog(`🌀 已建立平行島「<strong>${escapeHtml(name)}</strong>」（${memberIds.length} 人）。他們同時仍存在於全民島。`);
    }
    residents.forEach(r => {
      const inAnyGroup = groups.some(g => g.memberIds.includes(r.id));
      if (!inAnyGroup) return;
      if (!r.worldPositions) r.worldPositions = {};
      if (!r.worldRelationships) r.worldRelationships = {};
      groups.forEach(g => {
        if (!g.memberIds.includes(r.id)) return;
        if (!r.worldPositions[g.id]) r.worldPositions[g.id] = { ...(r.worldPositions.all || { x: r.x, y: r.y }) };
        if (!r.worldRelationships[g.id]) r.worldRelationships[g.id] = {};
      });
    });
    if (displayResidentId()) {
      const displayed = residents.find(r => r.id === displayResidentId());
      if (!displayed || !isResidentInWorld(displayed)) {
        releaseSelectedResident();
        followedResidentId = null;
        document.getElementById('followCard').classList.remove('visible');
      }
    }
    resetGroupEditor();
    refreshWorldUI();
    renderGroupList();
    saveIslandState();
  });

  /* =========================================================
     8. 商店／背包：購買後先可以投放或直接投餵
  ========================================================= */
  const giftModal = document.getElementById('giftModal');
  const dragGhost = document.getElementById('dragItemGhost');

  function screenToWorld(clientX, clientY) {
    return {
      x: (clientX - islandCanvas.width / 2) / camera.zoom + camera.x,
      y: (clientY - islandCanvas.height / 2) / camera.zoom + camera.y
    };
  }

  function applyItemToResident(resident, item, sourceText) {
    const isFavorite = item.type === 'food' && residentFavoriteFoods(resident).includes(item.id);
    const isDisliked = item.type === 'food' && residentDislikedFoods(resident).includes(item.id);
    resident.mood = Math.max(0, Math.min(100, resident.mood + item.mood + (isFavorite ? 12 : 0) - (isDisliked ? 14 : 0)));
    resident.hunger = Math.min(100, resident.hunger + item.hunger);
    resident.state = 'idle';
    resident.stateTimer = 3.0;
    resident.targetItem = null;
    resident.speechBubble = isFavorite
      ? `是我最喜歡的${item.name}！`
      : (isDisliked ? `嗚……我最討厭${item.name}了。` : (item.type === 'food' ? `${item.name}真美味！` : `這件${item.name}真有趣！`));
    resident.speechTimer = 4.0;
    resident.actionText = item.type === 'food' ? `正在享用「${item.name}」` : `正在玩「${item.name}」`;
    addLog(`${sourceText}${getDisplayName(resident)}${item.type === 'food' ? '吃了' : '玩了'}「<strong>${escapeHtml(item.name)}</strong>」${isFavorite ? '，而且是最喜歡的食物，心情大好！' : '！'}`);
    if (displayResidentId() === resident.id) updateFollowCard();
    saveIslandState();
  }

  function buyGift(gift) {
    if (coins < gift.price) {
      gameAlert(`島幣不足：${gift.name} 需要 ${gift.price} 島幣，你目前有 ${coins}。居民互動可以賺取島幣，餘額低於 ${COIN_DAILY_FLOOR} 時每日會自動補底。`);
      return;
    }
    coins -= gift.price;
    playSfx('coin', 0.5);
    inventory[gift.id] = (inventory[gift.id] || 0) + 1;
    updateCoinBadges();
    renderShop();
    addLog(`🛒 你用 ${gift.price} 島幣買了「<strong>${escapeHtml(gift.name)}</strong>」，已放入背包（現有 ${inventory[gift.id]} 件）。`);
    saveIslandState();
  }

  function startPlacement(gift) {
    if ((inventory[gift.id] || 0) <= 0) {
      gameAlert(`背包中沒有${gift.name}，請先在商店購買。`);
      return;
    }
    placingGiftId = gift.id;
    giftModal.classList.remove('open');
    document.getElementById('placementText').textContent = `點擊居民直接投餵，點擊地面則放置${gift.name}（背包有 ${inventory[gift.id]} 件）`;
    document.getElementById('placementBanner').classList.add('visible');
    dragGhost.textContent = `📍 放置：${gift.name}`;
    dragGhost.style.display = 'block';
  }

  function cancelPlacement() {
    placingGiftId = null;
    placingBuilding = null;
    placingBuildingGroup = null;
    placementPointerWorld = null;
    const banner = document.getElementById('placementBanner');
    if (banner) banner.classList.remove('visible');
    if (dragGhost) dragGhost.style.display = 'none';
    if (typeof updateBuildingEditPanel === 'function') updateBuildingEditPanel();
  }

  function renderShop() {
    const grid = document.getElementById('giftGrid');
    updateCoinBadges();
    grid.innerHTML = GIFTS.map(g => {
      const owned = inventory[g.id] || 0;
      const favoriteCount = visibleResidents().filter(r => residentFavoriteFoods(r).includes(g.id)).length;
      return `
      <div class="gift-card ${owned > 0 ? 'owned' : ''}" data-gift="${g.id}" title="${owned > 0 ? '可以拖曳到小島放置' : '購買後先可以投放'}">
        <canvas id="gift_cv_${g.id}" width="32" height="32" style="width:44px; height:44px; image-rendering:pixelated;"></canvas>
        <div style="font-weight:900; font-size:14px; margin-top:4px;">${escapeHtml(g.name)}</div>
        <div style="font-size:11px; color:#6e5d5f; margin-top:2px; min-height:28px;">${escapeHtml(g.desc)}${g.type === 'food' && favoriteCount ? `<br>❤️ 目前世界 ${favoriteCount} 位居民喜歡` : ''}</div>
        <div class="gift-price">🪙 ${g.price} 島幣</div>
        <div class="gift-owned">背包：${owned} 件</div>
        <div class="gift-actions">
          <button class="pixel-btn small primary buy-btn" data-shop-buy="${g.id}" ${coins < g.price ? 'disabled' : ''}>購買</button>
          <button class="pixel-btn small success" data-shop-place="${g.id}" ${owned <= 0 ? 'disabled' : ''}>投放／投餵</button>
        </div>
      </div>
    `;
    }).join('');

    GIFTS.forEach(g => {
      const cv = document.getElementById(`gift_cv_${g.id}`);
      if (cv) drawPixelGiftIcon(cv.getContext('2d'), g.id, 4, 4, 3);
      const card = cv ? cv.parentElement : null;
      if (!card) return;
      card.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        if ((inventory[g.id] || 0) <= 0) return;
        e.preventDefault();
        draggingGift = { ...g, startX: e.clientX, startY: e.clientY, moved: false };
        dragGhost.textContent = `🎁 拖曳投放：${g.name}`;
        dragGhost.style.left = `${e.clientX}px`;
        dragGhost.style.top = `${e.clientY}px`;
        dragGhost.style.display = 'block';
        giftModal.classList.remove('open');
      });
    });

    grid.querySelectorAll('[data-shop-buy]').forEach(btn => {
      btn.addEventListener('click', () => buyGift(giftById(btn.dataset.shopBuy)));
    });
    grid.querySelectorAll('[data-shop-place]').forEach(btn => {
      btn.addEventListener('click', () => startPlacement(giftById(btn.dataset.shopPlace)));
    });
  }

  function initGiftGrid() {
    renderShop();
  }

  function openShop(preferredResidentId = null) {
    renderShop();
    giftModal.classList.add('open');
  }

  window.addEventListener('pointermove', (e) => {
    if (placingGiftId || placingBuilding) {
      dragGhost.style.left = `${e.clientX}px`;
      dragGhost.style.top = `${e.clientY}px`;
      return;
    }
    if (!draggingGift) return;
    if (Math.hypot(e.clientX - draggingGift.startX, e.clientY - draggingGift.startY) > 6) {
      draggingGift.moved = true;
    }
    dragGhost.style.left = `${e.clientX}px`;
    dragGhost.style.top = `${e.clientY}px`;
  });

  window.addEventListener('pointerup', (e) => {
    if (!draggingGift) return;
    dragGhost.style.display = 'none';
    const gift = draggingGift;
    draggingGift = null;
    if (!gift.moved) {
      openShop();
      return;
    }
    if ((inventory[gift.id] || 0) <= 0) return;
    const worldPt = screenToWorld(e.clientX, e.clientY);
    spawnGiftAt(gift, worldPt.x, worldPt.y);
  });

  function spawnGiftAt(gift, wx, wy) {
    if ((inventory[gift.id] || 0) <= 0) {
      gameAlert(`背包中沒有${gift.name}，請先在商店購買。`);
      return false;
    }
    inventory[gift.id] -= 1;
    // 單一投放操作：點中居民附近直接投餵，否則放到地面
    const target = visibleResidents()
      .filter(r => !r.insideBuildingUid)
      .sort((a, b) => Math.hypot(a.x - wx, a.y - wy) - Math.hypot(b.x - wx, b.y - wy))[0];
    if (target && Math.hypot(target.x - wx, target.y - (wy + 14)) < 30) {
      applyItemToResident(target, gift, '🎁 你將「' + gift.name + '」直接送給');
      renderShop();
      return true;
    }
    const clamped = clampToIsland(wx, wy, 0.9);
    const clampedX = clamped.x;
    const clampedY = clamped.y;
    droppedItems.push({
      uid: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      ...gift,
      x: clampedX,
      y: clampedY,
      worldId: currentWorldId,
      claimedBy: null
    });
    addLog(`🎁 你將背包中的「<strong>${escapeHtml(gift.name)}</strong>」放在「${escapeHtml(currentWorldName())}」上！`);
    renderShop();
    saveIslandState();
    return true;
  }

  document.getElementById('btnOpenGifts').addEventListener('click', () => openShop());
  document.getElementById('btnCloseGift').addEventListener('click', () => giftModal.classList.remove('open'));
  document.getElementById('btnCancelPlacement').addEventListener('click', cancelPlacement);

  /* =========================================================
     8B. 建築系統：預設建築、自訂藍圖、放置／搬遷／拆除
  ========================================================= */
  const buildingModal = document.getElementById('buildingModal');
  const buildingEditorModal = document.getElementById('buildingEditorModal');
  let buildingGridSize = 24;
  let buildingGrid = createEmptyGrid(buildingGridSize, buildingGridSize);
  let buildingUndoStack = [];
  let buildingRedoStack = [];
  let buildingTool = 'pen';
  let buildingColor = '#e63946';
  let isDrawingBuilding = false;
  let editingBlueprintId = null;

  function startBuildingPlacement(candidate) {
    placingGiftId = null;
    placingBuilding = candidate;
    placementPointerWorld = null;
    buildingModal.classList.remove('open');
    buildingEditorModal.classList.remove('open');
    document.getElementById('placementText').textContent =
      `點擊「${currentWorldName()}」陸地放置「${candidate.name}」；紅色範圍代表不能在該處建造`;
    document.getElementById('placementBanner').classList.add('visible');
    updateBuildingEditPanel();
    dragGhost.textContent = `🏗️ 放置：${candidate.name}`;
    dragGhost.style.display = 'block';
  }

  function placeBuildingAt(wx, wy) {
    if (!placingBuilding) return;
    const candidate = placingBuilding;
    if (!buildingPlacementValid(candidate, wx, wy, candidate.movingUid || null)) {
      gameAlert('這個位置不能建造建築：必須位於陸地上，而且不能與其他建築重疊。');
      return;
    }
    if (candidate.movingUid) {
      const existing = buildings.find(b => b.uid === candidate.movingUid);
      if (existing) {
        existing.x = wx;
        existing.y = wy;
        existing.worldId = currentWorldId;
        addLog(`🏗️ 已將「<strong>${escapeHtml(existing.name)}</strong>」搬到新位置。`);
      }
    } else {
      const isFirstOfKind = !buildings.some(b => candidate.presetId ? b.presetId === candidate.presetId : (candidate.blueprintId ? b.blueprintId === candidate.blueprintId : b.name === candidate.name));
      buildings.push({
        uid: 'building_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        kind: candidate.kind,
        presetId: candidate.presetId || null,
        blueprintId: candidate.blueprintId || null,
        name: candidate.name,
        x: wx,
        y: wy,
        worldId: currentWorldId,
        grid: candidate.grid ? cloneGrid(candidate.grid) : null,
        gridW: candidate.gridW || null,
        gridH: candidate.gridH || null,
        isDecor: Boolean(candidate.isDecor)
      });
      if (isFirstOfKind && !String(candidate.presetId || '').startsWith('decor_')) addLog(`🏗️ 小島第一次建成「<strong>${escapeHtml(candidate.name)}</strong>」，居民多了一個新地方可以去！`);
    }
    cancelPlacement();
    saveIslandState();
  }

  let interiorBuildingUid = null;
  let interiorViewOpen = false;
  let fullscreenInteriorOpen = false;
  let fullscreenInteriorEditing = false;
  let selectedFurnitureId = null;
  let interiorEraseMode = false;
  const FURNITURE_ITEMS = [
    { id: 'bed', name: '🛏️ 床', color: '#e63946' },
    { id: 'table', name: '🪑 桌椅', color: '#9c6644' },
    { id: 'sofa', name: '🛋️ 沙發', color: '#4361ee' },
    { id: 'plant', name: '🪴 植物', color: '#40916c' },
    { id: 'lamp', name: '💡 燈', color: '#ffd166' },
    { id: 'bookshelf', name: '📚 書架', color: '#7f4f24' },
    { id: 'rug', name: '🧶 地毯', color: '#c77dff' },
    { id: 'tv', name: '📺 電視', color: '#343a40' }
  ];

  function ensureBuildingInterior(building) {
    if (!building.interior) {
      building.interior = {
        scene: building.kind === 'custom' ? 'default' : (building.presetId || 'default'),
        grid: null,
        furniture: []
      };
    }
    if (!Array.isArray(building.interior.furniture)) building.interior.furniture = [];
    return building.interior;
  }

  function buildingOccupants(building) {
    return residents.filter(r => r.insideBuildingUid === building.uid);
  }

  function compatibilityChance(a, b) {
    const pace = relationshipPace(a, b);
    const score = a.relationships?.[b.id] || 0;
    const meta = a.relationshipMeta?.[b.id] || {};
    const days = meta.firstMetAt ? (Date.now() - meta.firstMetAt) / 86400000 : 0;
    let chance = 8 + pace * 28 + score * 0.42 + Math.min(14, days * 1.2) + Math.min(10, (meta.interactions || 0) * 0.35);
    if (residentFavoriteFoods(a).some(id => residentFavoriteFoods(b).includes(id))) chance += 6;
    if (!canRomance(a, b)) chance = Math.min(chance, 12);
    return Math.max(1, Math.min(97, Math.round(chance)));
  }
  function renderBuildingSpecialPanel(building) {
    const panel = document.getElementById('buildingSpecialPanel');
    if (!panel) return;
    if (building.presetId === 'compatibility') {
      let chosenIds = [];
      panel.innerHTML = `<div class="special-building-panel"><h3>💞 心心相印館</h3><p>先選擇兩位居民，再開始計算他們的合拍度。</p>
        <div class="compat-picker">${residents.map(r=>`<button type="button" class="compat-person" data-compat-person="${r.id}"><canvas width="64" height="64"></canvas><div>${escapeHtml(getDisplayName(r))}</div></button>`).join('')}</div>
        <div class="compat-stage" id="compatStage"><p>${residents.length<2?'至少需要兩位居民。':'請選擇兩位居民。'}</p></div>
        <button class="pixel-btn primary" id="btnCalculateCompatibility" disabled>💞 計算合拍度</button></div>`;
      panel.querySelectorAll('[data-compat-person]').forEach(btn=>{
        const r=residents.find(v=>v.id===btn.dataset.compatPerson);
        if(r)drawPixelSprite(btn.querySelector('canvas').getContext('2d'),r.grid,r.gridW,r.gridH,4,2,56,60);
        btn.addEventListener('click',()=>{
          const id=btn.dataset.compatPerson;
          if(chosenIds.includes(id))chosenIds=chosenIds.filter(v=>v!==id);
          else if(chosenIds.length<2)chosenIds.push(id);
          else chosenIds=[chosenIds[1],id];
          panel.querySelectorAll('[data-compat-person]').forEach(v=>v.classList.toggle('selected',chosenIds.includes(v.dataset.compatPerson)));
          panel.querySelector('#btnCalculateCompatibility').disabled=chosenIds.length!==2;
          panel.querySelector('#compatStage').innerHTML=`<p>${chosenIds.length===2?'已選好兩位居民，可以開始計算。':`已選 ${chosenIds.length} 位，請再選 ${2-chosenIds.length} 位。`}</p>`;
        });
      });
      panel.querySelector('#btnCalculateCompatibility').addEventListener('click',()=>{
        const [a,b]=chosenIds.map(id=>residents.find(r=>r.id===id));
        if(!a||!b)return;
        const stage=panel.querySelector('#compatStage');
        const button=panel.querySelector('#btnCalculateCompatibility');button.disabled=true;
        stage.innerHTML=`<div class="compat-faces compat-calculating"><canvas id="compatFaceA" width="96" height="96"></canvas><span>💗</span><canvas id="compatFaceB" width="96" height="96"></canvas></div><p><strong>${escapeHtml(getDisplayName(a))}</strong> × <strong>${escapeHtml(getDisplayName(b))}</strong></p><p>正在計算合拍度，請稍等……</p><div class="compat-progress"><i></i></div>`;
        drawPixelSprite(stage.querySelector('#compatFaceA').getContext('2d'),a.grid,a.gridW,a.gridH,8,4,80,88);
        drawPixelSprite(stage.querySelector('#compatFaceB').getContext('2d'),b.grid,b.gridW,b.gridH,8,4,80,88);
        setTimeout(()=>{
          if(!document.body.contains(stage))return;
          const chance=compatibilityChance(a,b),score=a.relationships?.[b.id]||0;
          stage.innerHTML=`<div class="compat-faces"><canvas id="compatFaceA" width="96" height="96"></canvas><span>💞</span><canvas id="compatFaceB" width="96" height="96"></canvas></div><p><strong>${escapeHtml(getDisplayName(a))}</strong> × <strong>${escapeHtml(getDisplayName(b))}</strong></p><div class="compat-result">${chance}%</div><p>合拍度估算 · 目前關係：${getRelationshipStagePair(a, b, score)}（關係度 ${Math.round(score)}）</p><small>按性格、相識時間、互動次數、關係度和取向估算；不是保證，關係仍要慢慢發展。</small>`;
          drawPixelSprite(stage.querySelector('#compatFaceA').getContext('2d'),a.grid,a.gridW,a.gridH,8,4,80,88);
          drawPixelSprite(stage.querySelector('#compatFaceB').getContext('2d'),b.grid,b.gridW,b.gridH,8,4,80,88);
          button.disabled=false;button.textContent='💞 重新計算';
        },1850);
      });
      return;
    }
    if (building.presetId === 'photo_studio') {
      const interior=ensureBuildingInterior(building);
      panel.innerHTML = `<div class="special-building-panel"><h3>📸 像素合照</h3><p>預設不會選擇任何居民，請自行選擇想入鏡的人（最多 8 位）。</p><div class="photo-controls"><select id="photoBackdrop"><option value="beach">🏖️ 海邊</option><option value="sunset">🌅 黃昏</option><option value="night">🌙 夜空</option><option value="garden">🌼 花園</option>${interior.photoBackground?'<option value="uploaded">🖼️ 自訂上傳背景</option>':''}</select><span class="photo-upload"><label class="pixel-btn small">⬆️ 上傳背景相片<input type="file" id="photoBackgroundUpload" accept="image/*" hidden></label><small>建議尺寸 720 × 420（12:7）；不是此尺寸會自動置中裁切。</small></span><button class="pixel-btn small primary" id="btnTakePhoto">📷 拍照</button><a class="pixel-btn small" id="photoDownload" download="pixel-island-photo.png" style="display:none;">⬇️ 下載相片</a></div><div class="photo-residents">${residents.map(r=>`<label><input type="checkbox" class="photo-resident" value="${r.id}"> ${escapeHtml(getDisplayName(r))}</label>`).join('')}</div><canvas id="photoCanvas" width="720" height="420"></canvas></div>`;
      const uploadedImage=new Image();
      if(interior.photoBackground)uploadedImage.src=interior.photoBackground;
      const drawPhoto = () => {
        const canvas = panel.querySelector('#photoCanvas'), c = canvas.getContext('2d');
        const backdrop = panel.querySelector('#photoBackdrop').value;
        if(backdrop==='uploaded'&&uploadedImage.complete&&uploadedImage.naturalWidth){
          c.imageSmoothingEnabled=true;c.drawImage(uploadedImage,0,0,720,420);c.imageSmoothingEnabled=false;
        }else{
          const palettes = { beach:['#8ed8f8','#ffe6a7','#35a7d9'], sunset:['#ffb3c6','#ffe5b4','#ff8c69'], night:['#172554','#312e81','#facc15'], garden:['#bbf7d0','#fef9c3','#40916c'] };
          const [sky, ground, accent] = palettes[backdrop]||palettes.beach;
          c.fillStyle = sky; c.fillRect(0,0,720,300); c.fillStyle = ground; c.fillRect(0,300,720,120);
          c.fillStyle = accent; c.beginPath(); c.arc(620,78,42,0,Math.PI*2); c.fill();
          c.fillStyle = 'rgba(255,255,255,.82)';
          [[90,70],[250,52],[470,88]].forEach(([x,y])=>{c.fillRect(x,y,92,24);c.fillRect(x+24,y-18,48,20);});
        }
        const chosen = [...panel.querySelectorAll('.photo-resident:checked')].map(input=>residents.find(r=>r.id===input.value)).filter(Boolean).slice(0,8);
        chosen.forEach((r,i)=>{
          const x = chosen.length === 1 ? 360 : 90 + i * (540 / Math.max(1, chosen.length - 1));
          c.fillStyle='rgba(43,33,34,.18)';c.beginPath();c.ellipse(x,356,42,10,0,0,Math.PI*2);c.fill();
          drawPixelSprite(c,r.grid,r.gridW,r.gridH,x-42,238,84,112);
          c.fillStyle='#2b2122';c.font='bold 17px "Noto Sans TC",sans-serif';c.textAlign='center';c.fillText(getDisplayName(r),x,382);
        });
        if(!chosen.length){c.fillStyle='rgba(43,33,34,.62)';c.font='bold 22px "Noto Sans TC",sans-serif';c.textAlign='center';c.fillText('尚未選擇居民',360,220);}
        c.fillStyle='rgba(43,33,34,.72)';c.font='bold 22px "Noto Sans TC",sans-serif';c.textAlign='left';c.fillText('像素小島生活',24,38);
        const link = panel.querySelector('#photoDownload');
        link.href = canvas.toDataURL('image/png'); link.style.display = chosen.length?'':'none';
      };
      uploadedImage.onload=drawPhoto;
      panel.querySelector('#photoBackgroundUpload').addEventListener('change',event=>{
        const file=event.target.files?.[0];if(!file)return;
        const reader=new FileReader();
        reader.onload=()=>{
          const img=new Image();
          img.onload=()=>{
            const crop=document.createElement('canvas');crop.width=720;crop.height=420;
            const scale=Math.max(720/img.naturalWidth,420/img.naturalHeight);
            const sw=720/scale,sh=420/scale,sx=(img.naturalWidth-sw)/2,sy=(img.naturalHeight-sh)/2;
            crop.getContext('2d').drawImage(img,sx,sy,sw,sh,0,0,720,420);
            interior.photoBackground=crop.toDataURL('image/jpeg',0.88);
            saveIslandState();
            renderBuildingSpecialPanel(building);
            const select=document.querySelector('#photoBackdrop');
            if(select){select.value='uploaded';select.dispatchEvent(new Event('change'));}
          };
          img.src=reader.result;
        };
        reader.readAsDataURL(file);
      });
      panel.querySelector('#btnTakePhoto').addEventListener('click', drawPhoto);
      panel.querySelector('#photoBackdrop').addEventListener('change', drawPhoto);
      panel.querySelectorAll('.photo-resident').forEach(input=>input.addEventListener('change',()=>{
        const checked=[...panel.querySelectorAll('.photo-resident:checked')];
        if(checked.length>8){input.checked=false;gameAlert('最多選擇 8 位居民。');return;}
        drawPhoto();
      }));
      drawPhoto();
      return;
    }
    panel.innerHTML = '';
  }
  function isSpecialInteriorBuilding(building){return isPlayerFacilityBuilding(building);}
  function restoreInteriorEditorNode(){
    const editor=document.getElementById('buildingInteriorEditor');
    const modalWindow=document.querySelector('#buildingInteriorModal .building-interior-window');
    if(editor&&modalWindow&&editor.parentElement!==modalWindow)modalWindow.appendChild(editor);
  }
  function openFullscreenInterior(building){
    interiorBuildingUid=building.uid;interiorViewOpen=true;fullscreenInteriorOpen=true;fullscreenInteriorEditing=false;
    document.getElementById('buildingInteriorModal').classList.remove('open');
    const overlay=document.getElementById('fullscreenInterior');
    document.getElementById('fullscreenInteriorTitle').textContent=`🏠 ${building.name}`;
    const occupants=buildingOccupants(building);
    document.getElementById('fullscreenInteriorOccupants').textContent=occupants.length?`室內居民：${occupants.map(r=>r.name).join('、')}`:'室內暫時沒有居民';
    document.getElementById('fullscreenBuildingRenameInput').value=building.name;
    document.getElementById('fullscreenInteriorEditPanel').style.display='none';
    overlay.classList.add('open');overlay.setAttribute('aria-hidden','false');
    drawBuildingInterior();
  }
  function closeFullscreenInterior(){
    fullscreenInteriorOpen=false;fullscreenInteriorEditing=false;interiorViewOpen=false;
    const overlay=document.getElementById('fullscreenInterior');
    overlay.classList.remove('open');overlay.setAttribute('aria-hidden','true');
    document.getElementById('fullscreenInteriorEditPanel').style.display='none';
    restoreInteriorEditorNode();
  }
  function openBuildingDetails(building, enterInterior = false) {
    if (!building) return;
    if (isDecorBuilding(building)) return;
    if (enterInterior && canResidentEnterBuilding(building)) { openFullscreenInterior(building); return; }
    if (fullscreenInteriorOpen) closeFullscreenInterior();
    interiorBuildingUid = building.uid;
    const playerFacility = isPlayerFacilityBuilding(building);
    interiorViewOpen = false;
    const modal = document.getElementById('buildingInteriorModal');
    document.getElementById('buildingInteriorTitle').textContent = `${isDecorBuilding(building) ? '🌿' : '🏠'} ${building.name}`;
    document.getElementById('buildingRenameInput').value = building.name;
    const occupants = buildingOccupants(building);
    document.getElementById('buildingDetailInfo').textContent = isDecorBuilding(building)
      ? '這是裝飾，沒有室內空間。可以改名，或在建築編輯模式搬遷／拆除。'
      : `目前在室內的居民：${occupants.length ? occupants.map(r => r.name).join('、') : '暫時沒有'}。雙擊建築可直接進入室內。`;
    document.querySelector('#buildingInteriorModal .building-detail-row').style.display = playerFacility ? 'none' : '';
    document.getElementById('buildingDetailInfo').style.display = playerFacility ? 'none' : '';
    document.getElementById('btnEnterBuildingInterior').style.display = playerFacility ? 'none' : '';
    document.getElementById('buildingInteriorCanvas').style.display = 'none';
    document.getElementById('buildingInteriorEditor').style.display = 'none';
    if (!playerFacility) renderInteriorEditor(building);
    renderBuildingSpecialPanel(building);
    modal.classList.add('open');
  }

  function renderInteriorTemplates(building) {
    const list = document.getElementById('interiorTemplateList');
    if (!list) return;
    if (!interiorTemplates.length) { list.innerHTML = '<p class="shop-hint">尚未有室內模板。佈置好目前室內後，命名並儲存即可重用。</p>'; return; }
    list.innerHTML = interiorTemplates.map(t => `<div class="interior-template-item"><strong>${escapeHtml(t.name)}</strong>
      <button class="pixel-btn small primary" data-apply-template="${escapeHtml(t.id)}">套用</button>
      <button class="pixel-btn small" data-rename-template="${escapeHtml(t.id)}">改名</button>
      <button class="pixel-btn small" data-export-template="${escapeHtml(t.id)}">⬇️ 匯出</button>
      <button class="pixel-btn small" data-delete-template="${escapeHtml(t.id)}">刪除</button></div>`).join('');
    list.querySelectorAll('[data-apply-template]').forEach(btn => btn.addEventListener('click', () => {
      const t = interiorTemplates.find(v => v.id === btn.dataset.applyTemplate); if (!t || !building) return;
      building.interior = { scene: t.scene || 'custom', customBaseScene: t.customBaseScene || 'default', grid: t.grid ? cloneGrid(t.grid) : null, furniture: (t.furniture || []).map(f => ({ ...f })) };
      renderInteriorEditor(building); drawBuildingInterior(); saveIslandState();
    }));
    list.querySelectorAll('[data-rename-template]').forEach(btn => btn.addEventListener('click', () => {
      const t = interiorTemplates.find(v => v.id === btn.dataset.renameTemplate); if (!t) return;
      const name = prompt('模板新名稱', t.name); if (!name || !name.trim()) return;
      t.name = name.trim().slice(0, 24); renderInteriorTemplates(building); saveIslandState();
    }));
    list.querySelectorAll('[data-export-template]').forEach(btn => btn.addEventListener('click', () => {
      const t = interiorTemplates.find(v => v.id === btn.dataset.exportTemplate); if (!t) return;
      exportOwnlyAsset('interior-template', t.name, { scene: t.scene, customBaseScene: t.customBaseScene, grid: t.grid, furniture: t.furniture });
    }));
    list.querySelectorAll('[data-delete-template]').forEach(btn => btn.addEventListener('click', () => {
      const t = interiorTemplates.find(v => v.id === btn.dataset.deleteTemplate); if (!t) return;
      if (!confirm(`刪除模板「${t.name}」？`)) return;
      interiorTemplates = interiorTemplates.filter(v => v.id !== t.id);
      renderInteriorTemplates(building); saveIslandState();
    }));
  }

  const OWNLY_FORMAT = 'OWNLY_ASSET';
  function ownlyChecksum(text) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 0x01000193); }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }
  function exportOwnlyAsset(assetType, name, data) {
    const payload = { format: OWNLY_FORMAT, version: 1, assetType, name: String(name || '未命名素材').slice(0, 40), exportedAt: new Date().toISOString(), data: { ...data, grid: encodeGridForSave(data.grid) } };
    payload.checksum = ownlyChecksum(JSON.stringify({ ...payload, checksum: undefined }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${payload.name.replace(/[\\/:*?"<>|]/g, '_')}.${assetType}.ownly`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function validOwnlyGrid(grid, minSize, maxSize, exactW, exactH) {
    if (!grid || grid.__grid !== 1 || !Array.isArray(grid.palette)) return false;
    if (exactW ? (grid.w !== exactW || grid.h !== exactH) : (grid.w < minSize || grid.w > maxSize || grid.h < minSize || grid.h > maxSize)) return false;
    if (!grid.palette.every(c => /^#[0-9a-fA-F]{6}$/.test(c))) return false;
    const cells = String(grid.cells || '').split(',').map(Number);
    return cells.length === grid.w * grid.h && cells.every(v => Number.isInteger(v) && v >= -1 && v < grid.palette.length);
  }
  const pendingResidentImports = [];
  function applyResidentImport(name, data) {
    const grid = decodeGridFromSave(data.grid);
    document.getElementById('buildingModal').classList.remove('open');
    openCreator(false, null);
    gridW = data.grid.w; gridH = data.grid.h;
    pixelGrid = cloneGrid(grid);
    pixelLayers = [{ name: '圖層 1', visible: true, grid: pixelGrid }];
    activeLayerIndex = 0;
    document.getElementById('residentNameInput').value = name;
    const st = (data.settings && typeof data.settings === 'object') ? data.settings : null;
    if (st) {
      if (['he','she','they','it','divine'].includes(st.pronoun)) { selectedPronoun = st.pronoun; syncPronounPills(); }
      selectedAttractions = new Set(normalizeAttractions(st.attractions)); syncAttractionPills();
      const foodIds = FOOD_ITEMS.map(i => i.id);
      selectedFavoriteFoods = new Set((Array.isArray(st.favoriteFoods) ? st.favoriteFoods : []).filter(id => foodIds.includes(id)));
      selectedDislikedFoods = new Set((Array.isArray(st.dislikedFoods) ? st.dislikedFoods : []).filter(id => foodIds.includes(id) && !selectedFavoriteFoods.has(id)));
      renderFavoriteFoodPills();
      selectedMoveStyle = normalizeMoveStyle(st.moveStyle); renderMoveStylePills();
      if (Number.isFinite(st.heightCm)) heightSlider.value = Math.max(Number(heightSlider.min), Math.min(Number(heightSlider.max), st.heightCm));
      if (st.traits) { setTraitSliders(st.traits); editorPersonalityDirty = true; }
      setBirthInputs(st.birth || null);
    }
    renderLayerList(); syncCanvasSizeControls();
    setTimeout(() => { fitDrawCanvasToViewport(); renderDrawCanvas(); }, 30);
  }
  async function importOwnlyFile(file, options = {}) {
    let payload;
    try { payload = JSON.parse(await file.text()); } catch (_) { if (!options.quiet) gameAlert('匯入失敗：這不是 Ownly 專用素材檔。一般圖片或任意檔案不能匯入。'); return { ok: false, file: file.name, reason: '不是 Ownly 專用素材檔' }; }
    const reject = reason => { if (!options.quiet) gameAlert(`匯入失敗：${reason}`); return { ok: false, file: file.name, reason }; };
    if (!payload || payload.format !== OWNLY_FORMAT) return reject('格式識別碼不正確，只接受 Ownly 匯出的 .ownly 檔案。');
    if (payload.version !== 1) return reject(`不支援的格式版本（${payload.version}）。`);
    if (!['resident', 'building', 'decor', 'interior-template'].includes(payload.assetType)) return reject('未知的素材類型。');
    if (payload.checksum !== ownlyChecksum(JSON.stringify({ ...payload, checksum: undefined }))) return reject('校驗碼不正確，檔案可能已損壞或被修改。');
    const data = payload.data || {};
    const name = String(payload.name || '匯入素材').slice(0, 40);
    if (payload.assetType === 'resident' || payload.assetType === 'building' || payload.assetType === 'decor') {
      if (!validOwnlyGrid(data.grid, 8, 32)) return reject('像素尺寸或顏色資料不符合規定（8–32 格）。');
      const grid = decodeGridFromSave(data.grid);
      if (payload.assetType === 'resident') {
        if (options.batch && document.getElementById('creatorModal').classList.contains('open')) {
          pendingResidentImports.push({ name, data });
          return { ok: true, type: 'resident-queued', name };
        }
        applyResidentImport(name, data);
        if (!options.quiet) gameAlert(`已匯入人物「${name}」${data.settings ? '（連性格等設定）' : ''}，請確認後完成居民設定。`);
        return { ok: true, type: 'resident', name };
      } else {
        customBlueprints.push({ id: 'blueprint_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), name, grid, gridW: data.grid.w, gridH: data.grid.h, isDecor: payload.assetType === 'decor' });
        renderBuildingModal(); saveIslandState();
        if (!options.quiet) gameAlert(`已匯入${payload.assetType === 'decor' ? '裝飾' : '建築'}藍圖「${name}」。`);
        return { ok: true, type: payload.assetType, name };
      }
    }
    // interior-template
    const scenes = ['cottage','cafe','lighthouse','windmill','greenhouse','shrine','cozy','default','blank','custom'];
    if (!scenes.includes(data.scene) || (data.customBaseScene && !scenes.includes(data.customBaseScene))) return reject('室內場景類型不符合規定。');
    if (data.grid && !validOwnlyGrid(data.grid, 0, 0, 24, 14)) return reject('室內繪畫尺寸必須是 24×14。');
    const furniture = Array.isArray(data.furniture) ? data.furniture : [];
    if (!furniture.every(f => FURNITURE_ITEMS.some(v => v.id === f.id) && Number.isFinite(f.x) && Number.isFinite(f.y) && f.x >= 0 && f.x <= 720 && f.y >= 0 && f.y <= 420)) return reject('家具資料不符合規定。');
    interiorTemplates.push({ id: 'template_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), name, scene: data.scene, customBaseScene: data.customBaseScene || 'default', grid: data.grid ? decodeGridFromSave(data.grid) : null, furniture: furniture.map(f => ({ id: f.id, x: Math.round(f.x), y: Math.round(f.y) })) });
    saveIslandState();
    if (!options.quiet) gameAlert(`已匯入室內模板「${name}」，可在建築室內編輯的模板清單套用。`);
    return { ok: true, type: 'interior-template', name };
  }

  function renderInteriorEditor(building) {
    const interior=ensureBuildingInterior(building);
    const presetScene=building.kind==='custom'?'default':(building.presetId||'default');
    const presetBtn=document.getElementById('btnInteriorPresetScene');
    if(presetBtn){presetBtn.dataset.interiorScene=presetScene;presetBtn.textContent=building.kind==='custom'?'預設空間':`${building.name}預設空間`;}
    document.querySelectorAll('[data-interior-scene]').forEach(btn=>btn.classList.toggle('active',btn.dataset.interiorScene===interior.scene));
    const customEditor=document.getElementById('interiorCustomEditor');
    if(customEditor)customEditor.style.display=interior.scene==='custom'?'':'none';
    if(interior.scene!=='custom'){selectedFurnitureId=null;interiorEraseMode=false;}
    renderFurniturePalette();
    renderInteriorTemplates(building);
  }
  function renderFurniturePalette() {
    const palette = document.getElementById('furniturePalette');
    if (!palette) return;
    palette.innerHTML = FURNITURE_ITEMS.map(item =>
      `<button class="pixel-btn small ${selectedFurnitureId === item.id ? 'active' : ''}" data-furniture="${item.id}">${item.name}</button>`).join('');
    palette.querySelectorAll('[data-furniture]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedFurnitureId = selectedFurnitureId === btn.dataset.furniture ? null : btn.dataset.furniture;
        interiorEraseMode = false;
        renderFurniturePalette();
      });
    });
  }

  function drawInteriorFurniture(c, id, x, y) {
    const R=(rx,ry,w,h,col)=>{c.fillStyle=col;c.fillRect(x+rx,y+ry,w,h);};
    c.fillStyle='rgba(43,33,34,0.16)';c.beginPath();c.ellipse(x,y+3,id==='rug'?58:38,7,0,0,Math.PI*2);c.fill();
    if(id==='bed'){R(-46,-34,92,30,'#8d5a2b');R(-46,-48,14,48,'#7f4f24');R(-32,-40,74,26,'#fff8e7');R(-32,-28,74,24,'#e63946');R(-28,-38,24,12,'#ffffff');}
    else if(id==='table'){R(-42,-34,84,10,'#9c6644');R(-36,-24,8,24,'#7f4f24');R(28,-24,8,24,'#7f4f24');R(-58,-26,14,8,'#b08968');R(-56,-18,5,18,'#8d5a2b');R(44,-26,14,8,'#b08968');R(51,-18,5,18,'#8d5a2b');R(-8,-44,16,10,'#ffffff');}
    else if(id==='sofa'){R(-48,-42,96,34,'#4361ee');R(-54,-34,16,34,'#3550c8');R(38,-34,16,34,'#3550c8');R(-38,-24,34,20,'#5b7cff');R(4,-24,34,20,'#5b7cff');R(-44,-4,8,6,'#2b2122');R(36,-4,8,6,'#2b2122');}
    else if(id==='plant'){R(-14,-22,28,22,'#c96f4a');R(-17,-26,34,7,'#a85538');c.fillStyle='#2a9d8f';[[-24,-52],[0,-64],[24,-52],[-12,-44],[12,-44]].forEach(([dx,dy])=>{c.beginPath();c.ellipse(x+dx,y+dy,13,20,dx/40,0,Math.PI*2);c.fill();});}
    else if(id==='lamp'){R(-3,-52,6,52,'#6b4a35');R(-16,-4,32,5,'#6b4a35');c.fillStyle='#ffd166';c.beginPath();c.moveTo(x-20,y-52);c.lineTo(x+20,y-52);c.lineTo(x+13,y-76);c.lineTo(x-13,y-76);c.closePath();c.fill();c.fillStyle='rgba(255,209,102,0.18)';c.beginPath();c.arc(x,y-58,42,0,Math.PI*2);c.fill();}
    else if(id==='bookshelf'){R(-34,-86,68,86,'#7f4f24');[-72,-48,-24].forEach(dy=>{R(-28,dy,56,5,'#a9713f');for(let i=0;i<6;i++)R(-25+i*9,dy-16,7,16,['#e63946','#4361ee','#2a9d8f','#ffd166','#9d4edd','#ff8c42'][i]);});}
    else if(id==='rug'){c.fillStyle='#c77dff';c.beginPath();c.ellipse(x,y-4,58,17,0,0,Math.PI*2);c.fill();c.fillStyle='#e0aaff';c.beginPath();c.ellipse(x,y-4,42,11,0,0,Math.PI*2);c.fill();c.fillStyle='#fff8e7';c.beginPath();c.ellipse(x,y-4,20,6,0,0,Math.PI*2);c.fill();}
    else if(id==='tv'){R(-40,-66,80,50,'#343a40');R(-34,-60,68,38,'#7dd3fc');R(-34,-38,68,16,'#38bdf8');c.fillStyle='#fff3b0';c.beginPath();c.arc(x+18,y-50,8,0,Math.PI*2);c.fill();R(-5,-16,10,12,'#212529');R(-24,-5,48,5,'#212529');}
  }
  function drawInteriorSceneProps(c, sceneKey) {
    const R=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    if(sceneKey==='cottage'||sceneKey==='cozy'){drawInteriorFurniture(c,'bed',150,330);drawInteriorFurniture(c,'rug',360,372);drawInteriorFurniture(c,'lamp',520,330);drawInteriorFurniture(c,'bookshelf',650,300);}
    else if(sceneKey==='cafe'||sceneKey==='cafeRoom'){R(120,215,300,18,'#7f4f24');R(140,233,16,62,'#6b4a35');R(384,233,16,62,'#6b4a35');R(120,180,300,38,'#a9713f');for(let i=0;i<4;i++){R(145+i*70,190,34,22,'#fff8e7');R(152+i*70,196,20,5,'#e63946');}drawInteriorFurniture(c,'table',520,350);drawInteriorFurniture(c,'plant',660,335);}
    else if(sceneKey==='lighthouse'){for(let i=0;i<6;i++)R(470+i*28,320-i*26,64,12,'#94a3b8');R(500,120,14,90,'#64748b');c.fillStyle='#ffd166';c.beginPath();c.arc(507,105,28,0,Math.PI*2);c.fill();c.fillStyle='rgba(255,209,102,0.22)';c.beginPath();c.arc(507,105,58,0,Math.PI*2);c.fill();drawInteriorFurniture(c,'table',180,345);}
    else if(sceneKey==='windmill'){R(300,150,120,10,'#a9713f');for(let i=0;i<5;i++){R(315+i*22,118,14,32,['#e63946','#ffd166','#2a9d8f','#4361ee','#ff8c42'][i]);}drawInteriorFurniture(c,'bookshelf',140,310);drawInteriorFurniture(c,'rug',390,375);drawInteriorFurniture(c,'plant',610,340);}
    else if(sceneKey==='greenhouse'){for(let i=0;i<5;i++){const x=90+i*125;R(x,300,76,10,'#7f4f24');R(x+6,310,8,28,'#6b4a35');R(x+62,310,8,28,'#6b4a35');drawInteriorFurniture(c,'plant',x+38,300);}R(40,42,640,8,'rgba(255,255,255,0.65)');for(let i=0;i<6;i++)R(70+i*115,42,6,150,'rgba(255,255,255,0.45)');}
    else if(sceneKey==='shrine'){R(275,205,170,16,'#991b1b');R(300,221,18,78,'#7f1d1d');R(402,221,18,78,'#7f1d1d');R(320,255,80,42,'#fff8e7');R(348,232,24,24,'#ffd166');drawInteriorFurniture(c,'lamp',150,335);drawInteriorFurniture(c,'lamp',570,335);}
    else if(sceneKey==='default'){drawInteriorFurniture(c,'sofa',190,345);drawInteriorFurniture(c,'rug',380,375);drawInteriorFurniture(c,'plant',580,340);}
  }
  let interiorBackgroundCache = null;
  let interiorRedrawQueued = false;
  function requestBuildingInteriorRedraw() {
    if (interiorRedrawQueued) return;
    interiorRedrawQueued = true;
    requestAnimationFrame(() => {
      interiorRedrawQueued = false;
      if (interiorViewOpen) drawBuildingInterior();
    });
  }
  function drawBuildingInterior() {
    const building = buildings.find(b => b.uid === interiorBuildingUid);
    const canvas = document.getElementById(fullscreenInteriorOpen ? 'fullscreenInteriorCanvas' : 'buildingInteriorCanvas');
    if (!building || !canvas) return;
    const c = canvas.getContext('2d');
    const interior = ensureBuildingInterior(building);
    if(fullscreenInteriorOpen){const occupants=buildingOccupants(building);const text=occupants.length?`室內居民：${occupants.map(r=>r.name).join('、')}`:'室內暫時沒有居民';const el=document.getElementById('fullscreenInteriorOccupants');if(el&&el.textContent!==text)el.textContent=text;}
    const scenes = {
      cottage: ['#ffe8c2', '#c98a4b', '溫馨小屋'],
      cafe: ['#d8f3dc', '#8d5a2b', '海邊咖啡店'],
      lighthouse: ['#dbeafe', '#64748b', '燈塔小房間'],
      windmill: ['#fef3c7', '#a16207', '風車小屋'],
      greenhouse: ['#dcfce7', '#40916c', '玻璃溫室'],
      shrine: ['#fee2e2', '#991b1b', '小神社'],
      compatibility: ['#ffe4e6', '#be185d', '心心相印館'],
      photo_studio: ['#e0f2fe', '#334155', '像素照相館'],
      cozy: ['#ffe4e6', '#9d4edd', '溫馨房間'],
      cafeRoom: ['#d8f3dc', '#8d5a2b', '咖啡空間'],
      default: ['#e0f2fe', '#b08968', '預設空間'],
      blank: ['#f8f4ec', '#d8cfc0', '自訂空間']
    };
    const effectiveScene = interior.scene === 'custom' ? (interior.customBaseScene || (building.kind === 'custom' ? 'default' : building.presetId || 'default')) : interior.scene;
    const sceneKey = effectiveScene === 'cafe' && building.kind === 'custom' ? 'cafeRoom' : effectiveScene;
    const [wall, floor, label] = scenes[sceneKey] || scenes.default;
    const lightingBucket = Math.floor(effectiveGameMinutes() / 30);
    const backgroundKey = JSON.stringify([building.uid, building.name, interior.scene, interior.customBaseScene || '', interior.grid || null, interior.furniture || [], lightingBucket]);
    if (!interiorBackgroundCache || interiorBackgroundCache.key !== backgroundKey) {
      const bgCanvas = document.createElement('canvas'); bgCanvas.width = 720; bgCanvas.height = 420;
      const c = bgCanvas.getContext('2d');
      c.imageSmoothingEnabled = false;
    const lighting = getLighting();
    c.fillStyle = wall; c.fillRect(0, 0, 720, 285);
    c.fillStyle = 'rgba(255,255,255,0.20)';
    for (let x = 18; x < 720; x += 54) c.fillRect(x, 0, 18, 285);
    c.fillStyle = 'rgba(74,52,48,0.22)'; c.fillRect(0, 272, 720, 13);
    c.fillStyle = floor; c.fillRect(0, 285, 720, 135);
    c.fillStyle = 'rgba(0,0,0,0.13)';
    for (let y = 302; y < 420; y += 22) c.fillRect(0, y, 720, 3);
    for (let x = -80; x < 800; x += 92) { c.save(); c.translate(x, 285); c.transform(1, 0, -0.55, 1, 0, 0); c.fillRect(0, 0, 3, 135); c.restore(); }
    // 窗戶（天空跟遊戲時間）、窗簾、門、牆飾
    const sky = lighting.nightFactor > 0.55 ? '#1e3a5f' : lighting.duskFactor > 0.35 ? '#ffb37a' : '#a9d6e5';
    c.fillStyle = '#fff8e7'; c.fillRect(62, 48, 146, 128);
    c.fillStyle = sky; c.fillRect(72, 58, 126, 108);
    if (lighting.nightFactor > 0.55) { c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(168, 86, 13, 0, Math.PI * 2); c.fill(); c.fillStyle = '#ffffff'; [[92,78],[118,102],[150,70],[104,132]].forEach(([x,y])=>c.fillRect(x,y,3,3)); }
    else { c.fillStyle = '#ffffff'; c.fillRect(88, 82, 44, 14); c.fillRect(128, 112, 50, 13); c.fillStyle = '#ffd166'; c.beginPath(); c.arc(172, 82, 15, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#fff8e7'; c.fillRect(130, 58, 7, 108); c.fillRect(72, 108, 126, 7);
    c.fillStyle = 'rgba(230,57,70,0.82)'; c.fillRect(54, 42, 22, 142); c.fillRect(194, 42, 22, 142);
    c.fillStyle = '#7f4f24'; c.fillRect(590, 100, 82, 188);
    c.fillStyle = '#96613a'; c.fillRect(602, 114, 58, 70); c.fillRect(602, 198, 58, 70);
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(654, 198, 6, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,253,247,0.88)'; c.fillRect(238, 42, 244, 42);
    c.strokeStyle = 'rgba(74,52,48,0.35)'; c.lineWidth = 3; c.strokeRect(238, 42, 244, 42);
    c.fillStyle = 'rgba(43,33,34,0.78)'; c.font = 'bold 21px "Noto Sans TC", sans-serif'; c.textAlign = 'center';
    c.fillText(`${building.name} · ${label}`, 360, 70, 228); c.textAlign = 'left';
    if (sceneKey !== 'blank') drawInteriorSceneProps(c, sceneKey);
    if (interior.scene === 'custom' && Array.isArray(interior.grid)) {
      const cell = 720 / 24;
      interior.grid.forEach((row, y) => row.forEach((color, x) => {
        if (color) { c.fillStyle = color; c.fillRect(x * cell, y * (420 / 14), cell, 420 / 14); }
      }));
    }
    if (interior.scene === 'custom') interior.furniture.slice().sort((a,b)=>a.y-b.y).forEach(item => drawInteriorFurniture(c, item.id, item.x, item.y));
    if (lighting.nightFactor > 0) { c.fillStyle = `rgba(18,24,72,${lighting.nightFactor * 0.20})`; c.fillRect(0, 0, 720, 420); }
    if (lighting.duskFactor > 0) { c.fillStyle = `rgba(255,150,80,${lighting.duskFactor * 0.10})`; c.fillRect(0, 0, 720, 420); }
      interiorBackgroundCache = { key: backgroundKey, canvas: bgCanvas };
    }
    c.imageSmoothingEnabled = false;
    c.drawImage(interiorBackgroundCache.canvas, 0, 0);
    buildingOccupants(building).slice().sort((a,b)=>(a.interiorY||365)-(b.interiorY||365)).forEach((resident, index) => {
      if (!Number.isFinite(resident.interiorX)) { resident.interiorX = 180 + index * 105; resident.interiorY = 365; }
      const x = resident.interiorX, y = resident.interiorY;
      const spriteH = Math.round(62 + (resident.heightCm || 160) / 220 * 42);
      const spriteW = Math.max(34, Math.round(spriteH * (resident.gridW / resident.gridH)));
      c.fillStyle = 'rgba(43,33,34,0.20)'; c.beginPath(); c.ellipse(x, y + 4, spriteW * 0.48, 8, 0, 0, Math.PI * 2); c.fill();
      drawPixelSprite(c, resident.grid, resident.gridW, resident.gridH, x - spriteW / 2, y - spriteH, spriteW, spriteH);
      c.fillStyle = 'rgba(43,33,34,0.72)'; c.font = 'bold 16px "Noto Sans TC", sans-serif'; c.textAlign = 'center';
      c.fillText(resident.name, x, y + 22);
      if (resident.speechTimer > 0 && resident.speechBubble) {
        c.font = 'bold 15px "Noto Sans TC", sans-serif';
        const bw = Math.min(230, c.measureText(resident.speechBubble).width + 24);
        const bx = Math.max(8, Math.min(720 - bw - 8, x - bw / 2)), by = Math.max(12, y - spriteH - 42);
        c.fillStyle = '#fffdf7'; c.fillRect(bx, by, bw, 30);
        c.strokeStyle = '#3d2c2e'; c.lineWidth = 2; c.strokeRect(bx, by, bw, 30);
        c.fillStyle = '#2b2122'; c.fillText(resident.speechBubble, bx + bw / 2, by + 20, bw - 12);
      }
      c.textAlign = 'left';
    });
  }

  document.getElementById('btnCloseBuildingInterior').addEventListener('click', () => {
    document.getElementById('buildingInteriorModal').classList.remove('open');
    interiorViewOpen = false;
    restoreInteriorEditorNode();
  });
  document.getElementById('btnRenameBuilding').addEventListener('click', () => {
    const building = buildings.find(b => b.uid === interiorBuildingUid);
    const name = document.getElementById('buildingRenameInput').value.trim();
    if (!building || !name) return;
    building.name = name;
    document.getElementById('buildingInteriorTitle').textContent = `${isDecorBuilding(building) ? '🌿' : '🏠'} ${building.name}`;
    if (interiorViewOpen) drawBuildingInterior();
    saveIslandState();
  });
  document.getElementById('btnEnterBuildingInterior').addEventListener('click', () => {
    const building = buildings.find(b => b.uid === interiorBuildingUid);
    if (building) openBuildingDetails(building, true);
  });
  document.querySelectorAll('[data-interior-scene]').forEach(btn => {
    btn.addEventListener('click', () => {
      const building = buildings.find(b => b.uid === interiorBuildingUid);
      if (!building) return;
      const interior = ensureBuildingInterior(building);
      const nextScene = btn.dataset.interiorScene;
      if (nextScene === 'custom' && interior.scene !== 'custom') {
        interior.customBaseScene = interior.scene;
        if (!Array.isArray(interior.grid)) interior.grid = Array.from({ length: 14 }, () => Array(24).fill(null));
      }
      interior.scene = nextScene;
      renderInteriorEditor(building);
      drawBuildingInterior();
      saveIslandState();
    });
  });
  document.getElementById('btnInteriorErase').addEventListener('click', () => {
    interiorEraseMode = !interiorEraseMode;
    selectedFurnitureId = null;
    renderFurniturePalette();
  });
  document.getElementById('btnInteriorClear').addEventListener('click', () => {
    const building = buildings.find(b => b.uid === interiorBuildingUid); if (!building) return;
    const interior = ensureBuildingInterior(building);
    interior.customBaseScene = 'blank';
    interior.grid = Array.from({ length: 14 }, () => Array(24).fill(null));
    interior.furniture = [];
    selectedFurnitureId = null;
    renderInteriorEditor(building); drawBuildingInterior(); saveIslandState();
  });
  document.getElementById('btnInteriorRestoreBase').addEventListener('click', () => {
    const building = buildings.find(b => b.uid === interiorBuildingUid); if (!building) return;
    const interior = ensureBuildingInterior(building);
    interior.customBaseScene = building.kind === 'custom' ? 'default' : (building.presetId || 'default');
    interior.grid = Array.from({ length: 14 }, () => Array(24).fill(null));
    drawBuildingInterior(); saveIslandState();
  });
  document.getElementById('btnSaveInteriorTemplate').addEventListener('click', () => {
    const building = buildings.find(b => b.uid === interiorBuildingUid); if (!building) return;
    const interior = ensureBuildingInterior(building);
    const input = document.getElementById('interiorTemplateName');
    const name = (input.value.trim() || `${building.name}模板`).slice(0, 24);
    interiorTemplates.push({ id: 'template_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), name, scene: interior.scene, customBaseScene: interior.customBaseScene || 'default', grid: interior.grid ? cloneGrid(interior.grid) : null, furniture: (interior.furniture || []).map(f => ({ ...f })) });
    input.value = '';
    renderInteriorTemplates(building); saveIslandState();
  });
  const triggerOwnlyImport = () => document.getElementById('ownlyImportInput').click();
  document.getElementById('btnDockImport').addEventListener('click', triggerOwnlyImport);
  document.getElementById('btnCreatorImport').addEventListener('click', triggerOwnlyImport);
  document.getElementById('btnOpenHelp').addEventListener('click', () => document.getElementById('helpModal').classList.add('open'));
  document.getElementById('btnCloseHelp').addEventListener('click', () => document.getElementById('helpModal').classList.remove('open'));
  document.getElementById('ownlyImportInput').addEventListener('change', async event => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    if (files.length === 1) { importOwnlyFile(files[0]); return; }
    const results = [];
    for (const file of files) results.push(await importOwnlyFile(file, { quiet: true, batch: true }));
    const ok = results.filter(r => r && r.ok);
    const failed = results.filter(r => !r || !r.ok);
    const counts = {};
    ok.forEach(r => { counts[r.type] = (counts[r.type] || 0) + 1; });
    const labels = { resident: '人物（已開啟確認）', 'resident-queued': '人物（排隊等確認）', building: '建築藍圖', decor: '裝飾藍圖', 'interior-template': '室內模板' };
    let message = `批量匯入完成：成功 ${ok.length} 個`;
    const parts = Object.entries(counts).map(([type, n]) => `${labels[type] || type} ${n} 個`);
    if (parts.length) message += `（${parts.join('、')}）`;
    message += '。';
    if (failed.length) message += `\n失敗 ${failed.length} 個：${failed.map(r => `${r.file}（${r.reason}）`).join('；')}`;
    gameAlert(message);
  });
  document.querySelectorAll('[data-help-page]').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('[data-help-page]').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('[data-help-content]').forEach(page => page.classList.toggle('active', page.dataset.helpContent === btn.dataset.helpPage));
  }));
  /* ===== 多存檔管理 + 開始頁面 ===== */
  const SLOT_REGISTRY_KEY = STORAGE_KEY + '_slots_v1';
  function loadSlotRegistry() {
    let reg = null;
    try { reg = JSON.parse(localStorage.getItem(SLOT_REGISTRY_KEY) || 'null'); } catch (_) {}
    if (!reg || !Array.isArray(reg.slots) || !reg.slots.length) {
      const id = 'slot_' + Date.now();
      reg = { slots: [{ id, name: '存檔 1', updatedAt: Date.now() }], activeId: id, lastId: id, askOnStart: true };
      const main = localStorage.getItem(STORAGE_KEY);
      if (main) localStorage.setItem(STORAGE_KEY + '_slot_' + id, main);
      saveSlotRegistry(reg);
    }
    if (!reg.slots.some(slot => slot.id === reg.activeId)) reg.activeId = reg.slots[0].id;
    if (!reg.slots.some(slot => slot.id === reg.lastId)) reg.lastId = reg.activeId;
    return reg;
  }
  function saveSlotRegistry(reg) { try { localStorage.setItem(SLOT_REGISTRY_KEY, JSON.stringify(reg)); } catch (_) {} }
  function collectPhotoExtras() {
    const extras = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_KEY + '_photo_')) extras[key] = localStorage.getItem(key);
    }
    return extras;
  }
  function persistActiveSlot() {
    const reg = loadSlotRegistry();
    saveIslandState();
    const main = localStorage.getItem(STORAGE_KEY);
    if (main) localStorage.setItem(STORAGE_KEY + '_slot_' + reg.activeId, main);
    localStorage.setItem(STORAGE_KEY + '_slotphotos_' + reg.activeId, JSON.stringify(collectPhotoExtras()));
    const slot = reg.slots.find(v => v.id === reg.activeId);
    if (slot) slot.updatedAt = Date.now();
    reg.lastId = reg.activeId;
    saveSlotRegistry(reg);
    return reg;
  }
  function switchToSlot(slotId) {
    const reg = persistActiveSlot();
    const target = reg.slots.find(v => v.id === slotId);
    if (!target) return;
    const main = localStorage.getItem(STORAGE_KEY + '_slot_' + slotId);
    if (main) localStorage.setItem(STORAGE_KEY, main); else localStorage.removeItem(STORAGE_KEY);
    Object.keys(collectPhotoExtras()).forEach(key => localStorage.removeItem(key));
    try {
      const extras = JSON.parse(localStorage.getItem(STORAGE_KEY + '_slotphotos_' + slotId) || '{}');
      Object.entries(extras).forEach(([key, value]) => { if (typeof value === 'string') localStorage.setItem(key, value); });
    } catch (_) {}
    reg.activeId = slotId; reg.lastId = slotId; target.updatedAt = Date.now();
    saveSlotRegistry(reg);
    suppressSaveOnUnload = true;
    sessionStorage.setItem('ownly_skip_start', '1');
    location.reload();
  }
  function exportSlot(slotId) {
    const reg = persistActiveSlot();
    const slot = reg.slots.find(v => v.id === slotId) || reg.slots[0];
    const main = localStorage.getItem(STORAGE_KEY + '_slot_' + slot.id);
    if (!main) { gameAlert('這個存檔目前是空的，沒有可匯出的內容。'); return; }
    let extras = {};
    try { extras = JSON.parse(localStorage.getItem(STORAGE_KEY + '_slotphotos_' + slot.id) || '{}'); } catch (_) {}
    const payload = { format: 'OWNLY_SAVE', version: 1, exportedAt: new Date().toISOString(), name: slot.name, main, extras };
    payload.checksum = ownlyChecksum(JSON.stringify({ ...payload, checksum: undefined }));
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    a.href = url; a.download = `ownly-save-${stamp}.ownly-save`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importSaveAsSlot(file) {
    let payload;
    try { payload = JSON.parse(await file.text()); } catch (_) { gameAlert('匯入存檔失敗：這不是 Ownly 存檔檔案。'); return false; }
    if (!payload || payload.format !== 'OWNLY_SAVE' || payload.version !== 1 || typeof payload.main !== 'string') { gameAlert('匯入存檔失敗：格式不正確。'); return false; }
    if (payload.checksum !== ownlyChecksum(JSON.stringify({ ...payload, checksum: undefined }))) { gameAlert('匯入存檔失敗：校驗碼不正確，檔案可能已損壞或被修改。'); return false; }
    try { JSON.parse(payload.main); } catch (_) { gameAlert('匯入存檔失敗：存檔內容損壞。'); return false; }
    const reg = persistActiveSlot();
    const id = 'slot_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const name = String(payload.name || `存檔 ${reg.slots.length + 1}`).slice(0, 24);
    try {
      localStorage.setItem(STORAGE_KEY + '_slot_' + id, payload.main);
      const extras = {};
      Object.entries(payload.extras || {}).forEach(([key, value]) => {
        if (key.startsWith(STORAGE_KEY + '_photo_') && typeof value === 'string') extras[key] = value;
      });
      localStorage.setItem(STORAGE_KEY + '_slotphotos_' + id, JSON.stringify(extras));
    } catch (_) { gameAlert('匯入存檔失敗：瀏覽器儲存空間不足。'); return false; }
    reg.slots.push({ id, name, updatedAt: Date.now() });
    saveSlotRegistry(reg);
    gameAlert(`已匯入存檔「${name}」，可在存檔清單選擇進入。`);
    return true;
  }
  function slotMetaText(slot) {
    let count = '';
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY + '_slot_' + slot.id) || 'null');
      if (data && Array.isArray(data.residents)) count = `居民 ${data.residents.length} 位 · `;
    } catch (_) {}
    const when = slot.updatedAt ? new Date(slot.updatedAt).toLocaleString('zh-Hant') : '';
    return `${count}最後遊玩 ${when}`;
  }
  function renderSaveSlots() {
    const reg = loadSlotRegistry();
    const list = document.getElementById('saveSlotList');
    list.innerHTML = reg.slots.map(slot => `
      <div class="save-slot ${slot.id === reg.activeId ? 'active' : ''}">
        <div class="save-slot-info"><div class="save-slot-name">${slot.id === reg.activeId ? '▶️ ' : ''}${escapeHtml(slot.name)}</div>
        <div class="save-slot-meta">${escapeHtml(slotMetaText(slot))}</div></div>
        ${slot.id === reg.activeId ? '' : `<button class="pixel-btn small success" data-slot-enter="${slot.id}">進入</button>`}
        <button class="pixel-btn small" data-slot-export="${slot.id}">匯出</button>
        <button class="pixel-btn small" data-slot-rename="${slot.id}">改名</button>
        ${reg.slots.length > 1 && slot.id !== reg.activeId ? `<button class="pixel-btn small" data-slot-delete="${slot.id}">刪除</button>` : ''}
      </div>`).join('');
    document.getElementById('saveAskOnStart').checked = reg.askOnStart !== false;
    list.querySelectorAll('[data-slot-enter]').forEach(btn => btn.addEventListener('click', () => switchToSlot(btn.dataset.slotEnter)));
    list.querySelectorAll('[data-slot-export]').forEach(btn => btn.addEventListener('click', () => exportSlot(btn.dataset.slotExport)));
    list.querySelectorAll('[data-slot-rename]').forEach(btn => btn.addEventListener('click', () => {
      const reg2 = loadSlotRegistry();
      const slot = reg2.slots.find(v => v.id === btn.dataset.slotRename);
      const name = prompt('存檔名稱', slot ? slot.name : '');
      if (slot && name && name.trim()) { slot.name = name.trim().slice(0, 24); saveSlotRegistry(reg2); renderSaveSlots(); }
    }));
    list.querySelectorAll('[data-slot-delete]').forEach(btn => btn.addEventListener('click', () => {
      const reg2 = loadSlotRegistry();
      const slot = reg2.slots.find(v => v.id === btn.dataset.slotDelete);
      if (!slot || !confirm(`確定刪除存檔「${slot.name}」？此操作不能復原。`)) return;
      reg2.slots = reg2.slots.filter(v => v.id !== slot.id);
      localStorage.removeItem(STORAGE_KEY + '_slot_' + slot.id);
      localStorage.removeItem(STORAGE_KEY + '_slotphotos_' + slot.id);
      saveSlotRegistry(reg2);
      renderSaveSlots();
    }));
  }
  function renderStartSlots() {
    const reg = loadSlotRegistry();
    const list = document.getElementById('startSlotList');
    list.innerHTML = reg.slots.map(slot => `
      <div class="save-slot ${slot.id === reg.lastId ? 'active' : ''}">
        <div class="save-slot-info"><div class="save-slot-name">${escapeHtml(slot.name)}</div>
        <div class="save-slot-meta">${escapeHtml(slotMetaText(slot))}</div></div>
        <button class="pixel-btn small success" data-start-slot="${slot.id}">進入</button>
      </div>`).join('');
    list.querySelectorAll('[data-start-slot]').forEach(btn => btn.addEventListener('click', () => {
      const reg2 = loadSlotRegistry();
      reg2.askOnStart = document.getElementById('startAskCheckbox').checked;
      saveSlotRegistry(reg2);
      if (btn.dataset.startSlot === reg2.activeId) {
        finishEnterWorld();
      } else switchToSlot(btn.dataset.startSlot);
    }));
  }
  document.getElementById('btnOpenSave').addEventListener('click', () => { renderSaveSlots(); syncPerfPills(); document.getElementById('saveModal').classList.add('open'); });
  document.getElementById('btnCloseSave').addEventListener('click', () => document.getElementById('saveModal').classList.remove('open'));
  document.getElementById('saveAskOnStart').addEventListener('change', event => {
    const reg = loadSlotRegistry(); reg.askOnStart = event.target.checked; saveSlotRegistry(reg);
  });
  document.getElementById('btnNewWorld').addEventListener('click', () => {
    const reg = persistActiveSlot();
    const id = 'slot_' + Date.now();
    reg.slots.push({ id, name: `存檔 ${reg.slots.length + 1}`, updatedAt: Date.now() });
    saveSlotRegistry(reg);
    switchToSlot(id);
  });
  document.getElementById('saveImportInput').addEventListener('change', async event => {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (file && await importSaveAsSlot(file)) renderSaveSlots();
  });
  document.getElementById('btnStartSaveManager').addEventListener('click', () => {
    renderSaveSlots(); syncPerfPills();
    document.getElementById('saveModal').classList.add('open');
  });
  function finishEnterWorld() {
    const sp = document.getElementById('startPage');
    sp.classList.add('leaving');
    setTimeout(() => { sp.classList.add('hidden'); sp.classList.remove('leaving'); }, 420);
    document.body.classList.remove('start-open');
    if (!residents.length) document.getElementById('guideModal').classList.add('open');
  }
  document.getElementById('btnStartEnter').addEventListener('click', () => {
    const reg = loadSlotRegistry();
    if (reg.slots.length >= 2 && reg.askOnStart !== false) {
      document.getElementById('startMainMenu').style.display = 'none';
      document.getElementById('startSlotMenu').style.display = '';
      document.getElementById('startAskCheckbox').checked = true;
      renderStartSlots();
    } else if (reg.lastId !== reg.activeId) {
      switchToSlot(reg.lastId);
    } else {
      finishEnterWorld();
    }
  });
  document.getElementById('btnStartBack').addEventListener('click', () => {
    document.getElementById('startSlotMenu').style.display = 'none';
    document.getElementById('startMainMenu').style.display = '';
  });
  document.getElementById('btnStartCredits').addEventListener('click', () => document.getElementById('creditsModal').classList.add('open'));
  document.getElementById('btnStartHelp').addEventListener('click', () => document.getElementById('helpModal').classList.add('open'));
  document.getElementById('btnBackHome').addEventListener('click', () => {
    persistActiveSlot();
    document.getElementById('startSlotMenu').style.display = 'none';
    document.getElementById('startMainMenu').style.display = '';
    document.getElementById('guideModal').classList.remove('open');
    document.getElementById('startPage').classList.remove('hidden', 'leaving');
    document.body.classList.add('start-open');
  });
  document.getElementById('btnCloseCredits').addEventListener('click', () => document.getElementById('creditsModal').classList.remove('open'));
  if (sessionStorage.getItem('ownly_skip_start') === '1') {
    sessionStorage.removeItem('ownly_skip_start');
    document.getElementById('startPage').classList.add('hidden');
    document.body.classList.remove('start-open');
    if (!residents.length) document.getElementById('guideModal').classList.add('open');
  } else {
    document.body.classList.add('start-open');
  }
  document.getElementById('btnExportResident').addEventListener('click', () => {
    const r = residents.find(v => v.id === displayResidentId()); if (!r) return;
    exportOwnlyAsset('resident', r.name, { grid: r.grid, gridW: r.gridW, gridH: r.gridH, settings: { pronoun: r.pronoun, attractions: r.attractions || [], favoriteFoods: residentFavoriteFoods(r), dislikedFoods: residentDislikedFoods(r), moveStyle: r.moveStyle || 'normal', heightCm: r.heightCm || 160, birth: normalizeBirth(r.birth), traits: r.traits || (r.personality && r.personality.traits) || null } });
  });
  document.getElementById('btnExportCreatorResident').addEventListener('click', () => {
    const finalGrid = compositePixelGrid();
    if (!hasAnyPixel(finalGrid)) { gameAlert('請先在畫布上畫出角色的外觀！'); switchCreatorStep(1); return; }
    const name = document.getElementById('residentNameInput').value.trim() || '未命名居民';
    exportOwnlyAsset('resident', name, { grid: finalGrid, gridW, gridH, settings: { pronoun: selectedPronoun, attractions: Array.from(selectedAttractions), favoriteFoods: [...selectedFavoriteFoods], dislikedFoods: [...selectedDislikedFoods], moveStyle: selectedMoveStyle, heightCm: Number(heightSlider.value), birth: readBirthInputs().birth || null, traits: calculatePersonality().traits } });
  });
  const exportBuildingDrawing = assetType => () => {
    if (!hasAnyPixel(buildingGrid)) { gameAlert('請先畫出建築外觀。'); return; }
    const name = document.getElementById('buildingNameInput').value.trim() || '未命名建築';
    exportOwnlyAsset(assetType, name, { grid: buildingGrid, gridW: buildingGridSize, gridH: buildingGridSize });
  };
  document.getElementById('btnExportBuildingDrawing').addEventListener('click', exportBuildingDrawing('building'));
  document.getElementById('btnExportDecorDrawing').addEventListener('click', exportBuildingDrawing('decor'));
  function handleInteriorCanvasPointer(e) {
    const building = buildings.find(b => b.uid === interiorBuildingUid);
    if (!building) return;
    if (fullscreenInteriorOpen && !fullscreenInteriorEditing) return;
    const rect = e.currentTarget.getBoundingClientRect();
    let x, y;
    if (e.currentTarget.id === 'fullscreenInteriorCanvas') {
      const scale=Math.max(rect.width/720,rect.height/420);
      x=(e.clientX-rect.left-(rect.width-720*scale)/2)/scale;
      y=(e.clientY-rect.top-(rect.height-420*scale)/2)/scale;
    } else {
      x=(e.clientX-rect.left)/rect.width*720;
      y=(e.clientY-rect.top)/rect.height*420;
    }
    const interior = ensureBuildingInterior(building);
    if (interior.scene !== 'custom') return;
    const existingIndex = interior.furniture.findIndex(item => Math.abs(item.x - x) < 48 && y > item.y - 70 && y < item.y + 12);
    if (existingIndex >= 0 && !selectedFurnitureId) {
      interior.furniture.splice(existingIndex, 1);
    } else if (selectedFurnitureId) {
      interior.furniture.push({ id: selectedFurnitureId, x: Math.round(x), y: Math.round(Math.max(120, y)) });
    } else if (interior.scene === 'custom') {
      if (!Array.isArray(interior.grid)) interior.grid = Array.from({ length: 14 }, () => Array(24).fill(null));
      const gx = Math.max(0, Math.min(23, Math.floor(x / 30)));
      const gy = Math.max(0, Math.min(13, Math.floor(y / 30)));
      interior.grid[gy][gx] = interiorEraseMode ? null : document.getElementById('interiorPaintColor').value;
    } else {
      return;
    }
    drawBuildingInterior();
    saveIslandState();
  }
  document.getElementById('buildingInteriorCanvas').addEventListener('pointerdown', handleInteriorCanvasPointer);
  document.getElementById('fullscreenInteriorCanvas').addEventListener('pointerdown', handleInteriorCanvasPointer);
  document.getElementById('btnFullscreenInteriorExit').addEventListener('click', closeFullscreenInterior);
  document.getElementById('btnFullscreenInteriorEdit').addEventListener('click', () => {
    const building=buildings.find(b=>b.uid===interiorBuildingUid);if(!building)return;
    fullscreenInteriorEditing=true;
    const editor=document.getElementById('buildingInteriorEditor');
    document.getElementById('fullscreenInteriorEditorSlot').appendChild(editor);
    editor.style.display='';
    document.getElementById('fullscreenBuildingRenameInput').value=building.name;
    document.getElementById('fullscreenInteriorEditPanel').style.display='';
    renderInteriorEditor(building);
  });
  document.getElementById('btnFullscreenInteriorDone').addEventListener('click', () => {
    fullscreenInteriorEditing=false;
    document.getElementById('fullscreenInteriorEditPanel').style.display='none';
    restoreInteriorEditorNode();
    drawBuildingInterior();
  });
  document.getElementById('btnFullscreenRenameBuilding').addEventListener('click', () => {
    const building=buildings.find(b=>b.uid===interiorBuildingUid);
    const name=document.getElementById('fullscreenBuildingRenameInput').value.trim();
    if(!building||!name)return;
    building.name=name;
    document.getElementById('fullscreenInteriorTitle').textContent=`🏠 ${building.name}`;
    document.getElementById('buildingRenameInput').value=building.name;
    renderInteriorEditor(building);drawBuildingInterior();saveIslandState();
  });

  function renderBuildingModal() {
    const presetGrid = document.getElementById('presetBuildingGrid');
    presetGrid.innerHTML = BUILDING_PRESETS.map(preset => `
      <div class="building-card">
        <canvas id="building_preview_${preset.id}" width="96" height="80"></canvas>
        <div class="building-card-name">${escapeHtml(preset.name)}</div>
        <div class="building-card-desc">${escapeHtml(preset.desc)}</div>
        <div class="building-card-actions">
          <button class="pixel-btn small success" data-place-preset="${preset.id}">放置到島上</button>
        </div>
      </div>
    `).join('');
    BUILDING_PRESETS.forEach(preset => {
      const cv = document.getElementById(`building_preview_${preset.id}`);
      if (cv) drawPresetBuilding(cv.getContext('2d'), preset.id, 48, 72, 0.82, 0, true);
    });
    presetGrid.querySelectorAll('[data-place-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = buildingPresetById(btn.dataset.placePreset);
        if (preset) startBuildingPlacement({ kind: 'preset', presetId: preset.id, name: preset.name });
      });
    });

    const blueprintGrid = document.getElementById('customBlueprintGrid');
    if (customBlueprints.length === 0) {
      blueprintGrid.innerHTML = '<p class="shop-hint">尚未有自訂藍圖。點擊上方「自行繪製一座建築」開始。</p>';
    } else {
      blueprintGrid.innerHTML = customBlueprints.map(blueprint => `
        <div class="building-card">
          <canvas id="blueprint_preview_${escapeHtml(blueprint.id)}" width="96" height="80"></canvas>
          <div class="building-card-name">${escapeHtml(blueprint.name)}</div>
          <div class="building-card-desc">${blueprint.gridW}×${blueprint.gridH} ${blueprint.isDecor ? '自訂裝飾（無室內）' : '自訂藍圖'}，可以重複建造。</div>
          <div class="building-card-actions">
            <button class="pixel-btn small success" data-place-blueprint="${escapeHtml(blueprint.id)}">放置</button>
            <button class="pixel-btn small" data-edit-blueprint="${escapeHtml(blueprint.id)}">編輯</button>
            <button class="pixel-btn small" data-delete-blueprint="${escapeHtml(blueprint.id)}">刪除</button>
            <button class="pixel-btn small" data-export-blueprint="${escapeHtml(blueprint.id)}">⬇️ 匯出</button>
          </div>
        </div>
      `).join('');
      customBlueprints.forEach(blueprint => {
        const cv = document.getElementById(`blueprint_preview_${blueprint.id}`);
        if (!cv) return;
        const c = cv.getContext('2d');
        const size = Math.min(72, blueprint.gridW * 3, blueprint.gridH * 3);
        drawPixelSprite(c, blueprint.grid, blueprint.gridW, blueprint.gridH, 48 - size / 2, 74 - size, size, size);
      });
      blueprintGrid.querySelectorAll('[data-place-blueprint]').forEach(btn => {
        btn.addEventListener('click', () => {
          const blueprint = customBlueprints.find(b => b.id === btn.dataset.placeBlueprint);
          if (!blueprint) return;
          startBuildingPlacement({
            kind: 'custom',
            blueprintId: blueprint.id,
            name: blueprint.name,
            grid: cloneGrid(blueprint.grid),
            gridW: blueprint.gridW,
            gridH: blueprint.gridH,
            isDecor: Boolean(blueprint.isDecor)
          });
        });
      });
      blueprintGrid.querySelectorAll('[data-edit-blueprint]').forEach(btn => {
        btn.addEventListener('click', () => {
          const blueprint = customBlueprints.find(b => b.id === btn.dataset.editBlueprint);
          if (blueprint) openBuildingEditor(blueprint);
        });
      });
      blueprintGrid.querySelectorAll('[data-export-blueprint]').forEach(btn => {
        btn.addEventListener('click', () => {
          const blueprint = customBlueprints.find(b => b.id === btn.dataset.exportBlueprint);
          if (blueprint) exportOwnlyAsset(blueprint.isDecor ? 'decor' : 'building', blueprint.name, { grid: blueprint.grid, gridW: blueprint.gridW, gridH: blueprint.gridH });
        });
      });
      blueprintGrid.querySelectorAll('[data-delete-blueprint]').forEach(btn => {
        btn.addEventListener('click', () => {
          const blueprint = customBlueprints.find(b => b.id === btn.dataset.deleteBlueprint);
          if (!blueprint) return;
          if (!confirm(`刪除藍圖「${blueprint.name}」？已經建成的建築不會受影響。`)) return;
          customBlueprints = customBlueprints.filter(b => b.id !== blueprint.id);
          renderBuildingModal();
          saveIslandState();
        });
      });
    }

    const decorGrid = document.getElementById('decorPresetGrid');
    if (decorGrid) {
      decorGrid.innerHTML = DECOR_PRESETS.map(preset => `
        <div class="building-card">
          <canvas id="building_preview_${preset.id}" width="96" height="80"></canvas>
          <div class="building-card-name">${escapeHtml(preset.name)}</div>
          <div class="building-card-desc">${escapeHtml(preset.desc)} 裝飾沒有室內空間。</div>
          <div class="building-card-actions"><button class="pixel-btn small success" data-place-preset="${preset.id}">放置到島上</button></div>
        </div>`).join('');
      DECOR_PRESETS.forEach(preset => {
        const cv = document.getElementById(`building_preview_${preset.id}`);
        if (cv) drawPresetBuilding(cv.getContext('2d'), preset.id, 48, 72, 0.9, 0, true);
      });
      decorGrid.querySelectorAll('[data-place-preset]').forEach(btn => {
        btn.addEventListener('click', () => {
          const preset = buildingPresetById(btn.dataset.placePreset);
          if (preset) startBuildingPlacement({ kind: 'preset', presetId: preset.id, name: preset.name });
        });
      });
    }
    const placedList = document.getElementById('placedBuildingList');
    if (buildings.length === 0) {
      placedList.innerHTML = '<p class="shop-hint">任何世界都未有建築，小島保持自然狀態。</p>';
    } else {
      placedList.innerHTML = buildings.map(building => {
        const worldName = building.worldId === 'all'
          ? '全民島'
          : ((groups.find(g => g.id === building.worldId) || {}).name || '平行島');
        return `
          <div class="group-card ${building.worldId === currentWorldId ? 'current' : ''}">
            <div>
              <div class="group-card-name">🏠 ${escapeHtml(building.name)}</div>
              <div class="group-card-members">${escapeHtml(worldName)} · ${building.kind === 'custom' ? '自訂建築' : '預設建築'}</div>
            </div>
            <div class="group-card-actions">
              <button class="pixel-btn small info" data-building-locate="${escapeHtml(building.uid)}">前往</button>
              <button class="pixel-btn small" data-building-move="${escapeHtml(building.uid)}">搬遷</button>
              <button class="pixel-btn small" data-building-demolish="${escapeHtml(building.uid)}">拆除</button>
            </div>
          </div>
        `;
      }).join('');
      placedList.querySelectorAll('[data-building-locate]').forEach(btn => {
        btn.addEventListener('click', () => {
          const building = buildings.find(b => b.uid === btn.dataset.buildingLocate);
          if (!building) return;
          buildingModal.classList.remove('open');
          if (building.worldId !== currentWorldId) switchWorld(building.worldId);
          releaseSelectedResident();
          followedResidentId = null;
          document.getElementById('followCard').classList.remove('visible');
          camera.x = building.x;
          camera.y = building.y - 20;
          camera.zoom = Math.max(camera.zoom, 2.6);
        });
      });
      placedList.querySelectorAll('[data-building-move]').forEach(btn => {
        btn.addEventListener('click', () => {
          const building = buildings.find(b => b.uid === btn.dataset.buildingMove);
          if (!building) return;
          if (building.worldId !== currentWorldId) switchWorld(building.worldId);
          startBuildingPlacement({ ...building, movingUid: building.uid });
        });
      });
      placedList.querySelectorAll('[data-building-demolish]').forEach(btn => {
        btn.addEventListener('click', () => {
          const building = buildings.find(b => b.uid === btn.dataset.buildingDemolish);
          if (!building) return;
          if (!confirm(`拆除「${building.name}」？`)) return;
          removeRoadsForBuildings([building.uid]);
          residents.forEach(r => { if (r.insideBuildingUid === building.uid) r.insideBuildingUid = null; });
          selectedBuildingUids = selectedBuildingUids.filter(uid => uid !== building.uid);
          const index = buildings.indexOf(building);
          if (index >= 0) buildings.splice(index, 1);
          renderBuildingModal();
          addLog(`🗑️ 已拆除「<strong>${escapeHtml(building.name)}</strong>」。`);
          saveIslandState();
        });
      });
    }
  }

  function openBuildingModal() {
    renderBuildingModal();
    buildingModal.classList.add('open');
  }

  /* 自訂建築繪圖器 */
  const buildingDrawCanvas = document.getElementById('buildingDrawCanvas');
  const buildingDrawCtx = buildingDrawCanvas.getContext('2d');

  function renderBuildingEditor() {
    const size = buildingDrawCanvas.width;
    const cell = size / buildingGridSize;
    buildingDrawCtx.clearRect(0, 0, size, size);
    for (let y = 0; y < buildingGridSize; y++) {
      for (let x = 0; x < buildingGridSize; x++) {
        const color = buildingGrid[y][x];
        if (color) {
          buildingDrawCtx.fillStyle = color;
          buildingDrawCtx.fillRect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
    buildingDrawCtx.strokeStyle = 'rgba(61,44,46,0.16)';
    buildingDrawCtx.lineWidth = 1;
    for (let i = 0; i <= buildingGridSize; i++) {
      buildingDrawCtx.beginPath();
      buildingDrawCtx.moveTo(i * cell, 0);
      buildingDrawCtx.lineTo(i * cell, size);
      buildingDrawCtx.stroke();
      buildingDrawCtx.beginPath();
      buildingDrawCtx.moveTo(0, i * cell);
      buildingDrawCtx.lineTo(size, i * cell);
      buildingDrawCtx.stroke();
    }
    // 地面參考線
    buildingDrawCtx.fillStyle = 'rgba(76,175,80,0.55)';
    buildingDrawCtx.fillRect(0, size - cell, size, cell);
  }

  function pushBuildingUndo() {
    buildingUndoStack.push(cloneGrid(buildingGrid));
    if (buildingUndoStack.length > 40) buildingUndoStack.shift();
    buildingRedoStack = [];
  }

  // 自動描邊（與居民繪畫共用 outlineGrid），顏色用目前選取色
  document.getElementById('btnBuildingAutoOutline').addEventListener('click', () => {
    const { grid: outlined, added } = outlineGrid(buildingGrid, buildingColor);
    if (!added) { showHint('沒有可描邊的位置：請先繪製內容，並在輪廓外留一格空間'); return; }
    pushBuildingUndo();
    buildingGrid = outlined;
    renderBuildingEditor();
  });

  function buildingCellFromEvent(e) {
    const rect = buildingDrawCanvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / rect.width * buildingGridSize);
    const y = Math.floor((e.clientY - rect.top) / rect.height * buildingGridSize);
    if (x < 0 || y < 0 || x >= buildingGridSize || y >= buildingGridSize) return null;
    return { x, y };
  }


  function paintBuildingCell(cell) {
    if (!cell) return;
    if (buildingTool === 'picker') {
      const picked = buildingGrid[cell.y][cell.x];
      if (picked) {
        buildingColor = picked;
        document.getElementById('buildingColorPicker').value = picked;
      }
      return;
    }
    if (buildingTool === 'fill') {
      floodFillGrid(buildingGrid, cell.x, cell.y, buildingColor);
    } else {
      buildingGrid[cell.y][cell.x] = buildingTool === 'eraser' ? null : buildingColor;
    }
    renderBuildingEditor();
  }

  function initBuildingPalette() {
    const container = document.getElementById('buildingPalette');
    const picker = document.getElementById('buildingColorPicker');
    const colors = [...PALETTE, '#7f4f24', '#b08968', '#e6ccb2', '#90e0ef', '#4361ee', '#7209b7'];
    colors.forEach(hex => {
      const swatch = document.createElement('div');
      swatch.className = 'color-swatch building-swatch' + (hex === buildingColor ? ' selected' : '');
      swatch.style.backgroundColor = hex;
      swatch.addEventListener('click', () => {
        buildingColor = hex;
        buildingTool = 'pen';
        syncBuildingToolButtons();
        container.querySelectorAll('.building-swatch').forEach(s => s.classList.toggle('selected', s === swatch));
      });
      container.insertBefore(swatch, picker);
    });
    picker.addEventListener('input', (e) => {
      buildingColor = e.target.value;
      buildingTool = 'pen';
      syncBuildingToolButtons();
      container.querySelectorAll('.building-swatch').forEach(s => s.classList.remove('selected'));
    });
  }

  function syncBuildingToolButtons() {
    document.querySelectorAll('.building-tool-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === buildingTool);
    });
    document.querySelectorAll('.building-size-btn').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.size) === buildingGridSize);
    });
  }

  function openBuildingEditor(blueprint = null) {
    editingBlueprintId = blueprint ? blueprint.id : null;
    buildingGridSize = blueprint ? blueprint.gridW : 24;
    buildingGrid = blueprint ? cloneGrid(blueprint.grid) : createEmptyGrid(buildingGridSize, buildingGridSize);
    buildingUndoStack = [];
    buildingRedoStack = [];
    buildingTool = 'pen';
    document.getElementById('buildingNameInput').value = blueprint ? blueprint.name : '';
    buildingModal.classList.remove('open');
    buildingEditorModal.classList.add('open');
    syncBuildingToolButtons();
    renderBuildingEditor();
  }

  buildingDrawCanvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    buildingDrawCanvas.setPointerCapture(e.pointerId);
    if (buildingTool !== 'picker') pushBuildingUndo();
    isDrawingBuilding = true;
    paintBuildingCell(buildingCellFromEvent(e));
  });
  buildingDrawCanvas.addEventListener('pointermove', (e) => {
    if (!isDrawingBuilding || buildingTool === 'fill' || buildingTool === 'picker') return;
    paintBuildingCell(buildingCellFromEvent(e));
  });
  buildingDrawCanvas.addEventListener('pointerup', () => { isDrawingBuilding = false; });
  buildingDrawCanvas.addEventListener('pointercancel', () => { isDrawingBuilding = false; });

  document.querySelectorAll('.building-tool-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      buildingTool = btn.dataset.tool;
      syncBuildingToolButtons();
    });
  });
  document.querySelectorAll('.building-size-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextSize = Number(btn.dataset.size);
      if (nextSize === buildingGridSize) return;
      pushBuildingUndo();
      const next = createEmptyGrid(nextSize, nextSize);
      const copyW = Math.min(buildingGridSize, nextSize);
      const copyH = Math.min(buildingGridSize, nextSize);
      const offsetX = Math.floor((nextSize - copyW) / 2);
      const offsetY = nextSize - copyH;
      for (let y = 0; y < copyH; y++) {
        for (let x = 0; x < copyW; x++) {
          next[offsetY + y][offsetX + x] = buildingGrid[y][x];
        }
      }
      buildingGridSize = nextSize;
      buildingGrid = next;
      syncBuildingToolButtons();
      renderBuildingEditor();
    });
  });
  document.getElementById('btnBuildingUndo').addEventListener('click', () => {
    if (!buildingUndoStack.length) return;
    buildingRedoStack.push(cloneGrid(buildingGrid));
    buildingGrid = buildingUndoStack.pop();
    buildingGridSize = buildingGrid.length;
    syncBuildingToolButtons();
    renderBuildingEditor();
  });
  document.getElementById('btnBuildingRedo').addEventListener('click', () => {
    if (!buildingRedoStack.length) return;
    buildingUndoStack.push(cloneGrid(buildingGrid));
    buildingGrid = buildingRedoStack.pop();
    buildingGridSize = buildingGrid.length;
    syncBuildingToolButtons();
    renderBuildingEditor();
  });
  document.getElementById('btnBuildingClear').addEventListener('click', () => {
    pushBuildingUndo();
    buildingGrid = createEmptyGrid(buildingGridSize, buildingGridSize);
    renderBuildingEditor();
  });
  document.getElementById('btnSaveBlueprint').addEventListener('click', () => {
    if (!hasAnyPixel(buildingGrid)) {
      gameAlert('請先畫出建築外觀。');
      return;
    }
    const name = document.getElementById('buildingNameInput').value.trim() || `自訂建築${customBlueprints.length + 1}`;
    let blueprint;
    if (editingBlueprintId) {
      blueprint = customBlueprints.find(b => b.id === editingBlueprintId);
      if (blueprint) {
        blueprint.name = name;
        blueprint.grid = cloneGrid(buildingGrid);
        blueprint.gridW = buildingGridSize;
        blueprint.gridH = buildingGridSize;
      }
    }
    if (!blueprint) {
      blueprint = {
        id: 'blueprint_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        name,
        grid: cloneGrid(buildingGrid),
        gridW: buildingGridSize,
        gridH: buildingGridSize
      };
      customBlueprints.push(blueprint);
    }
    editingBlueprintId = null;
    saveIslandState();
    startBuildingPlacement({
      kind: 'custom',
      blueprintId: blueprint.id,
      name: blueprint.name,
      grid: cloneGrid(blueprint.grid),
      gridW: blueprint.gridW,
      gridH: blueprint.gridH
    });
  });

  document.getElementById('btnOpenBuildings').addEventListener('click', openBuildingModal);
  document.getElementById('btnCloseBuildings').addEventListener('click', () => buildingModal.classList.remove('open'));
  document.querySelectorAll('[data-building-jump]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.buildingJump);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
  document.getElementById('btnOpenBuildingEditor').addEventListener('click', () => openBuildingEditor());
  document.getElementById('btnCloseBuildingEditor').addEventListener('click', () => {
    buildingEditorModal.classList.remove('open');
    openBuildingModal();
  });

  /* 建築編輯模式：直接點擊建築、多選、搬遷、拆除、順序／母子連路 */
  function hitTestBuilding(wx, wy) {
    const candidates = buildings.filter(b => (b.worldId || 'all') === currentWorldId);
    for (let i = candidates.length - 1; i >= 0; i--) {
      const building = candidates[i];
      const fp = buildingFootprint(building);
      if (Math.abs(wx - building.x) <= fp.w / 2 + 5 && wy <= building.y + 10 && wy >= building.y - fp.h - 6) {
        return building;
      }
    }
    return null;
  }

  function selectedBuildings() {
    return selectedBuildingUids
      .map(uid => buildings.find(b => b.uid === uid && (b.worldId || 'all') === currentWorldId))
      .filter(Boolean);
  }

  function updateBuildingEditPanel() {
    const panel = document.getElementById('buildingEditPanel');
    if (!panel) return;
    const shouldShow = buildingEditMode && !placingBuilding && !placingBuildingGroup;
    panel.classList.toggle('visible', shouldShow);
    if (!shouldShow) return;
    const selected = selectedBuildings();
    const info = document.getElementById('buildingEditInfo');
    if (selected.length === 0) {
      info.textContent = buildingBoxSelectMode ? '▭ 框選建築：拖動畫出範圍，框內建築會一併選取；按住 Shift 可追加選取。' : '🧱 建築編輯模式：點擊建築選取；可以連續選取多座，或用「框選建築」批量選取。拖動畫面可以移動鏡頭。';
    } else {
      info.textContent = `🧱 已選 ${selected.length} 座：${selected.map((b, i) => `${i + 1}. ${b.name}`).join(' → ')}。順序連路會逐座相連；母子連路會以第一座為母建築，其餘子建築連接到它。`;
    }
    document.getElementById('btnEditMoveBuilding').disabled = selected.length === 0;
    document.getElementById('btnBuildingBoxSelect').classList.toggle('active', buildingBoxSelectMode);
    document.getElementById('btnEditDemolishBuilding').disabled = selected.length === 0;
    document.getElementById('btnRoadChain').disabled = selected.length < 2;
    document.getElementById('btnRoadParentChild').disabled = selected.length < 2;
    document.getElementById('btnClearBuildingRoads').disabled = selected.length === 0;
    document.getElementById('btnClearBuildingSelection').disabled = selected.length === 0;
  }

  let buildingEditPreviousMenuHidden = true;
  function enterBuildingEditMode() {
    if (terrainMode) exitTerrainMode();
    buildingEditPreviousMenuHidden = document.body.classList.contains('menu-hidden');
    document.body.classList.add('building-editing', 'construction-mode');
    setMenuHidden(true);
    setUiHidden(false);
    buildingModal.classList.remove('open');
    cancelPlacement();
    buildingEditMode = true;
    buildingBoxSelectMode = false; buildingBoxSelect = null; placingBuildingGroup = null;
    selectedBuildingUids = [];
    releaseSelectedResident();
    followedResidentId = null;
    document.getElementById('followCard').classList.remove('visible');
    updateBuildingEditPanel();
    addLog('🧱 已進入建築編輯模式：點擊建築可以選取、搬遷、拆除，或多選連接道路。');
  }

  function exitBuildingEditMode() {
    const wasEditing = buildingEditMode;
    buildingEditMode = false;
    buildingBoxSelectMode = false; buildingBoxSelect = null; placingBuildingGroup = null;
    selectedBuildingUids = [];
    document.body.classList.remove('building-editing');
    if (!terrainMode) document.body.classList.remove('construction-mode');
    if (wasEditing) { setMenuHidden(buildingEditPreviousMenuHidden); flushSaveIslandState(); }
    updateBuildingEditPanel();
  }

  function toggleBuildingSelection(building) {
    const index = selectedBuildingUids.indexOf(building.uid);
    if (index >= 0) selectedBuildingUids.splice(index, 1);
    else selectedBuildingUids.push(building.uid);
    updateBuildingEditPanel();
  }

  function removeRoadsForBuildings(uids) {
    const set = new Set(uids);
    for (let i = roads.length - 1; i >= 0; i--) {
      if (set.has(roads[i].fromUid) || set.has(roads[i].toUid)) roads.splice(i, 1);
    }
  }

  function addRoadBetween(from, to, mode) {
    if (!from || !to || from.uid === to.uid) return false;
    const exists = roads.some(road =>
      (road.worldId || 'all') === currentWorldId &&
      ((road.fromUid === from.uid && road.toUid === to.uid) || (road.fromUid === to.uid && road.toUid === from.uid))
    );
    if (exists) return false;
    roads.push({
      uid: 'road_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      fromUid: from.uid,
      toUid: to.uid,
      worldId: currentWorldId,
      mode
    });
    return true;
  }

  function createRoads(mode) {
    const selected = selectedBuildings();
    if (selected.length < 2) return;
    let created = 0;
    if (mode === 'parent-child') {
      const parent = selected[0];
      selected.slice(1).forEach(child => {
        if (addRoadBetween(parent, child, mode)) created++;
      });
      addLog(created
        ? `🌳 已用母子關係連路：<strong>${escapeHtml(parent.name)}</strong> 做 parent，連去 ${selected.length - 1} 座 child 建築。`
        : '🌳 這些建築之間已經有道路，無須重複生成。');
    } else {
      for (let i = 0; i < selected.length - 1; i++) {
        if (addRoadBetween(selected[i], selected[i + 1], mode)) created++;
      }
      addLog(created
        ? `🛤️ 已按選取次序生成道路：${selected.map(b => `<strong>${escapeHtml(b.name)}</strong>`).join(' → ')}。`
        : '🛤️ 這些建築之間已經有道路，無須重複生成。');
    }
    saveIslandState();
    updateBuildingEditPanel();
  }
  document.getElementById('btnEnterBuildingEditFromModal').addEventListener('click', enterBuildingEditMode);
  document.getElementById('btnExitBuildingEdit').addEventListener('click', exitBuildingEditMode);
  document.getElementById('btnClearBuildingSelection').addEventListener('click', () => {
    selectedBuildingUids = [];
    updateBuildingEditPanel();
  });
  document.getElementById('btnBuildingBoxSelect').addEventListener('click', () => {
    buildingBoxSelectMode = !buildingBoxSelectMode;
    buildingBoxSelect = null;
    updateBuildingEditPanel();
  });
  document.getElementById('btnEditMoveBuilding').addEventListener('click', () => {
    const selected = selectedBuildings();
    if (!selected.length) return;
    if (selected.length === 1) { startBuildingPlacement({ ...selected[0], movingUid: selected[0].uid }); return; }
    placingBuildingGroup = {
      uids: selected.map(b => b.uid),
      anchorX: selected.reduce((sum,b) => sum + b.x, 0) / selected.length,
      anchorY: selected.reduce((sum,b) => sum + b.y, 0) / selected.length
    };
    placementPointerWorld = null;
    document.getElementById('placementText').textContent = `點擊目的地中心，批量搬遷已選的 ${selected.length} 座建築；建築之間距離會保持不變，紅框代表不能放置`;
    document.getElementById('placementBanner').classList.add('visible');
    updateBuildingEditPanel();
  });
  document.getElementById('btnEditDemolishBuilding').addEventListener('click', () => {
    const selected = selectedBuildings();
    if (!selected.length) return;
    if (!confirm(`拆除已選的 ${selected.length} 座建築？連接它們的道路亦會一併刪除。`)) return;
    const uids = selected.map(b => b.uid);
    removeRoadsForBuildings(uids);
    uids.forEach(uid => {
      const index = buildings.findIndex(b => b.uid === uid);
      if (index >= 0) buildings.splice(index, 1);
    });
    selectedBuildingUids = [];
    addLog(`🗑️ 已拆除 ${uids.length} 座建築同相關道路。`);
    updateBuildingEditPanel();
    saveIslandState();
  });
  document.getElementById('btnRoadChain').addEventListener('click', () => createRoads('chain'));
  document.getElementById('btnRoadParentChild').addEventListener('click', () => createRoads('parent-child'));
  document.getElementById('btnClearBuildingRoads').addEventListener('click', () => {
    const selected = selectedBuildings();
    if (!selected.length) return;
    removeRoadsForBuildings(selected.map(b => b.uid));
    addLog('🧹 已清除已選建築相關的道路。');
    saveIslandState();
    updateBuildingEditPanel();
  });

  /* =========================================================
     9. 純像素小島場景繪製
  ========================================================= */
  const islandCanvas = document.getElementById('islandCanvas');
  const ctx = islandCanvas.getContext('2d');

  function resizeIslandCanvas() {
    islandCanvas.width = window.innerWidth;
    islandCanvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeIslandCanvas);
  resizeIslandCanvas();

  function drawPixelGiftIcon(c, id, ox, oy, s) {
    if (id === 'chips') {
      c.fillStyle = '#3d2c2e'; c.fillRect(ox + 1*s, oy + 1*s, 6*s, 7*s);
      c.fillStyle = '#ffca3a'; c.fillRect(ox + 2*s, oy + 2*s, 4*s, 5*s);
      c.fillStyle = '#e63946'; c.fillRect(ox + 2*s, oy + 2*s, 4*s, 1*s);
      c.fillStyle = '#fff3b0';
      c.fillRect(ox + 3*s, oy + 4*s, 1*s, 1*s);
      c.fillRect(ox + 4*s, oy + 5*s, 1*s, 1*s);
      c.fillRect(ox + 3*s, oy + 6*s, 2*s, 1*s);
    } else if (id === 'melonpan') {
      c.fillStyle = '#3d2c2e'; c.fillRect(ox + s, oy + 2*s, 6*s, 5*s);
      c.fillStyle = '#f4a261'; c.fillRect(ox + 2*s, oy + 2*s, 4*s, 4*s);
      c.fillStyle = '#ffca3a'; c.fillRect(ox + 3*s, oy + 3*s, 2*s, 2*s);
    } else if (id === 'boba') {
      c.fillStyle = '#ffffff'; c.fillRect(ox + 2*s, oy + 2*s, 4*s, 5*s);
      c.fillStyle = '#c68642'; c.fillRect(ox + 2*s, oy + 3*s, 4*s, 4*s);
      c.fillStyle = '#2b2122'; c.fillRect(ox + 3*s, oy + 0*s, 1*s, 3*s);
      c.fillRect(ox + 2*s, oy + 5*s, 1*s, 1*s); c.fillRect(ox + 4*s, oy + 6*s, 1*s, 1*s);
    } else if (id === 'onigiri') {
      c.fillStyle = '#ffffff';
      c.fillRect(ox + 3*s, oy + 2*s, 2*s, 1*s);
      c.fillRect(ox + 2*s, oy + 3*s, 4*s, 2*s);
      c.fillRect(ox + 1*s, oy + 5*s, 6*s, 2*s);
      c.fillStyle = '#2b2122'; c.fillRect(ox + 3*s, oy + 5*s, 2*s, 2*s);
    } else if (id === 'guitar') {
      c.fillStyle = '#b45309'; c.fillRect(ox + 1*s, oy + 4*s, 4*s, 3*s);
      c.fillStyle = '#d97706'; c.fillRect(ox + 4*s, oy + 2*s, 3*s, 1*s);
      c.fillStyle = '#3d2c2e'; c.fillRect(ox + 2*s, oy + 5*s, 1*s, 1*s);
    } else if (id === 'ball') {
      c.fillStyle = '#ff595e'; c.fillRect(ox + 2*s, oy + 2*s, 4*s, 4*s);
      c.fillStyle = '#ffca3a'; c.fillRect(ox + 3*s, oy + 2*s, 2*s, 4*s);
    } else {
      c.fillStyle = '#3a86ff'; c.fillRect(ox + 2*s, oy + 1*s, 4*s, 6*s);
      c.fillStyle = '#ffffff'; c.fillRect(ox + 3*s, oy + 2*s, 2*s, 4*s);
    }
  }

  const WORLD_THEMES = [
    { oceanTop: '#0f5f96', oceanBottom: '#35b6c9', shallow: '#7fe0d4', foam: '#f4feff', sand: '#f7df9f', sandDark: '#e4bd72', cliff: '#9a6a42', cliffDark: '#6f4a2f', grass: '#69a84f', grassLight: '#9ccc65', grassDark: '#47763a', dirt: '#b08954' },
    { oceanTop: '#343a75', oceanBottom: '#7b5ea7', shallow: '#a58fd6', foam: '#f6ecff', sand: '#f2c9a0', sandDark: '#dfa878', cliff: '#8a5a44', cliffDark: '#5f3d33', grass: '#5f9e6e', grassLight: '#a7d7a8', grassDark: '#3f7350', dirt: '#a67c52' },
    { oceanTop: '#0b6e63', oceanBottom: '#2bb3a3', shallow: '#8ff0dd', foam: '#eafffb', sand: '#f9e7b2', sandDark: '#ecc987', cliff: '#96704a', cliffDark: '#68482e', grass: '#57a773', grassLight: '#a8dd7a', grassDark: '#39734f', dirt: '#b08954' },
    { oceanTop: '#6d3550', oceanBottom: '#d9777f', shallow: '#f6b17a', foam: '#fff3da', sand: '#f7d08a', sandDark: '#e5ad68', cliff: '#8a5638', cliffDark: '#5d3a28', grass: '#6a994e', grassLight: '#b5d66d', grassDark: '#476c36', dirt: '#a97a4b' }
  ];
  const ISLAND_LEVEL_SCALES = [1, 1.22, 1.45, 1.7, 1.98];
  const ISLAND_LEVEL_NAMES = ['原始小島', '擴展 Lv.1', '擴展 Lv.2', '擴展 Lv.3', '大島 Lv.4'];
  function islandScaleFactor(level = islandLevel) {
    return ISLAND_LEVEL_SCALES[Math.max(0, Math.min(ISLAND_LEVEL_SCALES.length - 1, level))];
  }
  function islandRX(level = islandLevel) { return 252 * islandScaleFactor(level); }
  function islandRY(level = islandLevel) { return 168 * islandScaleFactor(level); }
  const NATURAL_TREES = [
    { x: -184, y: -58, type: 'pine', scale: 1.05 }, { x: -146, y: -96, type: 'round', scale: 1.1 },
    { x: -88, y: -114, type: 'pine', scale: 0.95 }, { x: -34, y: -120, type: 'round', scale: 1.0 },
    { x: 44, y: -114, type: 'pine', scale: 1.08 }, { x: 112, y: -98, type: 'round', scale: 1.12 },
    { x: 176, y: -64, type: 'pine', scale: 1.0 }, { x: 202, y: 8, type: 'palm', scale: 1.0 },
    { x: 158, y: 82, type: 'round', scale: 1.05 }, { x: 96, y: 116, type: 'palm', scale: 0.95 },
    { x: -92, y: 108, type: 'round', scale: 1.08 }, { x: -176, y: 58, type: 'palm', scale: 1.0 },
    { x: -208, y: -8, type: 'pine', scale: 0.92 }, { x: 64, y: 122, type: 'round', scale: 0.9 }
  ];
  const NATURAL_DECOR = [
    { x: -128, y: 34, type: 'bush' }, { x: -58, y: 78, type: 'flowers' }, { x: 18, y: -76, type: 'bush' },
    { x: 82, y: 48, type: 'flowers' }, { x: 136, y: -28, type: 'bush' }, { x: -164, y: 104, type: 'rock' },
    { x: 196, y: 104, type: 'rock' }, { x: -18, y: 118, type: 'flowers' }, { x: 128, y: 118, type: 'bush' }
  ];
  let hd2dCanvas = null;

  function currentWorldTheme() {
    if (currentWorldId === 'all') return WORLD_THEMES[0];
    const index = Math.max(0, groups.findIndex(g => g.id === currentWorldId));
    return WORLD_THEMES[(index + 1) % WORLD_THEMES.length];
  }

  function pixelHash(x, y) {
    const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return value - Math.floor(value);
  }

  function islandShapeScale(theta) {
    return 1
      + Math.sin(theta * 3 + 0.7) * 0.055
      + Math.sin(theta * 5 - 1.2) * 0.035
      + Math.cos(theta * 2 + 0.3) * 0.028;
  }

  function islandBoundaryPoint(theta, scale = 1, offsetY = 0) {
    const shape = islandShapeScale(theta) * scale;
    return {
      x: Math.cos(theta) * islandRX() * shape,
      y: Math.sin(theta) * islandRY() * shape + offsetY
    };
  }

  function pointInBaseIsland(x, y, scale = 0.92, offsetY = 0) {
    const localY = y - offsetY;
    const theta = Math.atan2(localY / islandRY(), x / islandRX());
    const q = Math.sqrt((x / islandRX()) ** 2 + (localY / islandRY()) ** 2);
    return q <= scale * islandShapeScale(theta);
  }

  function distanceToSegment(x,y,x1,y1,x2,y2){const dx=x2-x1,dy=y2-y1;const len2=dx*dx+dy*dy||1;const t=Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/len2));return Math.hypot(x-(x1+dx*t),y-(y1+dy*t));}
  function pointOnBridge(x,y){return bridges.some(b=>distanceToSegment(x,y,b.x1,b.y1,b.x2,b.y2)<=15);}
  function pointInIsland(x, y, scale = 0.92, offsetY = 0) {
    if (offsetY === 0 && pointOnBridge(x,y)) return true;
    if (offsetY === 0) {
      const covers = edit => Math.hypot(x - edit.x, y - edit.y) <= (edit.type === 'add' ? edit.r * Math.min(1, scale + 0.08) : edit.r * 0.94);
      // 自製土地是獨立一層：挖走原有島嶼不會同時挖走自製土地
      if (landEdits.some(edit => edit.type === 'add' && !edit.deleted && covers(edit))) {
        const cutByLegacy = landEdits.some((edit, index) => edit.type === 'remove' && (edit.mode || 'all') === 'all' && covers(edit) &&
          !landEdits.slice(index + 1).some(later => later.type === 'add' && !later.deleted && covers(later)));
        if (!cutByLegacy) return true;
      }
      if (landEdits.some(edit => edit.type === 'remove' && edit.mode === 'original' && covers(edit))) return false;
      for (let i = landEdits.length - 1; i >= 0; i--) {
        const edit = landEdits[i];
        if (edit.deleted || edit.mode === 'custom' || edit.mode === 'original') continue;
        if (covers(edit)) return edit.type === 'add';
      }
    }
    return pointInBaseIsland(x, y, scale, offsetY);
  }

  function pointInIslandAtLevel(x, y, level, scale = 0.97) {
    const theta = Math.atan2(y / islandRY(level), x / islandRX(level));
    const q = Math.sqrt((x / islandRX(level)) ** 2 + (y / islandRY(level)) ** 2);
    return q <= scale * islandShapeScale(theta);
  }

  let naturalSceneryCache = null;
  function naturalSceneryForLevel() {
    if (naturalSceneryCache && naturalSceneryCache.level === islandLevel) return naturalSceneryCache;
    const trees = naturalTreesForLevelUncached();
    const decor = naturalDecorForLevelUncached();
    naturalSceneryCache = { level: islandLevel, trees, decor };
    return naturalSceneryCache;
  }
  function naturalTreesForLevel() { return naturalSceneryForLevel().trees; }
  function naturalTreesForLevelUncached() {
    const trees = [...NATURAL_TREES];
    const types = ['round', 'pine', 'palm', 'round'];
    for (let level = 1; level <= islandLevel; level++) {
      for (let i = 0; i < 9; i++) {
        const theta = (i / 9) * Math.PI * 2 + level * 0.47;
        const point = islandBoundaryPoint(theta, 0.76 + pixelHash(level * 31, i * 17) * 0.13);
        trees.push({ x: point.x, y: point.y - 8, type: types[(i + level) % types.length], scale: 0.9 + pixelHash(i, level) * 0.3 });
      }
    }
    return trees;
  }

  function naturalDecorForLevel() { return naturalSceneryForLevel().decor; }
  function naturalDecorForLevelUncached() {
    const decor = [...NATURAL_DECOR];
    const types = ['bush', 'flowers', 'rock', 'flowers'];
    for (let level = 1; level <= islandLevel; level++) {
      for (let i = 0; i < 8; i++) {
        const theta = (i / 8) * Math.PI * 2 + level * 0.83 + 0.25;
        const point = islandBoundaryPoint(theta, 0.68 + pixelHash(level * 13, i * 29) * 0.18);
        decor.push({ x: point.x, y: point.y, type: types[(i + level) % types.length] });
      }
    }
    return decor;
  }

  function clampToIsland(x, y, scale = 0.9) {
    if (pointInIsland(x, y, scale)) return { x, y };
    let low = 0;
    let high = 1;
    for (let i = 0; i < 18; i++) {
      const mid = (low + high) / 2;
      if (pointInIsland(x * mid, y * mid, scale)) low = mid;
      else high = mid;
    }
    const baseClamped = { x: x * low, y: y * low };
    let best = baseClamped;
    let bestDistance = Math.hypot(x - best.x, y - best.y);
    landEdits.filter(edit => edit.type === 'add').forEach(edit => {
      const dx = x - edit.x;
      const dy = y - edit.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const candidate = {
        x: edit.x + dx / dist * Math.min(dist, edit.r * 0.72),
        y: edit.y + dy / dist * Math.min(dist, edit.r * 0.72)
      };
      const candidateDistance = Math.hypot(x - candidate.x, y - candidate.y);
      if (pointInIsland(candidate.x, candidate.y, scale) && candidateDistance < bestDistance) {
        best = candidate;
        bestDistance = candidateDistance;
      }
    });
    return best;
  }

  function randomIslandPoint(scale = 0.82) {
    const addEdits = landEdits.filter(edit => edit.type === 'add');
    if (addEdits.length && Math.random() < 0.32) {
      const edit = addEdits[Math.floor(Math.random() * addEdits.length)];
      const theta = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * edit.r * 0.62;
      const point = { x: edit.x + Math.cos(theta) * radius, y: edit.y + Math.sin(theta) * radius };
      if (pointInIsland(point.x, point.y, 0.95)) return point;
    }
    for (let i = 0; i < 40; i++) {
      const theta = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * scale;
      const point = islandBoundaryPoint(theta, radius);
      if (pointInIsland(point.x, point.y, scale)) return point;
    }
    return { x: 0, y: 0 };
  }

  function pointInBuildingFootprint(x, y, ignoreUid = null) {
    return buildings.some(building => {
      if ((building.worldId || 'all') !== currentWorldId || building.uid === ignoreUid) return false;
      const fp = buildingFootprint(building);
      return Math.abs(x - building.x) < fp.w * 0.42 && y < building.y + 8 && y > building.y - 28;
    });
  }

  function buildingPlacementValid(candidate, x, y, ignoreUid = null) {
    const fp = buildingFootprint(candidate);
    const basePoints = [
      [x - fp.w * 0.38, y], [x + fp.w * 0.38, y], [x, y],
      [x - fp.w * 0.3, y - 14], [x + fp.w * 0.3, y - 14]
    ];
    if (!basePoints.every(([px, py]) => pointInIsland(px, py, 0.97))) return false;
    return !buildings.some(building => {
      if ((building.worldId || 'all') !== currentWorldId || building.uid === ignoreUid || (ignoreUid instanceof Set && ignoreUid.has(building.uid))) return false;
      const other = buildingFootprint(building);
      return Math.abs(x - building.x) < (fp.w + other.w) * 0.44 && Math.abs(y - building.y) < 50;
    });
  }

  function getLighting() {
    const hour = (effectiveGameMinutes() / 60) % 24;
    let dayFactor = 1;
    let nightFactor = 0;
    let duskFactor = 0;
    if (hour < 5.5 || hour >= 19.5) { dayFactor = 0.16; nightFactor = 1; }
    else if (hour < 7.5) { dayFactor = 0.55; duskFactor = 1 - (hour - 5.5) / 2; nightFactor = 0.25; }
    else if (hour >= 17) { dayFactor = 0.58; duskFactor = Math.min(1, (hour - 17) / 2.5); nightFactor = Math.max(0, (hour - 18.5)); }
    const sunProgress = Math.max(0, Math.min(1, (hour - 6) / 12));
    const sunHeight = Math.max(0, Math.sin(sunProgress * Math.PI));
    const isDaytime = hour >= 6 && hour <= 18;
    const shadowLength = isDaytime ? 7 + (1 - sunHeight) * 44 : 16;
    const moonProgress = hour >= 18 ? (hour - 18) / 12 : (hour + 6) / 12;
    return {
      hour,
      dayFactor,
      nightFactor: Math.min(1, nightFactor),
      duskFactor,
      sunProgress,
      sunHeight,
      shadowLength,
      shadowDx: isDaytime ? (sunProgress - 0.5) * 2 * shadowLength : (0.5 - moonProgress) * 22,
      shadowDy: 3 + shadowLength * 0.16,
      shadowAlpha: isDaytime ? 0.2 + dayFactor * 0.17 : 0.17,
      warmAlpha: 0.05 + duskFactor * 0.16
    };
  }

  function drawGroundShadow(c, x, y, width, lighting, alphaScale = 1) {
    const castX = x + lighting.shadowDx * Math.max(0.35, Math.min(1.15, width / 62));
    const castY = y + lighting.shadowDy;
    c.save();
    // 投射影：由物件腳底連出去，方向／長度跟太陽或月亮位置
    c.fillStyle = `rgba(24, 42, 34, ${lighting.shadowAlpha * 0.72 * alphaScale})`;
    c.beginPath();
    c.moveTo(x - width * 0.42, y);
    c.lineTo(x + width * 0.42, y);
    c.lineTo(castX + width * 0.5, castY);
    c.lineTo(castX - width * 0.5, castY);
    c.closePath();
    c.fill();
    c.beginPath();
    c.ellipse(castX, castY, width * 0.52, Math.max(4, width * 0.12), 0, 0, Math.PI * 2);
    c.fill();
    // 接觸影：永遠貼合腳底或建築地基，使物件不會看似飄浮
    c.fillStyle = `rgba(18, 34, 28, ${Math.min(0.46, lighting.shadowAlpha + 0.14) * alphaScale})`;
    c.beginPath();
    c.ellipse(x, y + 1, width * 0.48, Math.max(4, width * 0.11), 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function traceIslandPath(c, scale, offsetY = 0) {
    c.beginPath();
    for (let i = 0; i <= 96; i++) {
      const theta = i / 96 * Math.PI * 2;
      const point = islandBoundaryPoint(theta, scale, offsetY);
      const px = Math.round(point.x / 3) * 3;
      const py = Math.round(point.y / 3) * 3;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
  }

  function fillIslandLayer(c, scale, color, offsetY = 0) {
    traceIslandPath(c, scale, offsetY);
    c.fillStyle = color;
    c.fill();
  }

  function drawNaturalTree(tree, tick, lighting) {
    const { x, y, type, scale } = tree;
    drawGroundShadow(ctx, x, y + 3, 34 * scale, lighting, 0.95);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (type === 'palm') {
      ctx.fillStyle = '#7f4f24';
      ctx.fillRect(-3, -34, 6, 36);
      ctx.fillStyle = '#a9713d';
      ctx.fillRect(-1, -34, 2, 36);
      const sway = Math.sin(tick * 1.6 + x) * 2;
      ctx.strokeStyle = '#2d6a4f';
      ctx.lineWidth = 5;
      for (let i = 0; i < 6; i++) {
        const angle = Math.PI * (0.08 + i * 0.17);
        ctx.beginPath();
        ctx.moveTo(0, -36);
        ctx.quadraticCurveTo(Math.cos(angle) * 18 + sway, -48 - Math.sin(angle) * 8, Math.cos(angle) * 30 + sway, -36 - Math.sin(angle) * 14);
        ctx.stroke();
      }
      ctx.fillStyle = '#8d5a2b';
      ctx.fillRect(-6, -38, 5, 5);
      ctx.fillRect(2, -37, 5, 5);
    } else if (type === 'pine') {
      ctx.fillStyle = '#6f4518';
      ctx.fillRect(-4, -18, 8, 20);
      const layers = [[-22, -28, 44, 18], [-18, -44, 36, 18], [-13, -58, 26, 17], [-8, -70, 16, 14]];
      layers.forEach(([lx, ly, lw, lh], index) => {
        ctx.fillStyle = index % 2 ? '#2d6a4f' : '#386641';
        ctx.fillRect(lx, ly, lw, lh);
        ctx.fillStyle = 'rgba(167,201,87,0.75)';
        ctx.fillRect(lx + 4, ly + 3, Math.max(6, lw * 0.35), 4);
        ctx.fillStyle = 'rgba(20,50,35,0.35)';
        ctx.fillRect(lx + lw - 8, ly + 5, 6, lh - 5);
      });
    } else {
      ctx.fillStyle = '#6f4518';
      ctx.fillRect(-4, -24, 8, 26);
      ctx.fillStyle = '#8d5a2b';
      ctx.fillRect(-1, -24, 3, 26);
      const blobs = [[-24, -48, 48, 30], [-18, -62, 36, 24], [-28, -38, 24, 22], [5, -40, 25, 23]];
      blobs.forEach(([bx, by, bw, bh]) => {
        ctx.fillStyle = '#386641';
        ctx.fillRect(bx, by, bw, bh);
      });
      ctx.fillStyle = '#588157';
      ctx.fillRect(-20, -58, 34, 24);
      ctx.fillStyle = '#8ac926';
      ctx.fillRect(-16, -60, 18, 8);
      ctx.fillRect(-24, -44, 12, 7);
      ctx.fillStyle = 'rgba(20,50,35,0.32)';
      ctx.fillRect(12, -46, 13, 24);
      ctx.fillStyle = '#e63946';
      ctx.fillRect(-13, -39, 4, 4);
      ctx.fillRect(7, -50, 4, 4);
      ctx.fillRect(15, -34, 4, 4);
    }
    ctx.restore();
  }

  function drawNaturalDecor(item, lighting) {
    drawGroundShadow(ctx, item.x, item.y + 4, item.type === 'rock' ? 28 : 24, lighting, 0.7);
    if (item.type === 'bush') {
      ctx.fillStyle = '#2d6a4f';
      ctx.fillRect(item.x - 15, item.y - 8, 30, 15);
      ctx.fillRect(item.x - 10, item.y - 15, 20, 11);
      ctx.fillStyle = '#40916c';
      ctx.fillRect(item.x - 11, item.y - 12, 20, 9);
      ctx.fillStyle = '#ff8fab';
      ctx.fillRect(item.x - 8, item.y - 9, 4, 4);
      ctx.fillRect(item.x + 6, item.y - 5, 4, 4);
    } else if (item.type === 'rock') {
      ctx.fillStyle = '#6c757d';
      ctx.fillRect(item.x - 14, item.y - 5, 28, 12);
      ctx.fillRect(item.x - 8, item.y - 13, 17, 11);
      ctx.fillStyle = '#adb5bd';
      ctx.fillRect(item.x - 6, item.y - 11, 11, 5);
      ctx.fillStyle = 'rgba(40,45,55,0.35)';
      ctx.fillRect(item.x + 5, item.y - 7, 8, 12);
    } else {
      const colors = ['#ffca3a', '#ff8fab', '#ffffff', '#c77dff'];
      for (let i = 0; i < 14; i++) {
        const fx = item.x + (pixelHash(item.x + i, item.y) - 0.5) * 42;
        const fy = item.y + (pixelHash(item.x, item.y + i) - 0.5) * 20;
        ctx.fillStyle = '#40916c';
        ctx.fillRect(fx, fy, 2, 6);
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(fx - 2, fy - 4, 6, 6);
        ctx.fillStyle = '#fff3b0';
        ctx.fillRect(fx, fy - 2, 2, 2);
      }
    }
  }

  function buildingRect(c, x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawBuildingWindow(c, x, y, w, h, lighting) {
    const glow = lighting.nightFactor > 0.25 || lighting.duskFactor > 0.35;
    if (glow) {
      const gradient = c.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, 24);
      gradient.addColorStop(0, 'rgba(255,209,102,0.55)');
      gradient.addColorStop(1, 'rgba(255,209,102,0)');
      c.fillStyle = gradient;
      c.fillRect(x - 20, y - 20, w + 40, h + 40);
    }
    buildingRect(c, x - 2, y - 2, w + 4, h + 4, '#5c3a21');
    buildingRect(c, x, y, w, h, glow ? '#ffd166' : '#a9d6e5');
    buildingRect(c, x + 2, y + 2, Math.max(2, w * 0.32), Math.max(2, h * 0.3), 'rgba(255,255,255,0.75)');
    buildingRect(c, x + w / 2 - 1, y, 2, h, '#5c3a21');
    buildingRect(c, x, y + h / 2 - 1, w, 2, '#5c3a21');
  }

  function drawPresetBuilding(c, id, x, baseY, scale = 1, tick = 0, preview = false) {
    const lighting = preview ? { nightFactor: 0, duskFactor: 0, shadowDx: 8, shadowDy: 6, shadowAlpha: 0.22 } : getLighting();
    c.save();
    c.translate(x, baseY);
    c.scale(scale, scale);

    if (id && id.startsWith('decor_')) {
      if (id === 'decor_tree') {
        buildingRect(c,-4,-28,8,28,'#7f4f24'); buildingRect(c,-22,-54,44,32,'#2d6a4f'); buildingRect(c,-16,-62,32,18,'#40916c'); buildingRect(c,-8,-48,10,8,'#74c69d');
      } else if (id === 'decor_pine') {
        buildingRect(c,-3,-18,6,18,'#6f4518'); buildingRect(c,-20,-34,40,18,'#1b4332'); buildingRect(c,-15,-50,30,18,'#2d6a4f'); buildingRect(c,-9,-64,18,16,'#40916c');
      } else if (id === 'decor_palm') {
        buildingRect(c,-3,-42,7,42,'#9c6644');
        [[-26,-52],[-14,-60],[8,-60],[22,-50],[-4,-64]].forEach(([lx,ly])=>buildingRect(c,lx,ly,22,6,'#40916c'));
        buildingRect(c,-7,-46,7,7,'#7f4f24'); buildingRect(c,2,-44,7,7,'#7f4f24');
      } else if (id === 'decor_bush') {
        buildingRect(c,-20,-22,40,22,'#2d6a4f'); buildingRect(c,-14,-30,28,14,'#40916c'); buildingRect(c,-6,-18,8,6,'#74c69d');
      } else if (id === 'decor_rock') {
        buildingRect(c,-20,-18,40,18,'#6c757d'); buildingRect(c,-13,-26,26,12,'#8d99ae'); buildingRect(c,-6,-20,12,5,'#ced4da');
      } else if (id === 'decor_flowers') {
        buildingRect(c,-22,-12,44,12,'#40916c');
        ['#ff8fab','#ffd166','#c77dff','#ffffff','#ff6b6b'].forEach((color,i)=>{buildingRect(c,-18+i*9,-20-(i%2)*5,7,7,color);buildingRect(c,-16+i*9,-18-(i%2)*5,3,3,'#fff3b0');});
      }
    } else if (id === 'cottage') {
      buildingRect(c, -34, -6, 68, 7, '#8d7d68');
      buildingRect(c, -30, -42, 60, 38, '#fff1d6');
      buildingRect(c, 16, -42, 14, 38, '#e8d5b5');
      buildingRect(c, -30, -42, 60, 4, '#d9b98c');
      buildingRect(c, 18, -68, 10, 24, '#9c6644');
      if (!preview) {
        c.fillStyle = 'rgba(255,255,255,0.65)';
        const smoke = Math.floor(tick * 2) % 3;
        c.fillRect(20 + smoke * 2, -76 - smoke * 5, 7, 6);
        c.fillRect(25 + smoke * 3, -84 - smoke * 5, 9, 7);
      }
      buildingRect(c, -40, -48, 80, 8, '#9d0208');
      buildingRect(c, -34, -56, 68, 9, '#c1121f');
      buildingRect(c, -25, -64, 50, 9, '#e63946');
      buildingRect(c, -14, -70, 28, 7, '#f25c54');
      buildingRect(c, -25, -64, 18, 4, 'rgba(255,255,255,0.35)');
      buildingRect(c, -7, -28, 14, 24, '#7f4f24');
      buildingRect(c, -4, -25, 8, 18, '#9c6644');
      buildingRect(c, 3, -17, 3, 3, '#ffd166');
      drawBuildingWindow(c, -24, -34, 12, 12, lighting);
      drawBuildingWindow(c, 13, -34, 12, 12, lighting);
      buildingRect(c, -26, -20, 16, 5, '#6a994e');
      buildingRect(c, 11, -20, 16, 5, '#6a994e');
      buildingRect(c, -23, -23, 4, 4, '#ff8fab');
      buildingRect(c, 18, -23, 4, 4, '#ffca3a');
    } else if (id === 'cafe') {
      buildingRect(c, -42, -5, 84, 6, '#8d7d68');
      buildingRect(c, -38, -46, 76, 42, '#fff8e7');
      buildingRect(c, 22, -46, 16, 42, '#ead9bd');
      buildingRect(c, -42, -54, 84, 10, '#6f4518');
      buildingRect(c, -34, -62, 68, 9, '#8d5a2b');
      buildingRect(c, -18, -60, 36, 12, '#3d2c2e');
      c.fillStyle = '#ffe066';
      c.font = 'bold 9px "Noto Sans TC", sans-serif';
      c.textAlign = 'center';
      c.fillText('CAFÉ', 0, -51);
      for (let i = 0; i < 8; i++) {
        buildingRect(c, -42 + i * 11, -43, 11, 10, i % 2 ? '#ffffff' : '#e63946');
        buildingRect(c, -42 + i * 11, -34, 11, 3, i % 2 ? '#e9e9e9' : '#b5172f');
      }
      drawBuildingWindow(c, -32, -28, 22, 18, lighting);
      drawBuildingWindow(c, 12, -28, 22, 18, lighting);
      buildingRect(c, -6, -29, 13, 25, '#5c3a21');
      buildingRect(c, -3, -25, 7, 12, lighting.nightFactor > 0.3 ? '#ffd166' : '#a9d6e5');
      buildingRect(c, -40, -8, 14, 7, '#6a994e');
      buildingRect(c, 27, -8, 14, 7, '#6a994e');
    } else if (id === 'lighthouse') {
      if (!preview && lighting.nightFactor > 0.15) {
        const beamAngle = Math.sin(tick * 0.55) * 0.55;
        c.save();
        c.translate(0, -88);
        c.rotate(beamAngle);
        const beam = c.createLinearGradient(0, 0, 150, 0);
        beam.addColorStop(0, 'rgba(255,240,170,0.55)');
        beam.addColorStop(1, 'rgba(255,240,170,0)');
        c.fillStyle = beam;
        c.beginPath();
        c.moveTo(8, -5);
        c.lineTo(150, -24);
        c.lineTo(150, 24);
        c.lineTo(8, 5);
        c.closePath();
        c.fill();
        c.restore();
      }
      buildingRect(c, -24, -7, 48, 8, '#6c757d');
      buildingRect(c, -18, -13, 36, 8, '#8d99ae');
      for (let i = 0; i < 5; i++) {
        const w = 34 - i * 3;
        buildingRect(c, -w / 2, -28 - i * 14, w, 15, i % 2 ? '#e63946' : '#ffffff');
        buildingRect(c, w / 2 - 7, -28 - i * 14, 7, 15, 'rgba(60,40,40,0.18)');
      }
      buildingRect(c, -16, -94, 32, 7, '#343a40');
      buildingRect(c, -11, -104, 22, 12, '#ffd166');
      buildingRect(c, -14, -110, 28, 7, '#212529');
      buildingRect(c, -6, -116, 12, 7, '#495057');
      const lampGlow = c.createRadialGradient(0, -98, 2, 0, -98, 34);
      lampGlow.addColorStop(0, `rgba(255,225,130,${0.35 + lighting.nightFactor * 0.45})`);
      lampGlow.addColorStop(1, 'rgba(255,225,130,0)');
      c.fillStyle = lampGlow;
      c.fillRect(-36, -134, 72, 72);
      buildingRect(c, -6, -24, 12, 18, '#5c3a21');
      drawBuildingWindow(c, -5, -58, 10, 10, lighting);
    } else if (id === 'windmill') {
      buildingRect(c, -28, -5, 56, 6, '#8d7d68');
      buildingRect(c, -24, -52, 48, 48, '#e9dcc3');
      buildingRect(c, -19, -72, 38, 22, '#f4ead5');
      buildingRect(c, 10, -72, 14, 68, 'rgba(120,85,45,0.22)');
      buildingRect(c, -25, -80, 50, 10, '#9d4e2d');
      buildingRect(c, -17, -88, 34, 9, '#bc6c25');
      buildingRect(c, -8, -94, 16, 7, '#dda15e');
      buildingRect(c, -7, -28, 14, 24, '#6f4518');
      drawBuildingWindow(c, -17, -62, 11, 11, lighting);
      drawBuildingWindow(c, 8, -44, 11, 11, lighting);
      c.save();
      c.translate(0, -76);
      c.rotate(preview ? 0.5 : tick * 0.38);
      for (let i = 0; i < 4; i++) {
        c.save();
        c.rotate(i * Math.PI / 2);
        buildingRect(c, -3, -42, 7, 42, '#8d5a2b');
        buildingRect(c, 3, -40, 13, 30, 'rgba(255,248,220,0.92)');
        buildingRect(c, 3, -40, 13, 4, '#d9b98c');
        c.restore();
      }
      c.restore();
      buildingRect(c, -5, -81, 10, 10, '#5c3a21');
    } else if (id === 'greenhouse') {
      buildingRect(c, -42, -5, 84, 6, '#7a8b6f');
      buildingRect(c, -38, -34, 76, 30, 'rgba(169,214,229,0.62)');
      buildingRect(c, -32, -48, 64, 16, 'rgba(190,230,242,0.68)');
      buildingRect(c, -20, -58, 40, 12, 'rgba(210,242,248,0.72)');
      buildingRect(c, -38, -34, 76, 4, '#386641');
      buildingRect(c, -32, -48, 64, 4, '#386641');
      buildingRect(c, -20, -58, 40, 4, '#386641');
      [-38, -19, 0, 19, 36].forEach(x => buildingRect(c, x, -34, 3, 30, '#386641'));
      buildingRect(c, -7, -28, 14, 24, 'rgba(72,202,228,0.75)');
      buildingRect(c, -7, -28, 14, 3, '#386641');
      for (let i = 0; i < 7; i++) {
        const px = -32 + i * 10;
        buildingRect(c, px, -16 - (i % 3) * 4, 6, 12 + (i % 3) * 4, i % 2 ? '#40916c' : '#74c69d');
        buildingRect(c, px + 1, -20 - (i % 3) * 4, 4, 5, '#ff8fab');
      }
      c.fillStyle = 'rgba(255,255,255,0.38)';
      c.beginPath();
      c.moveTo(-28, -54);
      c.lineTo(-8, -54);
      c.lineTo(-24, -8);
      c.lineTo(-36, -8);
      c.closePath();
      c.fill();
    } else if (id === 'shrine') {
      buildingRect(c, -34, -42, 68, 38, '#f1e3c6');
      buildingRect(c, 18, -42, 16, 38, '#dcc7a0');
      buildingRect(c, -42, -50, 84, 9, '#5c3a21');
      buildingRect(c, -34, -59, 68, 10, '#7f4f24');
      buildingRect(c, -20, -66, 40, 8, '#9c6644');
      buildingRect(c, -10, -34, 20, 30, '#8d2f39');
      buildingRect(c, -6, -30, 12, 18, lighting.nightFactor > 0.3 ? '#ffd166' : '#5c1f26');
      buildingRect(c, -30, -6, 60, 6, '#9a8c7a');
      buildingRect(c, -24, -12, 48, 6, '#b7a892');
      // 鳥居
      buildingRect(c, -34, -58, 8, 58, '#c1121f');
      buildingRect(c, 26, -58, 8, 58, '#c1121f');
      buildingRect(c, -44, -66, 88, 9, '#e63946');
      buildingRect(c, -38, -52, 76, 7, '#c1121f');
      buildingRect(c, -4, -66, 8, 21, '#9d0208');
      [-46, 38].forEach(x => {
        buildingRect(c, x, -22, 8, 22, '#6c757d');
        buildingRect(c, x - 3, -30, 14, 10, '#8d99ae');
        buildingRect(c, x + 1, -27, 6, 5, lighting.nightFactor > 0.2 ? '#ffd166' : '#e9ecef');
      });
    } else if (id === 'compatibility') {
      buildingRect(c,-42,-6,84,7,'#8d7d68'); buildingRect(c,-38,-48,76,43,'#fff0f4'); buildingRect(c,24,-48,14,43,'#fbcfe8');
      buildingRect(c,-44,-56,88,10,'#be185d'); buildingRect(c,-34,-66,68,11,'#ec4899'); buildingRect(c,-18,-74,36,9,'#f9a8d4');
      c.fillStyle='#fff';c.font='bold 11px "Noto Sans TC",sans-serif';c.textAlign='center';c.fillText('💞 相印館',0,-58);
      buildingRect(c,-8,-30,16,25,'#831843'); drawBuildingWindow(c,-30,-38,15,15,lighting); drawBuildingWindow(c,16,-38,15,15,lighting);
      c.fillStyle='#ff5d8f';c.font='24px sans-serif';c.fillText('♥',0,-34);
    } else if (id === 'photo_studio') {
      buildingRect(c,-42,-6,84,7,'#64748b'); buildingRect(c,-38,-48,76,43,'#f8fafc'); buildingRect(c,24,-48,14,43,'#cbd5e1');
      buildingRect(c,-44,-56,88,10,'#1e293b'); buildingRect(c,-34,-66,68,11,'#334155'); buildingRect(c,-18,-74,36,9,'#38bdf8');
      c.fillStyle='#fff';c.font='bold 11px "Noto Sans TC",sans-serif';c.textAlign='center';c.fillText('📸 照相館',0,-58);
      buildingRect(c,-26,-38,52,28,'#0f172a'); buildingRect(c,-20,-33,40,18,'#7dd3fc'); c.fillStyle='#fff';c.beginPath();c.arc(0,-24,9,0,Math.PI*2);c.fill();
      buildingRect(c,-8,-14,16,9,'#334155');
    }
    c.restore();
  }

  function drawPlacedBuilding(building, tick, alpha = 1) {
    const fp = buildingFootprint(building);
    const lighting = getLighting();
    ctx.save();
    ctx.globalAlpha = alpha;
    drawGroundShadow(ctx, building.x, building.y + 2, fp.w, lighting, 1.15);
    // 石地基／門口踏腳石，將建築固定在地面
    ctx.fillStyle = 'rgba(112,96,78,0.92)';
    ctx.beginPath();
    ctx.ellipse(building.x, building.y + 1, fp.w * 0.46, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(214,196,166,0.95)';
    ctx.beginPath();
    ctx.ellipse(building.x, building.y - 1, fp.w * 0.42, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(90,72,54,0.55)';
    ctx.fillRect(building.x - 9, building.y + 1, 18, 4);
    if (building.kind === 'custom') {
      drawPixelSprite(ctx, building.grid, building.gridW, building.gridH, building.x - fp.w / 2, building.y - fp.h, fp.w, fp.h);
    } else {
      drawPresetBuilding(ctx, building.presetId, building.x, building.y, 1, tick, false);
    }
    if (alpha === 1 && !isDecorBuilding(building)) {
      ctx.font = 'bold 8px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      const labelW = ctx.measureText(building.name).width + 8;
      ctx.fillStyle = 'rgba(43,33,34,0.62)';
      ctx.fillRect(building.x - labelW / 2, building.y + 8, labelW, 11);
      ctx.fillStyle = '#fff8e7';
      ctx.fillText(building.name, building.x, building.y + 16);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  function roadCurvePoints(from, to) {
    const start = { x: from.x, y: from.y + 5 };
    const end = { x: to.x, y: to.y + 5 };
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const bend = Math.min(34, dist * 0.16) * (pixelHash(from.x + to.x, from.y + to.y) > 0.5 ? 1 : -1);
    const control = {
      x: (start.x + end.x) / 2 - dy / dist * bend,
      y: (start.y + end.y) / 2 + dx / dist * bend
    };
    const points = [];
    const steps = Math.max(10, Math.floor(dist / 9));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      points.push({
        x: (1 - t) * (1 - t) * start.x + 2 * (1 - t) * t * control.x + t * t * end.x,
        y: (1 - t) * (1 - t) * start.y + 2 * (1 - t) * t * control.y + t * t * end.y
      });
    }
    return points;
  }

  function terrainEditsByMode(type, mode) {
    return landEdits.filter(edit => edit.type === type && !edit.deleted && (edit.mode || (type === 'add' ? 'raised' : 'all')) === mode);
  }

  function drawTerrainUnion(edits, layers) {
    // layers 使用絕對像素差，不用比例縮放：
    // 自製土地的草邊、沙邊、懸崖側邊厚度與原島完全相同，不會因筆刷大小改變。
    layers.forEach(([radiusDelta, color, offsetY]) => {
      ctx.fillStyle = color;
      const ellipse = (x, y, r) => {
        const radius = Math.max(2, r + radiusDelta);
        ctx.beginPath();
        ctx.ellipse(x, y + offsetY, radius, radius * 0.74, 0, 0, Math.PI * 2);
        ctx.fill();
      };
      edits.forEach(edit => ellipse(edit.x, edit.y, edit.r));
      for (let i = 1; i < edits.length; i++) {
        const a = edits[i - 1], b = edits[i];
        if (a.strokeId !== b.strokeId) continue;
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 10));
        for (let step = 1; step < steps; step++) {
          const t = step / steps;
          ellipse(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.r + (b.r - a.r) * t);
        }
      }
    });
  }

  // 真正從島嶼圖層中挖走：用 evenodd 裁剪排除該範圍，底下只剩原本海洋，不覆蓋藍色圖層
  function clipExcludingTerrain(edits) {
    if (!edits.length) return;
    const path = new Path2D();
    path.rect(-3000, -3000, 6000, 6000);
    const addEllipse = (x, y, r) => path.ellipse(x, y, r, r * 0.74, 0, 0, Math.PI * 2);
    edits.forEach(edit => addEllipse(edit.x, edit.y, edit.r));
    for (let i = 1; i < edits.length; i++) {
      const a = edits[i - 1], b = edits[i];
      if (a.strokeId !== b.strokeId) continue;
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8));
      for (let step = 1; step < steps; step++) {
        const t = step / steps;
        addEllipse(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.r + (b.r - a.r) * t);
      }
    }
    ctx.clip(path, 'evenodd');
  }

  function drawSparseGrassDetails(edits, theme, grassScale = 0.84, bounds = null) {
    if (!edits.length) return;
    const minX = Math.min(...edits.map(e => e.x - e.r));
    const maxX = Math.max(...edits.map(e => e.x + e.r));
    const minY = Math.min(...edits.map(e => e.y - e.r));
    const maxY = Math.max(...edits.map(e => e.y + e.r));
    // 使用與原島相同的固定格線與密度；重複塗同一位置不會疊加更多草
    const startY = Math.floor(Math.max(minY, bounds?.top ?? minY) / 11) * 11;
    const endY = Math.min(maxY, bounds?.bottom ?? maxY);
    const startX = Math.floor(Math.max(minX, bounds?.left ?? minX) / 13) * 13;
    const endX = Math.min(maxX, bounds?.right ?? maxX);
    for (let y = startY; y <= endY; y += 11) {
      for (let x = startX; x <= endX; x += 13) {
        const inside = edits.some(edit => {
          const dx = (x - edit.x) / (edit.r * grassScale);
          const dy = (y + 8 - edit.y) / (edit.r * 0.74 * grassScale);
          return dx * dx + dy * dy <= 1;
        });
        if (!inside || pointInIsland(x, y + 9, 0.825)) continue;
        const hash = pixelHash(x, y);
        if (hash > 0.82) {
          ctx.fillStyle = theme.grassLight;
          ctx.fillRect(x, y, 2, 6);
          ctx.fillRect(x + 4, y - 2, 2, 8);
          ctx.fillRect(x + 8, y + 1, 2, 5);
        } else if (hash < 0.055) {
          ctx.fillStyle = 'rgba(176,137,84,0.42)';
          ctx.fillRect(x - 5, y, 13, 5);
        }
      }
    }
  }


  function activeLandEdits() { return landEdits.filter(e => e.type === 'add' && !e.deleted); }
  function landComponentAt(x, y) {
    const edits = activeLandEdits();
    const seed = edits.filter(e => Math.hypot(x-e.x,y-e.y) <= e.r).sort((a,b)=>Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y))[0];
    if (!seed) return null;
    const seen = new Set([seed.uid]); const queue=[seed];
    while(queue.length){ const cur=queue.pop(); edits.forEach(e=>{ if(!seen.has(e.uid)&&Math.hypot(cur.x-e.x,cur.y-e.y)<=cur.r+e.r+4){seen.add(e.uid);queue.push(e);} }); }
    return [...seen];
  }
  function pointOnLandEdits(x,y,edits){ return edits.some(e=>Math.hypot(x-e.x,y-e.y)<=e.r*0.98); }
  function captureLandMoveSnapshot() {
    const selected = activeLandEdits().filter(e=>selectedLandUids.includes(e.uid));
    return {
      land:selected.map(e=>({uid:e.uid,x:e.x,y:e.y})),
      bridges:bridges.filter(b=>pointOnLandEdits(b.x1,b.y1,selected)||pointOnLandEdits(b.x2,b.y2,selected)).map(b=>({uid:b.uid,x1:b.x1,y1:b.y1,x2:b.x2,y2:b.y2,move1:pointOnLandEdits(b.x1,b.y1,selected),move2:pointOnLandEdits(b.x2,b.y2,selected)})),
      buildings:buildings.filter(b=>pointOnLandEdits(b.x,b.y,selected)).map(b=>({uid:b.uid,x:b.x,y:b.y})),
      residents:residents.map(r=>({id:r.id,x:r.x,y:r.y,moveCurrent:pointOnLandEdits(r.x,r.y,selected),worlds:Object.entries(r.worldPositions||{}).filter(([,pos])=>pointOnLandEdits(pos.x,pos.y,selected)).map(([worldId,pos])=>({worldId,x:pos.x,y:pos.y}))})).filter(r=>r.moveCurrent||r.worlds.length),
      items:droppedItems.filter(i=>pointOnLandEdits(i.x,i.y,selected)).map(i=>({uid:i.uid,x:i.x,y:i.y}))
    };
  }
  function applyLandMoveSnapshot(snapshot,dx,dy){
    snapshot.land.forEach(o=>{const e=landEdits.find(v=>v.uid===o.uid);if(e){e.x=o.x+dx;e.y=o.y+dy;}});
    snapshot.bridges.forEach(o=>{const b=bridges.find(v=>v.uid===o.uid);if(b){b.x1=o.x1+(o.move1?dx:0);b.y1=o.y1+(o.move1?dy:0);b.x2=o.x2+(o.move2?dx:0);b.y2=o.y2+(o.move2?dy:0);}});
    snapshot.buildings.forEach(o=>{const b=buildings.find(v=>v.uid===o.uid);if(b){b.x=o.x+dx;b.y=o.y+dy;}});
    snapshot.residents.forEach(o=>{const r=residents.find(v=>v.id===o.id);if(!r)return;if(o.moveCurrent){r.x=o.x+dx;r.y=o.y+dy;}o.worlds.forEach(w=>{if(r.worldPositions?.[w.worldId]){r.worldPositions[w.worldId].x=w.x+dx;r.worldPositions[w.worldId].y=w.y+dy;}});});
    snapshot.items.forEach(o=>{const i=droppedItems.find(v=>v.uid===o.uid);if(i){i.x=o.x+dx;i.y=o.y+dy;}});
  }
  function mergedBridgeUids(snapshot){
    const selected=activeLandEdits().filter(e=>selectedLandUids.includes(e.uid));
    const others=activeLandEdits().filter(e=>!selectedLandUids.includes(e.uid));
    const overlapsBase=selected.some(e=>pointInBaseIsland(e.x,e.y,1.0)||Array.from({length:12},(_,i)=>i/12*Math.PI*2).some(a=>pointInBaseIsland(e.x+Math.cos(a)*e.r*0.9,e.y+Math.sin(a)*e.r*0.9,0.99)));
    const overlappedOtherUids=new Set(others.filter(o=>selected.some(e=>Math.hypot(e.x-o.x,e.y-o.y)<=e.r+o.r)).map(o=>o.uid));
    return snapshot.bridges.filter(o=>{
      if(o.move1===o.move2) return false;
      const b=bridges.find(v=>v.uid===o.uid); if(!b)return false;
      const otherX=o.move1?b.x2:b.x1,otherY=o.move1?b.y2:b.y1;
      if(overlapsBase&&pointInBaseIsland(otherX,otherY,0.99))return true;
      const component=landComponentAt(otherX,otherY)||[];
      return component.some(uid=>overlappedOtherUids.has(uid));
    }).map(o=>o.uid);
  }
  function landMoveValid(snapshot){
    const selected=activeLandEdits().filter(e=>selectedLandUids.includes(e.uid));
    const others=activeLandEdits().filter(e=>!selectedLandUids.includes(e.uid));
    const movedBuildingUids=new Set(snapshot.buildings.map(b=>b.uid));
    for(const e of selected){
      // 與原島／其他自訂土地重疊會直接融合，不視為錯誤
      if(buildings.some(b=>!movedBuildingUids.has(b.uid)&&Math.hypot(b.x-e.x,b.y-e.y)<e.r*0.9)) return false;
    }
    for(const moved of buildings.filter(b=>movedBuildingUids.has(b.uid))){
      const fp=buildingFootprint(moved);
      if(buildings.some(b=>!movedBuildingUids.has(b.uid)&&(b.worldId||'all')===(moved.worldId||'all')&&Math.abs(moved.x-b.x)<(fp.w+buildingFootprint(b).w)*0.44&&Math.abs(moved.y-b.y)<50)) return false;
    }
    const mergingBridges=new Set(mergedBridgeUids(snapshot));
    for(const o of snapshot.bridges){
      if(mergingBridges.has(o.uid)) continue; // 融合後橋樑會消失，不再檢查碰撞
      const b=bridges.find(v=>v.uid===o.uid); if(!b) continue;
      if(Math.hypot(b.x2-b.x1,b.y2-b.y1)<18) return false;
      const len=Math.hypot(b.x2-b.x1,b.y2-b.y1);
      for(let d=14;d<len-14;d+=9){
        const x=b.x1+(b.x2-b.x1)*d/len,y=b.y1+(b.y2-b.y1)*d/len;
        if(buildings.some(building=>!movedBuildingUids.has(building.uid)&&Math.abs(x-building.x)<buildingFootprint(building).w/2+8&&y<building.y+8&&y>building.y-buildingFootprint(building).h)) return false;
      }
    }
    return true;
  }
  function buildingGroupOffset(){
    if(!placingBuildingGroup||!placementPointerWorld)return null;
    return {dx:placementPointerWorld.x-placingBuildingGroup.anchorX,dy:placementPointerWorld.y-placingBuildingGroup.anchorY};
  }
  function buildingGroupValid(){
    const off=buildingGroupOffset(); if(!off)return false;
    const ignore=new Set(placingBuildingGroup.uids);
    return selectedBuildings().every(b=>buildingPlacementValid(b,b.x+off.dx,b.y+off.dy,ignore));
  }
  function drawBatchSelectionOverlay(){
    ctx.save();
    if(terrainMode&&terrainTool==='select'){
      const valid=!landDrag||landDrag.valid;
      const selectedEdits=activeLandEdits().filter(e=>selectedLandUids.includes(e.uid));
      if(selectedEdits.length){
        ctx.fillStyle=valid?'rgba(255,93,143,0.13)':'rgba(255,34,34,0.18)';
        ctx.beginPath();
        selectedEdits.forEach(e=>{ctx.moveTo(e.x+e.r,e.y);ctx.arc(e.x,e.y,e.r,0,Math.PI*2);});
        ctx.fill();
        // 只畫整塊土地的合併外圍輪廓，不逐個地塊畫粉紅圈
        const step=7;
        const minX=Math.min(...selectedEdits.map(e=>e.x-e.r))-step,maxX=Math.max(...selectedEdits.map(e=>e.x+e.r))+step;
        const minY=Math.min(...selectedEdits.map(e=>e.y-e.r))-step,maxY=Math.max(...selectedEdits.map(e=>e.y+e.r))+step;
        const field=(x,y)=>Math.min(...selectedEdits.map(e=>Math.hypot(x-e.x,y-e.y)-e.r));
        ctx.strokeStyle=valid?'#ff5d8f':'#ff2222';ctx.lineWidth=3;ctx.lineCap='round';ctx.setLineDash([10,6]);ctx.beginPath();
        for(let y=minY;y<maxY;y+=step)for(let x=minX;x<maxX;x+=step){
          const corners=[[x,y,field(x,y)],[x+step,y,field(x+step,y)],[x+step,y+step,field(x+step,y+step)],[x,y+step,field(x,y+step)]];
          const points=[];
          for(let i=0;i<4;i++){const a=corners[i],b=corners[(i+1)%4];if((a[2]<=0)!==(b[2]<=0)){const t=a[2]/(a[2]-b[2]);points.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}
          if(points.length>=2){ctx.moveTo(points[0][0],points[0][1]);ctx.lineTo(points[1][0],points[1][1]);if(points.length===4){ctx.moveTo(points[2][0],points[2][1]);ctx.lineTo(points[3][0],points[3][1]);}}
        }
        ctx.stroke();ctx.setLineDash([]);
      }
      if(landBoxSelect){const x=Math.min(landBoxSelect.start.x,landBoxSelect.current.x),y=Math.min(landBoxSelect.start.y,landBoxSelect.current.y),w=Math.abs(landBoxSelect.current.x-landBoxSelect.start.x),h=Math.abs(landBoxSelect.current.y-landBoxSelect.start.y);ctx.strokeStyle='#fff';ctx.fillStyle='rgba(255,93,143,0.18)';ctx.lineWidth=2;ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h);}
    }
    if(buildingBoxSelect){const x=Math.min(buildingBoxSelect.start.x,buildingBoxSelect.current.x),y=Math.min(buildingBoxSelect.start.y,buildingBoxSelect.current.y),w=Math.abs(buildingBoxSelect.current.x-buildingBoxSelect.start.x),h=Math.abs(buildingBoxSelect.current.y-buildingBoxSelect.start.y);ctx.strokeStyle='#fff';ctx.fillStyle='rgba(255,93,143,0.18)';ctx.lineWidth=2;ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h);}
    if(placingBuildingGroup&&placementPointerWorld){
      const off=buildingGroupOffset(),valid=buildingGroupValid();
      selectedBuildings().forEach(b=>{const fp=buildingFootprint(b);ctx.strokeStyle=valid?'#2d6a4f':'#ff2222';ctx.fillStyle=valid?'rgba(76,175,80,0.22)':'rgba(255,34,34,0.22)';ctx.lineWidth=3;ctx.fillRect(b.x+off.dx-fp.w/2,b.y+off.dy-fp.h,fp.w,fp.h);ctx.strokeRect(b.x+off.dx-fp.w/2,b.y+off.dy-fp.h,fp.w,fp.h);});
    }
    ctx.restore();
  }

  function drawLandEdits(theme, lighting, tick) {
    // 草地／舊版疊高土地已與原島逐層合併；沙灘延伸在 drawPixelIsland 繪製
  }

  function drawTerrainPreview() {
    if (!terrainMode || !terrainPointerWorld || terrainTool === 'bridge' || terrainTool === 'select') return;
    const valid = terrainBrushValid(terrainPointerWorld.x, terrainPointerWorld.y);
    ctx.save();
    ctx.fillStyle = valid
      ? (terrainTool === 'add' ? 'rgba(105,220,130,0.32)' : 'rgba(255,170,80,0.34)')
      : 'rgba(255,70,70,0.3)';
    ctx.strokeStyle = valid ? '#ffffff' : '#ff5d5d';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(terrainPointerWorld.x, terrainPointerWorld.y, terrainBrush, terrainBrush * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  let bridgeStartPoint = null;
  function drawBridges() {
    const drawOne=(x1,y1,x2,y2,alpha=1)=>{
      const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,nx=-uy,ny=ux;
      ctx.save();ctx.globalAlpha=alpha;ctx.lineCap='round';
      ctx.strokeStyle='rgba(40,60,80,0.28)';ctx.lineWidth=25;ctx.beginPath();ctx.moveTo(x1,y1+7);ctx.lineTo(x2,y2+7);ctx.stroke();
      ctx.strokeStyle='#8a5a34';ctx.lineWidth=24;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
      ctx.strokeStyle='#c68b4e';ctx.lineWidth=18;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
      ctx.strokeStyle='rgba(90,52,26,0.75)';ctx.lineWidth=3;
      for(let d=8;d<len;d+=17){const px=x1+ux*d,py=y1+uy*d;ctx.beginPath();ctx.moveTo(px+nx*10,py+ny*10);ctx.lineTo(px-nx*10,py-ny*10);ctx.stroke();}
      ctx.strokeStyle='#6f4426';ctx.lineWidth=4;
      [-12,12].forEach(off=>{ctx.beginPath();ctx.moveTo(x1+nx*off,y1+ny*off-5);ctx.lineTo(x2+nx*off,y2+ny*off-5);ctx.stroke();});
      ctx.fillStyle='#5d3a22';
      for(let d=0;d<=len;d+=42){const px=x1+ux*d,py=y1+uy*d;[-12,12].forEach(off=>ctx.fillRect(px+nx*off-3,py+ny*off-12,6,15));}
      ctx.restore();
    };
    bridges.forEach(b=>drawOne(b.x1,b.y1,b.x2,b.y2));
    if(terrainMode&&terrainTool==='bridge'&&bridgeStartPoint&&terrainPointerWorld)drawOne(bridgeStartPoint.x,bridgeStartPoint.y,terrainPointerWorld.x,terrainPointerWorld.y,0.65);
  }
  function drawRoads() {
    roads
      .filter(road => (road.worldId || 'all') === currentWorldId)
      .forEach(road => {
        const from = buildings.find(b => b.uid === road.fromUid);
        const to = buildings.find(b => b.uid === road.toUid);
        if (!from || !to) return;
        const points = roadCurvePoints(from, to);
        const trace = () => {
          ctx.beginPath();
          points.forEach((point, index) => {
            if (index === 0) ctx.moveTo(point.x, point.y);
            else ctx.lineTo(point.x, point.y);
          });
        };
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        trace();
        ctx.strokeStyle = 'rgba(96,68,38,0.82)';
        ctx.lineWidth = 17;
        ctx.stroke();
        trace();
        ctx.strokeStyle = '#d9bd8a';
        ctx.lineWidth = 12;
        ctx.stroke();
        trace();
        ctx.strokeStyle = 'rgba(255,241,205,0.55)';
        ctx.lineWidth = 5;
        ctx.stroke();
        points.forEach((point, index) => {
          if (index % 2 !== 0) return;
          ctx.fillStyle = index % 4 === 0 ? '#b08954' : '#e8d3a2';
          ctx.fillRect(point.x - 3 + (pixelHash(point.x, point.y) - 0.5) * 7, point.y - 2, 6, 4);
        });
        ctx.restore();
      });
  }

  function drawBuildingEditOverlay(tick) {
    if (!buildingEditMode) return;
    buildings
      .filter(building => (building.worldId || 'all') === currentWorldId)
      .forEach(building => {
        const fp = buildingFootprint(building);
        const selectedIndex = selectedBuildingUids.indexOf(building.uid);
        const selected = selectedIndex >= 0;
        ctx.save();
        ctx.strokeStyle = selected ? '#ff5d8f' : 'rgba(255,224,102,0.9)';
        ctx.lineWidth = selected ? 3 : 2;
        ctx.setLineDash(selected ? [] : [6, 5]);
        ctx.strokeRect(building.x - fp.w / 2 - 5, building.y - fp.h - 5, fp.w + 10, fp.h + 14);
        ctx.setLineDash([]);
        if (selected) {
          const badgeY = building.y - fp.h - 20 + Math.sin(tick * 4 + selectedIndex) * 2;
          ctx.fillStyle = '#ff5d8f';
          ctx.beginPath();
          ctx.arc(building.x, badgeY, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(selectedIndex + 1), building.x, badgeY + 4);
          ctx.textAlign = 'left';
        }
        ctx.restore();
      });
  }

  function clipExcludingBaseIsland(scale = 0.865, offsetY = -5) {
    const path = new Path2D();
    path.rect(-3000, -3000, 6000, 6000);
    for (let i = 0; i <= 96; i++) {
      const point = islandBoundaryPoint(i / 96 * Math.PI * 2, scale, offsetY);
      if (i === 0) path.moveTo(point.x, point.y); else path.lineTo(point.x, point.y);
    }
    path.closePath();
    ctx.clip(path, 'evenodd');
  }

  let terrainSdfCache = null;
  function hexToRgb(hex) {
    const value = parseInt(String(hex).replace('#', ''), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }
  function ellipseSignedDistance(x, y, cx, cy, rx, ry) {
    const dx = x - cx, dy = y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) return -Math.min(rx, ry);
    const ux = dx / dist, uy = dy / dist;
    const boundary = 1 / Math.sqrt((ux / rx) ** 2 + (uy / ry) ** 2);
    return dist - boundary;
  }
  function baseIslandSignedDistance(x, y, scale, offsetY) {
    const localY = y - offsetY;
    const theta = Math.atan2(localY / islandRY(), x / islandRX());
    const q = Math.sqrt((x / islandRX()) ** 2 + (localY / islandRY()) ** 2);
    return (q - scale * islandShapeScale(theta)) * 190;
  }
  function drawUnifiedTerrain(theme, fusedAdds, sandAdds, originalRemoves, legacyRemoves) {
    let terrainHash = islandLevel * 2654435761;
    for (const e of landEdits) {
      terrainHash = Math.imul(terrainHash ^ Math.round(e.x * 10), 16777619);
      terrainHash = Math.imul(terrainHash ^ Math.round(e.y * 10), 16777619);
      terrainHash = Math.imul(terrainHash ^ Math.round(e.r * 10), 16777619);
      terrainHash = Math.imul(terrainHash ^ ((e.deleted ? 1 : 0) + (e.type === 'remove' ? 2 : 0) + String(e.mode || '').length * 4), 16777619);
    }
    const key = `${theme.grass}|${theme.grassDark}|${theme.sand}|${theme.sandDark}|${theme.cliff}|${theme.cliffDark}|${theme.shallow}|${islandLevel}|${landEdits.length}|${terrainHash}`;
    if (!terrainSdfCache || terrainSdfCache.key !== key) {
      const cell = 3;
      let minX = -islandRX() - 90, maxX = islandRX() + 90;
      let minY = -islandRY() - 80, maxY = islandRY() + 110;
      landEdits.filter(e => e.type === 'add' && !e.deleted).forEach(e => {
        minX = Math.min(minX, e.x - e.r - 90); maxX = Math.max(maxX, e.x + e.r + 90);
        minY = Math.min(minY, e.y - e.r - 80); maxY = Math.max(maxY, e.y + e.r + 110);
      });
      const width = Math.ceil((maxX - minX) / cell), height = Math.ceil((maxY - minY) / cell);
      const dLandField = new Float32Array(width * height);
      const dGrassField = new Float32Array(width * height);
      for (let py = 0; py < height; py++) {
        const y = minY + py * cell;
        for (let px = 0; px < width; px++) {
          const x = minX + px * cell, index = py * width + px;
          dLandField[index] = baseIslandSignedDistance(x, y, 1.0, 0);
          dGrassField[index] = baseIslandSignedDistance(x, y, 0.835, -9);
        }
      }
      // 每個地塊只更新自己附近範圍，避免全圖逐點乘以全部地塊而凍結畫面
      const updateEllipse = (field, cx, cy, rx, ry, subtract = false) => {
        const pad = 72;
        const x0 = Math.max(0, Math.floor((cx - rx - pad - minX) / cell));
        const x1 = Math.min(width - 1, Math.ceil((cx + rx + pad - minX) / cell));
        const y0 = Math.max(0, Math.floor((cy - ry - pad - minY) / cell));
        const y1 = Math.min(height - 1, Math.ceil((cy + ry + pad - minY) / cell));
        for (let py = y0; py <= y1; py++) {
          const y = minY + py * cell;
          for (let px = x0; px <= x1; px++) {
            const x = minX + px * cell, index = py * width + px;
            const d = ellipseSignedDistance(x, y, cx, cy, rx, ry);
            field[index] = subtract ? Math.max(field[index], -d) : Math.min(field[index], d);
          }
        }
      };
      fusedAdds.forEach(e => {
        updateEllipse(dLandField, e.x, e.y, e.r + 42, (e.r + 42) * 0.74);
        updateEllipse(dGrassField, e.x, e.y - 9, e.r, e.r * 0.74);
      });
      sandAdds.forEach(e => updateEllipse(dLandField, e.x, e.y, e.r, e.r * 0.74));
      [...originalRemoves, ...legacyRemoves].forEach(e => {
        updateEllipse(dLandField, e.x, e.y, e.r, e.r * 0.74, true);
        updateEllipse(dGrassField, e.x, e.y, e.r, e.r * 0.74, true);
      });
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const c = canvas.getContext('2d');
      const image = c.createImageData(width, height);
      const colors = {
        grass: hexToRgb(theme.grass), grassDark: hexToRgb(theme.grassDark),
        sand: hexToRgb(theme.sand), sandDark: hexToRgb(theme.sandDark),
        cliff: hexToRgb(theme.cliff), cliffDark: hexToRgb(theme.cliffDark),
        shallow: hexToRgb(theme.shallow)
      };
      colors.foam = colors.shallow.map(v => Math.round(v * 0.58 + 255 * 0.42));
      for (let py = 0; py < height; py++) {
        for (let px = 0; px < width; px++) {
          const index = py * width + px;
          const dGrass = dGrassField[index], dLand = dLandField[index];
          let color = null;
          if (dGrass < 0) color = colors.grass;
          else if (dLand < 0) color = dGrass < 8 ? colors.grassDark : (-dLand > 18 ? colors.sandDark : colors.sand);
          else if (py >= 5 && dLandField[index - width * 5] < 0) color = dLandField[index - width * 3] < 0 ? colors.cliff : colors.cliffDark;
          else if (dLand < 9) color = colors.foam;
          else if (dLand < 25) color = colors.shallow;
          if (!color) continue;
          const offset = index * 4;
          image.data[offset] = color[0]; image.data[offset + 1] = color[1];
          image.data[offset + 2] = color[2]; image.data[offset + 3] = 255;
        }
      }
      c.putImageData(image, 0, 0);
      terrainSdfCache = { key, canvas, minX, minY, width: width * cell, height: height * cell, dLandField, fieldW: width, fieldH: height, cell };
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(terrainSdfCache.canvas, terrainSdfCache.minX, terrainSdfCache.minY, terrainSdfCache.width, terrainSdfCache.height);
  }

  function drawPixelIsland(tick) {
    ctx.imageSmoothingEnabled = false;
    const w = islandCanvas.width;
    const h = islandCanvas.height;
    const theme = currentWorldTheme();
    const lighting = getLighting();

    const oceanGradient = ctx.createLinearGradient(0, 0, w * 0.25, h);
    oceanGradient.addColorStop(0, theme.oceanTop);
    oceanGradient.addColorStop(0.55, theme.oceanBottom);
    oceanGradient.addColorStop(1, theme.oceanTop);
    ctx.fillStyle = oceanGradient;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2 - camera.x * camera.zoom, h / 2 - camera.y * camera.zoom);
    ctx.scale(camera.zoom, camera.zoom);

    // 海面反光與浪花：只畫目前畫面範圍，移到任何海域都有浪，數量有上限不耗效能
    const waveLeft = camera.x - w / (2 * camera.zoom) - 60;
    const waveRight = camera.x + w / (2 * camera.zoom) + 60;
    const waveTop = camera.y - h / (2 * camera.zoom) - 50;
    const waveBottom = camera.y + h / (2 * camera.zoom) + 50;
    const waveStepX = Math.max(46, (waveRight - waveLeft) / 36);
    const waveStepY = Math.max(30, (waveBottom - waveTop) / 26);
    for (let wy = Math.floor(waveTop / waveStepY) * waveStepY; wy <= waveBottom; wy += waveStepY) {
      for (let wx = Math.floor(waveLeft / waveStepX) * waveStepX; wx <= waveRight; wx += waveStepX) {
        if (pointInIsland(wx, wy, 1.04)) continue;
        const drift = Math.floor(tick * 7 + pixelHash(wx, wy) * 20) % 20;
        const alpha = (0.08 + pixelHash(wx + 9, wy) * 0.2) * (0.45 + lighting.dayFactor * 0.55);
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.fillRect(wx + drift, wy, 15, 3);
        ctx.fillRect(wx + drift + 5, wy + 4, 8, 2);
      }
    }

    // 自然有機島形＋融合土地：逐層合併繪製，沙灘會隨新海岸外移，草地直接連成一片
    const fusedAdds = landEdits.filter(edit => edit.type === 'add' && !edit.deleted && ['fuse', 'raised', 'grass'].includes(edit.mode || 'raised'));
    const sandAdds = terrainEditsByMode('add', 'sand');
    const originalRemoves = terrainEditsByMode('remove', 'original');
    const legacyRemoves = terrainEditsByMode('remove', 'all');
    ctx.save();
    clipExcludingTerrain(legacyRemoves);
    drawUnifiedTerrain(theme, fusedAdds, sandAdds, originalRemoves, legacyRemoves);

    ctx.save();
    clipExcludingTerrain(originalRemoves);
    // 沙灘與草地細節，只出現在對應地形
    for (let y = Math.floor(Math.max(-islandRY(), waveTop) / 11) * 11; y <= Math.min(islandRY(), waveBottom); y += 11) {
      for (let x = Math.floor(Math.max(-islandRX(), waveLeft) / 13) * 13; x <= Math.min(islandRX(), waveRight); x += 13) {
        const hash = pixelHash(x, y);
        if (pointInIsland(x, y, 0.985) && !pointInIsland(x, y + 9, 0.835) && hash > 0.58) {
          ctx.fillStyle = 'rgba(160,110,45,0.28)';
          ctx.fillRect(x, y, 5, 2);
        }
        if (pointInIsland(x, y + 9, 0.825)) {
          if (hash > 0.82) {
            ctx.fillStyle = theme.grassLight;
            ctx.fillRect(x, y, 2, 6);
            ctx.fillRect(x + 4, y - 2, 2, 8);
            ctx.fillRect(x + 8, y + 1, 2, 5);
          } else if (hash < 0.055) {
            ctx.fillStyle = 'rgba(176,137,84,0.42)';
            ctx.fillRect(x - 5, y, 13, 5);
          }
        }
      }
    }

    // 動態泡沫海岸線：沿合併後陸地邊緣（原島＋填海＋獨立島）走，不再跟原島形狀
    if (terrainSdfCache && terrainSdfCache.dLandField) {
      const cache = terrainSdfCache;
      const sampleLand = (x, y) => {
        const px = Math.round((x - cache.minX) / cache.cell), py = Math.round((y - cache.minY) / cache.cell);
        if (px < 0 || py < 0 || px >= cache.fieldW || py >= cache.fieldH) return 999;
        return cache.dLandField[py * cache.fieldW + px];
      };
      const foamStep = 10;
      const fx0 = Math.max(cache.minX, waveLeft), fx1 = Math.min(cache.minX + cache.width, waveRight);
      const fy0 = Math.max(cache.minY, waveTop), fy1 = Math.min(cache.minY + cache.height, waveBottom);
      for (let y = Math.floor(fy0 / foamStep) * foamStep; y <= fy1; y += foamStep) {
        for (let x = Math.floor(fx0 / foamStep) * foamStep; x <= fx1; x += foamStep) {
          const d = sampleLand(x, y);
          if (d < 1 || d > 17) continue;
          const wave = Math.sin(tick * 2.2 + (x + y) * 0.045 + pixelHash(x, y) * 2.4);
          if (wave < -0.12) continue;
          const gx = sampleLand(x + 7, y) - sampleLand(x - 7, y);
          const gy = sampleLand(x, y + 7) - sampleLand(x, y - 7);
          const gl = Math.hypot(gx, gy) || 1;
          const offset = wave * 4;
          ctx.fillStyle = `rgba(255,255,255,${(0.28 + wave * 0.34) * (0.5 + lighting.dayFactor * 0.5)})`;
          ctx.fillRect(Math.round((x + gx / gl * offset) / 3) * 3 - 5, Math.round((y + gy / gl * offset) / 3) * 3 - 2, 11, 4);
        }
      }
    }
    ctx.restore();

    drawSparseGrassDetails(fusedAdds, theme, 0.82, { left: waveLeft, right: waveRight, top: waveTop, bottom: waveBottom });
    drawLandEdits(theme, lighting, tick);
    ctx.restore();

    if (!petModeResidentId) { drawBridges(); drawRoads(); }

    // 深度排序：樹、自然裝飾、建築、物品、居民
    const entities = [];
    const inView = (x, y, margin = 150) => x >= waveLeft - margin && x <= waveRight + margin && y >= waveTop - margin && y <= waveBottom + margin;
    naturalTreesForLevel().filter(tree => inView(tree.x, tree.y)).forEach(tree => entities.push({ y: tree.y + 4, draw: () => drawNaturalTree(tree, tick, lighting) }));
    naturalDecorForLevel().filter(item => inView(item.x, item.y)).forEach(item => entities.push({ y: item.y + 6, draw: () => drawNaturalDecor(item, lighting) }));
    if (!petModeResidentId) buildings
      .filter(building => (building.worldId || 'all') === currentWorldId && inView(building.x, building.y, 190))
      .forEach(building => entities.push({ y: building.y + 6, draw: () => drawPlacedBuilding(building, tick) }));
    if (!petModeResidentId) droppedItems
      .filter(item => (item.worldId || 'all') === currentWorldId && inView(item.x, item.y))
      .forEach(item => entities.push({
        y: item.y + 8,
        draw: () => {
          drawGroundShadow(ctx, item.x, item.y + 8, 24, lighting, 0.75);
          const bob = Math.round(Math.sin(tick * 4 + item.x) * 1.5);
          drawPixelGiftIcon(ctx, item.id, Math.round(item.x - 12), Math.round(item.y - 12 + bob), 3);
        }
      }));
    visibleResidents().filter(r => !buildingEditMode && !terrainMode && !r.insideBuildingUid && (!petModeResidentId || r.id === petModeResidentId) && inView(r.x, r.y)).forEach(r => entities.push({ y: r.y, draw: () => drawResidentOnIsland(r, tick) }));
    entities.sort((a, b) => a.y - b.y).forEach(entity => entity.draw());

    // 摸頭愛心粒子
    heartParticles.forEach(particle => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, particle.life));
      ctx.fillStyle = '#ff5d8f';
      const hx = particle.x;
      const hy = particle.y;
      const hs = particle.size;
      ctx.fillRect(hx - hs, hy - hs * 0.5, hs, hs);
      ctx.fillRect(hx + 1, hy - hs * 0.5, hs, hs);
      ctx.fillRect(hx - hs * 0.7, hy, hs * 1.5, hs);
      ctx.fillRect(hx - hs * 0.25, hy + hs * 0.8, hs * 0.7, hs * 0.7);
      ctx.restore();
    });

    drawBuildingEditOverlay(tick);
    drawTerrainPreview();
    drawBatchSelectionOverlay();

    // 建築放置預覽
    if (placingBuilding && placementPointerWorld) {
      const fp = buildingFootprint(placingBuilding);
      const valid = buildingPlacementValid(placingBuilding, placementPointerWorld.x, placementPointerWorld.y, placingBuilding.movingUid || null);
      ctx.save();
      ctx.fillStyle = valid ? 'rgba(76,175,80,0.28)' : 'rgba(230,57,70,0.32)';
      ctx.strokeStyle = valid ? '#2d6a4f' : '#c1121f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(placementPointerWorld.x, placementPointerWorld.y + 3, fp.w * 0.48, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      drawPlacedBuilding({ ...placingBuilding, x: placementPointerWorld.x, y: placementPointerWorld.y }, tick, 0.68);
    }

    ctx.restore();

    // HD-2D 式光影：漂浮微粒、色彩分級、移軸景深（已移除斜向光束間條）
    for (let i = 0; i < 42; i++) {
      const px = (pixelHash(i, 19) * w + tick * (4 + (i % 5))) % w;
      const py = (pixelHash(i, 43) * h + Math.sin(tick * 0.8 + i) * 12 + h) % h;
      const glow = lighting.nightFactor > 0.35;
      ctx.fillStyle = glow ? 'rgba(255,240,170,0.8)' : 'rgba(255,255,255,0.42)';
      const size = glow ? 3 : 2;
      ctx.fillRect(px, py, size, size);
      if (glow) {
        ctx.fillStyle = 'rgba(255,240,170,0.16)';
        ctx.fillRect(px - 4, py - 4, 11, 11);
      }
    }

    const grade = ctx.createLinearGradient(0, 0, 0, h);
    grade.addColorStop(0, `rgba(255,190,110,${lighting.warmAlpha})`);
    grade.addColorStop(0.55, 'rgba(255,255,255,0)');
    grade.addColorStop(1, `rgba(20,80,110,${0.05 + lighting.nightFactor * 0.12})`);
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, w, h);

    if (lighting.nightFactor > 0) {
      ctx.fillStyle = `rgba(18,24,72,${lighting.nightFactor * 0.24})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 移軸景深：上下邊緣輕微模糊，中間保持清晰
    if (typeof ctx.filter === 'string' && w * h <= 2600000) {
      if (!hd2dCanvas) hd2dCanvas = document.createElement('canvas');
      if (hd2dCanvas.width !== w || hd2dCanvas.height !== h) {
        hd2dCanvas.width = w;
        hd2dCanvas.height = h;
      }
      const copyCtx = hd2dCanvas.getContext('2d');
      copyCtx.clearRect(0, 0, w, h);
      copyCtx.drawImage(islandCanvas, 0, 0);
      const strip = Math.round(h * 0.13);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.filter = 'blur(2.6px)';
      ctx.globalAlpha = 0.52;
      ctx.drawImage(hd2dCanvas, 0, 0, w, strip, -6, -6, w + 12, strip + 6);
      ctx.drawImage(hd2dCanvas, 0, h - strip, w, strip, -6, h - strip, w + 12, strip + 6);
      ctx.restore();
    }

    const vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.76);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(8,28,48,0.28)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  function drawResidentOnIsland(r, tick) {
    const spriteH = Math.round(14 + (r.heightCm / 220) * 32);
    const spriteW = Math.max(12, Math.round(spriteH * (r.gridW / r.gridH)));

    const isBeingDragged = r.id === draggedResidentId;
    const isSelected = r.id === selectedResidentId;
    const isMoving = petModeResidentId !== r.id && (r.state === 'walk' || r.state === 'seek_gift' || Boolean(r.companionId) || r.state === 'companion');
    const moveStyle = normalizeMoveStyle(r.moveStyle);
    const animTick = Math.floor(tick * 8) / 8; // 像素跳動限 8fps，移動位置仍逐幀平滑
    const hop = isBeingDragged ? 6 : moveStyle === 'hop' ? (isMoving ? Math.abs(Math.sin(animTick * 10 + r.bouncePhase)) * 13 : Math.abs(Math.sin(animTick * 3 + r.bouncePhase)) * 2)
      : moveStyle === 'float' ? (Number.isFinite(r.flyAltitude) ? r.flyAltitude : 28) + Math.sin(animTick * 2.6 + r.bouncePhase) * 2.5
      : (isMoving ? Math.abs(Math.sin(animTick * 9 + r.bouncePhase)) * 4 : Math.abs(Math.sin(animTick * 2.5 + r.bouncePhase)) * 0.55);
    const stretchX = r.stretchX || 0;
    const stretchY = r.stretchY || 0;
    const drawX = Math.round(r.x - spriteW / 2);
    const drawY = Math.round(r.y - spriteH - hop);

    drawGroundShadow(ctx, r.x, r.y + 1, spriteW * (moveStyle === 'float' ? Math.max(0.55, 1.05 - hop / 90) : 1.05), getLighting(), isBeingDragged ? 0.55 : (moveStyle === 'float' ? Math.max(0.45, 0.95 - hop / 80) : 0.95));

    if (isBeingDragged) {
      ctx.strokeStyle = '#ff5d8f';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(drawX - 4, drawY - 4, spriteW + 8, spriteH + 8);
    } else if (isSelected && petModeResidentId !== r.id && !uiHidden) {
      ctx.strokeStyle = petModeResidentId === r.id ? '#ff5d8f' : '#ffca3a';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(drawX - 4, drawY - 4, spriteW + 8, spriteH + 8);
      ctx.fillStyle = petModeResidentId === r.id ? '#ff5d8f' : '#ffca3a';
      ctx.fillRect(Math.round(r.x - 3), drawY - 12, 6, 6);
    } else if (r.id === followedResidentId && !uiHidden) {
      ctx.strokeStyle = '#ffca3a';
      ctx.lineWidth = 2;
      ctx.strokeRect(drawX - 3, drawY - 3, spriteW + 6, spriteH + 6);
    }

    // 拉頭／面變形：腳底固定，頭部跟拖拉方向偏移，鬆手由彈簧物理回彈
    ctx.save();
    ctx.translate(r.x, r.y - hop);
    const scaleY = Math.max(0.72, Math.min(1.38, 1 - stretchY / 150));
    const scaleX = Math.max(0.78, Math.min(1.28, 1 + Math.abs(stretchX) / 260 - Math.max(0, -stretchY) / 420));
    const skewX = Math.max(-0.42, Math.min(0.42, -stretchX / 95 + (false && isMoving ? Math.sin(tick * 4 + r.bouncePhase) * 0.08 : 0))); // 圖像位於腳底上方，傾斜值需要反號才會跟隨拖拉方向
    ctx.transform(scaleX, 0, skewX, scaleY, 0, 0);
    drawPixelSprite(ctx, r.grid, r.gridW, r.gridH, -spriteW / 2, -spriteH, spriteW, spriteH);
    ctx.restore();

    const labelText = r.isSelf ? `★ 你 (${r.name})` : r.name;
    if (petModeResidentId !== r.id) {
    ctx.font = 'bold 9px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    const textW = ctx.measureText(labelText).width + 6;
    ctx.fillStyle = r.isSelf ? 'rgba(255, 140, 66, 0.92)' : 'rgba(43, 33, 34, 0.78)';
    ctx.fillRect(Math.round(r.x - textW / 2), Math.round(r.y + 4), Math.round(textW), 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(labelText, Math.round(r.x), Math.round(r.y + 13));

    }
    if (r.speechTimer > 0 && r.speechBubble && (petModeResidentId === r.id || followedResidentId === r.id || camera.zoom >= 3.4)) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 9px "Noto Sans TC", sans-serif';
      const maxTextWidth = petModeResidentId === r.id ? 118 : 132;
      const lines = [];
      let line = '';
      for (const char of String(r.speechBubble)) {
        if (line && ctx.measureText(line + char).width > maxTextWidth) {
          lines.push(line);
          line = char;
        } else {
          line += char;
        }
      }
      if (line) lines.push(line);
      const textWidth = Math.max(...lines.map(item => ctx.measureText(item).width), 24);
      const bw = Math.ceil(textWidth + 16);
      const bh = lines.length * 12 + 8;
      const bx = Math.round(r.x - bw / 2);
      const by = Math.round(drawY - bh - 5);
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#3d2c2e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = '#2b2122';
      lines.forEach((item, index) => {
        ctx.fillText(item, Math.round(r.x), by + 14 + index * 12);
      });
    }
    ctx.textAlign = 'left';
  }

  /* =========================================================
     10. 居民自主行為、關係發展與長按拖曳配對
  ========================================================= */
  function assignDroppedItems() {
    const visible = visibleResidents().filter(r => r.id !== draggedResidentId && r.id !== petModeResidentId && r.state !== 'seek_gift' && !r.companionId && !r.pendingCompanionId);
    droppedItems
      .filter(item => (item.worldId || 'all') === currentWorldId && !item.claimedBy)
      .forEach(item => {
        if (visible.length === 0) return;
        const candidates = [...visible].sort((a, b) => {
          const aFavorite = item.type === 'food' && residentDislikedFoods(a).includes(item.id) ? 2 : (item.type === 'food' && residentFavoriteFoods(a).includes(item.id) ? 0 : 1);
          const bFavorite = item.type === 'food' && residentDislikedFoods(b).includes(item.id) ? 2 : (item.type === 'food' && residentFavoriteFoods(b).includes(item.id) ? 0 : 1);
          if (aFavorite !== bFavorite) return aFavorite - bFavorite;
          const aHunger = 100 - a.hunger;
          const bHunger = 100 - b.hunger;
          if (Math.abs(aHunger - bHunger) > 25) return bHunger - aHunger;
          return Math.hypot(a.x - item.x, a.y - item.y) - Math.hypot(b.x - item.x, b.y - item.y);
        });
        const chosen = candidates[0];
        item.claimedBy = chosen.id;
        chosen.state = 'seek_gift';
        chosen.targetItem = item;
        chosen.actionText = item.type === 'food' && residentFavoriteFoods(chosen).includes(item.id)
          ? `聞到最喜歡的「${item.name}」，跑過去！`
          : `正朝著「${item.name}」跑過去`;
        visible.splice(visible.indexOf(chosen), 1);
      });
  }

  function updateCompanionPairs(dt) {
    const done = new Set();
    if (petModeResidentId) return;
    visibleResidents().forEach(r => {
      if (!r.companionId || done.has(r.id)) return;
      const partner = residents.find(other => other.id === r.companionId);
      if (!partner || partner.companionId !== r.id || r.companionUntil <= performance.now() || r.insideBuildingUid || partner.insideBuildingUid) {
        r.companionId = null; if (partner && partner.companionId === r.id) partner.companionId = null;
        r.state = 'idle'; r.stateTimer = 1.5;
        if (partner) { partner.state = 'idle'; partner.stateTimer = 1.5; }
        return;
      }
      done.add(r.id); done.add(partner.id);
      const leader = r.id < partner.id ? r : partner;
      const follower = leader === r ? partner : r;
      if (!leader.companionTarget || Math.hypot(leader.companionTarget.x - leader.x, leader.companionTarget.y - leader.y) < 16) {
        let target = randomIslandPoint(0.76);
        for (let tries = 0; tries < 24 && (!pointInIsland(target.x + 34, target.y + 8, 0.97) || pointInBuildingFootprint(target.x, target.y)); tries++) target = randomIslandPoint(0.76);
        leader.companionTarget = target;
      }
      const gap = Math.hypot(leader.x - follower.x, leader.y - follower.y);
      const speed = 25 * Math.min(leader.personality.speedFactor, follower.personality.speedFactor);
      if (gap <= 62) moveResidentToward(leader, leader.companionTarget.x, leader.companionTarget.y, speed, dt);
      const dx = leader.companionTarget.x - leader.x, dy = leader.companionTarget.y - leader.y;
      const dist = Math.hypot(dx, dy) || 1;
      const sideX = -dy / dist * 30, sideY = dx / dist * 18;
      let tx = leader.x + sideX, ty = leader.y + sideY;
      if (!pointInIsland(tx, ty, 0.97)) { tx = leader.x - sideX; ty = leader.y - sideY; }
      if (!pointInIsland(tx, ty, 0.97)) { tx = leader.x; ty = leader.y + 10; }
      moveResidentToward(follower, tx, ty, speed * (gap > 62 ? 1.8 : 1.18), dt);
      leader.state = 'companion'; follower.state = 'companion';
      leader.actionText = `正在與${getDisplayName(follower)}一起散步`;
      follower.actionText = `正在與${getDisplayName(leader)}一起散步`;
    });
  }
  function updateSimulation(dt) {
    applyDailyCoinTopUp(); // 每日補底（取代舊津貼累積，避免疊加）
    updateClockUI();
    if (buildingEditMode || terrainMode) {
      residents.forEach(r => { if (r.companionUntil) r.companionUntil += dt * 1000; });
      return;
    }

    assignDroppedItems();
    updateCompanionPairs(dt);
    updateGroupChats(dt);

    for (let i = heartParticles.length - 1; i >= 0; i--) {
      const particle = heartParticles[i];
      particle.life -= dt * 0.75;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy -= 7 * dt;
      if (particle.life <= 0) heartParticles.splice(i, 1);
    }

    visibleResidents().forEach(r => {
      if (r.stretchX === undefined) {
        r.stretchX = 0; r.stretchY = 0; r.stretchVX = 0; r.stretchVY = 0;
      }
      if (!residentTouchDrag || residentTouchDrag.residentId !== r.id) {
        const stiffness = 95;
        const damping = 9.5;
        r.stretchVX += (-stiffness * r.stretchX - damping * r.stretchVX) * dt;
        r.stretchVY += (-stiffness * r.stretchY - damping * r.stretchVY) * dt;
        r.stretchX += r.stretchVX * dt;
        r.stretchY += r.stretchVY * dt;
        if (Math.abs(r.stretchX) < 0.05 && Math.abs(r.stretchVX) < 0.5) { r.stretchX = 0; r.stretchVX = 0; }
        if (Math.abs(r.stretchY) < 0.05 && Math.abs(r.stretchVY) < 0.5) { r.stretchY = 0; r.stretchVY = 0; }
      }
      if (r.id === draggedResidentId) return;
      if (r.speechTimer > 0) r.speechTimer -= dt;
      r.hunger = Math.max(10, r.hunger - dt * 0.25);
      r.mood = Math.max(15, Math.min(100, r.mood - dt * 0.1));
      // 飛住行：巡航高度跟性格（天馬行空／表情豐富飛得高些），交談／同行／入建築時降落
      if (normalizeMoveStyle(r.moveStyle) === 'float') {
        const traits = r.traits || (r.personality && r.personality.traits) || {};
        const cruise = Math.min(42, 24 + Math.max(0, (traits.logic || 4) - 1) * 2 + Math.max(0, (traits.express || 4) - 1) * 1.2);
        let targetAltitude = cruise;
        if (r.insideBuildingUid || r.id === petModeResidentId || r.id === draggedResidentId) targetAltitude = 0;
        else if (r.speechTimer > 0) targetAltitude = 4;
        else if (r.companionId || r.pendingCompanionId) targetAltitude = 9;
        else if (r.state === 'visit' && r.visitTargetId) {
          const partner = residents.find(other => other.id === r.visitTargetId);
          if (partner) { const dist = Math.hypot(partner.x - r.x, partner.y - r.y); targetAltitude = dist < 110 ? Math.max(4, cruise * dist / 110) : cruise; }
        }
        const current = Number.isFinite(r.flyAltitude) ? r.flyAltitude : targetAltitude;
        r.flyAltitude = current + (targetAltitude - current) * Math.min(1, dt * 1.6);
      } else {
        r.flyAltitude = 0;
      }
      if (r.insideBuildingUid) {
        const occupiedBuilding = buildings.find(b => b.uid === r.insideBuildingUid);
        if (!canResidentEnterBuilding(occupiedBuilding)) {
          r.insideBuildingUid = null;
          if (occupiedBuilding) { r.x = occupiedBuilding.x; r.y = occupiedBuilding.y + 18; }
          r.state = 'idle'; r.stateTimer = 1.2;
          return;
        }
        r.insideTimer = (r.insideTimer || 10) - dt;
        if (!Number.isFinite(r.interiorX)) { r.interiorX = 170 + Math.random() * 380; r.interiorY = 350 + Math.random() * 28; }
        if (!Number.isFinite(r.interiorTargetX) || Math.hypot(r.interiorTargetX - r.interiorX, r.interiorTargetY - r.interiorY) < 8) {
          if (Math.random() < dt * 0.7) { r.interiorTargetX = 110 + Math.random() * 500; r.interiorTargetY = 338 + Math.random() * 42; }
        } else {
          const dx = r.interiorTargetX - r.interiorX, dy = r.interiorTargetY - r.interiorY, dist = Math.hypot(dx, dy) || 1;
          r.interiorX += dx / dist * 34 * dt; r.interiorY += dy / dist * 18 * dt; r.facing = dx >= 0 ? 1 : -1;
        }
        const occupants = residents.filter(other => other.id !== r.id && other.insideBuildingUid === r.insideBuildingUid);
        if (Math.random() < dt * 0.045 && talksToSelf(r)) {
          // 情境邏輯：獨自一人時不說需要有人在旁才成立的句子
          const lines = occupants.length
            ? ['這裡很舒服。','要不要一起休息？','我喜歡這個房間。','今天過得不錯。','在室內也很開心。']
            : ['這裡很舒服。','我喜歡這個房間。','今天過得不錯。','在室內也很開心。','一個人靜靜待著也不錯。'];
          r.speechBubble = lines[Math.floor(Math.random() * lines.length)]; r.speechTimer = 2.6;
        }
        if (occupants.length && Math.random() < dt * 0.03) {
          const partner = occupants[Math.floor(Math.random() * occupants.length)];
          r.interiorTargetX = (partner.interiorX || 360) + (r.interiorX < (partner.interiorX || 360) ? -72 : 72);
          r.interiorTargetY = partner.interiorY || 365;
          r.speechBubble = `你也在這裏啊，${partner.name}！`; r.speechTimer = 2.8;
          partner.speechBubble = '一起聊聊天吧！'; partner.speechTimer = 2.8;
          r.mood = Math.min(100, r.mood + 1); partner.mood = Math.min(100, partner.mood + 1);
          adjustRelationship(r, partner, 0.7);
        }
        r.actionText = occupants.length ? '正在建築室內與其他居民互動' : '正在建築室內活動';
        if (interiorViewOpen && interiorBuildingUid === r.insideBuildingUid) requestBuildingInteriorRedraw();
        if (r.insideTimer <= 0) {
          const building = buildings.find(b => b.uid === r.insideBuildingUid);
          r.insideBuildingUid = null;
          if (building) { r.x = building.x; r.y = building.y + 18; }
          r.state = 'idle'; r.stateTimer = 2;
          if (interiorViewOpen && interiorBuildingUid === (building && building.uid)) requestBuildingInteriorRedraw();
        }
        return;
      }
      if (r.groupChatId) return;
      if (r.id === petModeResidentId) return;
      if (r.companionId || r.pendingCompanionId) return;
      if (!r.companionId && !r.pendingCompanionId && Math.random() < dt * 0.012) {
        const nearbyBuilding = buildings.find(b => (b.worldId || 'all') === currentWorldId && canResidentEnterBuilding(b) && Math.hypot(b.x - r.x, b.y - r.y) < 72);
        if (nearbyBuilding) {
          r.insideBuildingUid = nearbyBuilding.uid;
          r.insideTimer = 14 + Math.random() * 18;
          r.actionText = `正在「${nearbyBuilding.name}」室內休息`;
          addLog(`🏠 <strong>${getDisplayName(r)}</strong>走進了「<strong>${escapeHtml(nearbyBuilding.name)}</strong>」。`);
          if (interiorViewOpen && interiorBuildingUid === nearbyBuilding.uid) requestBuildingInteriorRedraw();
          return;
        }
      }

      if (r.companionId && r.companionUntil > performance.now()) {
        const partner = residents.find(other => other.id === r.companionId && !other.insideBuildingUid && other.companionId === r.id);
        if (partner && r.hunger > 20 && partner.hunger > 20) {
          const leader = r.id < partner.id ? r : partner;
          const follower = leader === r ? partner : r;
          if (!leader.companionTarget || Math.hypot(leader.companionTarget.x - leader.x, leader.companionTarget.y - leader.y) < 16) {
            let target = randomIslandPoint(0.78);
            for (let tries = 0; tries < 20 && (!pointInIsland(target.x + 34, target.y + 8, 0.97) || pointInBuildingFootprint(target.x, target.y)); tries++) target = randomIslandPoint(0.78);
            leader.companionTarget = target;
          }
          r.state = 'walk';
          const gap = Math.hypot(leader.x - follower.x, leader.y - follower.y);
          const sharedSpeed = 24 * Math.min(leader.personality.speedFactor, follower.personality.speedFactor);
          if (r === leader) {
            if (gap <= 58) moveResidentToward(r, leader.companionTarget.x, leader.companionTarget.y, sharedSpeed, dt);
          } else {
            const dx = leader.companionTarget.x - leader.x, dy = leader.companionTarget.y - leader.y;
            const dist = Math.hypot(dx, dy) || 1;
            const sideX = -dy / dist * 30, sideY = dx / dist * 18;
            const tx = leader.x + sideX, ty = leader.y + sideY;
            const target = pointInIsland(tx, ty, 0.97) ? { x: tx, y: ty } : { x: leader.x, y: leader.y + 10 };
            moveResidentToward(r, target.x, target.y, sharedSpeed * (gap > 58 ? 1.65 : 1.12), dt);
          }
          r.actionText = `正在與${getDisplayName(partner)}一起散步（${getRelationshipStageFor(r, partner, r.relationships[partner.id] || 0)}）`;
          return;
        }
        r.companionId = null;
      }
      if (r.state === 'seek_gift' && r.targetItem) {
        const idx = droppedItems.indexOf(r.targetItem);
        if (idx === -1 || (r.targetItem.worldId || 'all') !== currentWorldId) {
          r.state = 'idle';
          r.stateTimer = 1;
          r.targetItem = null;
        } else {
          const dx = r.targetItem.x - r.x;
          const dy = r.targetItem.y - r.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 10) {
            const item = r.targetItem;
            droppedItems.splice(idx, 1);
            applyItemToResident(r, item, '');
          } else {
            moveResidentToward(r, r.targetItem.x, r.targetItem.y, 34 * r.personality.speedFactor, dt);
          }
        }
        return;
      }

      if (r.state === 'visit') {
        const partner = residents.find(other => other.id === r.visitTargetId);
        r.stateTimer -= dt;
        if (!partner || partner.insideBuildingUid || !isResidentInWorld(partner) || r.stateTimer <= 0) {
          r.state = 'idle'; r.stateTimer = 1.5; r.visitTargetId = null;
        } else {
          const dist = Math.hypot(partner.x - r.x, partner.y - r.y);
          if (dist < 42) {
            r.visitTargetId = null;
            r.state = 'idle'; r.stateTimer = 3;
            if (partner.speechTimer <= 0 && !partner.companionId && !partner.pendingCompanionId) triggerSocialInteraction(r, partner, false);
          } else {
            const beforeX = r.x, beforeY = r.y;
            moveResidentToward(r, partner.x, partner.y + 6, 27 * r.personality.speedFactor, dt);
            if (pointInBuildingFootprint(r.x, r.y) && !pointOnBridge(r.x, r.y)) { r.x = beforeX; r.y = beforeY; }
            r.actionText = `正在去找${getDisplayName(partner)}`;
          }
        }
        return;
      }

      r.stateTimer -= dt;
      if (r.stateTimer <= 0) {
        decideNextAction(r);
      }

      if (r.state === 'walk') {
        const dx = r.targetX - r.x;
        const dy = r.targetY - r.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 4) {
          r.state = 'idle';
          r.stateTimer = 2 + Math.random() * 3;
          r.actionText = '正在欣賞小島風景';
        } else {
          const spd = 24 * r.personality.speedFactor;
          const beforeX = r.x, beforeY = r.y;
          moveResidentToward(r, r.targetX, r.targetY, spd, dt);
          if (pointInBuildingFootprint(r.x, r.y) && !pointOnBridge(r.x, r.y)) { r.x = beforeX; r.y = beforeY; }
          if (r.x !== beforeX || r.y !== beforeY) {
          } else {
            r.state = 'idle';
            r.stateTimer = 1.2;
            r.actionText = '在建築旁邊停下欣賞';
          }
        }
      }
    });

    const visible = visibleResidents().filter(r => r.id !== petModeResidentId && !r.companionId && !r.pendingCompanionId);
    if (visible.length >= 2 && Math.random() < dt * 0.5) {
      const a = visible[Math.floor(Math.random() * visible.length)];
      const b = visible[Math.floor(Math.random() * visible.length)];
      if (a.id !== b.id && a.speechTimer <= 0 && b.speechTimer <= 0) {
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < 68) {
          triggerSocialInteraction(a, b, false);
        }
      }
    }

    if (followedResidentId) {
      const target = residents.find(r => r.id === followedResidentId);
      if (target && target.insideBuildingUid && window.__followInteriorUid !== target.insideBuildingUid) {
        const building = buildings.find(b => b.uid === target.insideBuildingUid);
        if (building && canResidentEnterBuilding(building)) {
          window.__followInteriorUid = building.uid;
          openBuildingDetails(building, true);
        }
      }
      if (target && !target.insideBuildingUid && window.__followInteriorUid) {
        window.__followInteriorUid = null;
        document.getElementById('buildingInteriorModal').classList.remove('open');
        if (fullscreenInteriorOpen) closeFullscreenInterior(); else interiorViewOpen = false;
      }
      if (target && isResidentInWorld(target)) {
        camera.x += (target.x - camera.x) * Math.min(1, dt * 5);
        camera.y += (target.y - camera.y) * Math.min(1, dt * 5);
      }
    }
    if (displayResidentId()) updateFollowCard();
  }

  function moveResidentToward(r, targetX, targetY, speed, dt) {
    if (!r.bridgeWaypoints) r.bridgeWaypoints = [];
    const finalDist = Math.hypot(targetX - r.x, targetY - r.y);
    if (!r.bridgeWaypoints.length && bridges.length && finalDist > 30) {
      let directClear = true;
      for (let i = 1; i < 10; i++) {
        const t = i / 10;
        if (!pointInIsland(r.x + (targetX - r.x) * t, r.y + (targetY - r.y) * t, 0.97)) { directClear = false; break; }
      }
      if (!directClear) {
        let best = null;
        bridges.forEach(b => {
          [[b.x1,b.y1,b.x2,b.y2],[b.x2,b.y2,b.x1,b.y1]].forEach(([ax,ay,bx,by]) => {
            const cost = Math.hypot(ax-r.x,ay-r.y) + Math.hypot(targetX-bx,targetY-by);
            if (!best || cost < best.cost) best = { cost, points: [{x:ax,y:ay},{x:bx,y:by}] };
          });
        });
        if (best) r.bridgeWaypoints = best.points;
      }
    }
    let destX = targetX, destY = targetY;
    if (r.bridgeWaypoints.length) {
      const wp = r.bridgeWaypoints[0];
      if (Math.hypot(wp.x - r.x, wp.y - r.y) < 7) r.bridgeWaypoints.shift();
      if (r.bridgeWaypoints.length) { destX = r.bridgeWaypoints[0].x; destY = r.bridgeWaypoints[0].y; }
    }
    const dx = destX - r.x, dy = destY - r.y, dist = Math.hypot(dx, dy);
    if (dist < 0.5) return finalDist;
    const step = Math.min(dist, speed * dt);
    const nextX = r.x + dx / dist * step, nextY = r.y + dy / dist * step;
    if (pointInIsland(nextX, nextY, 0.97) || pointOnBridge(nextX, nextY)) { r.x = nextX; r.y = nextY; }
    return Math.hypot(targetX - r.x, targetY - r.y);
  }
  // 是否會自言自語跟性格：社交與表情越強越常自言自語，兩者都低就不自言自語
  function talksToSelf(r) {
    const traits = r.traits || (r.personality && r.personality.traits) || {};
    const social = traits.social ?? 4, express = traits.express ?? 5;
    if (social <= 2 && express <= 3) return false;
    return Math.random() < Math.max(0.05, Math.min(0.85, 0.1 + (social - 1) * 0.06 + (express - 1) * 0.04));
  }
  function decideNextAction(r) {
    // 主動去找人：社交性格越強越常發生；優先找關係好、口味相近的人
    const traits = r.traits || (r.personality && r.personality.traits) || {};
    const social = traits.social || 4;
    if (Math.random() < 0.08 + social * 0.028) {
      const candidates = visibleResidents().filter(other => other.id !== r.id && !other.insideBuildingUid && !other.companionId && !other.pendingCompanionId && other.id !== petModeResidentId);
      if (candidates.length) {
        const scored = candidates.map(other => {
          const score = r.relationships?.[other.id] || 0;
          const sharedFood = residentFavoriteFoods(r).some(id => residentFavoriteFoods(other).includes(id)) ? 18 : 0;
          const dist = Math.hypot(other.x - r.x, other.y - r.y);
          return { other, weight: 10 + score + sharedFood + Math.max(0, 60 - dist / 8) };
        }).sort((a, b) => b.weight - a.weight);
        const partner = scored[Math.floor(Math.random() * Math.min(3, scored.length))].other;
        r.state = 'visit';
        r.visitTargetId = partner.id;
        r.stateTimer = 26;
        r.actionText = `正在去找${getDisplayName(partner)}`;
        if (Math.random() < 0.5) { r.speechBubble = `去找${partner.isSelf ? '你' : partner.name}聊聊天。`; r.speechTimer = 3; }
        return;
      }
    }
    const roll = Math.random();
    if (roll < 0.65) {
      r.state = 'walk';
      let target = randomIslandPoint(0.82);
      for (let tries = 0; tries < 12 && pointInBuildingFootprint(target.x, target.y); tries++) {
        target = randomIslandPoint(0.82);
      }
      r.targetX = target.x;
      r.targetY = target.y;
      r.stateTimer = 4 + Math.random() * 4;
      r.actionText = '正在小島上悠閒散步';
    } else {
      r.state = 'idle';
      r.stateTimer = 2.5 + Math.random() * 3;
      const thoughts = [
        '今天的海風真舒服。',
        '不知道待會會發生什麼趣事？',
        '小島的陽光讓人心情愉快。',
        '想在樹蔭下休息一會兒。'
      ];
      if (talksToSelf(r)) {
        r.speechBubble = thoughts[Math.floor(Math.random() * thoughts.length)];
        r.speechTimer = 3.5;
      }
      r.actionText = '正在原地放鬆休息';
    }
  }

  function startCompanionWalk(a, b, durationSeconds) {
    a.pendingCompanionId = null; b.pendingCompanionId = null;
    if (a.insideBuildingUid || b.insideBuildingUid) return;
    const until = performance.now() + durationSeconds * 1000;
    a.companionId = b.id; b.companionId = a.id;
    a.companionUntil = until; b.companionUntil = until;
    a.state = 'companion'; b.state = 'companion';
    a.stateTimer = durationSeconds; b.stateTimer = durationSeconds;
    const leader = a.id < b.id ? a : b;
    leader.companionTarget = randomIslandPoint(0.78);
    a.actionText = `正在與${getDisplayName(b)}一起散步`;
    b.actionText = `正在與${getDisplayName(a)}一起散步`;
  }
  const groupChats = new Map();
  function startGroupChat(members) {
    const id = 'group_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const cx = members.reduce((sum, r) => sum + r.x, 0) / members.length;
    const cy = members.reduce((sum, r) => sum + r.y, 0) / members.length;
    const chat = { id, memberIds: members.map(r => r.id), phase: 'chat', until: performance.now() + 14000 + Math.random() * 8000, nextLineAt: 0, speaker: 0, suggestAt: performance.now() + 6000 + Math.random() * 4000, suggested: false, target: null };
    groupChats.set(id, chat);
    members.forEach((r, i) => {
      r.groupChatId = id; r.state = 'groupchat'; r.visitTargetId = null;
      const angle = (i / members.length) * Math.PI * 2 - Math.PI / 2;
      r.groupSpot = { x: cx + Math.cos(angle) * 34, y: cy + Math.sin(angle) * 20 };
      r.actionText = `正在與${members.filter(m => m.id !== r.id).map(m => m.name).join('、')}圍圈聊天`;
      adjustRelationship(r, members[(i + 1) % members.length], 0.8);
    });
    members[0].speechBubble = '大家一起聊聊吧！'; members[0].speechTimer = 3.4;
  }
  function endGroupChat(chat) {
    chat.memberIds.forEach(id => {
      const r = residents.find(v => v.id === id);
      if (r && r.groupChatId === chat.id) { r.groupChatId = null; r.groupSpot = null; r.state = 'idle'; r.stateTimer = 2 + Math.random() * 3; }
    });
    groupChats.delete(chat.id);
  }
  function updateGroupChats(dt) {
    const now = performance.now();
    [...groupChats.values()].forEach(chat => {
      const members = chat.memberIds.map(id => residents.find(r => r.id === id)).filter(r => r && !r.insideBuildingUid && isResidentInWorld(r));
      if (members.length < 2 || now > chat.until || members.some(r => r.id === petModeResidentId)) { endGroupChat(chat); return; }
      // 性格外向／善於表達者可能提議換地方，避免塞在路中間
      if (chat.phase === 'chat' && !chat.suggested && now > chat.suggestAt) {
        chat.suggested = true;
        const proposer = members.find(r => r.traits && (r.traits.social >= 62 || r.traits.express >= 70));
        if (proposer && Math.random() < 0.75) {
          const cafe = buildings.find(b => (b.worldId || 'all') === currentWorldId && canResidentEnterBuilding(b));
          const open = randomIslandPoint(0.62);
          chat.target = cafe && Math.random() < 0.55 ? { x: cafe.x, y: cafe.y + cafe.h / 2 + 26, label: `「${cafe.name}」門前` } : { x: open.x, y: open.y, label: '空曠一點的地方' };
          proposer.speechBubble = `這裡有點擠，我們去${chat.target.label}繼續聊吧？`;
          proposer.speechTimer = 3.6;
          chat.phase = 'move';
          chat.until = now + 26000;
          members.forEach((r, i) => {
            const angle = (i / members.length) * Math.PI * 2 - Math.PI / 2;
            r.groupSpot = { x: chat.target.x + Math.cos(angle) * 34, y: chat.target.y + Math.sin(angle) * 20 };
            if (r.id !== proposer.id) { r.speechBubble = '好啊，走吧！'; r.speechTimer = 2.6; }
          });
          return;
        }
      }
      let arrived = true;
      members.forEach(r => {
        if (!r.groupSpot) return;
        const dist = Math.hypot(r.groupSpot.x - r.x, r.groupSpot.y - r.y);
        if (dist > 8) { arrived = false; moveResidentToward(r, r.groupSpot.x, r.groupSpot.y, 30 * r.personality.speedFactor, dt); }
      });
      if (chat.phase === 'move' && arrived) { chat.phase = 'chat'; chat.until = now + 12000; }
      if (chat.phase === 'chat' && now >= chat.nextLineAt) {
        chat.nextLineAt = now + 2600 + Math.random() * 1600;
        const speaker = members[chat.speaker % members.length];
        chat.speaker++;
        const lines = ['最近島上真熱鬧。', '我昨天看到很漂亮的夕陽。', '你們有沒有想吃的新食物？', '一起聊天最開心了。', '改天一起去海邊吧。', '我覺得今天會有好事發生。'];
        speaker.speechBubble = lines[Math.floor(Math.random() * lines.length)];
        speaker.speechTimer = 3.2;
        speaker.mood = Math.min(100, speaker.mood + 2);
      }
    });
  }
  function triggerSocialInteraction(a, b, isManualMatch) {
    const nameA = getDisplayName(a);
    const nameB = getDisplayName(b);
    const pronA = getPronounWord(a.pronoun);
    const score = adjustRelationship(a, b, isManualMatch ? 3.5 : 1.8);
    const stage = getRelationshipStagePair(a, b, score);
    const stageA = getRelationshipStageFor(a, b, score);
    const stageB = getRelationshipStageFor(b, a, score);

    const sayA = isManualMatch ? `和你在一起真開心！（${stage}）` : `${b.isSelf ? '你' : b.name}，今天天氣真好！`;
    const sayB = isManualMatch ? '我也好喜歡和你一起相處！' : '是啊，我們一起去海邊走走吧！';

    a.speechBubble = sayA;
    a.speechTimer = 4.2;
    b.speechBubble = sayB;
    b.speechTimer = 4.2;
    if (isManualMatch) {
      setTimeout(() => { a.speechBubble = '那我們一起走走吧！'; a.speechTimer = 3.6; }, 1800);
      setTimeout(() => { b.speechBubble = '好啊，跟我來！'; b.speechTimer = 3.6; }, 3200);
    }
    a.mood = Math.min(100, a.mood + 8);
    b.mood = Math.min(100, b.mood + 8);
    coins += 8;
    updateCoinBadges();
    if (!isManualMatch && !a.insideBuildingUid && !b.insideBuildingUid && !a.groupChatId && !b.groupChatId && Math.random() < 0.45) {
      const third = visibleResidents().find(r => r.id !== a.id && r.id !== b.id && !r.insideBuildingUid && !r.companionId && !r.pendingCompanionId && !r.groupChatId && r.id !== petModeResidentId && Math.hypot(r.x - a.x, r.y - a.y) < 130);
      if (third) { startGroupChat([a, b, third]); return; }
    }
    if ((score >= 25 || isManualMatch) && !a.insideBuildingUid && !b.insideBuildingUid) {
      const pace = relationshipPace(a, b);
      const duration = isManualMatch ? 28 + Math.random() * 48 : (stage === '戀人' ? 55 : 38) * pace * (0.75 + Math.random() * 0.6);
      if (isManualMatch) {
        a.pendingCompanionId = b.id; b.pendingCompanionId = a.id;
        a.state = 'idle'; b.state = 'idle'; a.stateTimer = 999; b.stateTimer = 999;
        setTimeout(() => startCompanionWalk(a, b, duration), 1750);
      } else {
        startCompanionWalk(a, b, duration);
      }
    }
    a.actionText = `正在與${nameB}互動（${stageA}）`;
    b.actionText = `正在與${nameA}互動（${stageB}）`;

    if (isManualMatch) {
      addLog(`💘 你將<strong>${nameA}</strong>拖到了<strong>${nameB}</strong>身邊，兩人互動後關係度提升至 ${score}（<strong>${stage}</strong>）！`);
    } else {
      addLog(`💬 <strong>${nameA}</strong>與<strong>${nameB}</strong>交流感情，${['they','divine'].includes(a.pronoun) ? pronA : pronA + '們'}目前的關係是「<strong>${stage}</strong>」。`);
    }
  }

  function hitTestResident(wx, wy, excludeId = null) {
    const visible = visibleResidents();
    for (let i = visible.length - 1; i >= 0; i--) {
      const r = visible[i];
      if (r.id === excludeId) continue;
      if (Math.abs(wx - r.x) < 22 && wy >= r.y - 46 - (r.flyAltitude || 0) && wy <= r.y + 12) {
        return r;
      }
    }
    return null;
  }

  function spawnHearts(resident, count = 3) {
    for (let i = 0; i < count; i++) {
      heartParticles.push({
        x: resident.x + (Math.random() - 0.5) * 24,
        y: resident.y - 42 - Math.random() * 12,
        vx: (Math.random() - 0.5) * 14,
        vy: -18 - Math.random() * 14,
        size: 3 + Math.random() * 3,
        life: 1
      });
    }
  }

  function rewardPetting(resident, amount = 2) {
    resident.mood = Math.min(100, resident.mood + amount);
    resident.actionText = '被摸頭摸到好舒服';
    const lines = ['嘿嘿，好舒服～', '再摸兩下吧。', '頭頂暖暖的。', '不要停下來。'];
    resident.speechBubble = lines[Math.floor(Math.random() * lines.length)];
    resident.speechTimer = 2.4;
    spawnHearts(resident, 3);
    updateFollowCard();
  }

  islandCanvas.addEventListener('pointerdown', (e) => {
    if (uiHidden && !petModeResidentId) {
      camera.isDragging = true; camera.dragStartX = e.clientX; camera.dragStartY = e.clientY;
      camera.camStartX = camera.x; camera.camStartY = camera.y;
      return;
    }
    if (placingGiftId || placingBuilding || placingBuildingGroup) return;
    const worldPt = screenToWorld(e.clientX, e.clientY);
    if (terrainMode) {
      terrainPointers.set(e.pointerId ?? 'mouse', { x: e.clientX, y: e.clientY });
      if (terrainPointers.size >= 2) {
        finishTerrainStroke();
        terrainPanning = true;
        const pts = [...terrainPointers.values()];
        terrainPinchMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        return;
      }
      if (e.button === 2 || e.button === 1 || terrainSpaceDown || (e.shiftKey && terrainTool !== 'select')) {
        terrainPanning = true;
        camera.dragStartX = e.clientX;
        camera.dragStartY = e.clientY;
        camera.camStartX = camera.x;
        camera.camStartY = camera.y;
        return;
      }
      terrainPointerWorld = worldPt;
      if (terrainTool === 'select') {
        const component = landComponentAt(worldPt.x, worldPt.y);
        if (component) {
          if (e.shiftKey) {
            const allSelected = component.every(uid => selectedLandUids.includes(uid));
            selectedLandUids = allSelected ? selectedLandUids.filter(uid => !component.includes(uid)) : [...new Set([...selectedLandUids, ...component])];
          } else {
            if (!component.every(uid => selectedLandUids.includes(uid))) selectedLandUids = component;
            landDrag = { start: worldPt, dx: 0, dy: 0, valid: true, snapshot: captureLandMoveSnapshot() };
          }
        } else {
          landBoxSelect = { start: worldPt, current: worldPt, shift: e.shiftKey };
        }
        updateTerrainPanel();
        return;
      }
      if (terrainTool === 'bridge') {
        if (!bridgeStartPoint) {
          const existing = bridges.findIndex(b => distanceToSegment(worldPt.x, worldPt.y, b.x1, b.y1, b.x2, b.y2) <= 16);
          if (existing >= 0) { bridges.splice(existing, 1); addLog('🌉 已拆除一座橋樑。'); saveIslandState(); updateTerrainPanel(); return; }
          if (!pointInIsland(worldPt.x, worldPt.y, 0.97) || pointOnBridge(worldPt.x, worldPt.y)) { gameAlert('橋樑起點要選在土地上。'); return; }
          bridgeStartPoint = { x: worldPt.x, y: worldPt.y };
        } else {
          if (!pointInIsland(worldPt.x, worldPt.y, 0.97) || pointOnBridge(worldPt.x, worldPt.y)) { gameAlert('橋樑終點要選在另一塊土地上。'); return; }
          if (Math.hypot(worldPt.x - bridgeStartPoint.x, worldPt.y - bridgeStartPoint.y) < 35) { gameAlert('橋樑太短，請選遠一點的終點。'); return; }
          const newBridge = { uid: 'bridge_' + Date.now(), x1: bridgeStartPoint.x, y1: bridgeStartPoint.y, x2: worldPt.x, y2: worldPt.y };
          bridges.push(newBridge);
          terrainUndoStack.push({ type: 'bridge', uid: newBridge.uid });
          bridgeStartPoint = null;
          addLog('🌉 你建造了一座橋樑，居民可以經橋前往另一座島。');
          saveIslandState();
        }
        updateTerrainPanel();
        return;
      }
      terrainPainting = true;
      terrainStrokeId = 'stroke_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      terrainStrokeChanged = false;
      terrainLastPoint = worldPt;
      paintTerrainAt(worldPt.x, worldPt.y);
      return;
    }
    if (buildingEditMode && buildingBoxSelectMode) {
      buildingBoxSelect = { start: worldPt, current: worldPt, shift: e.shiftKey };
      return;
    }
    const hit = hitTestResident(worldPt.x, worldPt.y);

    camera.isDragging = true;
    camera.dragStartX = e.clientX;
    camera.dragStartY = e.clientY;
    camera.camStartX = camera.x;
    camera.camStartY = camera.y;

    if (buildingEditMode) return;

    if (hit && hit.id === petModeResidentId) {
      camera.isDragging = false;
      stopResidentForInteraction(hit);
      residentTouchDrag = {
        residentId: hit.id,
        startX: e.clientX,
        startY: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        rubDistance: 0,
        totalDistance: 0,
        startedAt: performance.now()
      };
      return;
    }

    if (hit) {
      longPressStartPos = { x: e.clientX, y: e.clientY };
      longPressTimer = setTimeout(() => {
        if (selectedResidentId && selectedResidentId !== hit.id) releaseSelectedResident();
        selectedResidentId = hit.id;
        petModeResidentId = null;
        followedResidentId = null;
        draggedResidentId = hit.id;
        camera.isDragging = false;
        hit.actionText = '正被你拖曳移動中';
        updateFollowCard();
        document.getElementById('followCard').classList.add('visible');
        addLog(`✋ 你長按並抓起了<strong>${getDisplayName(hit)}</strong>，快拖到其他居民身邊！`);
      }, 350);
    }
  });

  islandCanvas.addEventListener('pointermove', (e) => {
    if (terrainMode) {
      if (terrainPointers.has(e.pointerId ?? 'mouse')) terrainPointers.set(e.pointerId ?? 'mouse', { x: e.clientX, y: e.clientY });
      if (terrainPanning && terrainPointers.size >= 2 && terrainPinchMid) {
        const pts = [...terrainPointers.values()];
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        camera.x -= (mid.x - terrainPinchMid.x) / camera.zoom;
        camera.y -= (mid.y - terrainPinchMid.y) / camera.zoom;
        terrainPinchMid = mid;
        terrainPointerWorld = screenToWorld(e.clientX, e.clientY);
        return;
      }
      if (terrainPanning) {
        camera.x = camera.camStartX - (e.clientX - camera.dragStartX) / camera.zoom;
        camera.y = camera.camStartY - (e.clientY - camera.dragStartY) / camera.zoom;
        terrainPointerWorld = screenToWorld(e.clientX, e.clientY);
        return;
      }
      terrainPointerWorld = screenToWorld(e.clientX, e.clientY);
      if (terrainTool === 'select') {
        if (landDrag) {
          landDrag.dx = terrainPointerWorld.x - landDrag.start.x;
          landDrag.dy = terrainPointerWorld.y - landDrag.start.y;
          applyLandMoveSnapshot(landDrag.snapshot, landDrag.dx, landDrag.dy);
          landDrag.valid = landMoveValid(landDrag.snapshot);
        } else if (landBoxSelect) landBoxSelect.current = terrainPointerWorld;
        return;
      }
      if (terrainPainting && terrainLastPoint) {
        const distance = Math.hypot(terrainPointerWorld.x - terrainLastPoint.x, terrainPointerWorld.y - terrainLastPoint.y);
        const spacing = terrainBrush * 0.3;
        if (distance >= spacing) {
          const steps = Math.floor(distance / spacing);
          for (let step = 1; step <= steps; step++) {
            const t = step / steps;
            paintTerrainAt(
              terrainLastPoint.x + (terrainPointerWorld.x - terrainLastPoint.x) * t,
              terrainLastPoint.y + (terrainPointerWorld.y - terrainLastPoint.y) * t
            );
          }
          terrainLastPoint = terrainPointerWorld;
        }
      }
      return;
    }
    if (placingGiftId || placingBuilding || placingBuildingGroup) placementPointerWorld = screenToWorld(e.clientX, e.clientY);
    if (buildingBoxSelect) { buildingBoxSelect.current = screenToWorld(e.clientX, e.clientY); return; }

    if (residentTouchDrag) {
      const resident = residents.find(r => r.id === residentTouchDrag.residentId);
      if (!resident) {
        residentTouchDrag = null;
        return;
      }
      const dx = e.clientX - residentTouchDrag.startX;
      const dy = e.clientY - residentTouchDrag.startY;
      const moveDistance = Math.hypot(e.clientX - residentTouchDrag.lastX, e.clientY - residentTouchDrag.lastY);
      residentTouchDrag.rubDistance += moveDistance;
      residentTouchDrag.totalDistance += moveDistance;
      residentTouchDrag.lastX = e.clientX;
      residentTouchDrag.lastY = e.clientY;
      resident.stretchX = Math.max(-44, Math.min(44, dx / 2.1));
      resident.stretchY = Math.max(-44, Math.min(44, dy / 2.1));
      resident.stretchVX = 0;
      resident.stretchVY = 0;
      if (residentTouchDrag.rubDistance >= 115) {
        residentTouchDrag.rubDistance = 0;
        rewardPetting(resident, 2);
      }
      return;
    }

    if (longPressTimer && longPressStartPos) {
      if (Math.hypot(e.clientX - longPressStartPos.x, e.clientY - longPressStartPos.y) > 8) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    }

    if (draggedResidentId) {
      const r = residents.find(x => x.id === draggedResidentId);
      if (r) {
        const worldPt = screenToWorld(e.clientX, e.clientY);
        const clamped = clampToIsland(worldPt.x, worldPt.y, 0.9);
        r.x = clamped.x;
        r.y = clamped.y;
      }
      return;
    }

    if (petModeResidentId) return;
    if (!camera.isDragging) return;
    const dx = e.clientX - camera.dragStartX;
    const dy = e.clientY - camera.dragStartY;
    if (Math.hypot(dx, dy) > 5) {
      if (followedResidentId && !uiHidden) {
        followedResidentId = null;
        petModeResidentId = null;
        if (selectedResidentId) updateFollowCard();
      }
      camera.x = camera.camStartX - dx / camera.zoom;
      camera.y = camera.camStartY - dy / camera.zoom;
    }
  });

  function finishResidentTouchDrag() {
    if (!residentTouchDrag) return false;
    const resident = residents.find(r => r.id === residentTouchDrag.residentId);
    const totalDistance = residentTouchDrag.totalDistance;
    residentTouchDrag = null;
    if (resident) {
      // 鬆手回彈：畀一個反方向初速度，再由彈簧物理慢慢震返原形
      resident.stretchVX = -resident.stretchX * 3.2;
      resident.stretchVY = -resident.stretchY * 3.2;
      if (totalDistance < 8) {
        rewardPetting(resident, 1);
      } else if (Math.abs(resident.stretchX) > 24 || Math.abs(resident.stretchY) > 24) {
        resident.speechBubble = '哇，彈回來了！';
        resident.speechTimer = 2.2;
        spawnHearts(resident, 2);
      }
      stopResidentForInteraction(resident);
      updateFollowCard();
      saveIslandState();
    }
    return true;
  }

  islandCanvas.addEventListener('pointerup', (e) => {
    if (terrainMode) {
      terrainPointers.delete(e.pointerId ?? 'mouse');
      if (terrainPointers.size < 2) terrainPinchMid = null;
      if (terrainPanning && terrainPointers.size === 0) terrainPanning = false;
      terrainPointerWorld = screenToWorld(e.clientX, e.clientY);
      if (terrainTool === 'select') {
        if (landDrag) {
          const drag = landDrag; landDrag = null;
          if (Math.hypot(drag.dx, drag.dy) > 3) {
            if (!drag.valid) { applyLandMoveSnapshot(drag.snapshot, 0, 0); gameAlert('不能把土地放在這裏：土地與其他土地重疊可以融合，但不能壓住未移動建築；未消失的連接橋樑亦不能穿過建築。'); }
            else {
              const removeUids=new Set(mergedBridgeUids(drag.snapshot));
              const removedBridges=bridges.filter(b=>removeUids.has(b.uid)).map(b=>({...b}));
              for(let i=bridges.length-1;i>=0;i--)if(removeUids.has(bridges[i].uid))bridges.splice(i,1);
              terrainUndoStack.push({ type: 'landMove', snapshot: drag.snapshot, removedBridges });
              saveIslandState();
            }
          }
        } else if (landBoxSelect) {
          const box = landBoxSelect; landBoxSelect = null;
          const x1=Math.min(box.start.x,box.current.x),x2=Math.max(box.start.x,box.current.x),y1=Math.min(box.start.y,box.current.y),y2=Math.max(box.start.y,box.current.y);
          const found = activeLandEdits().filter(edit => edit.x+edit.r>=x1&&edit.x-edit.r<=x2&&edit.y+edit.r>=y1&&edit.y-edit.r<=y2).map(edit=>edit.uid);
          // 框到一部分時，自動擴展至整塊相連土地
          const expanded = new Set(box.shift ? selectedLandUids : []);
          found.forEach(uid => { const edit=landEdits.find(v=>v.uid===uid); if(edit) (landComponentAt(edit.x,edit.y)||[uid]).forEach(v=>expanded.add(v)); });
          selectedLandUids = [...expanded];
        }
        updateTerrainPanel();
        return;
      }
      finishTerrainStroke();
      return;
    }
    if (placingBuildingGroup) {
      placementPointerWorld = screenToWorld(e.clientX, e.clientY);
      if (!buildingGroupValid()) { gameAlert('不能批量搬到這裏：所有建築都必須位於陸地上，而且不能與未選取建築重疊。'); return; }
      const off = buildingGroupOffset();
      selectedBuildings().forEach(b => { b.x += off.dx; b.y += off.dy; });
      cancelPlacement();
      saveIslandState();
      updateBuildingEditPanel();
      return;
    }
    if (buildingBoxSelect) {
      const box = buildingBoxSelect; buildingBoxSelect = null;
      const x1=Math.min(box.start.x,box.current.x),x2=Math.max(box.start.x,box.current.x),y1=Math.min(box.start.y,box.current.y),y2=Math.max(box.start.y,box.current.y);
      const found = buildings.filter(b => (b.worldId||'all')===currentWorldId && b.x>=x1&&b.x<=x2&&b.y>=y1&&b.y<=y2).map(b=>b.uid);
      selectedBuildingUids = box.shift ? [...new Set([...selectedBuildingUids,...found])] : found;
      updateBuildingEditPanel();
      return;
    }
    if (placingBuilding) {
      const worldPt = screenToWorld(e.clientX, e.clientY);
      placeBuildingAt(worldPt.x, worldPt.y);
      return;
    }
    if (placingGiftId) {
      const gift = giftById(placingGiftId);
      const worldPt = screenToWorld(e.clientX, e.clientY);
      cancelPlacement();
      if (gift) spawnGiftAt(gift, worldPt.x, worldPt.y);
      return;
    }
    if (finishResidentTouchDrag()) return;
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }

    if (draggedResidentId) {
      const dragged = residents.find(x => x.id === draggedResidentId);
      draggedResidentId = null;
      camera.isDragging = false;
      if (dragged) {
        const dropBuilding = hitTestBuilding(dragged.x, dragged.y - 18);
        if (dropBuilding && canResidentEnterBuilding(dropBuilding)) {
          dragged.insideBuildingUid = dropBuilding.uid;
          dragged.insideTimer = 30;
          dragged.actionText = `正在「${dropBuilding.name}」室內休息`;
          dragged.speechBubble = '我進來了！';
          dragged.speechTimer = 2.5;
          releaseSelectedResident();
          followedResidentId = null;
          document.getElementById('followCard').classList.remove('visible');
          addLog(`🏠 你把<strong>${getDisplayName(dragged)}</strong>拖進了「<strong>${escapeHtml(dropBuilding.name)}</strong>」。`);
          saveIslandState();
          return;
        }
        const partner = visibleResidents().find(other => other.id !== dragged.id && !other.insideBuildingUid && Math.hypot(other.x - dragged.x, other.y - dragged.y) < 38);
        if (partner) {
          triggerSocialInteraction(dragged, partner, true);
          releaseSelectedResident();
          document.getElementById('followCard').classList.remove('visible');
        } else {
          selectResident(dragged.id, false);
          dragged.actionText = '剛被放到新的位置，靜靜等待你';
        }
      }
      return;
    }

    const moved = Math.hypot(e.clientX - camera.dragStartX, e.clientY - camera.dragStartY);
    camera.isDragging = false;

    if (moved < 6) {
      const worldPt = screenToWorld(e.clientX, e.clientY);
      if (buildingEditMode) {
        const building = hitTestBuilding(worldPt.x, worldPt.y);
        if (building) toggleBuildingSelection(building);
        else {
          selectedBuildingUids = [];
          updateBuildingEditPanel();
        }
        return;
      }
      const clicked = hitTestResident(worldPt.x, worldPt.y);
      const clickedBuilding = !clicked ? hitTestBuilding(worldPt.x, worldPt.y) : null;
      if (clickedBuilding) {
        // 單擊建築／裝飾不彈出視窗；雙擊建築才進入，裝飾雙擊亦不做任何事
        releaseSelectedResident();
        followedResidentId = null;
        document.getElementById('followCard').classList.remove('visible');
      } else if (clicked && !clicked.insideBuildingUid) {
        // 單擊居民：跟隨並顯示資料，居民繼續自由活動；只有摸頭模式才會停下
        if (petModeResidentId !== clicked.id) followResident(clicked.id);
      } else if (petModeResidentId) {
        const now = Date.now();
        if (now - (window.__petEmptyClickAt || 0) < 450) {
          window.__petEmptyClickAt = 0;
          releaseSelectedResident();
          followedResidentId = null;
          document.getElementById('followCard').classList.remove('visible');
        } else window.__petEmptyClickAt = now;
      } else {
        releaseSelectedResident();
        followedResidentId = null;
        document.getElementById('followCard').classList.remove('visible');
      }
    }
  });

  islandCanvas.addEventListener('dblclick', (e) => {
    if (buildingEditMode || terrainMode) return;
    const worldPt = screenToWorld(e.clientX, e.clientY);
    const building = hitTestBuilding(worldPt.x, worldPt.y);
    if (building && !isDecorBuilding(building)) {
      clearTimeout(window.__buildingClickTimer);
      openBuildingDetails(building, true);
    }
  });
  islandCanvas.addEventListener('contextmenu', (e) => { if (terrainMode) e.preventDefault(); });
  document.addEventListener('keydown', (e) => { if (e.code === 'Space') terrainSpaceDown = true; });
  document.addEventListener('keyup', (e) => { if (e.code === 'Space') terrainSpaceDown = false; });
  islandCanvas.addEventListener('pointercancel', (e) => {
    terrainPointers.delete(e.pointerId ?? 'mouse');
    terrainPanning = false;
    finishTerrainStroke();
    finishResidentTouchDrag();
    camera.isDragging = false;
  });

  islandCanvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    camera.zoom = Math.max(1.2, Math.min(5.6, camera.zoom + (e.deltaY < 0 ? 0.25 : -0.25)));
  }, { passive: false });

  document.getElementById('btnResetCam').addEventListener('click', () => {
    releaseSelectedResident();
    followedResidentId = null;
    document.getElementById('followCard').classList.remove('visible');
    camera.x = 0;
    camera.y = 0;
    camera.zoom = 2.0;
  });

  document.getElementById('btnToggleLog').addEventListener('click', openLogDiary);
  document.getElementById('logTicker').addEventListener('click', openLogDiary);
  document.getElementById('btnCloseLogDiary').addEventListener('click', () => {
    document.getElementById('logDiaryModal').classList.remove('open');
  });
  document.getElementById('logSearchInput').addEventListener('input', () => { logPage = 0; renderLogs(); });
  document.getElementById('logFilterSelect').addEventListener('change', () => { logPage = 0; renderLogs(); });
  function flipBookPage(direction) {
    const book = document.getElementById('logDiaryWindow');
    book.classList.remove('page-turn-next', 'page-turn-prev');
    void book.offsetWidth;
    book.classList.add(direction === 'next' ? 'page-turn-next' : 'page-turn-prev');
    setTimeout(() => book.classList.remove('page-turn-next', 'page-turn-prev'), 560);
  }
  document.querySelectorAll('[data-log-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      const select = document.getElementById('logFilterSelect');
      select.value = btn.dataset.logFilter;
      logPage = 0;
      document.querySelectorAll('[data-log-filter]').forEach(item => item.classList.toggle('active', item === btn));
      renderLogs();
    });
  });
  document.getElementById('btnLogPrevPage').addEventListener('click', () => {
    logPage = Math.max(0, logPage - 1);
    flipBookPage('prev');
    renderLogs();
  });
  document.getElementById('btnLogNextPage').addEventListener('click', () => {
    logPage += 1;
    flipBookPage('next');
    renderLogs();
  });

  function renderTimeModeChoices() {
    document.querySelectorAll('.time-mode-choice').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.timeMode === timeMode);
    });
    const hh = String(Math.floor(fixedTimeMinutes / 60)).padStart(2, '0');
    const mm = String(Math.floor(fixedTimeMinutes % 60)).padStart(2, '0');
    document.getElementById('fixedTimeInput').value = `${hh}:${mm}`;
    document.getElementById('fixedTimeSlider').value = fixedTimeMinutes;
    document.getElementById('fixedTimeDisplay').textContent = `${hh}:${mm}`;
    document.getElementById('fixedTimeControls').classList.toggle('visible', timeMode === 'fixed');
    updateClockUI();
  }
  const setFixedTime = minutes => {
    fixedTimeMinutes = Math.max(0, Math.min(1439, Math.round(minutes)));
    timeMode = 'fixed';
    renderTimeModeChoices();
    saveIslandState();
  };
  document.getElementById('fixedTimeInput').addEventListener('input', e => {
    const [hh, mm] = e.target.value.split(':').map(Number);
    if (Number.isFinite(hh) && Number.isFinite(mm)) setFixedTime(hh * 60 + mm);
  });
  document.getElementById('fixedTimeSlider').addEventListener('input', e => setFixedTime(Number(e.target.value)));
  document.getElementById('btnOpenTimeMode').addEventListener('click', () => {
    renderTimeModeChoices();
    document.getElementById('timeModeModal').classList.add('open');
  });
  document.getElementById('btnCloseTimeMode').addEventListener('click', () => {
    document.getElementById('timeModeModal').classList.remove('open');
  });
  document.querySelectorAll('.time-mode-choice').forEach(btn => {
    btn.addEventListener('click', () => {
      timeMode = btn.dataset.timeMode;
      renderTimeModeChoices();
      addLog(`🕰️ 小島時間模式已切換為「${timeModeLabel()}」。`);
      saveIslandState();
    });
  });

  /* 地形編輯：沿海岸填海造地／挖走土地，不再均勻放大整個島嶼 */
  let terrainMode = false;
  let terrainTool = 'add';
  let terrainAddMode = 'grass';
  let terrainRemoveTarget = 'custom';
  let terrainRemoveSurface = 'grass';
  let terrainBrush = 40;
  let terrainPainting = false;
  let terrainStrokeId = null;
  let terrainLastPoint = null;
  let terrainPointerWorld = null;
  let terrainStrokeChanged = false;
  let terrainPanning = false;
  let terrainSpaceDown = false;
  const terrainPointers = new Map();
  let terrainPinchMid = null;

  function updateTerrainPanel() {
    const panel = document.getElementById('terrainPanel');
    panel.classList.toggle('visible', terrainMode);
    if (!terrainMode) return;
    document.getElementById('terrainInfo').textContent = terrainTool === 'select' ? `▭ 批量選土地：點擊一塊自訂土地會選取整塊相連土地，拖動即可移動；Shift+點擊可加選其他土地；在海面拖動可框選。已選 ${selectedLandUids.length} 個地塊，土地上的建築、居民、物品和連接橋樑端點會一併移動。` : terrainTool === 'bridge' ? (bridgeStartPoint ? '🌉 已選橋樑起點，再點擊另一塊土地作為終點。' : '🌉 橋樑：先點擊一塊土地作為起點，再點擊另一塊土地作為終點；點擊現有橋樑可拆除。') : terrainTool === 'add'
      ? (terrainAddMode === 'grass'
        ? '🌱 草地：可在任何海域填出新島，亦可與原有島嶼連成同一片草地。'
        : '🏖️ 沙灘：可在任何海域填出沙灘島，亦可延伸原有海岸。')
      : (terrainRemoveSurface === 'grass' ? '⛏️ 拆草地：只移除你填出的草地，不影響沙灘和原有島嶼。' : '⛏️ 拆沙地：只移除你填出的沙灘，不影響草地和原有島嶼。');
    document.getElementById('btnTerrainAdd').classList.toggle('active', terrainTool === 'add');
    document.getElementById('btnTerrainRemove').classList.toggle('active', terrainTool === 'remove');
    document.getElementById('btnTerrainBridge').classList.toggle('active', terrainTool === 'bridge');
    document.getElementById('btnTerrainSelect').classList.toggle('active', terrainTool === 'select');
    const modeA = document.getElementById('btnTerrainModeA');
    const modeB = document.getElementById('btnTerrainModeB');
    modeA.textContent = terrainTool === 'add' ? '🌱 草地' : '🌱 拆草地';
    modeB.textContent = terrainTool === 'add' ? '🏖️ 沙灘' : '🏖️ 拆沙地';
    modeA.style.display = ['bridge','select'].includes(terrainTool) ? 'none' : '';
    modeB.style.display = ['bridge','select'].includes(terrainTool) ? 'none' : '';
    modeA.classList.toggle('active', terrainTool === 'add' ? terrainAddMode === 'grass' : terrainRemoveSurface === 'grass');
    modeB.classList.toggle('active', terrainTool === 'add' ? terrainAddMode === 'sand' : terrainRemoveSurface === 'sand');
    document.getElementById('terrainInfo').textContent += ' 移動畫面：按住空白鍵／Shift／滑鼠右鍵拖動，或用雙指拖動。';
    document.querySelectorAll('.terrain-size-btn').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.terrainSize) === terrainBrush);
    });
    document.getElementById('btnTerrainUndo').disabled = terrainUndoStack.length === 0;
    document.getElementById('btnTerrainClear').disabled = landEdits.length === 0;
  }

  function enterTerrainMode(tool = 'add') {
    setUiHidden(false);
    document.getElementById('islandExpandModal').classList.remove('open');
    exitBuildingEditMode();
    cancelPlacement();
    releaseSelectedResident();
    followedResidentId = null;
    document.getElementById('followCard').classList.remove('visible');
    terrainMode = true;
    document.body.classList.add('construction-mode');
    terrainUndoStack.length = 0;
    terrainTool = tool;
    updateTerrainPanel();
  }

  function exitTerrainMode() {
    const wasTerrainMode = terrainMode;
    terrainMode = false;
    if (!buildingEditMode) document.body.classList.remove('construction-mode');
    if (wasTerrainMode) flushSaveIslandState();
    terrainPainting = false;
    terrainPanning = false;
    terrainPointers.clear();
    terrainPinchMid = null;
    terrainPointerWorld = null;
    bridgeStartPoint = null;
    selectedLandUids = []; landDrag = null; landBoxSelect = null;
    terrainUndoStack.length = 0; // 完成後不再保留復原記錄
    updateTerrainPanel();
  }

  function terrainBrushValid(x, y) {
    const r = terrainBrush;
    const samples = [[x, y], [x - r * 0.7, y], [x + r * 0.7, y], [x, y - r * 0.7], [x, y + r * 0.7]];
    if (terrainTool === 'add') return true; // 可在任何海域填出獨立島嶼，再以橋樑連接
    if (terrainRemoveTarget === 'custom') {
      return landEdits.some(edit => edit.type === 'add' && !edit.deleted &&
        (terrainRemoveSurface === 'sand' ? edit.mode === 'sand' : edit.mode !== 'sand') &&
        Math.hypot(edit.x - x, edit.y - y) <= edit.r + r * 0.75);
    }
    if (Math.hypot(x, y) < 78) return false;
    if (!samples.some(([sx, sy]) => pointInIsland(sx, sy, 0.99))) return false;
    const protectedBuilding = buildings.some(building => Math.hypot(building.x - x, building.y - y) < r + 48);
    const protectedResident = residents.some(resident => Math.hypot(resident.x - x, resident.y - y) < r + 24);
    const protectedItem = droppedItems.some(item => Math.hypot(item.x - x, item.y - y) < r + 20);
    return !protectedBuilding && !protectedResident && !protectedItem;
  }

  function paintTerrainAt(x, y) {
    if (!terrainBrushValid(x, y)) return false;
    if (terrainTool === 'remove' && terrainRemoveTarget === 'custom') {
      const targets = landEdits.filter(edit => edit.type === 'add' && !edit.deleted &&
        (terrainRemoveSurface === 'sand' ? edit.mode === 'sand' : edit.mode !== 'sand') &&
        Math.hypot(edit.x - x, edit.y - y) <= edit.r + terrainBrush * 0.75);
      if (!targets.length) return false;
      const occupiedBuilding = buildings.find(building => (building.worldId || 'all') === currentWorldId &&
        targets.some(edit => Math.hypot(building.x - edit.x, building.y - edit.y) <= edit.r + 24));
      const occupiedResident = residents.find(resident => !resident.insideBuildingUid &&
        targets.some(edit => Math.hypot(resident.x - edit.x, resident.y - edit.y) <= edit.r + 12));
      if (occupiedBuilding || occupiedResident) {
        if (!window.__terrainOccupiedAlertAt || Date.now() - window.__terrainOccupiedAlertAt > 1200) {
          window.__terrainOccupiedAlertAt = Date.now();
          gameAlert(`不能拆除這塊土地：上面有${occupiedBuilding ? `建築「${occupiedBuilding.name}」` : `居民「${occupiedResident.name}」`}。請先搬走或拆除建築／讓居民離開。`);
        }
        return false;
      }
      targets.forEach(edit => { edit.deleted = true; });
      landEdits.push({
        uid: 'land_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        strokeId: terrainStrokeId,
        type: 'remove',
        mode: 'custom',
        x, y, r: terrainBrush,
        deletedUids: targets.map(edit => edit.uid)
      });
    } else {
      landEdits.push({
        uid: 'land_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        strokeId: terrainStrokeId,
        type: terrainTool,
        mode: terrainAddMode,
        x, y, r: terrainBrush
      });
    }
    terrainStrokeChanged = true;
    updateTerrainPanel();
    return true;
  }

  function finishTerrainStroke() {
    if (!terrainPainting) return;
    terrainPainting = false;
    terrainLastPoint = null;
    if (terrainStrokeChanged) {
      terrainUndoStack.push({ type: 'land', strokeId: terrainStrokeId });
      addLog(terrainTool === 'add'
        ? '🌱 你沿海岸填出一塊新土地，小島形狀已改變。'
        : '⛏️ 你挖走了一段海岸，小島形狀已改變。');
      saveIslandState();
    }
    terrainStrokeChanged = false;
    updateTerrainPanel();
  }

  document.getElementById('btnOpenIslandExpand').addEventListener('click', () => {
    setMenuHidden(true);
    enterTerrainMode('add');
  });
  document.getElementById('btnCloseIslandExpand').addEventListener('click', () => {
    document.getElementById('islandExpandModal').classList.remove('open');
  });
  document.getElementById('btnStartTerrainAdd').addEventListener('click', () => enterTerrainMode('add'));
  document.getElementById('btnStartTerrainRemove').addEventListener('click', () => enterTerrainMode('remove'));
  document.getElementById('btnTerrainAdd').addEventListener('click', () => { terrainTool = 'add'; updateTerrainPanel(); });
  document.getElementById('btnTerrainRemove').addEventListener('click', () => { terrainTool = 'remove'; bridgeStartPoint = null; updateTerrainPanel(); });
  document.getElementById('btnTerrainBridge').addEventListener('click', () => { terrainTool = 'bridge'; bridgeStartPoint = null; updateTerrainPanel(); });
  document.getElementById('btnTerrainSelect').addEventListener('click', () => { terrainTool = 'select'; bridgeStartPoint = null; updateTerrainPanel(); });
  document.getElementById('btnTerrainModeA').addEventListener('click', () => {
    if (terrainTool === 'add') terrainAddMode = 'grass'; else terrainRemoveSurface = 'grass';
    updateTerrainPanel();
  });
  document.getElementById('btnTerrainModeB').addEventListener('click', () => {
    if (terrainTool === 'add') terrainAddMode = 'sand'; else terrainRemoveSurface = 'sand';
    updateTerrainPanel();
  });
  document.querySelectorAll('.terrain-size-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      terrainBrush = Number(btn.dataset.terrainSize) || 40;
      updateTerrainPanel();
    });
  });
  document.getElementById('btnTerrainUndo').addEventListener('click', () => {
    const undoEntry = terrainUndoStack.pop();
    if (!undoEntry) return;
    if (undoEntry.type === 'landMove') {
      (undoEntry.removedBridges||[]).forEach(b=>{if(!bridges.some(v=>v.uid===b.uid))bridges.push({...b});});
      applyLandMoveSnapshot(undoEntry.snapshot, 0, 0);
      updateTerrainPanel(); saveIslandState(); return;
    }
    if (undoEntry.type === 'bridge') {
      const index = bridges.findIndex(bridge => bridge.uid === undoEntry.uid);
      if (index >= 0) bridges.splice(index, 1);
      addLog('🌉 已復原上一座橋樑。');
      updateTerrainPanel();
      saveIslandState();
      return;
    }
    const lastStroke = undoEntry.strokeId;
    const restoreUids = new Set();
    landEdits.forEach(edit => {
      if (edit.strokeId === lastStroke && Array.isArray(edit.deletedUids)) edit.deletedUids.forEach(uid => restoreUids.add(uid));
    });
    for (let i = landEdits.length - 1; i >= 0; i--) {
      if (landEdits[i].strokeId === lastStroke) landEdits.splice(i, 1);
    }
    landEdits.forEach(edit => { if (restoreUids.has(edit.uid)) edit.deleted = false; });
    addLog('↩️ 已復原上一筆地形修改。');
    updateTerrainPanel();
    saveIslandState();
  });
  document.getElementById('btnTerrainClear').addEventListener('click', () => {
    if (!landEdits.length) return;
    const unsafe = buildings.some(b => !pointInBaseIsland(b.x, b.y, 0.97)) ||
      residents.some(r => !pointInBaseIsland(r.x, r.y, 0.95)) ||
      droppedItems.some(item => !pointInBaseIsland(item.x, item.y, 0.97));
    if (unsafe) {
      gameAlert('無法清除自訂地形：有建築、居民或物品位於你填出的土地上。請先移走它們再試。');
      return;
    }
    if (!confirm('清除所有自訂地形，回復原本海岸線？')) return;
    landEdits.length = 0;
    selectedLandUids = [];
    terrainUndoStack.length = 0;
    addLog('🏝️ 已清除自訂地形，回復原本海岸線。');
    updateTerrainPanel();
    saveIslandState();
  });
  document.getElementById('btnExitTerrain').addEventListener('click', exitTerrainMode);

  /* UI 顯示／隱藏 */
  const btnSoundToggle = document.getElementById('btnSoundToggle');
  const soundPanel = document.getElementById('soundPanel');
  const bgmSlider = document.getElementById('bgmVolume');
  const sfxSlider = document.getElementById('sfxVolume');
  bgmSlider.value = soundMuted ? 0 : bgmVolume; sfxSlider.value = soundMuted ? 0 : sfxVolume; syncSoundSliders();
  function syncSoundSliders() {
    [bgmSlider, sfxSlider].forEach(sl => sl.style.setProperty('--fill', sl.value + '%'));
  }
  document.getElementById('btnCloseSound').addEventListener('click', () => { soundPanel.style.display = 'none'; });
  document.addEventListener('pointerdown', e => {
    if (soundPanel.style.display === 'none') return;
    if (soundPanel.contains(e.target) || btnSoundToggle.contains(e.target)) return;
    soundPanel.style.display = 'none';
  });
  btnSoundToggle.addEventListener('pointerdown', e => { e.stopPropagation(); soundPanel.style.display = soundPanel.style.display === 'none' ? 'block' : 'none'; });
  soundPanel.addEventListener('pointerdown', e => e.stopPropagation());

  bgmSlider.addEventListener('input', () => { syncSoundSliders(); if (Number(bgmSlider.value) > 0) { soundMuted = false; localStorage.setItem('ownly_sound_muted', '0'); } bgmVolume = Number(bgmSlider.value); localStorage.setItem('ownly_bgm_volume', bgmVolume); if (window.__bgmAudio) window.__bgmAudio.volume = soundMuted ? 0 : bgmVolume / 100 * 0.5; });
  sfxSlider.addEventListener('input', () => { syncSoundSliders(); if (Number(sfxSlider.value) > 0) { soundMuted = false; localStorage.setItem('ownly_sound_muted', '0'); } sfxVolume = Number(sfxSlider.value); localStorage.setItem('ownly_sfx_volume', sfxVolume); });
  sfxSlider.addEventListener('change', () => playSfx('pop', 0.45));
  document.getElementById('btnMuteAll').addEventListener('click', () => { soundMuted = true; localStorage.setItem('ownly_sound_muted', '1'); bgmSlider.value = 0; sfxSlider.value = 0; syncSoundSliders(); if (window.__bgmAudio) window.__bgmAudio.volume = 0; });
  document.getElementById('btnUnmuteAll').addEventListener('click', () => { soundMuted = false; localStorage.setItem('ownly_sound_muted', '0'); if (!bgmVolume) bgmVolume = 60; if (!sfxVolume) sfxVolume = 70; bgmSlider.value = bgmVolume; sfxSlider.value = sfxVolume; syncSoundSliders(); if (window.__bgmAudio) window.__bgmAudio.volume = bgmVolume / 100 * 0.5; playSfx('toggle-on', 0.45); });
  document.querySelectorAll('#bottomDock button').forEach(btn => btn.addEventListener('click', () => {
    if (followedResidentId) { followedResidentId = null; selectedResidentId = null; document.getElementById('followCard').classList.remove('visible'); }
  }));
  document.getElementById('btnShowMenu').addEventListener('click', () => {
    if (followedResidentId) { followedResidentId = null; selectedResidentId = null; document.getElementById('followCard').classList.remove('visible'); }
    setMenuHidden(!document.body.classList.contains('menu-hidden'));
  });
  document.getElementById('btnHideMenu').addEventListener('click', () => setMenuHidden(true));
  document.getElementById('btnHideUi').addEventListener('click', () => setUiHidden(true, true));
  let lastUiTapAt = 0;
  islandCanvas.addEventListener('pointerdown', () => {
    if (!uiHidden || petModeResidentId) return;
    const now = Date.now();
    if (now - lastUiTapAt < 380) {
      setUiHidden(false);
      lastUiTapAt = 0;
    } else {
      lastUiTapAt = now;
    }
  });
  document.addEventListener('dblclick', () => { if (uiHidden && !petModeResidentId) setUiHidden(false); });
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key.toLowerCase() === 'h') setUiHidden(!uiHidden, !uiHidden);
    if (e.key === 'Escape' && fullscreenInteriorOpen) closeFullscreenInterior();
    else if (e.key === 'Escape' && uiHidden) setUiHidden(false);
  });

  /* =========================================================
     11. 啟動與主迴圈
  ========================================================= */
  initPalette();
  initBuildingPalette();
  loadAndSimulateOffline();
  applyDailyCoinTopUp();
  syncPerfPills();
  initGiftGrid();
  refreshWorldUI();
  updateCoinBadges();
  setLogStyle(logStyle);
  updateClockUI();
  renderLogs();

  let lastTime = performance.now();
  let lastAutosaveAt = performance.now();
  function gameLoop(now) {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    if (now - lastAutosaveAt > 20000) { lastAutosaveAt = now; applyDailyCoinTopUp(); saveIslandState(); }

    updateSimulation(dt);
    drawPixelIsland(now / 1000);

    requestAnimationFrame(gameLoop);
  }
  requestAnimationFrame(gameLoop);
})();
