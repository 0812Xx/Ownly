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
