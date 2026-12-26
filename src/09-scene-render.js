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

