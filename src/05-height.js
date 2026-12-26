  /* =========================================================
     5. 身高精準校準＋居民同框身高對比框
  ========================================================= */
  const heightSlider = document.getElementById('heightSlider');
  const heightDisplayVal = document.getElementById('heightDisplayVal');
  const heightCompareCanvas = document.getElementById('heightCompareCanvas');
  const heightCompareCtx = heightCompareCanvas.getContext('2d');

  function renderHeightComparison() {
    const newHeightCm = Number(heightSlider.value);
    heightDisplayVal.textContent = `${newHeightCm} cm`;

    const cw = heightCompareCanvas.width;
    const ch = heightCompareCanvas.height;
    heightCompareCtx.clearRect(0, 0, cw, ch);

    const maxScaleCm = 240;
    const groundY = ch - 18;
    const usableH = ch - 30;

    [50, 100, 150, 200].forEach(cm => {
      const y = Math.round(groundY - (cm / maxScaleCm) * usableH);
      heightCompareCtx.strokeStyle = 'rgba(61, 44, 46, 0.2)';
      heightCompareCtx.lineWidth = 1;
      heightCompareCtx.beginPath();
      heightCompareCtx.moveTo(0, y);
      heightCompareCtx.lineTo(cw, y);
      heightCompareCtx.stroke();

      heightCompareCtx.fillStyle = '#6e5d5f';
      heightCompareCtx.font = '10px "Noto Sans TC", sans-serif';
      heightCompareCtx.fillText(`${cm}cm`, 4, y - 2);
    });

    const existingSample = visibleResidents().filter(r => r.id !== editingResidentId).sort((a,b) => Math.abs(a.heightCm - newHeightCm) - Math.abs(b.heightCm - newHeightCm)).slice(0, 2);
    const hintEl = document.getElementById('heightCompareHint');
    if (existingSample.length === 0) {
      hintEl.textContent = '目前島上尚無其他居民，此處顯示標準公分刻度';
    } else {
      hintEl.textContent = `最多同框三人：${existingSample.length} 位現有居民＋正在設定的一位；人多時自動挑身高最接近的 2 位`;
    }

    const items = [
      ...existingSample.map(r => ({
        label: getDisplayName(r),
        heightCm: r.heightCm,
        grid: r.grid,
        w: r.gridW,
        h: r.gridH,
        isNew: false
      })),
      {
        label: editingResidentId ? '編輯中' : (creatingSelfMode ? '你（新）' : '新居民'),
        heightCm: newHeightCm,
        grid: compositePixelGrid(),
        w: gridW,
        h: gridH,
        isNew: true
      }
    ];

    const slotW = (cw - 44) / items.length;
    items.forEach((item, idx) => {
      const centerX = 38 + slotW * idx + slotW / 2;
      const drawH = Math.max(16, Math.round((item.heightCm / maxScaleCm) * usableH));
      const aspect = item.w / item.h;
      const drawW = Math.max(14, Math.round(drawH * aspect));
      const drawX = Math.round(centerX - drawW / 2);
      const drawY = Math.round(groundY - drawH);

      if (item.isNew) {
        heightCompareCtx.strokeStyle = '#ff8c42';
        heightCompareCtx.lineWidth = 2;
        heightCompareCtx.strokeRect(drawX - 3, drawY - 3, drawW + 6, drawH + 5);
      }

      drawPixelSprite(heightCompareCtx, item.grid, item.w, item.h, drawX, drawY, drawW, drawH);

      heightCompareCtx.fillStyle = item.isNew ? '#d97706' : '#2b2122';
      heightCompareCtx.font = 'bold 10px "Noto Sans TC", sans-serif';
      heightCompareCtx.textAlign = 'center';
      const shortLabel = item.label.length > 5 ? item.label.slice(0,5) + '…' : item.label;
      heightCompareCtx.fillText(`${shortLabel} ${item.heightCm}cm`, centerX, ch - 4);
    });
    heightCompareCtx.textAlign = 'left';
  }

  heightSlider.addEventListener('input', renderHeightComparison);

  const pixelSpriteCache = new WeakMap();
  function cachedPixelSprite(grid, gw, gh) {
    if (!Array.isArray(grid) || !gw || !gh) return null;
    const cached = pixelSpriteCache.get(grid);
    if (cached && cached.gw === gw && cached.gh === gh) return cached.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = gw; canvas.height = gh;
    const c = canvas.getContext('2d');
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const col = grid[y]?.[x];
      if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); }
    }
    pixelSpriteCache.set(grid, { gw, gh, canvas });
    return canvas;
  }
  function drawPixelSprite(ctx, grid, gw, gh, dx, dy, dw, dh) {
    const sprite = cachedPixelSprite(grid, gw, gh);
    if (!sprite) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, Math.floor(dx), Math.floor(dy), Math.max(1, Math.ceil(dw)), Math.max(1, Math.ceil(dh)));
  }

