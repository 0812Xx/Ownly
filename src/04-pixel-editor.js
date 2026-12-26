  /* =========================================================
     4. 像素繪圖器（復原/下一筆、即時紅色對稱線、放大畫布、雙指縮放）
  ========================================================= */
  const drawCanvas = document.getElementById('drawCanvas');
  const drawCtx = drawCanvas.getContext('2d');
  const canvasViewport = document.getElementById('canvasViewport');

  function syncActiveLayerGrid() { if (pixelLayers[activeLayerIndex]) pixelLayers[activeLayerIndex].grid = pixelGrid; }
  function compositePixelGrid() {
    syncActiveLayerGrid();
    const out = createEmptyGrid(gridW, gridH);
    pixelLayers.forEach(layer => {
      if (!layer.visible) return;
      for (let y = 0; y < gridH; y++) for (let x = 0; x < gridW; x++) if (layer.grid[y] && layer.grid[y][x]) out[y][x] = layer.grid[y][x];
    });
    return out;
  }
  function renderLayerList() {
    const list = document.getElementById('layerList');
    if (!list) return;
    list.innerHTML = pixelLayers.map((layer, index) => `
      <div class="layer-row ${index === activeLayerIndex ? 'active' : ''}" data-layer="${index}">
        <button type="button" class="layer-eye" data-layer-eye="${index}" title="顯示／隱藏">${layer.visible ? '◉' : '◎'}</button>
        <span>${layer.name}</span>
      </div>`).reverse().join('');
    list.querySelectorAll('.layer-row').forEach(row => row.addEventListener('click', () => {
      syncActiveLayerGrid();
      activeLayerIndex = Number(row.dataset.layer);
      pixelGrid = pixelLayers[activeLayerIndex].grid;
      undoStack = []; redoStack = [];
      renderLayerList(); renderDrawCanvas();
    }));
    list.querySelectorAll('[data-layer-eye]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      const layer = pixelLayers[Number(btn.dataset.layerEye)];
      layer.visible = !layer.visible;
      renderLayerList(); renderDrawCanvas();
    }));
  }
  document.getElementById('btnAddLayer').addEventListener('click', () => {
    syncActiveLayerGrid();
    const grid = createEmptyGrid(gridW, gridH);
    pixelLayers.push({ name: `圖層 ${pixelLayers.length + 1}`, visible: true, grid });
    activeLayerIndex = pixelLayers.length - 1;
    pixelGrid = grid; undoStack = []; redoStack = [];
    renderLayerList(); renderDrawCanvas();
  });
  document.getElementById('btnDeleteLayer').addEventListener('click', () => {
    if (pixelLayers.length <= 1) { gameAlert('至少要保留一個圖層。'); return; }
    pixelLayers.splice(activeLayerIndex, 1);
    activeLayerIndex = Math.max(0, activeLayerIndex - 1);
    pixelGrid = pixelLayers[activeLayerIndex].grid;
    undoStack = []; redoStack = [];
    renderLayerList(); renderDrawCanvas();
  });
  const moveActiveLayer = delta => {
    const next = activeLayerIndex + delta;
    if (next < 0 || next >= pixelLayers.length) return;
    syncActiveLayerGrid();
    [pixelLayers[activeLayerIndex], pixelLayers[next]] = [pixelLayers[next], pixelLayers[activeLayerIndex]];
    activeLayerIndex = next;
    pixelGrid = pixelLayers[activeLayerIndex].grid;
    renderLayerList(); renderDrawCanvas();
  };
  document.getElementById('btnLayerUp').addEventListener('click', () => moveActiveLayer(1));
  document.getElementById('btnLayerDown').addEventListener('click', () => moveActiveLayer(-1));
  function initPalette() {
    const container = document.getElementById('paletteContainer');
    const picker = document.getElementById('customColorPicker');
    PALETTE.forEach((hex, idx) => {
      const swatch = document.createElement('div');
      swatch.className = 'color-swatch' + (idx === 2 ? ' selected' : ''); swatch.dataset.color = hex;
      swatch.style.backgroundColor = hex;
      swatch.addEventListener('click', () => {
        currentColor = hex;
        setTool('pen');
        document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
        swatch.classList.add('selected');
      });
      container.insertBefore(swatch, picker.closest('.custom-color-swatch') || picker);
    });

    picker.addEventListener('input', (e) => {
      currentColor = e.target.value;
      setTool('pen');
      document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('selected'));
    });
  }

  function syncPaletteSelection(color) {
    const norm = String(color).toLowerCase();
    let matched = false;
    document.querySelectorAll('#paletteContainer .color-swatch').forEach(sw => {
      const isMatch = (sw.dataset.color || '').toLowerCase() === norm;
      sw.classList.toggle('selected', isMatch);
      if (isMatch) matched = true;
    });
    const picker = document.getElementById('customColorPicker');
    if (picker) picker.value = norm;
    const wrap = picker && picker.closest('.custom-color-swatch');
    if (wrap) wrap.classList.toggle('selected', !matched);
  }
  function setTool(tool) {
    currentTool = tool;
    drawCanvas.dataset.tool = tool;
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
  }

  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.addEventListener('click', () => setTool(btn.dataset.tool));
  });
  function transformActiveLayer(fn) {
    undoStack.push(cloneGrid(pixelGrid)); redoStack = [];
    pixelGrid = fn(pixelGrid);
    if (pixelLayers[activeLayerIndex]) pixelLayers[activeLayerIndex].grid = pixelGrid;
    renderDrawCanvas();
  }
  document.getElementById('btnFlipH').addEventListener('click', () => transformActiveLayer(g => g.map(row => [...row].reverse())));
  document.getElementById('btnFlipV').addEventListener('click', () => transformActiveLayer(g => [...g].reverse().map(row => [...row])));
  function scaleActiveLayer(factor) {
    transformActiveLayer(g => {
      let minX = gridW, minY = gridH, maxX = -1, maxY = -1;
      g.forEach((row, y) => row.forEach((v, x) => { if (v) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); } }));
      if (maxX < 0) return g;
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      const out = createEmptyGrid(gridW, gridH);
      for (let y = 0; y < gridH; y++) for (let x = 0; x < gridW; x++) {
        const sx = Math.round(cx + (x - cx) / factor), sy = Math.round(cy + (y - cy) / factor);
        if (sx >= 0 && sx < gridW && sy >= 0 && sy < gridH) out[y][x] = g[sy][sx];
      }
      return out;
    });
  }
  function resetCanvasView() { editorZoom = 1; editorPanX = 0; editorPanY = 0; applyEditorTransform(); }
  document.getElementById('btnResetCanvasView').addEventListener('click', resetCanvasView);
  document.getElementById('layerToolRail').addEventListener('pointerdown', e => e.stopPropagation());
  document.getElementById('canvasHelpPanel').addEventListener('pointerdown', e => e.stopPropagation());
  document.getElementById('btnCanvasHelp').addEventListener('click', () => {
    const panel = document.getElementById('canvasHelpPanel');
    panel.style.display = panel.style.display === 'none' ? '' : 'none';
  });
  document.getElementById('btnCloseCanvasHelp').addEventListener('click', () => document.getElementById('canvasHelpPanel').style.display = 'none');
  let twoFingerTapAt = 0;
  let lastMiddleClickAt = 0, lastCanvasTapAt = 0, canvasLongPressTimer = null, altPicking = false;
  canvasViewport.addEventListener('pointerdown', e => {
    if (e.button === 1) {
      const now = Date.now();
      if (now - lastMiddleClickAt < 400) resetCanvasView();
      lastMiddleClickAt = now;
    }
    if (e.pointerType === 'touch') {
      const now = Date.now();
      if (now - lastCanvasTapAt < 350 && activePointers.size <= 1) resetCanvasView();
      lastCanvasTapAt = now;
      clearTimeout(canvasLongPressTimer);
      canvasLongPressTimer = setTimeout(() => {
        if (isDrawingStroke) {
          if (undoStack.length) { pixelGrid = undoStack.pop(); syncActiveLayerGrid(); }
          isDrawingStroke = false;
          const rect = drawCanvas.getBoundingClientRect();
          const gx = Math.floor((e.clientX - rect.left) / rect.width * gridW);
          const gy = Math.floor((e.clientY - rect.top) / rect.height * gridH);
          const picked = compositePixelGrid()[gy] && compositePixelGrid()[gy][gx];
          if (picked) { currentColor = picked; syncPaletteSelection(picked); }
          renderDrawCanvas();
        }
      }, 450);
    }
  });
  canvasViewport.addEventListener('pointerup', () => clearTimeout(canvasLongPressTimer));
  canvasViewport.addEventListener('pointermove', () => clearTimeout(canvasLongPressTimer));
  document.addEventListener('keydown', e => {
    const creatorOpen = document.getElementById('creatorModal') && document.getElementById('creatorModal').classList.contains('open');
    if (!creatorOpen) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      document.getElementById(e.shiftKey ? 'btnRedo' : 'btnUndo').click();
    }
    if (e.key === 'Alt') { altPicking = true; drawCanvas.dataset.tool = 'picker'; }
  });
  document.addEventListener('keyup', e => { if (e.key === 'Alt') { altPicking = false; drawCanvas.dataset.tool = currentTool; } });
  document.getElementById('btnRailSide').addEventListener('click', () => {
    document.getElementById('layerToolRail').classList.toggle('left');
    document.getElementById('drawingToolsArea').classList.toggle('left'); const pal=document.getElementById('paletteContainer'); if(pal) pal.classList.toggle('left');
  });
  // 工具搬入畫框，與圖層工具同一邊
  (() => {
    const area = document.getElementById('drawingToolsArea');
    canvasViewport.appendChild(area);
    area.addEventListener('pointerdown', e => e.stopPropagation());
    const pageBtn = document.createElement('button');
    pageBtn.type = 'button'; pageBtn.id = 'btnToolPage'; pageBtn.className = 'rail-btn';
    pageBtn.setAttribute('aria-label', '切換工具頁');
    pageBtn.textContent = '⇥';
    let page = 0;
    area.dataset.page = '0';
    const pageNames = ['工具', '顏色', '圖層'];
    const syncPageBtn = () => pageBtn.setAttribute('aria-label', `目前係${pageNames[page]}頁，撳掣切換去${pageNames[(page + 1) % 3]}頁`);
    syncPageBtn();
    pageBtn.addEventListener('click', () => { page = (page + 1) % 3; area.dataset.page = String(page); syncPageBtn(); });
    area.appendChild(pageBtn);
    // 電腦版：顏色放底部中間；圖層變成最頂純色圖標掣，撳開圖層頁
    if (window.matchMedia('(min-width: 821px)').matches) {
      const palette = document.getElementById('paletteContainer');
      palette.classList.add('palette-bottom');
      canvasViewport.appendChild(palette);
      palette.addEventListener('pointerdown', e => e.stopPropagation()); palette.addEventListener('wheel', e => e.stopPropagation(), {passive:true});
      const layerPanel = area.querySelector('.layer-panel');
      layerPanel.classList.add('layer-popup');
      layerPanel.style.display = 'none';
      canvasViewport.appendChild(layerPanel);
      layerPanel.addEventListener('pointerdown', e => e.stopPropagation());
      const layerBtn = document.createElement('button');
      layerBtn.type = 'button'; layerBtn.id = 'btnOpenLayers'; layerBtn.className = 'rail-btn';
      layerBtn.setAttribute('aria-label', '圖層');
      layerBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5z" fill="#f07d12"/><path d="M3 13l9 5 9-5" fill="none" stroke="#f07d12" stroke-width="2.4" stroke-linejoin="round"/></svg>';
      layerBtn.addEventListener('click', () => {
        layerPanel.style.display = layerPanel.style.display === 'none' ? '' : 'none';
        layerPanel.classList.toggle('left', document.getElementById('layerToolRail').classList.contains('left'));
      });
      const rail = document.getElementById('layerToolRail');
      rail.insertBefore(layerBtn, rail.firstChild);
      const hideBtn = document.createElement('button');
      hideBtn.type = 'button'; hideBtn.id = 'btnHideCreatorTools'; hideBtn.className = 'rail-btn'; hideBtn.setAttribute('aria-label', '隱藏顏色與工具欄');
      hideBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2.5 12C5 7.5 8.4 5 12 5s7 2.5 9.5 7c-2.5 4.5-5.9 7-9.5 7s-7-2.5-9.5-7z" fill="none" stroke="#e86a00" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="#e86a00"/><path d="M4 4l16 16" stroke="#e86a00" stroke-width="2.2" stroke-linecap="round"/></svg>';
      hideBtn.addEventListener('click', () => { document.body.classList.add('creator-tools-hidden'); showHint('工具欄已隱藏，雙擊畫布即可恢復'); });
      document.getElementById('canvasViewport').addEventListener('dblclick', () => document.body.classList.remove('creator-tools-hidden'));
      rail.appendChild(hideBtn);
      const sizeControls = document.querySelector('.size-controls');
      sizeControls.classList.add('size-popup');
      sizeControls.style.display = 'none';
      canvasViewport.appendChild(sizeControls);
      sizeControls.addEventListener('pointerdown', e => e.stopPropagation());
      const sizeBtn = document.createElement('button');
      sizeBtn.type = 'button'; sizeBtn.className = 'rail-btn'; sizeBtn.setAttribute('aria-label', '畫布尺寸');
      sizeBtn.textContent = '▦';
      sizeBtn.addEventListener('click', () => {
        sizeControls.style.display = sizeControls.style.display === 'none' ? '' : 'none';
        sizeControls.classList.toggle('left', rail.classList.contains('left'));
      });
      rail.insertBefore(sizeBtn, hideBtn);
    }
  })();

  // 點擊左右對稱立即顯示或隱藏正中央紅色對稱線
  document.getElementById('btnToggleMirror').addEventListener('click', (e) => {
    mirrorMode = !mirrorMode;
    e.target.classList.toggle('active', mirrorMode);
    renderDrawCanvas();
  });

  // 自動描邊：以所有可見圖層合成的輪廓為準，描邊寫入目前圖層，顏色用目前選取色
  document.getElementById('btnAutoOutline').addEventListener('click', () => {
    const composite = compositePixelGrid();
    const { grid: outlined, added } = outlineGrid(composite, currentColor);
    if (!added) { showHint('沒有可描邊的位置：請先繪製內容，並在輪廓外留一格空間'); return; }
    undoStack.push(cloneGrid(pixelGrid)); redoStack = [];
    const next = cloneGrid(pixelGrid);
    for (let y = 0; y < gridH; y++) for (let x = 0; x < gridW; x++) {
      if (!composite[y][x] && outlined[y][x]) next[y][x] = outlined[y][x];
    }
    pixelGrid = next; syncActiveLayerGrid();
    if (pixelLayers[activeLayerIndex] && !pixelLayers[activeLayerIndex].visible) {
      pixelLayers[activeLayerIndex].visible = true; renderLayerList();
    }
    renderDrawCanvas();
  });

  // 復原（Undo）與下一筆（Redo）
  document.getElementById('btnUndo').addEventListener('click', () => {
    if (undoStack.length > 0) {
      redoStack.push(cloneGrid(pixelGrid));
      pixelGrid = undoStack.pop(); syncActiveLayerGrid();
      renderDrawCanvas();
    }
  });

  document.getElementById('btnRedo').addEventListener('click', () => {
    if (redoStack.length > 0) {
      undoStack.push(cloneGrid(pixelGrid));
      pixelGrid = redoStack.pop(); syncActiveLayerGrid();
      renderDrawCanvas();
    }
  });

  document.getElementById('btnClearCanvas').addEventListener('click', () => {
    undoStack.push(cloneGrid(pixelGrid));
    redoStack = [];
    pixelGrid = createEmptyGrid(gridW, gridH); syncActiveLayerGrid();
    renderDrawCanvas();
  });

  function resizePixelGrid(newW, newH) {
    newW = Math.max(8, Math.min(32, Math.floor(newW)));
    newH = Math.max(8, Math.min(32, Math.floor(newH)));
    const nextGrid = createEmptyGrid(newW, newH);
    const offsetX = Math.floor((newW - gridW) / 2);
    const offsetY = Math.floor((newH - gridH) / 2);

    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        const nx = x + offsetX;
        const ny = y + offsetY;
        if (nx >= 0 && nx < newW && ny >= 0 && ny < newH) {
          nextGrid[ny][nx] = pixelGrid[y][x];
        }
      }
    }
    syncActiveLayerGrid();
    pixelLayers.forEach(layer => {
      const resized = createEmptyGrid(newW, newH);
      for (let y = 0; y < gridH; y++) for (let x = 0; x < gridW; x++) {
        const nx = x + offsetX, ny = y + offsetY;
        if (nx >= 0 && nx < newW && ny >= 0 && ny < newH) resized[ny][nx] = layer.grid[y][x];
      }
      layer.grid = resized;
    });
    gridW = newW;
    gridH = newH;
    pixelGrid = pixelLayers[activeLayerIndex].grid;
    undoStack = [];
    redoStack = [];

    document.getElementById('customWidthInput').value = gridW;
    document.getElementById('customHeightInput').value = gridH;
    document.querySelectorAll('.size-preset').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.w) === gridW && Number(btn.dataset.h) === gridH);
    });

    fitDrawCanvasToViewport();
    renderDrawCanvas();
  }

  document.querySelectorAll('.size-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      resizePixelGrid(Number(btn.dataset.w), Number(btn.dataset.h));
    });
  });

  document.getElementById('btnApplyCustomSize').addEventListener('click', () => {
    const w = Number(document.getElementById('customWidthInput').value) || 16;
    const h = Number(document.getElementById('customHeightInput').value) || 16;
    resizePixelGrid(w, h);
  });

  function fitDrawCanvasToViewport() {
    const rect = canvasViewport.getBoundingClientRect();
    // 手機版：頂部橫排工具（約58px）同底部工具橫條（約124px）唔可以遮畫布，
    // 預留嗰啲空間，畫布喺剩餘範圍正中；桌面版維持原本置中。
    const mobile = window.matchMedia('(max-width: 820px)').matches;
    const reserveTop = mobile ? 66 : 0;
    const reserveBottom = mobile ? 132 : 0;
    drawCanvas.style.marginTop = reserveTop + 'px';
    drawCanvas.style.marginBottom = reserveBottom + 'px';
    const availW = Math.max(160, rect.width - 24);
    const availH = Math.max(160, rect.height - reserveTop - reserveBottom - 8);
    const cellSize = Math.max(6, Math.floor(Math.min(availW / gridW, availH / gridH)));
    drawCanvas.width = gridW * cellSize;
    drawCanvas.height = gridH * cellSize;
    applyEditorTransform();
  }

  function applyEditorTransform() {
    editorZoom = Math.max(0.8, Math.min(4.5, editorZoom));
    drawCanvas.style.transform = `translate(${editorPanX}px, ${editorPanY}px) scale(${editorZoom})`;
  }

  document.getElementById('btnExpandCanvas').addEventListener('click', () => {
    document.getElementById('creatorModal').classList.add('expanded-canvas-mode');
    setTimeout(() => {
      fitDrawCanvasToViewport();
      renderDrawCanvas();
    }, 30);
  });

  document.getElementById('btnCollapseCanvas').addEventListener('click', () => {
    document.getElementById('creatorModal').classList.remove('expanded-canvas-mode');
    editorZoom = 1;
    editorPanX = 0;
    editorPanY = 0;
    setTimeout(() => {
      fitDrawCanvasToViewport();
      renderDrawCanvas();
    }, 30);
  });

  function renderDrawCanvas() {
    const cw = drawCanvas.width;
    const ch = drawCanvas.height;
    const cellW = cw / gridW;
    const cellH = ch / gridH;

    drawCtx.clearRect(0, 0, cw, ch);

    const composite = compositePixelGrid();
    for (let y = 0; y < gridH; y++) {
      for (let x = 0; x < gridW; x++) {
        if (composite[y][x]) {
          drawCtx.fillStyle = composite[y][x];
          drawCtx.fillRect(Math.floor(x * cellW), Math.floor(y * cellH), Math.ceil(cellW), Math.ceil(cellH));
        }
      }
    }

    if (currentTool === 'move') {
      const bb = layerBBox();
      if (bb) {
        drawCtx.strokeStyle = '#ff5d8f'; drawCtx.lineWidth = 2; drawCtx.setLineDash([6, 4]);
        drawCtx.strokeRect(bb.minX * cellW, bb.minY * cellH, (bb.maxX - bb.minX + 1) * cellW, (bb.maxY - bb.minY + 1) * cellH);
        drawCtx.setLineDash([]);
        drawCtx.fillStyle = '#ff5d8f';
        drawCtx.fillRect((bb.maxX + 1) * cellW - 7, (bb.maxY + 1) * cellH - 7, 14, 14);
        drawCtx.fillStyle = '#fff'; drawCtx.font = 'bold 11px sans-serif'; drawCtx.textAlign = 'center';
        drawCtx.fillText('↘', (bb.maxX + 1) * cellW, (bb.maxY + 1) * cellH + 4);
      }
    }
    drawCtx.strokeStyle = 'rgba(61, 44, 46, 0.16)';
    drawCtx.lineWidth = 1;
    for (let x = 0; x <= gridW; x++) {
      drawCtx.beginPath();
      drawCtx.moveTo(x * cellW, 0);
      drawCtx.lineTo(x * cellW, ch);
      drawCtx.stroke();
    }
    for (let y = 0; y <= gridH; y++) {
      drawCtx.beginPath();
      drawCtx.moveTo(0, y * cellH);
      drawCtx.lineTo(cw, y * cellH);
      drawCtx.stroke();
    }

    // 啟用左右對稱時立即在正中央繪製紅色對稱線
    if (mirrorMode) {
      drawCtx.save();
      drawCtx.strokeStyle = '#ff1e42';
      drawCtx.lineWidth = 2.5;
      drawCtx.beginPath();
      drawCtx.moveTo(cw / 2, 0);
      drawCtx.lineTo(cw / 2, ch);
      drawCtx.stroke();
      drawCtx.restore();
    }
  }


  function layerBBox() {
    let minX = gridW, minY = gridH, maxX = -1, maxY = -1;
    pixelGrid.forEach((row, y) => row.forEach((v, x) => { if (v) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); } }));
    return maxX < 0 ? null : { minX, minY, maxX, maxY };
  }
  let transformDrag = null;
  function handleLayerTransformDrag(gx, gy) {
    const layer = pixelLayers[activeLayerIndex];
    if (!layer.overflow) layer.overflow = {};
    if (!transformDrag) {
      const bb = layerBBox(); if (!bb) return;
      const onHandle = gx >= bb.maxX && gy >= bb.maxY;
      transformDrag = { mode: onHandle ? 'scale' : 'move', startX: gx, startY: gy, bb,
        snapshot: cloneGrid(pixelGrid), overflowSnapshot: { ...layer.overflow } };
      return;
    }
    const dx = gx - transformDrag.startX, dy = gy - transformDrag.startY;
    if (transformDrag.mode === 'move') {
      const all = {};
      transformDrag.snapshot.forEach((row, y) => row.forEach((v, x) => { if (v) all[(x + dx) + ',' + (y + dy)] = v; }));
      Object.entries(transformDrag.overflowSnapshot).forEach(([k, v]) => { const [x, y] = k.split(',').map(Number); all[(x + dx) + ',' + (y + dy)] = v; });
      const out = createEmptyGrid(gridW, gridH); const overflow = {};
      Object.entries(all).forEach(([k, v]) => { const [x, y] = k.split(',').map(Number);
        if (x >= 0 && x < gridW && y >= 0 && y < gridH) out[y][x] = v; else overflow[k] = v; });
      pixelGrid = out; layer.grid = out; layer.overflow = overflow;
    } else {
      const bb = transformDrag.bb;
      const w0 = bb.maxX - bb.minX + 1, h0 = bb.maxY - bb.minY + 1;
      const factor = Math.max(0.2, Math.min(3, (w0 + dx) / w0));
      const out = createEmptyGrid(gridW, gridH); const overflow = {};
      const nw = Math.max(1, Math.round(w0 * factor)), nh = Math.max(1, Math.round(h0 * factor));
      for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
        const sx = bb.minX + Math.floor(x / factor), sy = bb.minY + Math.floor(y / factor);
        const v = transformDrag.snapshot[sy] && transformDrag.snapshot[sy][sx];
        if (!v) continue;
        const tx = bb.minX + x, ty = bb.minY + y;
        if (tx < gridW && ty < gridH) out[ty][tx] = v; else overflow[tx + ',' + ty] = v;
      }
      pixelGrid = out; layer.grid = out; layer.overflow = overflow;
    }
    renderDrawCanvas();
  }
  function applyPaintAtClientPoint(clientX, clientY) {
    const rect = drawCanvas.getBoundingClientRect();
    const relX = (clientX - rect.left) / rect.width;
    const relY = (clientY - rect.top) / rect.height;
    const gx = Math.floor(relX * gridW);
    const gy = Math.floor(relY * gridH);
    if (gx < 0 || gx >= gridW || gy < 0 || gy >= gridH) return;

    if (currentTool === 'move') {
      handleLayerTransformDrag(gx, gy);
      return;
    }
    if (currentTool === 'picker' || altPicking) {
      const picked = compositePixelGrid()[gy][gx];
      if (picked) {
        currentColor = picked; syncPaletteSelection(picked);
        document.getElementById('customColorPicker').value = picked;
        setTool('pen');
      }
      return;
    }

    if (currentTool === 'fill') {
      floodFillGrid(pixelGrid, gx, gy, currentColor);
      renderDrawCanvas();
      return;
    }

    const paintVal = currentTool === 'eraser' ? null : currentColor;
    pixelGrid[gy][gx] = paintVal;
    if (mirrorMode) {
      const mx = gridW - 1 - gx;
      pixelGrid[gy][mx] = paintVal;
    }
    renderDrawCanvas();
  }

  let middlePan = null;
  canvasViewport.addEventListener('wheel', e => {
    e.preventDefault();
    editorZoom += e.deltaY < 0 ? 0.2 : -0.2;
    applyEditorTransform();
  }, { passive: false });
  canvasViewport.addEventListener('pointerdown', (e) => {
    if (e.button === 1) { e.preventDefault(); middlePan = { x: e.clientX, y: e.clientY, panX: editorPanX, panY: editorPanY }; return; }
    if (e.target.closest('#layerToolRail') || e.target.closest('#canvasHelpPanel') || e.target.closest('#btnExpandCanvas')) return;
    canvasViewport.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      isDrawingStroke = true;
      undoStack.push(cloneGrid(pixelGrid));
      redoStack = [];
      if (undoStack.length > 25) undoStack.shift();
      applyPaintAtClientPoint(e.clientX, e.clientY);
    } else if (activePointers.size === 2) {
      if (isDrawingStroke && undoStack.length > 0) {
        pixelGrid = undoStack.pop(); syncActiveLayerGrid();
        renderDrawCanvas();
      }
      isDrawingStroke = false;
      lastMoveCell = null;
      transformDrag = null;
      const pts = Array.from(activePointers.values());
      pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      pinchStartZoom = editorZoom;
      pinchStartMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      pinchStartPan = { x: editorPanX, y: editorPanY };
      twoFingerTapAt = Date.now();
    }
  });

  canvasViewport.addEventListener('pointermove', (e) => {
    if (middlePan) { editorPanX = middlePan.panX + e.clientX - middlePan.x; editorPanY = middlePan.panY + e.clientY - middlePan.y; applyEditorTransform(); return; }
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1 && isDrawingStroke) {
      applyPaintAtClientPoint(e.clientX, e.clientY);
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      editorZoom = pinchStartZoom * (dist / pinchStartDist);
      editorPanX = pinchStartPan.x + (mid.x - pinchStartMid.x);
      editorPanY = pinchStartPan.y + (mid.y - pinchStartMid.y);
      applyEditorTransform();
    }
  });

  function handlePointerEnd(e) {
    middlePan = null;
    if (twoFingerTapAt && Date.now() - twoFingerTapAt < 300 && activePointers.size <= 2) {
      twoFingerTapAt = 0;
      document.getElementById('btnUndo').click();
    }
    activePointers.delete(e.pointerId);
    if (activePointers.size === 0) {
      isDrawingStroke = false;
      transformDrag = null;
    }
  }
  canvasViewport.addEventListener('pointerup', handlePointerEnd);
  canvasViewport.addEventListener('pointercancel', handlePointerEnd);

  canvasViewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    editorZoom += e.deltaY < 0 ? 0.25 : -0.25;
    applyEditorTransform();
  }, { passive: false });

