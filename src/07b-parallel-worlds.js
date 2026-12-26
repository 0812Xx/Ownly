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

