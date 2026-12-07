(() => {
  'use strict';

  const canvas = document.getElementById('battlefield');
  if (!canvas) throw new Error('No se encontró el canvas #battlefield');
  const ctx = canvas.getContext('2d');
  const energyEl = document.getElementById('energy');
  const towersEl = document.getElementById('towersLeft');
  const hordeEl = document.getElementById('hordeCount');
  const statusEl = document.getElementById('statusText');
  const messageEl = document.getElementById('message');
  const pauseBtn = document.getElementById('pauseBtn');
  const restartBtn = document.getElementById('restartBtn');
  const cards = [...document.querySelectorAll('.unit-card')];

  // NIVEL 1: El camino del jardín. Valores equilibrados para el primer prototipo.
  const UNIT_TYPES = {
    walker: { name: 'Caminante', cost: 25, hp: 125, speed: 34, damage: 23, rate: 0.95, range: 25, emoji: '🧟', size: 23, color: '#8fc66a' },
    runner: { name: 'Corredor', cost: 45, hp: 82, speed: 72, damage: 16, rate: 0.58, range: 23, emoji: '🏃‍♂️', size: 21, color: '#e3bd54' },
    brute:  { name: 'Blindado', cost: 70, hp: 255, speed: 23, damage: 43, rate: 1.25, range: 31, emoji: '🧟‍♂️', size: 28, color: '#6e9b9b' },
    giant:  { name: 'Gigante', cost: 150, hp: 570, speed: 16, damage: 82, rate: 1.5, range: 40, emoji: '👹', size: 36, color: '#b77bba' }
  };

  // Las defensas no son iguales: cada una tiene un patrón de ataque propio.
  const TOWER_BLUEPRINTS = [
    { name: 'Puesto arquero', short: 'ARQUERO', emoji: '🏹', hp: 125, range: 150, damage: 13, rate: 0.82, reward: 50, color: '#8b6844', attack: 'arrow' },
    { name: 'Torre francotirador', short: 'FRANCOTIRADOR', emoji: '🎯', hp: 155, range: 235, damage: 34, rate: 1.55, reward: 60, color: '#7b7657', attack: 'snipe' },
    { name: 'Cañón', short: 'CAÑÓN', emoji: '💣', hp: 190, range: 155, damage: 29, rate: 1.65, reward: 85, color: '#596b78', attack: 'splash' },
    { name: 'Torre mágica', short: 'MAGA', emoji: '🪄', hp: 205, range: 190, damage: 19, rate: 0.95, reward: 110, color: '#8263a4', attack: 'magic' },
    { name: 'Fortaleza', short: 'FORTALEZA', emoji: '🏰', hp: 285, range: 205, damage: 17, rate: 0.82, reward: 175, color: '#9a6549', attack: 'volley' }
  ];

  const BASE_MAX_HP = 620;
  const START_ENERGY = 100;
  const MAX_UNITS = 35;
  const CHEAPEST_UNIT = Math.min(...Object.values(UNIT_TYPES).map(u => u.cost));

  let W = 900, H = 420, dpr = 1, previousWidth = 900;
  let energy = START_ENERGY;
  let units = [], towers = [], projectiles = [], particles = [], floatingTexts = [];
  let lastFrame = 0, paused = false, ended = false, outcome = '';
  let spawnCooldown = Object.create(null);
  let messageTimer = null;
  let elapsed = 0;
  const base = { x: 0, hp: BASE_MAX_HP, maxHp: BASE_MAX_HP };

  const roadY = () => H * 0.58;
  const scale = () => Math.max(0.48, W / 900);

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const oldWidth = W;
    W = Math.max(320, rect.width || 900);
    H = Math.max(210, rect.height || 320);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    base.x = W - 58 * scale();
    if (oldWidth > 0 && oldWidth !== W) {
      const ratio = W / oldWidth;
      units.forEach(u => { u.x *= ratio; });
      projectiles.forEach(p => { p.x *= ratio; });
      particles.forEach(p => { p.x *= ratio; });
      floatingTexts.forEach(t => { t.x *= ratio; });
    }
    towers.forEach(t => { t.x = W * t.slot; });
    previousWidth = W;
  }

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  resize();

  function showMessage(text, duration = 1900) {
    messageEl.textContent = text;
    messageEl.classList.add('show');
    if (messageTimer) clearTimeout(messageTimer);
    messageTimer = setTimeout(() => messageEl.classList.remove('show'), duration);
  }

  function liveTowers() { return towers.filter(t => t.hp > 0); }

  function syncUI() {
    energyEl.textContent = Math.floor(energy);
    towersEl.textContent = liveTowers().length;
    hordeEl.textContent = units.length;
    cards.forEach(card => {
      const unit = UNIT_TYPES[card.dataset.unit];
      card.disabled = ended || paused || energy < unit.cost || units.length >= MAX_UNITS;
    });
    if (!ended && !paused) {
      const remaining = liveTowers().length;
      statusEl.textContent = remaining > 0 ? `¡Quedan ${remaining} defensas!` : '¡LA BASE ESTÁ A TU ALCANCE!';
    }
  }

  function makeTowers() {
    const slots = [0.19, 0.35, 0.51, 0.67, 0.82];
    return TOWER_BLUEPRINTS.map((blueprint, index) => ({
      ...blueprint,
      slot: slots[index],
      x: W * slots[index],
      hp: blueprint.hp,
      maxHp: blueprint.hp,
      cooldown: 0.5 + index * 0.19,
      rewarded: false,
      hitFlash: 0
    }));
  }

  function reset() {
    energy = START_ENERGY;
    units = [];
    projectiles = [];
    particles = [];
    floatingTexts = [];
    towers = makeTowers();
    base.hp = BASE_MAX_HP;
    paused = false;
    ended = false;
    outcome = '';
    elapsed = 0;
    spawnCooldown = Object.create(null);
    pauseBtn.textContent = 'Ⅱ';
    statusEl.textContent = '¡Despliega tu horda!';
    messageEl.classList.remove('show');
    showMessage('NIVEL 1 · ¡Derriba las 5 torres y destruye la base!', 3000);
    syncUI();
  }

  function spawn(type) {
    const template = UNIT_TYPES[type];
    if (!template || ended || paused) return;
    if (units.length >= MAX_UNITS) { showMessage('¡Tu horda está completa!'); return; }
    if (energy < template.cost) { showMessage('No tienes energía suficiente'); return; }
    const now = elapsed;
    if (now - (spawnCooldown[type] ?? -99) < 0.48) {
      showMessage('¡Espera un instante para invocar otro!');
      return;
    }
    energy -= template.cost;
    spawnCooldown[type] = now;
    const s = scale();
    units.push({
      ...template,
      type,
      x: 30 * s,
      y: roadY() + (Math.random() - 0.5) * 8 * s,
      maxHp: template.hp,
      attackCooldown: 0.15 + Math.random() * 0.25,
      slowTimer: 0,
      flash: 0,
      id: `${now.toFixed(3)}-${Math.random().toString(36).slice(2, 8)}`
    });
    addFloatText(35 * s, roadY() - 36 * s, `-${template.cost} ⚡`, '#ffe17a');
    showMessage(`${template.name} ¡a la batalla!`);
    syncUI();
  }

  cards.forEach(card => card.addEventListener('click', () => spawn(card.dataset.unit)));
  pauseBtn.addEventListener('click', () => {
    if (ended) return;
    paused = !paused;
    pauseBtn.textContent = paused ? '▶' : 'Ⅱ';
    statusEl.textContent = paused ? 'PARTIDA EN PAUSA' : '¡La batalla continúa!';
    showMessage(paused ? 'PAUSA' : '¡A por ellos!');
    syncUI();
  });
  restartBtn.addEventListener('click', reset);

  function addFloatText(x, y, text, color = '#ffffff') {
    floatingTexts.push({ x, y, text, color, life: 1.0, maxLife: 1.0 });
  }

  function burst(x, y, emoji = '💥', count = 7) {
    particles.push({ x, y, emoji, life: 0.55, maxLife: 0.55, size: 21 * scale() });
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (22 + Math.random() * 68) * scale();
      particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.35, maxLife: 0.7,
        size: (3 + Math.random() * 4) * scale(), color: ['#ffdf61', '#ff8a50', '#f7f3c0'][i % 3]
      });
    }
  }

  function getNextTower(unit) {
    let next = null;
    for (const tower of towers) {
      if (tower.hp > 0 && tower.x >= unit.x && (!next || tower.x < next.x)) next = tower;
    }
    return next;
  }

  function applyDamageToUnit(unit, damage, color = '#ff8b72') {
    if (!unit || unit.hp <= 0) return;
    unit.hp -= damage;
    unit.flash = 0.12;
    if (unit.hp <= 0) {
      unit.hp = 0;
      burst(unit.x, roadY() - 10 * scale(), '💨', 4);
      addFloatText(unit.x, roadY() - 35 * scale(), '¡KO!', color);
    }
  }

  function damageTower(tower, damage, sourceX) {
    if (tower.hp <= 0) return;
    tower.hp = Math.max(0, tower.hp - damage);
    tower.hitFlash = 0.12;
    if (tower.hp <= 0 && !tower.rewarded) {
      tower.rewarded = true;
      energy += tower.reward;
      burst(tower.x, roadY() - 14 * scale(), '💥', 12);
      addFloatText(tower.x, roadY() - 60 * scale(), `+${tower.reward} ⚡`, '#ffe36b');
      showMessage(`¡${tower.name} destruida! +${tower.reward} energía`, 2400);
      syncUI();
    } else {
      burst((tower.x + sourceX) / 2, roadY() - 8 * scale(), '✨', 2);
    }
  }

  function makeProjectile(tower, target, damage, options = {}) {
    const s = scale();
    projectiles.push({
      x: tower.x,
      y: roadY() - 35 * s,
      target,
      damage,
      speed: (options.speed || 410) * s,
      color: options.color || '#ffe16b',
      emoji: options.emoji || '•',
      radius: (options.radius || 0) * s,
      splashDamage: options.splashDamage || 0,
      chainDamage: options.chainDamage || 0,
      slow: options.slow || 0,
      kind: options.kind || 'normal'
    });
  }

  function towerShoot(tower) {
    const s = scale();
    const candidates = units
      .filter(u => u.hp > 0 && u.x < tower.x && tower.x - u.x <= tower.range * s)
      .sort((a, b) => b.x - a.x);
    if (!candidates.length) return;
    const target = candidates[0];

    switch (tower.attack) {
      case 'arrow': // Flechas frecuentes a un solo objetivo.
        makeProjectile(tower, target, tower.damage, { speed: 500, color: '#ffe08a', emoji: '➶' });
        break;
      case 'snipe': // Disparo lento, pero muy potente y de largo alcance.
        makeProjectile(tower, target, tower.damage, { speed: 620, color: '#ff6d62', emoji: '✦' });
        break;
      case 'splash': // El cañón golpea a varios zombis cercanos.
        makeProjectile(tower, target, tower.damage, { speed: 300, color: '#ffb65c', emoji: '●', radius: 62, splashDamage: Math.round(tower.damage * 0.72), kind: 'cannon' });
        break;
      case 'magic': // La magia daña al objetivo y salta a otro zombi.
        makeProjectile(tower, target, tower.damage, { speed: 380, color: '#d5a6ff', emoji: '✧', chainDamage: 10, slow: 1.15, kind: 'magic' });
        break;
      case 'volley': // La fortaleza lanza dos proyectiles por descarga.
        candidates.slice(0, 2).forEach((u, i) => makeProjectile(tower, u, tower.damage, { speed: 450, color: '#ff9b6b', emoji: i === 0 ? '➶' : '➶' }));
        break;
    }
  }

  function impactProjectile(projectile) {
    const target = projectile.target;
    if (!target || target.hp <= 0 || !units.includes(target)) return;
    applyDamageToUnit(target, projectile.damage);
    if (projectile.slow) target.slowTimer = Math.max(target.slowTimer, projectile.slow);
    if (projectile.chainDamage > 0) {
      const secondary = units
        .filter(u => u !== target && u.hp > 0 && Math.abs(u.x - target.x) < 75 * scale())
        .sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
      if (secondary) applyDamageToUnit(secondary, projectile.chainDamage, '#d8a4ff');
    }
    if (projectile.splashDamage > 0) {
      units.forEach(u => {
        if (u !== target && u.hp > 0 && Math.abs(u.x - target.x) <= projectile.radius) {
          applyDamageToUnit(u, projectile.splashDamage, '#ffbd66');
        }
      });
    }
    burst(target.x, roadY() - 15 * scale(), projectile.kind === 'magic' ? '✨' : '💥', 3);
  }

  function updateUnits(dt) {
    const s = scale();
    units.forEach(unit => {
      if (unit.hp <= 0) return;
      unit.attackCooldown -= dt;
      unit.flash = Math.max(0, unit.flash - dt);
      unit.slowTimer = Math.max(0, unit.slowTimer - dt);
      const targetTower = getNextTower(unit);
      if (targetTower) {
        const attackDistance = (unit.range + 19) * s;
        if (targetTower.x - unit.x <= attackDistance) {
          if (unit.attackCooldown <= 0) {
            damageTower(targetTower, unit.damage, unit.x);
            unit.attackCooldown = unit.rate;
          }
        } else {
          const slowMultiplier = unit.slowTimer > 0 ? 0.48 : 1;
          unit.x += unit.speed * s * slowMultiplier * dt;
        }
      } else {
        const baseFront = base.x - 43 * s;
        if (unit.x < baseFront) {
          const slowMultiplier = unit.slowTimer > 0 ? 0.48 : 1;
          unit.x += unit.speed * s * slowMultiplier * dt;
        } else if (unit.attackCooldown <= 0) {
          base.hp = Math.max(0, base.hp - unit.damage);
          unit.attackCooldown = unit.rate;
          burst(base.x - 36 * s, roadY(), '💥', 3);
          addFloatText(base.x - 35 * s, roadY() - 40 * s, `-${unit.damage}`, '#fff09a');
          if (base.hp <= 0) finishGame('victory');
        }
      }
      unit.y = roadY() + Math.sin(elapsed * 5 + unit.x * 0.035) * 2.5 * s;
    });
    units = units.filter(u => u.hp > 0);
  }

  function updateTowers(dt) {
    towers.forEach(tower => {
      if (tower.hp <= 0) return;
      tower.cooldown -= dt;
      tower.hitFlash = Math.max(0, tower.hitFlash - dt);
      if (tower.cooldown <= 0) {
        const before = projectiles.length;
        towerShoot(tower);
        if (projectiles.length > before) tower.cooldown = tower.rate;
        else tower.cooldown = 0.12;
      }
    });
  }

  function updateProjectiles(dt) {
    projectiles = projectiles.filter(p => {
      if (!p.target || p.target.hp <= 0 || !units.includes(p.target)) return false;
      const dx = p.target.x - p.x;
      const dy = (roadY() - 13 * scale()) - p.y;
      const distance = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (distance <= step + 5 * scale()) {
        impactProjectile(p);
        return false;
      }
      p.x += (dx / distance) * step;
      p.y += (dy / distance) * step;
      return true;
    });
  }

  function finishGame(result) {
    if (ended) return;
    ended = true;
    outcome = result;
    if (result === 'victory') {
      statusEl.textContent = '¡VICTORIA!';
      showMessage('🏆 ¡LA BASE HA CAÍDO! ¡NIVEL COMPLETADO!', 6000);
    } else {
      statusEl.textContent = 'HORDA ELIMINADA';
      showMessage('💀 La horda fue derrotada. ¡Inténtalo otra vez!', 6000);
    }
    syncUI();
  }

  function checkDefeat() {
    if (ended) return;
    // Si no queda ningún zombi y no alcanza la energía para invocar al más barato,
    // ya no hay forma de seguir esta misión.
    if (units.length === 0 && energy < CHEAPEST_UNIT) finishGame('defeat');
  }

  function update(dt) {
    if (paused || ended) return;
    elapsed += dt;
    updateUnits(dt);
    updateTowers(dt);
    updateProjectiles(dt);
    particles.forEach(p => {
      p.life -= dt;
      if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 95 * scale() * dt; }
    });
    particles = particles.filter(p => p.life > 0);
    floatingTexts.forEach(t => { t.life -= dt; t.y -= 24 * scale() * dt; });
    floatingTexts = floatingTexts.filter(t => t.life > 0);
    checkDefeat();
    syncUI();
  }

  function roundedRect(x, y, width, height, radius, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  function drawBackground() {
    const s = scale();
    const y = roadY();
    ctx.fillStyle = '#a9d879';
    ctx.fillRect(0, 0, W, H);
    // Colinas y nubes suaves para dar profundidad al primer nivel.
    ctx.fillStyle = '#91c86a';
    ctx.beginPath(); ctx.ellipse(W * 0.20, H * 0.28, W * 0.28, H * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(W * 0.82, H * 0.24, W * 0.24, H * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9f0ad';
    for (let i = 0; i < 4; i++) {
      const x = ((i * 233 + 70) % W);
      const cy = H * (0.12 + (i % 2) * 0.08);
      ctx.beginPath(); ctx.arc(x, cy, 15 * s, 0, Math.PI * 2); ctx.arc(x + 16 * s, cy - 4 * s, 19 * s, 0, Math.PI * 2); ctx.arc(x + 33 * s, cy, 14 * s, 0, Math.PI * 2); ctx.fill();
    }
    // Césped moteado.
    for (let i = 0; i < 58; i++) {
      const x = (i * 137 + 23) % W;
      const gy = (i * 67 + 17) % Math.max(1, H);
      if (Math.abs(gy - y) < 56 * s) continue;
      ctx.fillStyle = i % 2 ? '#7ebd5e' : '#91c96b';
      ctx.globalAlpha = 0.48;
      ctx.beginPath(); ctx.arc(x, gy, (2 + i % 3) * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Camino principal.
    const roadH = Math.max(68 * s, H * 0.27);
    ctx.fillStyle = '#9d8057'; ctx.fillRect(0, y - roadH / 2 + 6 * s, W, roadH);
    ctx.fillStyle = '#d2b783'; ctx.fillRect(0, y - roadH / 2, W, roadH - 5 * s);
    ctx.fillStyle = '#e8d4a5'; ctx.fillRect(0, y - roadH / 2 + 5 * s, W, 3 * s);
    ctx.fillStyle = '#b99b6a'; ctx.fillRect(0, y + roadH / 2 - 7 * s, W, 4 * s);
    ctx.setLineDash([18 * s, 15 * s]);
    ctx.strokeStyle = '#f4e5bd'; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.setLineDash([]);
    // Decoración lateral.
    for (let i = 0; i < 8; i++) {
      const x = i * W / 7 + 5 * s;
      ctx.font = `${19 * s}px system-ui`;
      ctx.fillText(i % 2 ? '🌳' : '🌼', x, y - roadH / 2 - 8 * s);
      ctx.fillText(i % 2 ? '🌼' : '🌳', x + 18 * s, y + roadH / 2 + 23 * s);
    }
    drawBase();
  }

  function drawBase() {
    const s = scale(), y = roadY();
    const x = base.x - 39 * s;
    roundedRect(x, y - 59 * s, 77 * s, 118 * s, 9 * s, '#704a37');
    roundedRect(x + 7 * s, y - 51 * s, 63 * s, 102 * s, 6 * s, '#aa7750');
    ctx.font = `${35 * s}px system-ui`;
    ctx.textAlign = 'center'; ctx.fillText('🏰', base.x, y - 8 * s);
    ctx.textAlign = 'left';
    roundedRect(x - 4 * s, y - 77 * s, 85 * s, 9 * s, 4 * s, '#34452d');
    roundedRect(x - 4 * s, y - 77 * s, 85 * s * Math.max(0, base.hp / base.maxHp), 9 * s, 4 * s, '#65d34d');
    ctx.font = `bold ${9 * s}px system-ui`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText(`BASE ${Math.ceil(base.hp)}/${base.maxHp}`, base.x + 2 * s, y + 74 * s);
    ctx.textAlign = 'left';
  }

  function drawTower(tower) {
    if (tower.hp <= 0) {
      const s = scale(), y = roadY();
      ctx.fillStyle = '#77634b'; ctx.globalAlpha = 0.6;
      ctx.fillRect(tower.x - 18 * s, y + 20 * s, 36 * s, 9 * s);
      ctx.globalAlpha = 1;
      ctx.font = `${17 * s}px system-ui`; ctx.textAlign = 'center'; ctx.fillText('🪵', tower.x, y + 8 * s); ctx.textAlign = 'left';
      return;
    }
    const s = scale(), y = roadY();
    ctx.fillStyle = '#684d37'; ctx.fillRect(tower.x - 18 * s, y - 34 * s, 36 * s, 68 * s);
    ctx.fillStyle = tower.color; ctx.fillRect(tower.x - 22 * s, y - 41 * s, 44 * s, 14 * s);
    ctx.fillStyle = '#e7d6a4'; ctx.fillRect(tower.x - 13 * s, y - 23 * s, 26 * s, 45 * s);
    ctx.font = `${24 * s}px system-ui`; ctx.textAlign = 'center';
    ctx.fillText(tower.emoji, tower.x, y - 43 * s);
    ctx.fillStyle = '#263b26'; ctx.fillRect(tower.x - 23 * s, y - 58 * s, 46 * s, 5 * s);
    ctx.fillStyle = tower.hp / tower.maxHp > 0.35 ? '#70d64d' : '#f2a33e';
    ctx.fillRect(tower.x - 23 * s, y - 58 * s, 46 * s * Math.max(0, tower.hp / tower.maxHp), 5 * s);
    if (tower.hitFlash > 0) {
      ctx.globalAlpha = Math.min(0.55, tower.hitFlash * 4);
      ctx.fillStyle = '#fff'; ctx.fillRect(tower.x - 22 * s, y - 41 * s, 44 * s, 63 * s); ctx.globalAlpha = 1;
    }
    ctx.font = `bold ${8 * s}px system-ui`; ctx.fillStyle = '#3d4b2e';
    ctx.fillText(tower.short, tower.x, y + 48 * s);
    ctx.textAlign = 'left';
  }

  function drawUnit(unit) {
    const s = scale();
    ctx.textAlign = 'center';
    if (unit.flash > 0) ctx.globalAlpha = 0.55;
    ctx.font = `${unit.size * s}px system-ui`;
    ctx.fillText(unit.emoji, unit.x, unit.y + 8 * s);
    ctx.globalAlpha = 1;
    const barW = unit.size * s;
    roundedRect(unit.x - barW / 2, unit.y - unit.size * s - 6 * s, barW, 4 * s, 2 * s, '#263a25');
    roundedRect(unit.x - barW / 2, unit.y - unit.size * s - 6 * s, barW * Math.max(0, unit.hp / unit.maxHp), 4 * s, 2 * s, '#70d64d');
    if (unit.slowTimer > 0) {
      ctx.font = `${11 * s}px system-ui`; ctx.fillText('❄️', unit.x, unit.y - unit.size * s - 10 * s);
    }
    ctx.textAlign = 'left';
  }

  function drawProjectiles() {
    const s = scale();
    projectiles.forEach(p => {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, (p.kind === 'cannon' ? 5 : 3.5) * s, 0, Math.PI * 2); ctx.fill();
      ctx.font = `${12 * s}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(p.emoji, p.x, p.y - 5 * s);
    });
    ctx.textAlign = 'left';
  }

  function drawEffects() {
    const s = scale();
    particles.forEach(p => {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.emoji) { ctx.font = `${p.size}px system-ui`; ctx.textAlign = 'center'; ctx.fillText(p.emoji, p.x, p.y); }
      else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
    });
    floatingTexts.forEach(t => {
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.font = `900 ${13 * s}px system-ui`; ctx.textAlign = 'center';
      ctx.lineWidth = 3 * s; ctx.strokeStyle = '#253522'; ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
    });
    ctx.globalAlpha = 1; ctx.textAlign = 'left';
  }

  function drawEndOverlay() {
    if (!ended) return;
    const s = scale();
    ctx.fillStyle = 'rgba(19, 31, 22, .56)'; ctx.fillRect(0, 0, W, H);
    roundedRect(W * 0.18, H * 0.29, W * 0.64, H * 0.40, 16 * s, '#223b2b');
    ctx.strokeStyle = '#d5ee8c'; ctx.lineWidth = 3 * s;
    ctx.strokeRect(W * 0.18, H * 0.29, W * 0.64, H * 0.40);
    ctx.textAlign = 'center';
    ctx.fillStyle = outcome === 'victory' ? '#dfff8d' : '#ffb2a1';
    ctx.font = `900 ${Math.max(20, 31 * s)}px system-ui`;
    ctx.fillText(outcome === 'victory' ? '¡NIVEL COMPLETADO!' : '¡HORDA DERROTADA!', W / 2, H * 0.44);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${13 * s}px system-ui`;
    ctx.fillText(outcome === 'victory' ? 'Has destruido la fortaleza enemiga.' : 'Te has quedado sin zombis y sin energía.', W / 2, H * 0.53);
    ctx.font = `${11 * s}px system-ui`; ctx.fillStyle = '#d5e7c7';
    ctx.fillText('Pulsa «Reiniciar partida» para volver a intentarlo.', W / 2, H * 0.61);
    ctx.textAlign = 'left';
  }

  function render() {
    drawBackground();
    towers.forEach(drawTower);
    units.forEach(drawUnit);
    drawProjectiles();
    drawEffects();
    drawEndOverlay();
  }

  function loop(timestamp) {
    const dt = Math.min((timestamp - lastFrame) / 1000 || 0, 0.04);
    lastFrame = timestamp;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  reset();
  requestAnimationFrame(loop);
})();
