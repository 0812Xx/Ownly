  /* =========================================================
     11. 啟動與主迴圈
  ========================================================= */
  initPalette();
  initBuildingPalette();
  loadAndSimulateOffline();
  applyDailyCoinTopUp();
  syncPerfPills();
  initGiftGrid();
  refreshWorldUI();
  updateCoinBadges();
  setLogStyle(logStyle);
  updateClockUI();
  renderLogs();

  let lastTime = performance.now();
  let lastAutosaveAt = performance.now();
  function gameLoop(now) {
    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    if (now - lastAutosaveAt > 20000) { lastAutosaveAt = now; applyDailyCoinTopUp(); saveIslandState(); }

    updateSimulation(dt);
    drawPixelIsland(now / 1000);

    requestAnimationFrame(gameLoop);
  }
  requestAnimationFrame(gameLoop);
})();
