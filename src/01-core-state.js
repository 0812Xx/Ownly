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

