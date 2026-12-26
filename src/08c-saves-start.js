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
  document.getElementById('btnOpenSave').addEventListener('click', () => { renderSaveSlots(); document.getElementById('saveModal').classList.add('open'); });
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
    renderSaveSlots();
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
    exportOwnlyAsset('resident', r.name, { grid: r.grid, gridW: r.gridW, gridH: r.gridH, settings: { pronoun: r.pronoun, attractions: r.attractions || [], favoriteFoods: residentFavoriteFoods(r), dislikedFoods: residentDislikedFoods(r), moveStyle: r.moveStyle || 'normal', heightCm: r.heightCm || 160, traits: r.traits || (r.personality && r.personality.traits) || null } });
  });
  document.getElementById('btnExportCreatorResident').addEventListener('click', () => {
    const finalGrid = compositePixelGrid();
    if (!hasAnyPixel(finalGrid)) { gameAlert('請先在畫布上畫出角色的外觀！'); switchCreatorStep(1); return; }
    const name = document.getElementById('residentNameInput').value.trim() || '未命名居民';
    exportOwnlyAsset('resident', name, { grid: finalGrid, gridW, gridH, settings: { pronoun: selectedPronoun, attractions: Array.from(selectedAttractions), favoriteFoods: [...selectedFavoriteFoods], dislikedFoods: [...selectedDislikedFoods], moveStyle: selectedMoveStyle, heightCm: Number(heightSlider.value), traits: calculatePersonality().traits } });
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

  function buildingCellFromEvent(e) {
    const rect = buildingDrawCanvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / rect.width * buildingGridSize);
    const y = Math.floor((e.clientY - rect.top) / rect.height * buildingGridSize);
    if (x < 0 || y < 0 || x >= buildingGridSize || y >= buildingGridSize) return null;
    return { x, y };
  }

  function floodFillBuilding(startX, startY, replacement) {
    const target = buildingGrid[startY][startX];
    if (target === replacement) return;
    const stack = [[startX, startY]];
    while (stack.length) {
      const [x, y] = stack.pop();
      if (x < 0 || y < 0 || x >= buildingGridSize || y >= buildingGridSize) continue;
      if (buildingGrid[y][x] !== target) continue;
      buildingGrid[y][x] = replacement;
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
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
      floodFillBuilding(cell.x, cell.y, buildingColor);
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

