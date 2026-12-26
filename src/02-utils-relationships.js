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
      lastCoinDay = Math.floor(gameMinutes / 1440);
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
      lastCoinDay = Math.floor(gameMinutes / 1440);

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

