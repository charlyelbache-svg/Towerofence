(() => {
  'use strict';

  const canvas = document.getElementById('battlefield');
  if (!canvas) throw new Error('No se encontró el campo de batalla');
  const ctx = canvas.getContext('2d', { alpha: false });
  const $ = (id) => document.getElementById(id);
  const energyEl = $('energy');
  const towersEl = $('towersLeft');
  const hordeEl = $('hordeCount');
  const statusEl = $('statusText');
  const messageEl = $('message');
  const pauseBtn = $('pauseBtn');
  const restartBtn = $('restartBtn');
  const cards = [...document.querySelectorAll('.unit-card')];

  // Pantallas y menús de la Fase 1: identidad, mapa, HUD y navegación.
  const homeScreen = $('homeScreen');
  const campaignScreen = $('campaignScreen');
  const gameScreen = $('gameScreen');
  const pauseOverlay = $('pauseOverlay');
  const resultOverlay = $('resultOverlay');
  const helpOverlay = $('helpOverlay');
  const optionsOverlay = $('optionsOverlay');
  const hudLevelName = $('hudLevelName');
  const hudCampaignLabel = $('hudCampaignLabel');
  const battleLevelLabel = $('battleLevelLabel');
  const energyFill = $('energyFill');
  const campaignProgressText = $('campaignProgressText');
  const campaignProgressFill = $('campaignProgressFill');

  // Balance v8: el Caminante es económico; el Corredor mantiene su resistencia y gana por velocidad.
  // La campaña se prueba con combinaciones distintas: los niveles finales requieren especialización.
  const UNIT_TYPES = {
    walker:  { name: 'Caminante', cost: 35, hp: 155, speed: 45, damage: 15, rate: 1.22, reach: 38, height: 112, width: 66, color: '#8bbd61', role: 'equilibrado' },
    // El Corredor conserva la misma resistencia base que el Caminante; su ventaja es la velocidad.
    runner:  { name: 'Corredor', cost: 60, hp: 155, speed: 92, damage: 16, rate: 0.68, reach: 34, height: 106, width: 58, color: '#a8c66b', role: 'ligero' },
    armored: { name: 'Blindado', cost: 95, hp: 460, speed: 30, damage: 48, rate: 1.40, reach: 44, height: 130, width: 82, color: '#8b9b8b', role: 'blindado' },
    giant:   { name: 'Gigante', cost: 185, hp: 930, speed: 21, damage: 124, rate: 1.75, reach: 55, height: 168, width: 108, color: '#83a65e', role: 'blindado' },
    bomber:  { name: 'Explosivo', cost: 120, hp: 190, speed: 57, damage: 235, rate: 1.45, reach: 40, height: 124, width: 78, color: '#b1a05d', role: 'explosivo', explosionDamage: 235 },
    toxic:   { name: 'Tóxico', cost: 105, hp: 285, speed: 36, damage: 16, rate: 1.15, reach: 42, height: 126, width: 78, color: '#78b75c', role: 'toxina' }
  };

  // Las estadísticas se definen una sola vez. Cada nivel elige una combinación
  // y aplica multiplicadores graduales sin cambiar la identidad de las torres.
  const TOWER_DEFS = {
    archer:   { name: 'Torre arquera', short: 'ARQUERO', type: 'archer', hp: 170, range: 285, damage: 14, rate: 1.65, reward: 60, width: 114, height: 166, color: '#9c704a', attack: 'arrow' },
    sniper:   { name: 'Torre francotiradora', short: 'FRANCOTIRADOR', type: 'sniper', hp: 225, range: 420, damage: 30, rate: 2.20, reward: 70, width: 120, height: 166, color: '#75818e', attack: 'sniper' },
    cannon:   { name: 'Cañón', short: 'CAÑÓN', type: 'cannon', hp: 275, range: 350, damage: 27, rate: 2.60, reward: 80, width: 124, height: 124, color: '#647181', attack: 'cannon' },
    wizard:   { name: 'Torre del mago', short: 'MAGO', type: 'wizard', hp: 300, range: 345, damage: 23, rate: 1.70, reward: 90, width: 106, height: 184, color: '#9877bd', attack: 'wizard' },
    frost:    { name: 'Torre de hielo', short: 'HIELO', type: 'frost', hp: 245, range: 300, damage: 11, rate: 1.50, reward: 70, width: 140, height: 188, color: '#77cde5', attack: 'frost' },
    plague:   { name: 'Torre de peste', short: 'PESTE', type: 'plague', hp: 275, range: 315, damage: 9, rate: 1.60, reward: 75, width: 156, height: 172, color: '#8ebd68', attack: 'plague' },
    fortress: { name: 'Fortaleza', short: 'FORTALEZA', type: 'fortress', hp: 570, range: 365, damage: 17, rate: 1.15, reward: 55, width: 182, height: 194, color: '#8e765f', attack: 'volley' },
    boss:     { name: 'Guardián del Sepulcro', short: 'GUARDIÁN', type: 'boss', hp: 1100, range: 360, damage: 21, rate: 1.90, reward: 210, width: 190, height: 220, color: '#9b735d', attack: 'curse' }
  };

  const CAMPAIGN_LEVELS = [
    {
      name: 'El Cementerio Maldito', subtitle: 'Nivel 1 · Aprende a romper la primera línea de defensas.', energy: 180, hpScale: 0.90, damageScale: 0.96,
      palette: { sky: ['#202b4b', '#4a5874'], ground: ['#344b3d', '#17282c'], mist: '#b6c6bd27' },
      towers: [
        { type: 'archer', slot: .205 }, { type: 'sniper', slot: .385 }, { type: 'cannon', slot: .565 },
        { type: 'wizard', slot: .745 }, { type: 'fortress', slot: .905 }
      ]
    },
    {
      name: 'La Entrada de las Criptas', subtitle: 'Nivel 2 · Dos puestos de arquería protegen el camino.', energy: 175, hpScale: 1.22, damageScale: 1.15,
      palette: { sky: ['#1d2d48', '#536277'], ground: ['#34483f', '#182b30'], mist: '#c0cbdc30' },
      towers: [
        { type: 'archer', slot: .16 }, { type: 'sniper', slot: .35 }, { type: 'archer', slot: .54 },
        { type: 'cannon', slot: .73 }, { type: 'fortress', slot: .91 }
      ]
    },
    {
      name: 'El Patio de las Lápidas', subtitle: 'Nivel 3 · La torre de hielo ralentiza a toda la horda.', energy: 175, hpScale: 1.34, damageScale: 1.20,
      palette: { sky: ['#26334d', '#65758a'], ground: ['#3d514d', '#203039'], mist: '#b9d9e83b' },
      towers: [
        { type: 'sniper', slot: .14 }, { type: 'archer', slot: .32 }, { type: 'frost', slot: .50 },
        { type: 'cannon', slot: .69 }, { type: 'fortress', slot: .91 }
      ]
    },
    {
      name: 'El Mausoleo de la Peste', subtitle: 'Nivel 4 · Las defensas tóxicas castigan a los grupos.', energy: 200, hpScale: 1.20, damageScale: 1.12,
      palette: { sky: ['#302945', '#65576f'], ground: ['#40503d', '#1d2b29'], mist: '#a3c18e35' },
      towers: [
        { type: 'archer', slot: .13 }, { type: 'plague', slot: .29 }, { type: 'sniper', slot: .46 },
        { type: 'wizard', slot: .63 }, { type: 'cannon', slot: .79 }, { type: 'fortress', slot: .93 }
      ]
    },
    {
      name: 'La Capilla de los Cuervos', subtitle: 'Nivel 5 · Hielo, peste y magia cubren todas las distancias.', energy: 215, hpScale: 1.32, damageScale: 1.20,
      palette: { sky: ['#28283f', '#665c75'], ground: ['#39483d', '#19272c'], mist: '#b6a8d13b' },
      towers: [
        { type: 'sniper', slot: .12 }, { type: 'frost', slot: .27 }, { type: 'plague', slot: .42 },
        { type: 'wizard', slot: .58 }, { type: 'cannon', slot: .74 }, { type: 'fortress', slot: .92 }
      ]
    },
    {
      name: 'El Sepulcro del Guardián', subtitle: 'Nivel 6 · Jefe final: rompe el escudo del Guardián y destrúyelo.', energy: 260, hpScale: 1.28, damageScale: 1.15,
      palette: { sky: ['#211d37', '#57475f'], ground: ['#38433b', '#171f29'], mist: '#b4a1cf45' },
      towers: [
        { type: 'archer', slot: .12 }, { type: 'sniper', slot: .27 }, { type: 'frost', slot: .42 },
        { type: 'plague', slot: .57 }, { type: 'wizard', slot: .72 }, { type: 'boss', slot: .91 }
      ]
    }
  ];

  const MAX_UNITS = 32;
  const CHEAPEST_UNIT = 35;
  let W = 900, H = 300, dpr = 1, S = 0.65;
  let energy = 100, units = [], towers = [], projectiles = [], particles = [], floatingTexts = [], impactEffects = [];
  let elapsed = 0, lastFrame = 0, paused = true, ended = false, outcome = '';
  let spawnCooldown = Object.create(null), messageTimer = 0, finishTimer = 0, shake = 0;
  let backgroundSeed = 0;
  let currentLevelIndex = 0;
  let activeLevel = CAMPAIGN_LEVELS[0];
  const levelSelect = $('levelSelect');
  const levelSubtitleEl = $('levelSubtitle');
  const SAVE_KEY = 'zombieRush_campaignProgress_v1';

  function readCampaignProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
      const completed = Array.isArray(saved.completedLevels)
        ? saved.completedLevels.filter(n => Number.isInteger(n) && n >= 0 && n < CAMPAIGN_LEVELS.length)
        : [];
      const maxUnlocked = Number.isInteger(saved.maxUnlockedLevel)
        ? Math.max(0, Math.min(CAMPAIGN_LEVELS.length - 1, saved.maxUnlockedLevel))
        : 0;
      return { maxUnlockedLevel: maxUnlocked, completedLevels: [...new Set(completed)] };
    } catch (error) {
      console.warn('[ZOMBIE RUSH] No se pudo leer el progreso local:', error);
      return { maxUnlockedLevel: 0, completedLevels: [] };
    }
  }

  let campaignProgress = readCampaignProgress();

  function saveCampaignProgress() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(campaignProgress));
    } catch (error) {
      console.warn('[ZOMBIE RUSH] No se pudo guardar el progreso local:', error);
    }
  }

  function setActiveScreen(screenName) {
    if (homeScreen) homeScreen.hidden = screenName !== 'home';
    if (campaignScreen) campaignScreen.hidden = screenName !== 'campaign';
    if (gameScreen) gameScreen.hidden = screenName !== 'game';
  }

  function hideModal(modal) {
    if (modal) modal.hidden = true;
  }

  function hideAllModals() {
    [pauseOverlay, resultOverlay, helpOverlay, optionsOverlay].forEach(hideModal);
  }

  function showModal(modal) {
    if (!modal) return;
    modal.hidden = false;
    const focusable = modal.querySelector('button:not([disabled])');
    if (focusable) window.setTimeout(() => focusable.focus(), 30);
  }

  function renderCampaignMap() {
    const nodes = [...document.querySelectorAll('[data-campaign-level]')];
    const completedCount = campaignProgress.completedLevels.length;
    if (campaignProgressText) campaignProgressText.textContent = `${completedCount} / ${CAMPAIGN_LEVELS.length} ZONAS CONQUISTADAS`;
    if (campaignProgressFill) campaignProgressFill.style.width = `${(completedCount / CAMPAIGN_LEVELS.length) * 100}%`;

    nodes.forEach(button => {
      const index = Number(button.dataset.campaignLevel);
      const unlocked = index <= campaignProgress.maxUnlockedLevel;
      const completed = campaignProgress.completedLevels.includes(index);
      button.disabled = !unlocked;
      button.classList.toggle('is-locked', !unlocked);
      button.classList.toggle('is-completed', completed);
      button.classList.toggle('is-available', unlocked && !completed);
      const state = button.querySelector('.node-state');
      if (state) state.textContent = completed ? 'CONQUISTADA' : unlocked ? 'DISPONIBLE' : 'BLOQUEADO';
      button.setAttribute('aria-label', `${index + 1}. ${CAMPAIGN_LEVELS[index].name}. ${completed ? 'Conquistada' : unlocked ? 'Disponible' : 'Bloqueada'}`);
    });

    const quickButton = $('campaignQuickPlayBtn');
    if (quickButton) {
      const nextIndex = campaignProgress.maxUnlockedLevel;
      const nextLevel = CAMPAIGN_LEVELS[nextIndex];
      quickButton.querySelector('span').textContent = campaignProgress.completedLevels.length
        ? `CONTINUAR · ZONA ${String(nextIndex + 1).padStart(2, '0')}`
        : 'COMENZAR CAMPAÑA';
      quickButton.setAttribute('aria-label', `Jugar ${nextLevel.name}`);
    }
    const hint = $('mapSelectedHint');
    if (hint) hint.textContent = `${completedCount} DE ${CAMPAIGN_LEVELS.length} TERRITORIOS LIBERADOS`;
  }

  function openCampaignScreen() {
    hideAllModals();
    paused = true;
    setActiveScreen('campaign');
    renderCampaignMap();
  }

  function openHomeScreen() {
    hideAllModals();
    paused = true;
    setActiveScreen('home');
  }

  function openPauseMenu() {
    if (ended || gameScreen.hidden) return;
    paused = true;
    syncUI();
    showModal(pauseOverlay);
  }

  // ---------- RECURSOS PNG: spritesheets y retratos ----------
  // Los sprites se guardan en assets/ junto a game.js. Los zombis no usan
  // animaciones idle ni hurt: avanzan con walk/run, atacan y tienen death.
  const SPRITE_CONFIG = {
    walker: {
      walk:   { file: 'assets/zombies/walker/walker_walk.png',   frames: 10, fps: 12, loop: true },
      attack: { file: 'assets/zombies/walker/walker_attack.png', frames: 8,  fps: 12, loop: false },
      death:  { file: 'assets/zombies/walker/walker_death.png',  frames: 8,  fps: 12, loop: false }
    },
    runner: {
      run:    { file: 'assets/zombies/runner/runner_run.png',    frames: 6,  fps: 12, loop: true },
      attack: { file: 'assets/zombies/runner/runner_attack.png', frames: 8,  fps: 12, loop: false },
      death:  { file: 'assets/zombies/runner/runner_death.png',  frames: 8,  fps: 12, loop: false }
    },
    armored: {
      walk:   { file: 'assets/zombies/armored/armored_walk.png',   frames: 10, fps: 12, loop: true },
      attack: { file: 'assets/zombies/armored/armored_attack.png', frames: 8,  fps: 12, loop: false },
      death:  { file: 'assets/zombies/armored/armored_death.png',  frames: 8,  fps: 12, loop: false }
    },
    giant: {
      walk:   { file: 'assets/zombies/giant/giant_walk.png',   frames: 10, fps: 12, loop: true },
      attack: { file: 'assets/zombies/giant/giant_attack.png', frames: 8,  fps: 12, loop: false },
      death:  { file: 'assets/zombies/giant/giant_death.png',  frames: 8,  fps: 12, loop: false }
    },
    // El Explosivo no tiene idle ni death: attack es su secuencia de detonación.
    bomber: {
      walk:   { file: 'assets/zombies/explosive/explosive_walk.png',   frames: 10, fps: 12, loop: true },
      attack: { file: 'assets/zombies/explosive/explosive_attack.png', frames: 8,  fps: 12, loop: false }
    },
    toxic: {
      walk:   { file: 'assets/zombies/toxic/toxic_walk.png',   frames: 10, fps: 12, loop: true },
      attack: { file: 'assets/zombies/toxic/toxic_attack.png', frames: 8,  fps: 12, loop: false },
      death:  { file: 'assets/zombies/toxic/toxic_death.png',  frames: 8,  fps: 12, loop: false }
    }
  };
  const spriteImages = Object.create(null);
  const referenceImages = Object.create(null);

  function loadGameImage(path, target, key) {
    const image = new Image();
    image.onload = () => { if (typeof drawPortraits === 'function') drawPortraits(); };
    image.onerror = () => console.warn(`[ZOMBIE RUSH] No se pudo cargar: ${path}`);
    image.src = path;
    target[key] = image;
  }

  Object.entries(SPRITE_CONFIG).forEach(([unitType, animations]) => {
    Object.entries(animations).forEach(([state, config]) => {
      const key = `${unitType}:${state}`;
      loadGameImage(config.file, spriteImages, key);
    });
  });
  loadGameImage('assets/zombies/walker/walker_reference.png', referenceImages, 'walker');
  loadGameImage('assets/zombies/runner/runner_reference.png', referenceImages, 'runner');
  loadGameImage('assets/zombies/armored/armored_reference.png', referenceImages, 'armored');
  loadGameImage('assets/zombies/giant/giant_reference.png', referenceImages, 'giant');
  loadGameImage('assets/zombies/explosive/explosive_reference.png', referenceImages, 'bomber');
  loadGameImage('assets/zombies/toxic/toxic_reference.png', referenceImages, 'toxic');

  // ---------- FONDO ILUSTRADO: NIVEL 1 ----------
  // Cuatro capas independientes del Cementerio Maldito. Se cargan desde
  // assets/backgrounds/level01/ y solo sustituyen el fondo del primer nivel.
  // Las demás zonas conservan el fondo procedural que ya tenían.
  const LEVEL1_BACKGROUND_ART = {
    far: 'assets/backgrounds/level01/nivel01_capa01_fondo_lejano.png',
    mid: 'assets/backgrounds/level01/nivel01_capa02_escenario_intermedio.png',
    ground: 'assets/backgrounds/level01/nivel01_capa03_terreno_combate.png',
    foreground: 'assets/backgrounds/level01/nivel01_capa04_primer_plano.png'
  };
  const level1BackgroundImages = Object.create(null);
  Object.entries(LEVEL1_BACKGROUND_ART).forEach(([layer, path]) => {
    loadGameImage(path, level1BackgroundImages, layer);
  });

  // ---------- FONDO ILUSTRADO: NIVEL 2 ----------
  // Capas panorámicas de La Entrada de las Criptas. Cada PNG conserva su
  // proporción: se muestra una ventana horizontal de la imagen, sin deformarla.
  const LEVEL2_BACKGROUND_ART = {
    far: 'assets/backgrounds/level02/nivel02_capa01_fondo_lejano.png',
    mid: 'assets/backgrounds/level02/nivel02_capa02_escenario_intermedio.png',
    ground: 'assets/backgrounds/level02/nivel02_capa03_terreno_combate.png',
    foreground: 'assets/backgrounds/level02/nivel02_capa04_primer_plano.png'
  };
  const level2BackgroundImages = Object.create(null);
  Object.entries(LEVEL2_BACKGROUND_ART).forEach(([layer, path]) => {
    loadGameImage(path, level2BackgroundImages, layer);
  });

  // ---------- TORRES CON ARTE PNG ----------
  const ARCHER_ART = {
    tower: 'assets/towers/archer/archer_tower.png',
    idle: { file: 'assets/towers/archer/archer_idle.png', frames: 4, fps: 4 },
    attack: { file: 'assets/towers/archer/archer_attack.png', frames: 6, fps: 12 },
    arrow: 'assets/towers/archer/arrow.png'
  };
  const SNIPER_ART = {
    tower: 'assets/towers/sniper/sniper_tower.png',
    idle: { file: 'assets/towers/sniper/sniper_idle.png', frames: 4, fps: 4 },
    attack: { file: 'assets/towers/sniper/sniper_attack.png', frames: 6, fps: 12 },
    bullet: 'assets/towers/sniper/sniper_bullet.png'
  };
  // Estos dos PNG se colocarán cuando estén disponibles. Mientras tanto,
  // drawCannon conserva el cañón vectorial de respaldo.
  const CANNON_ART = {
    tower: 'assets/towers/cannon/cannon_tower.png',
    fire: 'assets/towers/cannon/cannon_fire.png',
    bullet: 'assets/towers/cannon/cannon_bullet.png'
  };
  const FROST_ART = {
    tower: 'assets/towers/frost/frost_tower.png',
    projectile: 'assets/towers/frost/frost_projectile.png'
  };
  const PLAGUE_ART = {
    tower: 'assets/towers/plague/plague_tower.png',
    projectile: 'assets/towers/plague/plague_projectile.png'
  };
  const WIZARD_ART = {
    tower: 'assets/towers/wizard/wizard_tower.png',
    projectile: 'assets/towers/wizard/wizard_projectile.png',
    impact: 'assets/towers/wizard/wizard_impact.png'
  };
  const IMPACT_ART = {
    frost: 'assets/towers/frost/frost_impact.png',
    plague: 'assets/towers/plague/plague_impact.png'
  };
  const archerImages = Object.create(null);
  const sniperImages = Object.create(null);
  const cannonImages = Object.create(null);
  const frostImages = Object.create(null);
  const plagueImages = Object.create(null);
  const wizardImages = Object.create(null);
  const impactImages = Object.create(null);
  loadGameImage(ARCHER_ART.tower, archerImages, 'tower');
  loadGameImage(ARCHER_ART.idle.file, archerImages, 'idle');
  loadGameImage(ARCHER_ART.attack.file, archerImages, 'attack');
  loadGameImage(ARCHER_ART.arrow, archerImages, 'arrow');
  loadGameImage(SNIPER_ART.tower, sniperImages, 'tower');
  loadGameImage(SNIPER_ART.idle.file, sniperImages, 'idle');
  loadGameImage(SNIPER_ART.attack.file, sniperImages, 'attack');
  loadGameImage(SNIPER_ART.bullet, sniperImages, 'bullet');
  loadGameImage(CANNON_ART.tower, cannonImages, 'tower');
  loadGameImage(CANNON_ART.fire, cannonImages, 'fire');
  loadGameImage(CANNON_ART.bullet, cannonImages, 'bullet');
  loadGameImage(FROST_ART.tower, frostImages, 'tower');
  loadGameImage(FROST_ART.projectile, frostImages, 'projectile');
  loadGameImage(PLAGUE_ART.tower, plagueImages, 'tower');
  loadGameImage(PLAGUE_ART.projectile, plagueImages, 'projectile');
  loadGameImage(WIZARD_ART.tower, wizardImages, 'tower');
  loadGameImage(WIZARD_ART.projectile, wizardImages, 'projectile');
  loadGameImage(WIZARD_ART.impact, impactImages, 'wizard');
  loadGameImage(IMPACT_ART.frost, impactImages, 'frost');
  loadGameImage(IMPACT_ART.plague, impactImages, 'plague');

  const IMPACT_CONFIG = {
    wizard: { size: 112, duration: 0.38 },
    frost:  { size: 112, duration: 0.38 },
    plague: { size: 116, duration: 0.42 }
  };

  function imageReady(image) {
    return !!(image && image.complete && image.naturalWidth > 0);
  }

  function drawImageContain(c, image, x, y, width, height) {
    if (!imageReady(image)) return false;
    const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
    const drawW = image.naturalWidth * scale;
    const drawH = image.naturalHeight * scale;
    c.drawImage(image, x + (width - drawW) / 2, y + (height - drawH) / 2, drawW, drawH);
    return true;
  }

  function drawSpriteAnimation(c, type, state, time, scale) {
    const config = SPRITE_CONFIG[type] && SPRITE_CONFIG[type][state];
    if (!config) return false;
    const image = spriteImages[`${type}:${state}`];
    if (!image || !image.complete || !image.naturalWidth) return false;

    const rawFrame = Math.floor(Math.max(0, time || 0) * config.fps);
    const frame = config.loop ? rawFrame % config.frames : Math.min(config.frames - 1, rawFrame);
    const cell = 512;

    c.save();
    c.scale(scale, scale);
    // El arte ocupa el centro de una celda 512x512; se dibuja a escala de unidad
    // manteniendo el apoyo de los pies cerca de la línea del suelo.
    c.drawImage(image, frame * cell, 0, cell, cell, -67, -134, 134, 134);
    c.restore();
    return true;
  }

  const roadY = () => H * 0.785;
  const sc = () => S;
  const rand = (n) => {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const oldW = W || rect.width || 900;
    W = Math.max(320, rect.width || 900);
    H = Math.max(130, rect.height || 280);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    S = Math.max(0.46, Math.min(W / 1300, H / 460));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ratio = W / oldW;
    units.forEach(u => { u.x *= ratio; });
    projectiles.forEach(p => { p.x *= ratio; });
    particles.forEach(p => { p.x *= ratio; });
    floatingTexts.forEach(t => { t.x *= ratio; });
    towers.forEach(t => { t.x = W * t.slot; });
    backgroundSeed = Math.floor(W / 2);
    drawPortraits();
  }

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);

  function showMessage(text, duration = 1900) {
    messageEl.textContent = text;
    messageEl.classList.add('show');
    window.clearTimeout(messageTimer);
    messageTimer = window.setTimeout(() => messageEl.classList.remove('show'), duration);
  }

  function makeTowers() {
    return activeLevel.towers.map((entry, i) => {
      const base = TOWER_DEFS[entry.type];
      const hp = Math.round(base.hp * activeLevel.hpScale);
      return {
        ...base, ...entry, x: W * entry.slot, hp, maxHp: hp,
        damage: Math.round(base.damage * activeLevel.damageScale),
        cooldown: 0.55 + i * 0.13, hitFlash: 0, rewarded: false, destroyedAt: 0,
        animTime: 0, attackTimer: 0, poisonTimer: 0, poisonTick: 0, poisonDps: 0,
        bossPhase: 1, bossShield: 0, bossShieldCooldown: 7.5
      };
    });
  }

  function startLevel(index, showIntro = true) {
    currentLevelIndex = Math.max(0, Math.min(CAMPAIGN_LEVELS.length - 1, index));
    activeLevel = CAMPAIGN_LEVELS[currentLevelIndex];
    if (levelSelect) levelSelect.value = String(currentLevelIndex);
    if (levelSubtitleEl) levelSubtitleEl.textContent = activeLevel.subtitle.replace(/^Nivel \d+ · /, '');
    if (hudLevelName) hudLevelName.textContent = activeLevel.name;
    if (hudCampaignLabel) hudCampaignLabel.textContent = `CAMPAÑA 01 · ZONA ${String(currentLevelIndex + 1).padStart(2, '0')}`;
    if (battleLevelLabel) battleLevelLabel.textContent = `ZONA ${String(currentLevelIndex + 1).padStart(2, '0')} · ${activeLevel.name.toUpperCase()}`;
    hideAllModals();
    setActiveScreen('game');
    reset(showIntro);
    // El canvas estaba oculto en el mapa: recalcular su tamaño al entrar a la batalla.
    requestAnimationFrame(() => resize());
  }

  function reset(showIntro = true) {
    window.clearTimeout(finishTimer);
    energy = activeLevel.energy;
    units = [];
    towers = makeTowers();
    projectiles = [];
    particles = [];
    floatingTexts = [];
    impactEffects = [];
    elapsed = 0;
    paused = false;
    ended = false;
    outcome = '';
    shake = 0;
    spawnCooldown = Object.create(null);
    pauseBtn.textContent = '☰';
    pauseBtn.setAttribute('aria-label', 'Abrir menú de partida');
    statusEl.textContent = `NIVEL ${currentLevelIndex + 1} · ${activeLevel.name.toUpperCase()}`;
    $('tipText').textContent = 'Consejo: combina unidades y aprovecha las resistencias.';
    restartBtn.textContent = '↻ Reiniciar nivel';
    messageEl.classList.remove('show');
    hideAllModals();
    if (showIntro) showMessage(`ZONA ${String(currentLevelIndex + 1).padStart(2, '0')} · ${activeLevel.name.toUpperCase()}`, 2400);
    syncUI();
  }

  function liveTowers() { return towers.filter(t => t.hp > 0); }

  function syncUI() {
    energyEl.textContent = Math.floor(energy);
    towersEl.textContent = liveTowers().length;
    hordeEl.textContent = units.length;
    if (energyFill) energyFill.style.width = `${Math.max(0, Math.min(100, (energy / 300) * 100))}%`;
    cards.forEach(card => {
      const spec = UNIT_TYPES[card.dataset.unit];
      card.disabled = ended || paused || energy < spec.cost || units.length >= MAX_UNITS;
    });
    if (!ended && !paused) {
      const count = liveTowers().length;
      statusEl.textContent = count ? `Nivel ${currentLevelIndex + 1} · ${count} defensas` : '¡ÚLTIMA DEFENSA DESTRUIDA!';
    }
  }

  function spawn(type) {
    const spec = UNIT_TYPES[type];
    if (!spec || ended || paused) return;
    if (units.length >= MAX_UNITS) { showMessage('¡La horda está completa!'); return; }
    if (energy < spec.cost) { showMessage('No tienes energía suficiente'); return; }
    if (elapsed - (spawnCooldown[type] ?? -10) < 0.34) return;
    energy -= spec.cost;
    spawnCooldown[type] = elapsed;
    const offset = units.length % 4;
    units.push({
      ...spec, type, x: 36 * S - offset * 9 * S, y: roadY(),
      maxHp: spec.hp, attackCooldown: 0.25 + Math.random() * 0.25,
      slowTimer: 0, poisonTimer: 0, poisonTick: 0, poisonDps: 0,
      flash: 0, phase: Math.random() * Math.PI * 2,
      animTime: Math.random() * 0.2, attackTimer: 0, isMoving: true, dead: false,
      id: `${elapsed.toFixed(3)}-${Math.random().toString(36).slice(2, 8)}`
    });
    addFloatText(54 * S, roadY() - 96 * S, `−${spec.cost} ✦`, '#ffe08a');
    showMessage(`${spec.name.toUpperCase()} · ¡A LA BATALLA!`, 1200);
    syncUI();
  }

  cards.forEach(card => card.addEventListener('click', () => spawn(card.dataset.unit)));
  pauseBtn.addEventListener('click', openPauseMenu);

  restartBtn.addEventListener('click', () => {
    if (ended && outcome === 'victory' && currentLevelIndex < CAMPAIGN_LEVELS.length - 1) {
      startLevel(currentLevelIndex + 1);
    } else {
      startLevel(currentLevelIndex, false);
    }
  });
  if (levelSelect) levelSelect.addEventListener('change', () => startLevel(Number(levelSelect.value)));

  // Navegación principal.
  $('homePlayBtn').addEventListener('click', () => { setActiveScreen('campaign'); renderCampaignMap(); });
  $('homeHowBtn').addEventListener('click', () => showModal(helpOverlay));
  $('openOptionsBtn').addEventListener('click', () => showModal(optionsOverlay));
  $('campaignBackBtn').addEventListener('click', openHomeScreen);
  $('campaignQuickPlayBtn').addEventListener('click', () => startLevel(campaignProgress.maxUnlockedLevel));
  document.querySelectorAll('[data-campaign-level]').forEach(button => {
    button.addEventListener('click', () => {
      const index = Number(button.dataset.campaignLevel);
      if (index <= campaignProgress.maxUnlockedLevel) startLevel(index);
    });
  });

  // Menú de pausa y acciones posteriores a la partida.
  $('continueGameBtn').addEventListener('click', () => {
    hideModal(pauseOverlay);
    paused = false;
    syncUI();
    showMessage('¡LA BATALLA CONTINÚA!', 1100);
  });
  $('pauseRestartBtn').addEventListener('click', () => startLevel(currentLevelIndex, false));
  $('pauseCampaignBtn').addEventListener('click', openCampaignScreen);
  $('pauseHomeBtn').addEventListener('click', openHomeScreen);
  $('resultNextBtn').addEventListener('click', () => {
    if (outcome === 'victory' && currentLevelIndex < CAMPAIGN_LEVELS.length - 1) startLevel(currentLevelIndex + 1);
    else openCampaignScreen();
  });
  $('resultRetryBtn').addEventListener('click', () => startLevel(currentLevelIndex, false));
  $('resultMapBtn').addEventListener('click', openCampaignScreen);

  // Ayuda/opciones: cierres accesibles y pantalla completa si el navegador la permite.
  document.querySelectorAll('[data-close-modal]').forEach(button => {
    button.addEventListener('click', () => hideModal($(button.dataset.closeModal)));
  });
  [helpOverlay, optionsOverlay].forEach(modal => {
    modal.addEventListener('click', event => { if (event.target === modal) hideModal(modal); });
  });
  $('fullscreenBtn').addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
      $('fullscreenBtn').textContent = document.fullscreenElement ? 'DESACTIVAR' : 'ACTIVAR';
    } catch (error) {
      showMessage('Tu navegador no permite cambiar a pantalla completa desde aquí.', 2200);
    }
  });

  function addFloatText(x, y, text, color = '#fff') {
    floatingTexts.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
  }

  function spawnImpactEffect(kind, unit) {
    const config = IMPACT_CONFIG[kind];
    if (!config || !unit) return;
    impactEffects.push({
      kind,
      x: unit.x,
      y: (unit.y || roadY()) - (unit.height || 100) * S * 0.48,
      life: config.duration,
      duration: config.duration,
      size: config.size * S
    });
  }

  function burst(x, y, color = '#ffd36b', count = 8, strength = 1) {
    for (let i = 0; i < count; i++) {
      const a = rand(i + elapsed * 19 + x) * Math.PI * 2;
      const speed = (28 + rand(i + x * 0.17) * 82) * S * strength;
      particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 15 * S, life: 0.35 + rand(i + y) * 0.42, maxLife: 0.77, size: (2.5 + rand(i + 80) * 4.5) * S, color });
    }
  }

  function getNextTower(unit) {
    let next = null;
    for (const tower of towers) {
      if (tower.hp > 0 && tower.x >= unit.x && (!next || tower.x < next.x)) next = tower;
    }
    return next;
  }

  function beginBomberDetonation(unit, targetTower = null) {
    if (!unit || unit.detonating) return;
    unit.hp = 0;
    unit.dead = true;
    unit.detonating = true;
    unit.animTime = 0;
    unit.attackTimer = 0;
    unit.blastApplied = false;
    unit.explosionTower = targetTower && targetTower.hp > 0 ? targetTower : getNextTower(unit);
    unit.isMoving = false;
  }

  function applyBomberBlast(unit) {
    if (!unit || unit.blastApplied) return;
    unit.blastApplied = true;
    const directTarget = unit.explosionTower && unit.explosionTower.hp > 0 ? unit.explosionTower : null;
    const directRange = 155 * S;
    const splashRange = 245 * S;
    let damaged = 0;

    towers.forEach(tower => {
      if (tower.hp <= 0) return;
      const distance = Math.abs(tower.x - unit.x);
      if (tower === directTarget && distance <= directRange) {
        damageTower(tower, unit.explosionDamage || unit.damage, unit.x, 'explosive');
        damaged++;
      } else if (distance <= splashRange) {
        const splashFactor = directTarget ? 0.38 : 0.24;
        damageTower(tower, Math.round((unit.explosionDamage || unit.damage) * splashFactor), unit.x, 'explosive');
        damaged++;
      }
    });

    burst(unit.x, roadY() - 34 * S, '#ff9d35', 34, 2.0);
    burst(unit.x, roadY() - 22 * S, '#ffe36b', 18, 1.35);
    addFloatText(unit.x, roadY() - 92 * S, damaged ? '¡BOOOOM!' : '¡BOOM!', '#ffd27a');
  }

  function applyDamageToUnit(unit, damage, color = '#ff8b78', damageType = 'physical') {
    if (!unit || unit.hp <= 0 || unit.dead) return;
    let effectiveDamage = damage;
    if (unit.type === 'armored' && damageType === 'physical') effectiveDamage *= 0.62;
    if (unit.type === 'giant' && damageType === 'physical') effectiveDamage *= 0.82;
    if (unit.type === 'bomber' && damageType === 'explosive') effectiveDamage *= 0.82;
    if (unit.type === 'toxic' && damageType === 'poison') effectiveDamage *= 0.55;
    if (unit.type === 'runner' && damageType === 'explosive') effectiveDamage *= 1.18;
    unit.hp -= effectiveDamage;
    unit.flash = 0.16;
    if (unit.hp <= 0) {
      if (unit.type === 'bomber') {
        // Si lo destruyen antes de llegar, también detona; solo daña torres cercanas.
        beginBomberDetonation(unit);
        return;
      }
      unit.hp = 0;
      unit.dead = true;
      unit.animTime = 0;
      unit.attackTimer = 0;
      burst(unit.x, roadY() - unit.height * S * 0.35, '#a9c77b', 8, 0.7);
      addFloatText(unit.x, roadY() - unit.height * S - 18 * S, '¡KO!', color);
    }
  }

  function applyTowerPoison(tower, duration = 3.6, dps = 4.8) {
    if (!tower || tower.hp <= 0) return;
    tower.poisonTimer = Math.max(tower.poisonTimer || 0, duration);
    tower.poisonDps = Math.max(tower.poisonDps || 0, dps);
    tower.poisonTick = Math.min(tower.poisonTick || 0.35, 0.35);
  }

  function damageTower(tower, damage, sourceX, damageType = 'physical') {
    if (!tower || tower.hp <= 0) return;
    let effectiveDamage = damage;
    // Murallas y jefe resisten golpes simples; explosivos y toxinas sirven de contrajuego.
    if (damageType === 'physical' && tower.type === 'fortress') effectiveDamage *= 0.76;
    if (damageType === 'physical' && tower.type === 'boss') effectiveDamage *= 0.68;
    if (tower.type === 'boss' && tower.bossShield > 0) effectiveDamage *= damageType === 'explosive' ? 0.82 : 0.58;
    tower.hp = Math.max(0, tower.hp - effectiveDamage);
    tower.hitFlash = 0.14;
    if (tower.hp <= 0 && !tower.rewarded) {
      tower.rewarded = true;
      tower.destroyedAt = elapsed;
      energy += tower.reward;
      burst(tower.x, roadY() - 20 * S, tower.type === 'boss' ? '#b9a0e9' : '#ffbf65', tower.type === 'boss' ? 34 : 22, tower.type === 'boss' ? 1.8 : 1.55);
      addFloatText(tower.x, roadY() - tower.height * S - 18 * S, tower.reward ? `+${tower.reward} ✦` : '¡DESTRUIDA!', '#ffe27d');
      shake = tower.type === 'boss' ? 0.85 : 0.42;
      showMessage(tower.type === 'boss' ? '¡EL GUARDIÁN DEL SEPULCRO HA CAÍDO!' : `${tower.name.toUpperCase()} DESTRUIDA · +${tower.reward} ENERGÍA`, 2400);
      if (liveTowers().length === 0 && !ended) {
        finishTimer = window.setTimeout(() => finishGame('victory'), 850);
      }
      syncUI();
    } else {
      burst((tower.x + sourceX) / 2, roadY() - 20 * S, '#e8d4a5', 3, 0.4);
    }
  }

  function makeProjectile(tower, target, damage, options = {}) {
    const projectileType = options.type || 'arrow';
    const isArcherArrow = tower.type === 'archer' && projectileType === 'arrow';
    let sourceX = tower.x;
    let sourceY = roadY() - tower.height * S * 0.78;

    // Puntos de salida ajustados a la boca visible de cada estructura lateral.
    if (isArcherArrow) {
      sourceX = tower.x - 15 * S;
      sourceY = roadY() - 108 * S;
    } else if (tower.type === 'sniper') {
      sourceX = tower.x - 55 * S;
      sourceY = roadY() - 139 * S;
    } else if (tower.type === 'wizard') {
      sourceX = tower.x - 56 * S;
      sourceY = roadY() - 108 * S;
    } else if (tower.type === 'cannon') {
      sourceX = tower.x - 68 * S;
      sourceY = roadY() - 70 * S;
    } else if (tower.type === 'frost') {
      sourceX = tower.x - 43 * S;
      sourceY = roadY() - 139 * S;
    } else if (tower.type === 'plague') {
      sourceX = tower.x - 48 * S;
      sourceY = roadY() - 111 * S;
    } else if (tower.type === 'fortress') {
      sourceX = tower.x - 18 * S;
    }

    projectiles.push({
      x: sourceX,
      y: sourceY,
      target, damage, speed: (options.speed || 420) * S,
      color: options.color || '#ffe08a', type: options.type || 'arrow',
      radius: (options.radius || 0) * S,
      splashDamage: options.splashDamage || 0,
      chainDamage: options.chainDamage || 0,
      slow: options.slow || 0,
      poison: options.poison || 0,
      poisonDps: options.poisonDps || 0,
      damageType: options.damageType || 'physical',
      delay: Math.max(0, options.delay || 0),
      angle: 0
    });
  }

  function towerDamageAgainst(tower, target) {
    let multiplier = 1;
    // Contrajuego claro: cada defensa amenaza a una clase distinta de zombi.
    if (tower.type === 'wizard' && target.role === 'blindado') multiplier = target.type === 'giant' ? 1.38 : 1.65;
    if (tower.type === 'frost' && target.type === 'runner') multiplier = 1.50;
    if (tower.type === 'sniper' && target.type === 'bomber') multiplier = 1.25;
    if (tower.type === 'plague' && target.type === 'bomber') multiplier = 1.12;
    return Math.round(tower.damage * multiplier);
  }

  function towerShoot(tower) {
    const candidates = units
      .filter(u => u.hp > 0 && u.x < tower.x && tower.x - u.x <= tower.range * S)
      .sort((a, b) => b.x - a.x);
    if (!candidates.length) return false;
    const target = candidates[0];
    const hitDamage = towerDamageAgainst(tower, target);
    if (tower.attack === 'arrow') {
      if (tower.type === 'archer') {
        tower.animTime = 0;
        tower.attackTimer = ARCHER_ART.attack.frames / ARCHER_ART.attack.fps;
      }
      makeProjectile(tower, target, hitDamage, {
        speed: 520, color: '#f8d38a', type: 'arrow',
        // La flecha sale cuando el fotograma de suelta del arquero ya se ha mostrado.
        delay: 4.5 / ARCHER_ART.attack.fps, damageType: 'physical'
      });
    } else if (tower.attack === 'sniper') {
      tower.animTime = 0;
      tower.attackTimer = SNIPER_ART.attack.frames / SNIPER_ART.attack.fps;
      makeProjectile(tower, target, hitDamage, {
        speed: 760, color: '#ffb65f', type: 'sniper',
        // Sale después del fotograma de fogonazo del rifle.
        delay: 2 / SNIPER_ART.attack.fps, damageType: 'physical'
      });
    } else if (tower.attack === 'cannon') {
      tower.attackTimer = 0.22;
      makeProjectile(tower, target, hitDamage, { speed: 310, color: '#ffb15f', type: 'cannon', radius: 105, splashDamage: Math.round(hitDamage * 0.58), damageType: 'explosive' });
    } else if (tower.attack === 'wizard') {
      makeProjectile(tower, target, hitDamage, { speed: 390, color: '#c4a1ff', type: 'wizard', chainDamage: 13, slow: 1.35, damageType: 'wizard' });
    } else if (tower.attack === 'frost') {
      makeProjectile(tower, target, hitDamage, { speed: 420, color: '#9deaff', type: 'frost', slow: 2.2, damageType: 'frost' });
    } else if (tower.attack === 'plague') {
      makeProjectile(tower, target, hitDamage, { speed: 360, color: '#a3d95f', type: 'plague', slow: 0.5, poison: 4.2, poisonDps: 5, splashDamage: 5, radius: 55, damageType: 'poison' });
    } else if (tower.attack === 'curse') {
      const phaseDamage = tower.bossPhase >= 3 ? Math.round(hitDamage * 1.28) : tower.bossPhase === 2 ? Math.round(hitDamage * 1.12) : hitDamage;
      makeProjectile(tower, target, phaseDamage, { speed: 390, color: '#c38cff', type: 'curse', slow: 1.55, splashDamage: 12, radius: 72, damageType: 'arcane' });
    } else {
      candidates.slice(0, 2).forEach((u, i) => makeProjectile(tower, u, towerDamageAgainst(tower, u), { speed: 500, color: '#ffbc78', type: i ? 'bolt2' : 'bolt', damageType: 'physical' }));
    }
    return true;
  }

  function impactProjectile(p) {
    const target = p.target;
    if (!target || target.hp <= 0 || !units.includes(target)) return;
    applyDamageToUnit(target, p.damage, '#ff8b78', p.damageType || 'physical');
    if (p.type === 'wizard') spawnImpactEffect('wizard', target);
    else if (p.type === 'frost') spawnImpactEffect('frost', target);
    else if (p.type === 'plague') spawnImpactEffect('plague', target);
    if (p.slow) target.slowTimer = Math.max(target.slowTimer, p.slow);
    if (p.poison) {
      target.poisonTimer = Math.max(target.poisonTimer || 0, p.poison);
      target.poisonDps = Math.max(target.poisonDps || 0, p.poisonDps || 4);
      target.poisonTick = Math.min(target.poisonTick || .45, .45);
    }
    if (p.chainDamage) {
      const second = units.filter(u => u !== target && u.hp > 0 && Math.abs(u.x - target.x) < 112 * S)
        .sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
      if (second) {
        applyDamageToUnit(second, p.chainDamage, '#d5b2ff', 'wizard');
        spawnImpactEffect('wizard', second);
      }
    }
    const impactColor = p.type === 'wizard' ? '#d1a8ff'
      : p.type === 'frost' ? '#8fe8ff'
      : p.type === 'plague' ? '#a5e45b'
      : p.type === 'curse' ? '#c38cff'
      : p.type === 'cannon' ? '#ffb15f' : '#ffe09a';
    if (p.splashDamage) {
      units.forEach(u => { if (u !== target && u.hp > 0 && Math.abs(u.x - target.x) <= p.radius) applyDamageToUnit(u, p.splashDamage, '#ffbd70', p.damageType || 'explosive'); });
      burst(target.x, roadY() - 18 * S, impactColor, 15, 1.25);
    } else {
      burst(target.x, roadY() - 35 * S, impactColor, 5, 0.65);
    }
  }

  function updateUnits(dt) {
    const s = S;
    units.forEach(unit => {
      if (unit.dead) {
        unit.animTime = (unit.animTime || 0) + dt;
        if (unit.type === 'bomber' && unit.detonating && !unit.blastApplied) {
          const blastFrameTime = 4 / SPRITE_CONFIG.bomber.attack.fps;
          if (unit.animTime >= blastFrameTime) applyBomberBlast(unit);
        }
        return;
      }

      unit.animTime = (unit.animTime || 0) + dt;
      if (unit.poisonTimer > 0) {
        unit.poisonTimer = Math.max(0, unit.poisonTimer - dt);
        unit.poisonTick = (unit.poisonTick || 0) - dt;
        if (unit.poisonTick <= 0) {
          unit.poisonTick = 0.75;
          applyDamageToUnit(unit, (unit.poisonDps || 4) * 0.75, '#a6e36d', 'poison');
        }
      }
      if (unit.dead) return;
      unit.attackCooldown -= dt;
      unit.flash = Math.max(0, unit.flash - dt);
      unit.slowTimer = Math.max(0, unit.slowTimer - dt);
      unit.attackTimer = Math.max(0, (unit.attackTimer || 0) - dt);
      unit.isMoving = false;

      const targetTower = getNextTower(unit);
      if (targetTower) {
        const stopAt = targetTower.x - targetTower.width * s * 0.43 - unit.width * s * 0.30;
        if (unit.x >= stopAt) {
          if (unit.attackCooldown <= 0) {
            if (unit.type === 'bomber') {
              // No golpea: inicia la misma secuencia de detonación al llegar a la torre.
              beginBomberDetonation(unit, targetTower);
            } else {
              damageTower(targetTower, unit.damage, unit.x);
              if (unit.type === 'toxic') applyTowerPoison(targetTower, 3.6, 4.8);
              unit.attackCooldown = unit.rate;
              const attackConfig = SPRITE_CONFIG[unit.type] && SPRITE_CONFIG[unit.type].attack;
              const attackDuration = attackConfig ? attackConfig.frames / attackConfig.fps : 8 / 12;
              if (unit.attackTimer <= 0) {
                unit.animTime = 0;
                unit.attackTimer = attackDuration;
              }
            }
          }
        } else {
          const slow = unit.slowTimer > 0 ? 0.52 : 1;
          unit.x = Math.min(stopAt, unit.x + unit.speed * s * slow * dt);
          unit.isMoving = true;
        }
      } else {
        // La fortaleza es la última defensa; al caer, la partida termina.
        unit.x = Math.min(W + 30 * s, unit.x + unit.speed * s * dt);
        unit.isMoving = true;
      }
      unit.y = roadY() + Math.sin(elapsed * 5.2 + unit.phase) * 1.5 * s;
    });

    // Las unidades derrotadas permanecen hasta completar su propia animación de muerte.
    units = units.filter(u => {
      if (!u.dead) return true;
      const deathConfig = SPRITE_CONFIG[u.type] && SPRITE_CONFIG[u.type].death;
      const bomberBlast = u.type === 'bomber' && SPRITE_CONFIG.bomber.attack;
      const deathDuration = bomberBlast ? bomberBlast.frames / bomberBlast.fps
        : deathConfig ? deathConfig.frames / deathConfig.fps : 0.7;
      return (u.animTime || 0) < deathDuration;
    });
  }

  function updateTowers(dt) {
    towers.forEach(tower => {
      if (tower.hp <= 0) return;
      tower.cooldown -= dt;
      tower.hitFlash = Math.max(0, tower.hitFlash - dt);
      tower.animTime = (tower.animTime || 0) + dt;
      tower.attackTimer = Math.max(0, (tower.attackTimer || 0) - dt);

      if (tower.poisonTimer > 0) {
        tower.poisonTimer = Math.max(0, tower.poisonTimer - dt);
        tower.poisonTick -= dt;
        if (tower.poisonTick <= 0) {
          tower.poisonTick = .75;
          damageTower(tower, tower.poisonDps * .75, tower.x - 1, 'poison');
        }
      }

      if (tower.type === 'boss') {
        const healthRatio = tower.hp / tower.maxHp;
        const nextPhase = healthRatio <= .28 ? 3 : healthRatio <= .62 ? 2 : 1;
        if (nextPhase !== tower.bossPhase) {
          tower.bossPhase = nextPhase;
          showMessage(nextPhase === 2 ? 'EL GUARDIÁN DESPIERTA · FASE II' : 'EL GUARDIÁN ENTRA EN FURIA · FASE III', 2100);
          burst(tower.x, roadY() - 105 * S, '#b88bea', 18, 1.25);
        }
        tower.bossShieldCooldown -= dt;
        if (healthRatio < .72 && tower.bossShieldCooldown <= 0 && tower.bossShield <= 0) {
          tower.bossShield = 2.8;
          tower.bossShieldCooldown = 12.5;
          showMessage('¡EL GUARDIÁN LEVANTA SU ESCUDO!', 1500);
        }
        tower.bossShield = Math.max(0, tower.bossShield - dt);
      }

      if (tower.cooldown <= 0) {
        if (towerShoot(tower)) tower.cooldown = tower.type === 'boss' && tower.bossPhase >= 3 ? tower.rate * .72 : tower.rate;
        else tower.cooldown = 0.14;
      }
    });
  }

  function updateProjectiles(dt) {
    projectiles = projectiles.filter(p => {
      if (!p.target || p.target.hp <= 0 || !units.includes(p.target)) return false;
      if (p.delay > 0) {
        p.delay = Math.max(0, p.delay - dt);
        if (p.delay > 0) return true;
      }
      const tx = p.target.x;
      const ty = roadY() - (p.target.height || 100) * S * 0.55;
      const dx = tx - p.x, dy = ty - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (['arrow', 'sniper', 'cannon', 'wizard', 'frost', 'plague'].includes(p.type)) p.angle = Math.atan2(dy, dx) - Math.PI;
      const step = p.speed * dt;
      if (dist <= step + 5 * S) { impactProjectile(p); return false; }
      p.x += dx / dist * step;
      p.y += dy / dist * step;
      return true;
    });
  }

  function finishGame(result) {
    if (ended) return;
    ended = true;
    outcome = result;
    paused = true;
    hideModal(pauseOverlay);

    const title = $('resultTitle');
    const description = $('resultDescription');
    const kicker = $('resultKicker');
    const nextButton = $('resultNextBtn');
    const retryButton = $('resultRetryBtn');
    const levelNumber = $('resultLevelNumber');
    const towersRemaining = $('resultTowersRemaining');
    const isFinal = currentLevelIndex === CAMPAIGN_LEVELS.length - 1;

    if (levelNumber) levelNumber.textContent = String(currentLevelIndex + 1).padStart(2, '0');
    if (towersRemaining) towersRemaining.textContent = String(liveTowers().length);

    if (result === 'victory') {
      campaignProgress.completedLevels = [...new Set([...campaignProgress.completedLevels, currentLevelIndex])].sort((a, b) => a - b);
      if (currentLevelIndex < CAMPAIGN_LEVELS.length - 1) {
        campaignProgress.maxUnlockedLevel = Math.max(campaignProgress.maxUnlockedLevel, currentLevelIndex + 1);
      }
      saveCampaignProgress();
      renderCampaignMap();
      statusEl.textContent = isFinal ? '¡CEMENTERIO COMPLETADO!' : '¡VICTORIA!';
      $('tipText').textContent = isFinal ? 'Has derrotado al Guardián del Sepulcro.' : 'La horda ha conquistado esta zona.';
      restartBtn.textContent = isFinal ? '↻ Repetir nivel' : 'Siguiente nivel →';
      if (title) title.textContent = isFinal ? 'CEMENTERIO CONQUISTADO' : 'ZONA CONQUISTADA';
      if (description) description.textContent = isFinal
        ? 'El Guardián del Sepulcro ha caído. La campaña del cementerio está completa.'
        : `${activeLevel.name} ha caído. El siguiente territorio ya está abierto en el mapa.`;
      if (kicker) kicker.textContent = 'INFORME DE VICTORIA';
      if (nextButton) {
        nextButton.hidden = isFinal;
        nextButton.querySelector('span').textContent = 'SIGUIENTE ZONA';
      }
      if (retryButton) retryButton.textContent = isFinal ? 'REPETIR CAMPAÑA' : 'REPETIR ZONA';
      showMessage(isFinal ? '¡EL GUARDIÁN HA CAÍDO! · CEMENTERIO COMPLETADO' : `¡${activeLevel.name.toUpperCase()} CONQUISTADO!`, 4200);
    } else {
      statusEl.textContent = 'HORDA ELIMINADA';
      $('tipText').textContent = 'La horda ha sido derrotada. Cambia tu combinación y vuelve a intentarlo.';
      restartBtn.textContent = '↻ Reintentar nivel';
      if (title) title.textContent = 'LA HORDA HA CAÍDO';
      if (description) description.textContent = 'No quedan unidades ni energía suficiente. Reorganiza tu estrategia y vuelve a intentarlo.';
      if (kicker) kicker.textContent = 'INFORME DE DERROTA';
      if (nextButton) nextButton.hidden = true;
      if (retryButton) retryButton.textContent = 'VOLVER A INTENTAR';
      showMessage('TE HAS QUEDADO SIN ZOMBIS Y SIN ENERGÍA', 4200);
    }
    syncUI();
    showModal(resultOverlay);
  }

  function checkDefeat() {
    if (!ended && units.length === 0 && energy < CHEAPEST_UNIT && towers.some(t => t.hp > 0)) finishGame('defeat');
  }

  function update(dt) {
    if (paused || ended) return;
    elapsed += dt;
    updateUnits(dt);
    updateTowers(dt);
    updateProjectiles(dt);
    particles.forEach(p => {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 150 * S * dt;
    });
    particles = particles.filter(p => p.life > 0);
    impactEffects.forEach(effect => { effect.life -= dt; });
    impactEffects = impactEffects.filter(effect => effect.life > 0);
    floatingTexts.forEach(t => { t.life -= dt; t.y -= 25 * S * dt; });
    floatingTexts = floatingTexts.filter(t => t.life > 0);
    shake = Math.max(0, shake - dt);
    checkDefeat();
    syncUI();
  }

  // ---------- DIBUJO VECTORIAL DEL ESCENARIO ----------
  function rr(c, x, y, w, h, r, fill, stroke = null, line = 2) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = line; c.strokeStyle = stroke; c.stroke(); }
  }

  function poly(c, points, fill, stroke = '#17202b', line = 4) {
    c.beginPath();
    c.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
    c.closePath();
    c.fillStyle = fill; c.fill();
    if (stroke) { c.lineWidth = line; c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(); }
  }

  function line(c, x1, y1, x2, y2, color, width = 4) {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  }

  function ellipse(c, x, y, rx, ry, fill, stroke = '#18202a', lineWidth = 3) {
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.fillStyle = fill; c.fill();
    if (stroke) { c.lineWidth = lineWidth; c.strokeStyle = stroke; c.stroke(); }
  }

  function drawLevelOneBackground() {
    const far = level1BackgroundImages.far;
    const mid = level1BackgroundImages.mid;
    const ground = level1BackgroundImages.ground;
    const foreground = level1BackgroundImages.foreground;

    // Si falta cualquier PNG, el primer nivel usa el fondo procedural de
    // respaldo en vez de mostrar una composición incompleta.
    if (![far, mid, ground, foreground].every(imageReady)) return false;

    // Base opaca para las zonas transparentes de las cuatro ilustraciones.
    const base = ctx.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, '#101a35');
    base.addColorStop(0.58, '#1b2a3d');
    base.addColorStop(1, '#15251f');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);

    // Capas 1 y 2: cielo/paisaje y arquitectura del cementerio.
    // Se adaptan al lienzo panorámico actual del combate.
    ctx.drawImage(far, 0, 0, W, H);
    ctx.drawImage(mid, 0, 0, W, H);

    // Capa 3: se baja ligeramente para que el centro del camino coincida
    // con roadY(), donde caminan los zombis y se apoyan las torres.
    ctx.drawImage(ground, 0, H * 0.13, W, H);

    // Capa 4: solo la franja inferior funciona como primer plano cercano.
    // Así no tapa el camino ni las unidades durante el combate.
    const foregroundSourceY = 760;
    const foregroundSourceHeight = 320;
    const foregroundDestY = H * 0.81;
    const foregroundDestHeight = H * 0.19;
    ctx.drawImage(
      foreground,
      0, foregroundSourceY, foreground.naturalWidth, foregroundSourceHeight,
      0, foregroundDestY, W, foregroundDestHeight
    );
    return true;
  }

  function drawLevelTwoBackground() {
    const far = level2BackgroundImages.far;
    const mid = level2BackgroundImages.mid;
    const ground = level2BackgroundImages.ground;
    const foreground = level2BackgroundImages.foreground;

    // No mezclar capas incompletas: si falta un PNG, se conserva el fondo
    // procedural original de respaldo para este nivel.
    if (![far, mid, ground, foreground].every(imageReady)) return false;

    const base = ctx.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, '#101b35');
    base.addColorStop(0.62, '#1b2c40');
    base.addColorStop(1, '#15221f');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);

    // El recorte mantiene la misma relación de aspecto que el canvas.
    // No se estira una imagen 16:9 para convertirla en una tira ultraancha.
    const drawPanoramicSlice = (image, sourceY) => {
      const sourceHeight = Math.min(
        image.naturalHeight,
        image.naturalWidth * (H / W)
      );
      const maxY = Math.max(0, image.naturalHeight - sourceHeight);
      const y = Math.max(0, Math.min(maxY, sourceY));
      ctx.drawImage(
        image,
        0, y, image.naturalWidth, sourceHeight,
        0, 0, W, H
      );
    };

    // Capa lejana: conserva luna, cielo y silueta del castillo.
    drawPanoramicSlice(far, 35);
    // Las tres capas cercanas se alinean con la franja inferior de sus PNG.
    const bottomSliceY = Math.max(0, mid.naturalHeight - mid.naturalWidth * (H / W));
    drawPanoramicSlice(mid, bottomSliceY);
    drawPanoramicSlice(ground, Math.max(0, ground.naturalHeight - ground.naturalWidth * (H / W)));
    drawPanoramicSlice(foreground, Math.max(0, foreground.naturalHeight - foreground.naturalWidth * (H / W)));
    return true;
  }

  function drawBackground() {
    if (currentLevelIndex === 0 && drawLevelOneBackground()) return;
    if (currentLevelIndex === 1 && drawLevelTwoBackground()) return;
    const s = S, y = roadY();
    const palette = activeLevel.palette;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, palette.sky[0]);
    sky.addColorStop(0.48, palette.sky[1]);
    sky.addColorStop(1, '#273b42');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    // Resplandor lunar y luna.
    const moonX = W * 0.77, moonY = H * 0.20, moonR = Math.max(18, 38 * s);
    const glow = ctx.createRadialGradient(moonX, moonY, 2, moonX, moonY, moonR * 3.3);
    glow.addColorStop(0, '#e5e8d8aa'); glow.addColorStop(1, '#cbd8e000');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(moonX, moonY, moonR * 3.3, 0, Math.PI * 2); ctx.fill();
    ellipse(ctx, moonX, moonY, moonR, moonR, '#e5e3c6', '#77809a', 2 * s);
    ellipse(ctx, moonX + moonR * .34, moonY - moonR * .2, moonR * .76, moonR * .86, '#6c7891', null, 0);
    ctx.globalAlpha = .45;
    for (let i = 0; i < 9; i++) {
      const x = (i * 173 + 49) % W, yy = 16 * s + rand(i + backgroundSeed) * H * .36;
      const r = (1.2 + rand(i + 30) * 1.5) * s;
      ellipse(ctx, x, yy, r, r, '#f4e9c8', null, 0);
    }
    ctx.globalAlpha = 1;

    // Nubes finas.
    for (let i = 0; i < 4; i++) {
      const x = ((i * 281 + 90) % (W + 180)) - 60;
      const cy = H * (.14 + (i % 2) * .10);
      ctx.fillStyle = '#71809a55';
      ellipse(ctx, x, cy, 58 * s, 12 * s, '#65748f50', null, 0);
      ellipse(ctx, x + 30 * s, cy - 5 * s, 38 * s, 15 * s, '#65748f55', null, 0);
    }

    // Horizonte más alto y más terreno visible: cámara ligeramente elevada.
    // Los sprites conservan su vista lateral original; no se rotan ni se deforman.
    poly(ctx, [[0,H*.43],[W*.13,H*.27],[W*.25,H*.38],[W*.39,H*.23],[W*.54,H*.38],[W*.69,H*.26],[W*.83,H*.39],[W,H*.29],[W,H*.66],[0,H*.66]], '#303c51', null, 0);
    poly(ctx, [[0,H*.52],[W*.18,H*.39],[W*.32,H*.48],[W*.49,H*.35],[W*.66,H*.49],[W*.83,H*.38],[W,H*.48],[W,H*.73],[0,H*.73]], '#263744', null, 0);

    drawDistantChurch(W * .12, H * .52, s * .72);
    drawTreeSilhouette(W * .02, H * .59, s * 1.05);
    drawTreeSilhouette(W * .88, H * .58, s * 1.10);
    drawTreeSilhouette(W * .97, H * .61, s * .78);

    // Niebla y elementos del plano medio quedan más atrás del camino.
    const mist = ctx.createLinearGradient(0, H * .45, 0, H * .76);
    mist.addColorStop(0, '#a9b9bd00'); mist.addColorStop(.55, palette.mist); mist.addColorStop(1, '#b6c6bd00');
    ctx.fillStyle = mist; ctx.fillRect(0, H*.44, W, H*.34);

    // Campo con una franja mayor visible entre horizonte y camino.
    const ground = ctx.createLinearGradient(0, H*.52, 0, H);
    ground.addColorStop(0, palette.ground[0]); ground.addColorStop(.35, '#263d34'); ground.addColorStop(1, palette.ground[1]);
    ctx.fillStyle = ground; ctx.fillRect(0, H*.52, W, H*.48);

    // Lápidas, rejas y vegetación en un plano medio elevado.
    for (let i = 0; i < Math.ceil(W / (105 * s)); i++) {
      const x = i * 105 * s + 38 * s;
      if (Math.abs(x - W * .12) < 54 * s || Math.abs(x - W * .77) < 46 * s) continue;
      const top = H * (.53 + rand(i + 11) * .055);
      drawGravestone(x, top, (0.66 + rand(i + 15) * .34) * s, i % 3);
    }
    drawFence(0, H*.60, W, s);

    // Camino con más superficie visible, como una vista 2D ligeramente elevada.
    const pathTop = y - 54 * s, pathBottom = y + 42 * s;
    ctx.fillStyle = '#16272b88'; ctx.fillRect(0, pathTop + 7*s, W, pathBottom - pathTop + 8*s);
    const path = ctx.createLinearGradient(0, pathTop, 0, pathBottom);
    path.addColorStop(0, '#806d55'); path.addColorStop(.18, '#a18a68'); path.addColorStop(.76, '#92785a'); path.addColorStop(1, '#554f40');
    ctx.fillStyle = path;
    ctx.beginPath();
    ctx.moveTo(0, pathTop + 8*s);
    ctx.lineTo(W*.07, pathTop);
    ctx.lineTo(W*.93, pathTop);
    ctx.lineTo(W, pathTop + 8*s);
    ctx.lineTo(W, pathBottom);
    ctx.lineTo(0, pathBottom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c6ae7c'; ctx.lineWidth = 3*s;
    ctx.beginPath(); ctx.moveTo(0, pathTop + 8*s); ctx.lineTo(W*.07, pathTop); ctx.lineTo(W*.93, pathTop); ctx.lineTo(W, pathTop + 8*s); ctx.stroke();
    ctx.fillStyle = '#554a3c'; ctx.fillRect(0, pathBottom - 3*s, W, 4*s);
    // Los adoquines se distribuyen por toda la superficie visible.
    for (let i = 0; i < Math.ceil(W / (82*s)); i++) {
      const x = (i * 82 + 29) * s;
      const yy = y + (rand(i + 81) - .5) * 62*s;
      ellipse(ctx, x, yy, (3 + rand(i+1)*5)*s, (1.4+rand(i+2)*2)*s, i%2?'#645b4b':'#b19a72', null, 0);
      if (i % 3 === 0) line(ctx, x + 10*s, yy + 5*s, x + 17*s, yy + 7*s, '#544d40', 1.6*s);
    }
    // Hierba en los bordes; nunca invade el área útil del camino.
    for (let i = 0; i < Math.ceil(W / (24*s)); i++) {
      const x = i * 24*s + rand(i+200)*9*s;
      for (const edge of [pathTop - 3*s, pathBottom + 3*s]) {
        line(ctx, x, edge, x - 3*s, edge - (4 + rand(i+30)*7)*s, '#6c9360', 1.8*s);
        line(ctx, x, edge, x + 4*s, edge - (3 + rand(i+40)*6)*s, '#8ba86b', 1.5*s);
      }
    }
    // Calabazas/faroles como acentos ambientales.
    drawLantern(W*.31, y - 74*s, s*.54);
    drawPumpkin(W*.88, y + 27*s, s*.42);
  }

  function drawDistantChurch(x, y, s) {
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
    poly(ctx,[[-31,0],[-31,-54],[0,-79],[31,-54],[31,0]],'#1a2935','#18222c',3);
    poly(ctx,[[-13,-55],[-13,-91],[0,-109],[13,-91],[13,-55]],'#202c3b','#18222c',3);
    rr(ctx,-7,-73,14,18,3,'#d7c89a','#18222c',2);
    rr(ctx,-9,-28,18,28,8,'#111e29','#111e29',2);
    line(ctx,0,-111,0,-125,'#1a2634',3); line(ctx,-8,-118,8,-118,'#1a2634',3);
    ctx.restore();
  }

  function drawTreeSilhouette(x, y, s) {
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
    line(ctx,0,0,5,-122,'#1b2b31',13);
    line(ctx,4,-79,-31,-126,'#1b2b31',8); line(ctx,-31,-126,-52,-147,'#1b2b31',4);
    line(ctx,3,-91,35,-132,'#1b2b31',7); line(ctx,35,-132,55,-151,'#1b2b31',4);
    line(ctx,0,-52,-23,-76,'#1b2b31',7); line(ctx,0,-52,27,-76,'#1b2b31',6);
    ctx.restore();
  }

  function drawGravestone(x, y, s, kind) {
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
    const c = ['#657177','#77766e','#626d72'][kind];
    if (kind === 0) rr(ctx,-13,-30,26,32,8,c,'#26343a',2.5);
    else if (kind === 1) poly(ctx,[[-14,0],[-14,-25],[-7,-35],[7,-35],[14,-25],[14,0]],c,'#26343a',2.5);
    else poly(ctx,[[-15,0],[-15,-25],[0,-39],[15,-25],[15,0]],c,'#26343a',2.5);
    line(ctx,-7,-21,7,-21,'#aeb6aa',1.5);
    ctx.restore();
  }

  function drawFence(x, y, width, s) {
    ctx.save(); ctx.globalAlpha = .44; ctx.strokeStyle = '#1c2c32'; ctx.lineWidth = 2.4*s;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+width,y); ctx.stroke();
    for (let xx=x; xx<x+width; xx+=26*s) {
      line(ctx,xx,y+13*s,xx,y-20*s,'#1b2b32',2.4*s);
      poly(ctx,[[xx-4*s,y-18*s],[xx,y-27*s],[xx+4*s,y-18*s]],'#1b2b32',null,0);
    }
    ctx.restore();
  }

  function drawLantern(x,y,s) {
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
    const glow=ctx.createRadialGradient(0,-30,2,0,-30,34); glow.addColorStop(0,'#ffd78c66'); glow.addColorStop(1,'#ffd78c00');
    ctx.fillStyle=glow; ctx.beginPath(); ctx.arc(0,-30,34,0,Math.PI*2); ctx.fill();
    line(ctx,0,0,0,-58,'#2c3035',4); rr(ctx,-8,-52,16,20,3,'#323c43','#171f29',2); rr(ctx,-5,-48,10,12,2,'#ffcb73',null,0); line(ctx,-12,-55,12,-55,'#202a30',3);
    ctx.restore();
  }

  function drawPumpkin(x,y,s) {
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
    ellipse(ctx,0,0,18,13,'#d47736','#572f27',2.4); ellipse(ctx,-7,0,8,12,'#e78a3f','#572f27',1.5); ellipse(ctx,7,0,8,12,'#c76a31','#572f27',1.5);
    line(ctx,0,-12,3,-18,'#526b42',3);
    poly(ctx,[[-7,-2],[-3,-5],[0,-2],[3,-5],[7,-2],[4,5],[0,3],[-4,5]],'#392c2b',null,0);
    ctx.restore();
  }

  // ---------- ZOMBIS: siluetas vectoriales provisionales ----------
  function drawZombieArt(c, type, phase, action = 'walk', flash = false, size = 1) {
    c.save(); c.scale(size,size);
    if (action === 'death') {
      c.rotate(Math.min(1.12, Math.max(0, phase * 1.8)));
      c.scale(1, Math.max(.55, 1 - phase * .28));
    }
    const swing = Math.sin(phase) * (action === 'attack' ? 0.16 : 0.42);
    const bob = action === 'walk' ? Math.abs(Math.sin(phase*2))*2 : action === 'attack' ? -3 : 0;
    const outline = '#18232a';
    let skin = '#88b85d', shirt = '#6b5447';
    if (type === 'runner') { skin='#9bc76d'; shirt='#6c4540'; }
    if (type === 'armored') { skin='#91b86b'; shirt='#56636b'; }
    if (type === 'giant') { skin='#83ad59'; shirt='#624c42'; }
    if (flash) skin = '#d9edc2';

    // Sombra y piernas.
    ellipse(c,0,-2, type==='giant'?43:31, 7, '#10191d66', null, 0);
    if (type === 'giant') {
      line(c,-17,-41,-25+swing*8,-8,outline,13); line(c,17,-41,28-swing*8,-8,outline,13);
      line(c,-25+swing*8,-8,-37+swing*8,-4,'#4a403b',14); line(c,28-swing*8,-8,39-swing*8,-4,'#4a403b',14);
    } else if (type === 'armored') {
      line(c,-13,-37,-16+swing*7,-5,outline,12); line(c,14,-37,19-swing*7,-5,outline,12);
      line(c,-16+swing*7,-5,-25,-3,'#494a47',13); line(c,19-swing*7,-5,28,-3,'#494a47',13);
    } else {
      line(c,-12,-34,-17+swing*8,-5,outline,10); line(c,12,-34,18-swing*8,-5,outline,10);
      line(c,-17+swing*8,-5,-26,-3,'#4a413b',11); line(c,18-swing*8,-5,27,-3,'#4a413b',11);
    }

    if (type === 'runner') {
      // Postura inclinada y cuerpo estrecho.
      c.save(); c.translate(5,-52+bob); c.rotate(-.16);
      rr(c,-20,-31,39,48,11,shirt,outline,4);
      poly(c,[[-15,-12],[0,-19],[14,-8],[8,3],[-13,5]],'#7e5749',outline,2.5);
      c.restore();
      line(c,-8,-65,-30-swing*15,-40,outline,9); line(c,-30-swing*15,-40,-36-swing*12,-33,skin,8);
      line(c,14,-63,33+swing*18,-82,outline,9); line(c,33+swing*18,-82,40+swing*16,-90,skin,8);
      ellipse(c,13,-91,20,19,skin,outline,4);
      poly(c,[[0,-100],[8,-112],[22,-107],[34,-96],[25,-91],[7,-93]],'#45633c',outline,2);
      ellipse(c,23,-94,3.5,4,'#f5db83',outline,1.4); ellipse(c,34,-92,2.3,2.3,'#17242a',null,0);
      line(c,17,-82,31,-79,'#4a3831',2.5);
    } else if (type === 'bomber') {
      // Explosivo: cuerpo más ancho, cinturón de cargas y una bomba visible a la espalda.
      rr(c,-30,-86,62,57,13,'#675447',outline,5);
      poly(c,[[-28,-78],[-12,-92],[18,-84],[27,-57],[-13,-50]],'#846047',outline,3);
      line(c,-24,-60,-43-swing*8,-38,outline,13); line(c,-43-swing*8,-38,-50,-28,skin,11);
      line(c,24,-61,42+swing*8,-39,outline,12); line(c,42+swing*8,-39,49,-30,skin,10);
      ellipse(c,5,-111,23,22,skin,outline,4);
      poly(c,[[-17,-116],[-13,-134],[7,-140],[25,-125],[25,-111],[9,-119],[-2,-116]],'#29343a',outline,3);
      ellipse(c,0,-112,4,4,'#ffe47a',outline,1.5); ellipse(c,15,-111,4,4,'#ffe47a',outline,1.5);
      rr(c,-38,-96,20,32,5,'#a34d34','#2a2427',3); line(c,-29,-98,-29,-111,'#e1b45d',3); ellipse(c,-29,-112,4,4,'#ffcb6d','#3a2a26',1.5);
    } else if (type === 'toxic') {
      rr(c,-28,-83,57,55,13,'#566446',outline,5);
      poly(c,[[-27,-77],[-10,-91],[18,-81],[28,-55],[-16,-48]],'#567e48',outline,3);
      line(c,-22,-64,-43-swing*8,-43,outline,12); line(c,-43-swing*8,-43,-50,-33,'#8fd45e',10);
      line(c,24,-63,42+swing*8,-42,outline,13); line(c,42+swing*8,-42,48,-32,'#8fd45e',10);
      ellipse(c,4,-108,23,22,'#80c653',outline,4);
      poly(c,[[-18,-114],[-13,-132],[7,-138],[25,-122],[25,-108],[8,-116],[-3,-113]],'#354d36',outline,3);
      ellipse(c,0,-109,4,4,'#dcff8a',outline,1.5); ellipse(c,15,-108,4,4,'#dcff8a',outline,1.5);
      // Ampolla tóxica dorsal.
      rr(c,22,-91,18,30,5,'#8ac65b','#29362b',2.5); ellipse(c,31,-88,7,5,'#cbf77a','#344a2b',1.5);
    } else if (type === 'armored') {
      rr(c,-28,-82,58,55,12,shirt,outline,5);
      poly(c,[[-27,-73],[-42,-86],[-38,-104],[-19,-98],[-15,-83]],'#849096',outline,4);
      poly(c,[[17,-82],[28,-101],[45,-97],[42,-77],[28,-69]],'#78858b',outline,4);
      rr(c,-25,-72,49,18,5,'#a4a9a3',outline,3);
      rr(c,-12,-68,22,14,4,'#5b656a','#303b42',2);
      line(c,-25,-61,-42-swing*8,-38,outline,12); line(c,-42-swing*8,-38,-44,-28,'#788d62',10);
      line(c,25,-60,43+swing*8,-42,outline,13); line(c,43+swing*8,-42,46,-31,'#879d67',10);
      ellipse(c,5,-101,22,21,skin,outline,4);
      poly(c,[[-17,-104],[-14,-122],[5,-128],[24,-119],[25,-102],[12,-109],[-1,-108]],'#687b7e',outline,4);
      ellipse(c,11,-102,4,4,'#f4d978',outline,1.5); ellipse(c,23,-100,3,3,'#16232a',null,0);
      line(c,2,-88,19,-86,'#3c302c',3);
    } else if (type === 'giant') {
      rr(c,-39,-101,78,68,24,shirt,outline,6);
      poly(c,[[-35,-91],[-57,-77],[-60,-53],[-43,-44],[-28,-64]],skin,outline,5);
      poly(c,[[35,-91],[58,-78],[65,-54],[47,-43],[30,-62]],skin,outline,5);
      line(c,-48,-54,-60-swing*7,-32,outline,18); line(c,-60-swing*7,-32,-68,-25,skin,17);
      line(c,49,-53,62+swing*7,-30,outline,18); line(c,62+swing*7,-30,70,-23,skin,17);
      ellipse(c,7,-133,33,31,skin,outline,6);
      poly(c,[[-25,-139],[-16,-164],[9,-169],[30,-153],[35,-131],[16,-141],[-4,-139]],'#536943',outline,4);
      ellipse(c,1,-137,6,7,'#f4d879',outline,2); ellipse(c,24,-134,5,6,'#f4d879',outline,2);
      ellipse(c,3,-136,2.5,3,'#1b2928',null,0); ellipse(c,25,-134,2.5,3,'#1b2928',null,0);
      poly(c,[[-2,-119],[8,-111],[22,-117],[17,-106],[4,-105]],'#3a2828',outline,2.5);
      line(c,-20,-94,-8,-85,'#9ab86b',3); line(c,19,-96,29,-87,'#9ab86b',3);
    } else {
      // Caminante clásico: espalda encorvada y brazos extendidos.
      rr(c,-22,-75,47,47,13,shirt,outline,4);
      poly(c,[[-19,-66],[-5,-74],[18,-60],[13,-44],[-14,-43]],'#795b48',outline,2.5);
      line(c,-17,-66,-38-swing*15,-49,outline,9); line(c,-38-swing*15,-49,-48-swing*14,-43,skin,8);
      line(c,18,-67,37+swing*15,-52,outline,9); line(c,37+swing*15,-52,48+swing*14,-47,skin,8);
      ellipse(c,4,-99,22,21,skin,outline,4);
      poly(c,[[-16,-105],[-11,-119],[4,-125],[21,-115],[25,-101],[8,-108],[-3,-104]],'#536b3f',outline,3);
      ellipse(c,12,-101,4,4,'#f3d979',outline,1.5); ellipse(c,24,-98,2.5,2.5,'#15242a',null,0);
      line(c,5,-87,21,-85,'#43302c',2.8);
      line(c,-3,-83,-7,-78,'#d0d18b',2);
    }

    // Detalles comunes: costuras, rasgones y brillos.
    if (type !== 'giant') {
      line(c,-12,-59,-3,-49,'#c4ae7c',2); line(c,7,-35,17,-43,'#c4ae7c',2);
    }
    if (type === 'armored') {
      rr(c,-6,-53,15,8,3,'#d5b36a','#28333a',1.6);
    }
    c.restore();
  }

  function drawPortraits() {
    document.querySelectorAll('.unit-art').forEach(el => {
      const c = el.getContext('2d');
      c.clearRect(0, 0, el.width, el.height);
      const type = el.dataset.portrait;
      const reference = referenceImages[type];
      if (reference && reference.complete && reference.naturalWidth) {
        c.drawImage(reference, 2, 0, el.width - 4, el.height);
      } else {
        c.save(); c.translate(el.width * .50, el.height * .93);
        drawZombieArt(c, type, 1.4, 'walk', false, .56);
        c.restore();
      }
    });
  }

  function drawUnit(unit) {
    const s = S;
    ctx.save();

    // No existe estado idle: mientras no ataca, el zombi conserva su ciclo walk/run.
    const movementState = unit.type === 'runner' ? 'run' : 'walk';
    const state = unit.type === 'bomber' && unit.detonating ? 'attack'
      : unit.dead ? 'death'
      : unit.attackTimer > 0 ? 'attack'
      : movementState;

    if (unit.flash > 0 && !unit.dead) ctx.globalAlpha = unit.flash > .08 ? .72 : 1;
    ctx.translate(unit.x, unit.y);

    // Sombra de apoyo: aporta profundidad sin cambiar el ángulo ni la proporción del sprite.
    ellipse(ctx, 0, 3*s, Math.max(16, unit.width*s*.52), 5*s, '#10191d66', null, 0);

    const rendered = drawSpriteAnimation(ctx, unit.type, state, unit.animTime || 0, s);
    if (!rendered) {
      const fallbackAction = state === 'attack' ? 'attack' : state === 'death' ? 'death' : 'walk';
      drawZombieArt(ctx, unit.type, unit.animTime || elapsed * 6, fallbackAction, unit.flash > .08, s);
    }
    ctx.restore();

    if (unit.dead) return;
    const barW = Math.max(28, unit.width * s * .86);
    const barY = roadY() - unit.height * s - 18 * s;
    rr(ctx, unit.x - barW / 2, barY, barW, 5 * s, 2 * s, '#172129', '#11191f', 1 * s);
    rr(ctx, unit.x - barW / 2, barY, barW * Math.max(0, unit.hp / unit.maxHp), 5 * s, 2 * s, unit.hp / unit.maxHp > .35 ? '#9cdb72' : '#e88a63', null, 0);
    if (unit.slowTimer > 0) {
      ctx.fillStyle = '#b8eaff'; ctx.font = `bold ${12 * s}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('✧', unit.x, barY - 4 * s);
    }
  }

  // ---------- TORRES Y FORTALEZA ----------
  function drawArcherFallback(t) {
    const s=S; ctx.save(); ctx.translate(t.x,roadY()); ctx.scale(s,s);
    // Respaldo vectorial mientras se descargan los PNG.
    line(ctx,-30,-3,-27,-90,'#503c31',11); line(ctx,28,-3,27,-90,'#503c31',11);
    line(ctx,-29,-35,28,-35,'#9b6a43',8); line(ctx,-27,-70,27,-70,'#765037',5);
    rr(ctx,-48,-98,96,13,4,'#a57549','#342d2c',4);
    poly(ctx,[[-51,-99],[-38,-124],[38,-124],[52,-99]],'#4a3b39','#202932',4);
    poly(ctx,[[-40,-122],[0,-151],[41,-122]],'#704738','#202932',4);
    ellipse(ctx,4,-105,10,10,'#d2a36e','#273039',2.5);
    rr(ctx,-7,-96,22,23,6,'#526d4b','#1e2a2c',2.5);
    line(ctx,12,-92,26,-81,'#c6aa70',3); line(ctx,26,-81,30,-96,'#d8c89f',2);
    line(ctx,-8,-91,-18,-82,'#273039',4);
    line(ctx,36,-125,36,-160,'#302f35',3); poly(ctx,[[38,-157],[65,-151],[38,-142]],'#9b4145','#34242c',2);
    ctx.restore();
  }

  function drawArcher(t) {
    const towerImage = archerImages.tower;
    const idleImage = archerImages.idle;
    const attackImage = archerImages.attack;
    if (!imageReady(towerImage) || !imageReady(idleImage)) {
      drawArcherFallback(t);
      return;
    }

    const s = S, y = roadY();
    ctx.save();
    ctx.translate(t.x, y);
    ctx.scale(s, s);

    // La torre queda anclada al camino; su arte cuadrado se escala a una huella de 166 unidades.
    ctx.drawImage(towerImage, -83, -166, 166, 166);

    // El arquero se coloca sobre la plataforma, centrado y con la línea de apoyo fija.
    // Cada celda mide 512x512; las hojas idle/attack comparten una línea de pies cercana a Y=480.
    const isAttacking = t.attackTimer > 0 && imageReady(attackImage);
    const sheet = isAttacking ? attackImage : idleImage;
    const config = isAttacking ? ARCHER_ART.attack : ARCHER_ART.idle;
    const time = isAttacking ? t.animTime : elapsed + t.slot * 3;
    const rawFrame = Math.floor(Math.max(0, time) * config.fps);
    const frame = isAttacking
      ? Math.min(config.frames - 1, rawFrame)
      : rawFrame % config.frames;

    const cellSize = 70;
    const spriteY = -151;
    ctx.drawImage(sheet, frame * 512, 0, 512, 512, -cellSize / 2, spriteY, cellSize, cellSize);
    ctx.restore();
  }

  function drawSniper(t) {
    const s = S;
    const towerImage = sniperImages.tower;
    const idleImage = sniperImages.idle;
    const attackImage = sniperImages.attack;
    ctx.save();
    ctx.translate(t.x, roadY());
    ctx.scale(s, s);

    if (imageReady(towerImage)) {
      // Torre completa con parapeto, mira y banderas azules.
      ctx.drawImage(towerImage, -89, -166, 178, 166);
      const isAttacking = t.attackTimer > 0 && imageReady(attackImage);
      const sheet = isAttacking ? attackImage : idleImage;
      const config = isAttacking ? SNIPER_ART.attack : SNIPER_ART.idle;
      if (imageReady(sheet)) {
        const rawFrame = Math.floor(Math.max(0, t.animTime || 0) * config.fps);
        const frame = isAttacking
          ? Math.min(config.frames - 1, rawFrame)
          : rawFrame % config.frames;
        // Ambas hojas comparten celdas de 512 y la misma colocación sobre el parapeto.
        ctx.drawImage(sheet, frame * 512, 0, 512, 512, -42, -174, 84, 84);
      }
    } else {
      // Respaldo vectorial si no se ha colocado la torre PNG.
      poly(ctx,[[-37,0],[-31,-127],[-23,-146],[24,-146],[32,-127],[38,0]],'#727b7d','#202a32',4);
      rr(ctx,-45,-133,90,15,4,'#a1a49a','#273039',4);
      for(let i=-1;i<=1;i++) rr(ctx,i*25-7,-151,14,21,3,'#68737a','#273039',3);
      rr(ctx,-27,-98,54,7,2,'#444f57',null,0);
      rr(ctx,-12,-78,24,37,5,'#283b45','#17232b',3);
      ellipse(ctx,-1,-149,10,10,'#d5a777','#1c2931',2.5);
      rr(ctx,-13,-139,23,18,5,'#596c5b','#202b32',2.5);
      line(ctx,-17,-132,-35,-137,'#202930',4); line(ctx,-35,-137,-58,-137,'#202930',4); line(ctx,-55,-137,-55,-133,'#d4b56d',2);
      line(ctx,12,-134,24,-123,'#202930',3);
    }
    ctx.restore();
  }

  function drawCannon(t) {
    const s = S;
    const cannonImage = cannonImages.tower;
    const fireImage = cannonImages.fire;
    ctx.save();
    ctx.translate(t.x, roadY());
    ctx.scale(s, s);

    if (imageReady(cannonImage)) {
      // Mantiene la proporción original del cañón dentro de su área visual.
      drawImageContain(ctx, cannonImage, -72, -126, 144, 126);
    } else {
      // Respaldo vectorial hasta colocar cannon_tower.png.
      poly(ctx,[[-51,0],[-45,-45],[-28,-61],[28,-61],[45,-45],[51,0]],'#59636a','#202a32',4);
      rr(ctx,-42,-34,84,18,5,'#78858a','#27333b',3);
      ellipse(ctx,-27,-8,14,14,'#333d46','#171f28',3); ellipse(ctx,27,-8,14,14,'#333d46','#171f28',3);
      ctx.save(); ctx.translate(-4,-59); ctx.rotate(-.11);
      rr(ctx,-58,-17,73,28,8,'#374752','#17232b',4);
      rr(ctx,-69,-20,19,34,5,'#758087','#17232b',4);
      rr(ctx,-53,-13,43,5,2,'#8b9997',null,0);
      ctx.restore();
      rr(ctx,-20,-75,41,16,5,'#9a704c','#292f32',3);
    }

    if (t.attackTimer > 0) {
      if (imageReady(fireImage)) {
        // Destello independiente en la boca del cañón.
        drawImageContain(ctx, fireImage, -112, -98, 54, 46);
      } else {
        ctx.globalAlpha = Math.min(1, t.attackTimer / .22);
        poly(ctx,[[-62,-63],[-83,-76],[-72,-60],[-88,-49],[-62,-53]],'#ffd36b','#a65b2f',1.8);
        ellipse(ctx,-71,-60,7,7,'#fff2bd',null,0);
      }
    }
    ctx.restore();
  }

  function drawWizard(t) {
    const s = S;
    ctx.save();
    ctx.translate(t.x, roadY());
    ctx.scale(s, s);
    if (imageReady(wizardImages.tower)) {
      // La torre del mago tiene el cañón lateral orientado a la izquierda.
      // Se conserva la huella lógica existente; el PNG se dibuja anclado al camino.
      drawImageContain(ctx, wizardImages.tower, -84, -184, 168, 184);
    } else {
      // Respaldo vectorial hasta que wizard_tower.png esté disponible.
      poly(ctx,[[-42,0],[-33,-113],[-23,-143],[23,-143],[34,-113],[43,0]],'#56526e','#242539',4);
      poly(ctx,[[-30,-89],[0,-123],[31,-89],[25,-20],[-25,-20]],'#79658e','#2a2b3d',3);
      rr(ctx,-49,-9,98,12,4,'#877e87','#27303a',3);
      ellipse(ctx,-1,-151,12,12,'#e2bd91','#28283a',3);
      poly(ctx,[[-17,-157],[-9,-177],[3,-184],[17,-165],[13,-151],[0,-160]],'#343047','#1c202d',3);
      rr(ctx,-12,-140,25,27,7,'#5c416f','#27243a',3);
      line(ctx,17,-141,31,-178,'#6c513d',4); ellipse(ctx,31,-181,8,8,'#bfa5ff','#3d2f57',2.5);
      poly(ctx,[[-29,-107],[-21,-124],[-13,-107],[-21,-91]],'#8ed7dd','#293c54',2);
      poly(ctx,[[21,-107],[29,-124],[37,-107],[29,-91]],'#a995e8','#293c54',2);
    }
    ctx.restore();
  }

  function drawFrost(t) {
    const s = S;
    ctx.save();
    ctx.translate(t.x, roadY());
    ctx.scale(s, s);
    if (imageReady(frostImages.tower)) {
      // La imagen incluye la base rocosa y el cañón lateral orientado hacia la horda.
      drawImageContain(ctx, frostImages.tower, -70, -188, 140, 188);
    } else {
      // Respaldo vectorial por si el PNG todavía no está cargado.
      poly(ctx,[[-48,0],[-39,-74],[-23,-95],[23,-95],[40,-68],[48,0]],'#5d788d','#1d3444',4);
      poly(ctx,[[-35,-22],[-27,-79],[0,-101],[29,-77],[37,-22]],'#426b84','#1d3444',3);
      rr(ctx,-52,-11,104,13,4,'#9ab6bf','#29414c',3);
      poly(ctx,[[-28,-88],[-15,-124],[0,-152],[15,-124],[28,-88],[0,-100]],'#b6efff','#386d88',3);
      poly(ctx,[[-43,-65],[-32,-91],[-21,-65],[-32,-49]],'#79d9f0','#315e7b',2);
      poly(ctx,[[21,-65],[32,-91],[43,-65],[32,-49]],'#79d9f0','#315e7b',2);
      for (const x of [-25,25]) { line(ctx,x,-25,x+5,-45,'#d9f8ff',2); }
    }
    ctx.restore();
  }

  function drawPlague(t) {
    const s = S;
    ctx.save();
    ctx.translate(t.x, roadY());
    ctx.scale(s, s);
    if (imageReady(plagueImages.tower)) {
      // La boca del cañón y los depósitos quedan mirando hacia la izquierda.
      drawImageContain(ctx, plagueImages.tower, -78, -172, 156, 172);
    } else {
      // Respaldo vectorial mientras el PNG no esté disponible.
      poly(ctx,[[-49,0],[-42,-87],[-25,-107],[25,-107],[43,-84],[49,0]],'#596b50','#27372d',4);
      poly(ctx,[[-33,-30],[-28,-84],[0,-119],[28,-84],[33,-30]],'#374b3d','#1e302a',3);
      rr(ctx,-54,-12,108,14,4,'#817c63','#29352d',3);
      rr(ctx,-30,-76,60,40,10,'#34483a','#1b2b27',4);
      ellipse(ctx,0,-77,31,10,'#a6d96a','#304b32',3);
      ellipse(ctx,0,-78,22,6,'#d2f27c','#6a873e',1.5);
      line(ctx,-14,-118,-18,-137,'#87966c',4); line(ctx,14,-118,19,-140,'#87966c',4);
      ellipse(ctx,-18,-142,8,9,'#b5e879','#4f7043',2); ellipse(ctx,20,-146,7,8,'#9dce65','#4f7043',2);
      for (const x of [-39,39]) rr(ctx,x-5,-56,10,17,3,'#8d6f4f','#2c3a31',2);
    }
    ctx.restore();
  }

  function drawBoss(t) {
    const s = S; ctx.save(); ctx.translate(t.x, roadY()); ctx.scale(s, s);
    // Guardián pétreo: estatua de sepulcro con yelmo, coraza y runas moradas.
    poly(ctx,[[-91,0],[-82,-113],[-62,-151],[-35,-166],[0,-180],[35,-166],[62,-151],[82,-113],[91,0]],'#59535f','#211f2b',6);
    poly(ctx,[[-66,-12],[-58,-112],[-34,-141],[0,-153],[34,-141],[58,-112],[66,-12]],'#77717c','#292633',4);
    poly(ctx,[[-51,-117],[-42,-164],[0,-204],[42,-164],[51,-117],[23,-135],[0,-125],[-23,-135]],'#34313f','#181a27',5);
    poly(ctx,[[-34,-149],[-20,-182],[0,-194],[20,-182],[34,-149],[0,-159]],'#8b8790','#252331',3);
    // Cuencas luminosas y mandíbula.
    ellipse(ctx,-18,-159,9,7,'#c28cff','#432f61',2); ellipse(ctx,18,-159,9,7,'#c28cff','#432f61',2);
    poly(ctx,[[-24,-133],[0,-121],[24,-133],[17,-112],[0,-106],[-17,-112]],'#2d2936','#151620',3);
    rr(ctx,-54,-92,108,16,5,'#45404f','#201f2a',3);
    poly(ctx,[[-75,-66],[-43,-98],[-22,-75],[-32,-23],[-68,-16]],'#77717b','#262331',3);
    poly(ctx,[[75,-66],[43,-98],[22,-75],[32,-23],[68,-16]],'#77717b','#262331',3);
    for (const x of [-43,43]) { poly(ctx,[[x-8,-51],[x,-67],[x+8,-51],[x,-35]],'#c28cff','#563875',2); }
    // Halo de escudo cuando activa su protección.
    if (t.bossShield > 0) {
      ctx.globalAlpha = .45 + Math.sin(elapsed * 12) * .12;
      ellipse(ctx,0,-104,104,119,'#8d5bd322','#c79aff',3);
    }
    // Fuego de antorchas laterales.
    poly(ctx,[[-78,-150],[-86,-174],[-74,-190],[-64,-172]],'#df985d','#693c35',2);
    poly(ctx,[[78,-150],[86,-174],[74,-190],[64,-172]],'#df985d','#693c35',2);
    ctx.restore();
  }

  function drawFortress(t) {
    const s=S; ctx.save(); ctx.translate(t.x,roadY()); ctx.scale(s,s);
    // muralla principal y torres almenadas
    poly(ctx,[[-91,0],[-86,-126],[-61,-143],[-35,-126],[-35,0]],'#77736c','#242b31',5);
    poly(ctx,[[-37,0],[-37,-157],[-13,-177],[13,-177],[37,-157],[37,0]],'#8a8071','#242b31',5);
    poly(ctx,[[35,0],[35,-126],[61,-143],[86,-126],[91,0]],'#77736c','#242b31',5);
    rr(ctx,-88,-139,56,13,3,'#9b8f7c','#242b31',3);
    rr(ctx,32,-139,56,13,3,'#9b8f7c','#242b31',3);
    for (let x=-77;x<=77;x+=22) { rr(ctx,x-5,-153,10,17,2,'#77736c','#242b31',2); }
    rr(ctx,-28,-98,56,99,7,'#554c49','#242b31',4);
    poly(ctx,[[-30,-97],[0,-121],[30,-97]],'#a58c6c','#242b31',4);
    rr(ctx,-13,-47,26,48,12,'#302d31','#171f28',3);
    ellipse(ctx,0,-39,3,3,'#d6ad64',null,0);
    // ventanas y antorchas
    rr(ctx,-72,-104,14,24,6,'#f0b979','#34313a',2); rr(ctx,59,-104,14,24,6,'#f0b979','#34313a',2);
    line(ctx,-72,-117,-72,-127,'#41332f',3); line(ctx,72,-117,72,-127,'#41332f',3);
    poly(ctx,[[-71,-132],[-78,-122],[-72,-116],[-66,-123]],'#ffbd68','#5b392b',1.5);
    poly(ctx,[[73,-132],[66,-122],[72,-116],[78,-123]],'#ffbd68','#5b392b',1.5);
    // banderas
    line(ctx,-18,-177,-18,-204,'#282b35',3); poly(ctx,[[-16,-202],[7,-197],[-16,-190]],'#a94b53','#3b2834',2);
    line(ctx,18,-177,18,-201,'#282b35',3); poly(ctx,[[20,-199],[39,-193],[20,-188]],'#a94b53','#3b2834',2);
    ctx.restore();
  }

  function drawTower(t) {
    const s=S, y=roadY();
    if (t.hp <= 0) {
      ctx.save(); ctx.translate(t.x,y);
      ctx.globalAlpha=.9;
      poly(ctx,[[-t.width*.45*s,0],[-t.width*.38*s,-13*s],[-13*s,-19*s],[2*s,-9*s],[17*s,-17*s],[t.width*.43*s,0]],'#625c54','#242c31',3*s);
      for(let i=0;i<4;i++) { const x=(rand(i+t.x)*t.width-.5*t.width)*s; line(ctx,x,-7*s,x+8*s,-20*s,'#867663',3*s); }
      ctx.restore(); return;
    }
    // Sombra baja para separar visualmente la torre del terreno sin alterar su sprite lateral.
    ellipse(ctx, t.x, y + 4*s, t.width*s*.54, 7*s, '#0b121955', null, 0);
    if (t.type==='archer') drawArcher(t);
    else if (t.type==='sniper') drawSniper(t);
    else if (t.type==='cannon') drawCannon(t);
    else if (t.type==='wizard') drawWizard(t);
    else if (t.type==='frost') drawFrost(t);
    else if (t.type==='plague') drawPlague(t);
    else if (t.type==='boss') drawBoss(t);
    else drawFortress(t);

    // Nube verde persistente mientras una torre está envenenada.
    if (t.poisonTimer > 0) {
      ctx.save(); ctx.globalAlpha = .30 + Math.sin(elapsed * 9 + t.x) * .08;
      for (let i = 0; i < 4; i++) ellipse(ctx, t.x + Math.sin(elapsed * 2 + i) * 16 * s, y - (48 + i * 11) * s, (7 + i) * s, (5 + i * 1.5) * s, '#a5dc63', null, 0);
      ctx.restore();
    }

    // Vida, rótulo y destello de impacto.
    const visualHeight = t.height;
    const visualWidth = t.width;
    const barW=t.width*s*.88, barY=y-visualHeight*s-12*s;
    rr(ctx,t.x-barW/2,barY,barW,6*s,3*s,'#1a242c','#111a21',1*s);
    rr(ctx,t.x-barW/2,barY,barW*Math.max(0,t.hp/t.maxHp),6*s,3*s,t.hp/t.maxHp>.35?'#a5dc76':'#e68b65',null,0);
    ctx.textAlign='center'; ctx.font=`900 ${Math.max(7,9*s)}px system-ui`;
    ctx.lineWidth=3*s; ctx.strokeStyle='#18222a'; ctx.strokeText(t.short,t.x,y+16*s);
    ctx.fillStyle='#f1e6ca'; ctx.fillText(t.short,t.x,y+16*s); ctx.textAlign='left';
    if(t.hitFlash>0){
      ctx.save();ctx.globalAlpha=Math.min(.38,t.hitFlash*2.7);ctx.fillStyle='#fff';
      ctx.fillRect(t.x-visualWidth*s*.5,y-visualHeight*s,visualWidth*s,visualHeight*s);
      ctx.restore();
    }
    if (t.type === 'boss' && t.bossShield > 0) {
      ctx.textAlign = 'center'; ctx.font = `900 ${Math.max(7, 9 * s)}px system-ui`;
      ctx.fillStyle = '#d5b4ff'; ctx.fillText('ESCUDO', t.x, barY - 7 * s); ctx.textAlign = 'left';
    }
    if(t.hp/t.maxHp<.42 && elapsed-t.destroyedAt>0){
      ctx.save();ctx.globalAlpha=.58;
      line(ctx,t.x-8*s,y-visualHeight*s*.55,t.x+3*s,y-visualHeight*s*.42,'#25262a',2*s);
      line(ctx,t.x+3*s,y-visualHeight*s*.42,t.x-5*s,y-visualHeight*s*.27,'#25262a',2*s);
      ctx.restore();
    }
  }

  function drawProjectiles() {
    projectiles.forEach(p=>{
      if (p.delay > 0) return;
      ctx.save(); ctx.shadowBlur=9*S; ctx.shadowColor=p.color;
      if(p.type==='arrow'){
        const arrowImage = archerImages.arrow;
        if (imageReady(arrowImage)) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          ctx.drawImage(arrowImage, -22*S, -5.2*S, 44*S, 10.4*S);
          ctx.restore();
        } else {
          line(ctx,p.x+11*S,p.y-4*S,p.x-8*S,p.y+4*S,p.color,2.5*S);
          poly(ctx,[[p.x-8*S,p.y+4*S],[p.x-2*S,p.y-5*S],[p.x+1*S,p.y+1*S]],'#f3e0b3',null,0);
        }
      } else if(p.type==='sniper'){
        const bulletImage = sniperImages.bullet;
        if (imageReady(bulletImage)) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          drawImageContain(ctx, bulletImage, -31*S, -10.5*S, 62*S, 21*S);
          ctx.restore();
        } else {
          line(ctx,p.x+12*S,p.y,p.x-15*S,p.y,p.color,3.5*S);
          ellipse(ctx,p.x,p.y,3.5*S,3.5*S,'#fff0c9',null,0);
        }
      } else if(p.type==='wizard'){
        const wizardProjectile = wizardImages.projectile;
        if (imageReady(wizardProjectile)) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          // wizard_projectile.png ya apunta a la izquierda: núcleo delante y estela detrás.
          ctx.drawImage(wizardProjectile, -32*S, -32*S, 64*S, 64*S);
          ctx.restore();
        } else {
          ellipse(ctx,p.x,p.y,8*S,8*S,'#a64cff','#edc4ff',2*S);
          ellipse(ctx,p.x,p.y,3*S,3*S,'#fff0ff',null,0);
        }
      } else if(p.type==='cannon'){
        const bulletImage = cannonImages.bullet;
        if (imageReady(bulletImage)) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          drawImageContain(ctx, bulletImage, -45*S, -16*S, 90*S, 32*S);
          ctx.restore();
        } else {
          ellipse(ctx,p.x,p.y,7*S,7*S,'#34383b','#ffcc75',2*S);
        }
      } else if (p.type === 'frost') {
        const frostProjectile = frostImages.projectile;
        if (imageReady(frostProjectile)) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          drawImageContain(ctx, frostProjectile, -18*S, -15*S, 36*S, 30*S);
          ctx.restore();
        } else {
          poly(ctx, [[p.x,p.y-8*S],[p.x+6*S,p.y],[p.x,p.y+8*S],[p.x-6*S,p.y]], '#bff4ff', '#4a98bd', 1.5*S);
          line(ctx,p.x-10*S,p.y,p.x+10*S,p.y,'#e5fbff',1.5*S);
        }
      } else if (p.type === 'plague') {
        const plagueProjectile = plagueImages.projectile;
        if (imageReady(plagueProjectile)) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle || 0);
          drawImageContain(ctx, plagueProjectile, -31*S, -14*S, 62*S, 28*S);
          ctx.restore();
        } else {
          ellipse(ctx,p.x,p.y,7*S,7*S,'#9cd45d','#344c35',1.5*S);
          ellipse(ctx,p.x-2*S,p.y-2*S,2*S,2*S,'#e5ffad',null,0);
        }
      } else if (p.type === 'curse') {
        ellipse(ctx,p.x,p.y,9*S,9*S,'#8f5bbf','#e1b9ff',1.8*S);
        ellipse(ctx,p.x,p.y,3*S,3*S,'#fff',null,0);
      } else {
        ellipse(ctx,p.x,p.y,6*S,6*S,p.color,'#f2dcff',1.6*S);
        ellipse(ctx,p.x,p.y,2*S,2*S,'#fff',null,0);
      }
      ctx.restore();
    });
  }

  function drawEffects() {
    particles.forEach(p=>{
      const alpha=Math.max(0,p.life/p.maxLife);
      ctx.globalAlpha=alpha; ctx.fillStyle=p.color;
      ctx.beginPath();ctx.arc(p.x,p.y,p.size*(.4+alpha*.7),0,Math.PI*2);ctx.fill();
    });
    impactEffects.forEach(effect => {
      const image = impactImages[effect.kind];
      if (!imageReady(image)) return;
      const progress = 1 - effect.life / effect.duration;
      const alpha = Math.min(1, effect.life / (effect.duration * 0.28));
      const size = effect.size * (0.78 + progress * 0.22);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(image, effect.x - size / 2, effect.y - size / 2, size, size);
      ctx.restore();
    });
    floatingTexts.forEach(t=>{
      ctx.globalAlpha=Math.max(0,t.life/t.maxLife);ctx.font=`1000 ${13*S}px system-ui`;ctx.textAlign='center';
      ctx.lineWidth=3*S;ctx.strokeStyle='#17212a';ctx.strokeText(t.text,t.x,t.y);ctx.fillStyle=t.color;ctx.fillText(t.text,t.x,t.y);
    });
    ctx.globalAlpha=1;ctx.textAlign='left';
  }

  function drawEndOverlay() { /* Los estados finales se muestran con menús HTML accesibles. */ }

  function render() {
    ctx.save();
    if(shake>0){const mag=shake*5*S;ctx.translate((Math.random()-.5)*mag,(Math.random()-.5)*mag);}
    drawBackground();
    towers.forEach(drawTower);
    // Los zombis se ordenan por posición para que el solapamiento sea consistente.
    [...units].sort((a,b)=>a.x-b.x).forEach(drawUnit);
    drawProjectiles();
    drawEffects();
    drawEndOverlay();
    ctx.restore();
  }

  function loop(timestamp) {
    const dt=Math.min((timestamp-lastFrame)/1000||0,.04);
    lastFrame=timestamp;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  if (levelSelect) {
    levelSelect.innerHTML = CAMPAIGN_LEVELS.map((level, index) => `<option value="${index}">${index + 1}. ${level.name}</option>`).join('');
  }
  // Arranque en el menú principal: la partida no comienza hasta elegir una zona.
  setActiveScreen('home');
  hideAllModals();
  renderCampaignMap();
  resize();
  paused = true;
  requestAnimationFrame(loop);
})();
