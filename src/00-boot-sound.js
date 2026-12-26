(() => {
  const STORAGE_KEY = 'pixel_island_life_save_v1';
  // 音效（Crisp Cozy，assets/sound 本地檔案）
  let soundMuted = localStorage.getItem('ownly_sound_muted') === '1';
  let bgmVolume = Number(localStorage.getItem('ownly_bgm_volume') ?? 60);
  let sfxVolume = Number(localStorage.getItem('ownly_sfx_volume') ?? 70);
  const sfxCache = {};
  function playSfx(name, volume = 0.5) {
    if (soundMuted) return;
    try {
      const a = new Audio('assets/sound/' + name + '.ogg');
      a.volume = Math.min(1, volume * 1.4 * (sfxVolume / 70));
      a.play().catch(() => {});
    } catch (_) {}
  }
  // BGM：Relaxing Happy Gaming Music (JoelFazhari, Pixabay)，loop 播放
  const bgmAudio = new Audio('assets/sound/bgm.mp3');
  bgmAudio.loop = true;
  bgmAudio.preload = 'auto';
  window.__bgmAudio = bgmAudio;
  const startBgm = () => {
    bgmAudio.volume = soundMuted ? 0 : bgmVolume / 100 * 0.5;
    bgmAudio.play().catch(() => {});
  };
  document.addEventListener('pointerdown', startBgm, { once: true });
  document.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn || btn.id === 'btnSoundToggle') return;
    if (btn.id === 'btnShowMenu') { playSfx(document.body.classList.contains('menu-hidden') ? 'menu-close' : 'menu-open', 0.45); return; }
    if (btn.classList.contains('primary') && btn.id !== 'btnOpenCreator') { playSfx('confirm', 0.45); return; }
    if (/關閉|取消|返回/.test(btn.textContent)) { playSfx('tap', 0.4); return; }
    playSfx('click', 0.35);
  });
  const stripTitles = rootEl => rootEl.querySelectorAll && rootEl.querySelectorAll('[title]').forEach(el => {
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.getAttribute('title'));
    el.removeAttribute('title');
  });
  stripTitles(document);
  document.querySelectorAll('button').forEach(btn => {
    if (!btn.getAttribute('aria-label') && btn.textContent.trim().length <= 2) btn.setAttribute('aria-label', btn.textContent.trim());
  });
  new MutationObserver(mutations => mutations.forEach(m => m.addedNodes.forEach(node => {
    if (node.nodeType === 1) { if (node.hasAttribute && node.hasAttribute('title')) node.removeAttribute('title'); stripTitles(node); }
  }))).observe(document.body, { childList: true, subtree: true });

