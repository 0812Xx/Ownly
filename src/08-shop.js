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

