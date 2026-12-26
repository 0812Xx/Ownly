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
      gameAlert(`已達到居民上限（${residentCap()} 位）。如裝置效能夠，可在存檔管理改為高配置後再新增。`);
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

