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
      gameAlert(`已達到${perfModeLabel(perfMode || recommendedPerfMode())}的居民上限（${residents.length} 位）。如裝置效能夠，可在存檔管理改為高配置。`);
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

