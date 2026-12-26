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
    const day = Math.floor(Date.now() / 86400000);
    if (lastCoinDay && day > lastCoinDay) {
      const allowance = 100 * (day - lastCoinDay);
      lastCoinDay = day;
      coins += allowance;
      updateCoinBadges();
      addLog(`🪙 新一日開始，收到小島津貼 ${allowance} 島幣。`);
    }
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

