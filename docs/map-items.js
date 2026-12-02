"use strict";

const MapItems = (() => {
  const TYPES = Object.freeze({
    medkit: { interval: [30, 60], lifetime: 45, limit: 2, radius: 2500, warning: 5, glow: "#abf56b", healing: 10 },
    magnet: { interval: [90, 150], lifetime: 30, limit: 1, radius: 2500, warning: 5, glow: "#62b9ff" }
  });
  const kinds = Object.keys(TYPES);
  const SPAWN_ATTEMPTS = 96;
  const PICKUP_DISTANCE = 20;
  const PULL_SPEED = 1000;
  const MAGNET_PULL_SPEED = 10000;
  const BASE_PULL_RANGE = 150;

  function nextDelay(config, random) {
    const [minimum, maximum] = config.interval;
    return minimum + random() * (maximum - minimum);
  }

  function create(random = Math.random) {
    return {
      items: [],
      next: Object.fromEntries(kinds.map(kind => [kind, nextDelay(TYPES[kind], random)]))
    };
  }

  function spawnPosition(player, view, mapSize, radius, random) {
    const viewRight = view.x + view.width, viewBottom = view.y + view.height;
    if (view.x <= 0 && view.y <= 0 && viewRight >= mapSize && viewBottom >= mapSize) return null;
    for (let i = 0; i < SPAWN_ATTEMPTS; i++) {
      const angle = random() * Math.PI * 2;
      const distance = radius * Math.sqrt(random());
      const x = player.x + Math.cos(angle) * distance;
      const y = player.y + Math.sin(angle) * distance;
      if (x < 0 || y < 0 || x > mapSize || y > mapSize) continue;
      if (x >= view.x && x <= viewRight && y >= view.y && y <= viewBottom) continue;
      return { x, y };
    }
    return null;
  }

  function pullRange(level = 0) {
    return BASE_PULL_RANGE * (1 + level * .10);
  }

  function pull(item, player, dt, range, magnet = false, speedMultiplier = 1) {
    const dx = player.x - item.x, dy = player.y - item.y;
    const distance = Math.hypot(dx, dy);
    if (distance < range) item.attract = true;
    if (item.attract && distance > 0) {
      const speed = magnet ? MAGNET_PULL_SPEED : PULL_SPEED;
      const fraction = Math.min(1, speed * speedMultiplier * dt / distance);
      item.x += dx * fraction;
      item.y += dy * fraction;
      if (magnet && fraction === 1) return true;
    }
    return distance < PICKUP_DISTANCE;
  }

  function pullGem(gem, player, dt, range, speedMultiplier) {
    return pull(gem, player, dt, range, gem.magnetPull === true, speedMultiplier);
  }

  function activate(item, gems, heal) {
    if (item.kind === "medkit") heal(TYPES.medkit.healing, "medkit");
    else for (const gem of gems) {
      if (gem.removed) continue;
      gem.attract = true;
      gem.magnetPull = true;
    }
  }

  function rescale(state, now, durationFactor, frequencyFactor) {
    if (durationFactor !== 1) for (const item of state.items) {
      item.remaining *= durationFactor;
      item.lifetime = (item.lifetime ?? TYPES[item.kind].lifetime) * durationFactor;
    }
    if (frequencyFactor !== 1) for (const kind of kinds) state.next[kind] = now + Math.max(0,state.next[kind]-now)*frequencyFactor;
  }

  function update(state, player, getView, mapSize, elapsed, dt, range, modifiers, onPickup, random = Math.random) {
    const counts = { medkit: 0, magnet: 0 };
    let kept = 0;
    for (const item of state.items) {
      const canCollect = item.kind !== "medkit" || player.hp < player.maxHp;
      if (!canCollect) item.attract = false;
      if (canCollect && pull(item, player, dt, range, false, modifiers.attraction)) {
        onPickup(item);
        continue;
      }
      if (!item.attract) item.remaining -= dt;
      if (item.remaining <= 0 && !item.attract) continue;
      state.items[kept++] = item;
      counts[item.kind]++;
    }
    state.items.length = kept;

    let view;
    for (const kind of kinds) {
      if (elapsed < state.next[kind]) continue;
      const config = TYPES[kind];
      state.next[kind] = elapsed + nextDelay(config, random) / modifiers.frequency;
      if (counts[kind] >= config.limit) continue;
      const position = spawnPosition(player, view ??= getView(), mapSize, config.radius, random);
      const lifetime = config.lifetime * modifiers.duration;
      if (position) state.items.push({ ...position, kind, lifetime, remaining:lifetime, attract: false });
    }
  }

  function drawIcon(ctx, kind, x, y, size) {
    ctx.fillStyle = kind === "medkit" ? "#c7f7a8" : "#81caff";
    ctx.strokeStyle = "#182635";
    ctx.lineWidth = size * .09;
    if (kind === "medkit") {
      ctx.beginPath();
      ctx.roundRect(x - size * .43, y - size * .32, size * .86, size * .65, size * .12);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#365d30";
      ctx.fillRect(x - size * .22, y - size * .06, size * .44, size * .12);
      ctx.fillRect(x - size * .06, y - size * .22, size * .12, size * .44);
    } else {
      ctx.beginPath();
      ctx.lineWidth = size * .23;
      ctx.strokeStyle = "#81caff";
      ctx.arc(x, y - size * .1, size * .26, 0, Math.PI);
      ctx.moveTo(x - size * .26, y - size * .1); ctx.lineTo(x - size * .26, y - size * .29);
      ctx.moveTo(x + size * .26, y - size * .1); ctx.lineTo(x + size * .26, y - size * .29);
      ctx.stroke();
    }
  }

  function draw(ctx, state, view, elapsed, scale, motion, images, profiler) {
    const size = 30 * scale;
    const margin = size + 18;
    for (const item of state.items) {
      if (item.x < view.x - margin || item.x > view.x + view.width + margin ||
          item.y < view.y - margin || item.y > view.y + view.height + margin) continue;
      const config = TYPES[item.kind];
      const y = item.y - (motion ? Math.sin(elapsed * 4 + item.x) * 3 * scale : 0);
      const warning = item.remaining <= config.warning && !item.attract;
      ctx.save();
      if (warning && Math.floor(item.remaining * 6) % 2 === 0) ctx.globalAlpha = .32;
      ctx.shadowColor = config.glow;
      ctx.shadowBlur = size * .36;
      const image = images[item.kind];
      if (image?.complete && image.naturalWidth) {
        const ratio = size / Math.max(image.naturalWidth, image.naturalHeight);
        const width = image.naturalWidth * ratio, height = image.naturalHeight * ratio;
        profiler?.countImageDraw();
        ctx.drawImage(image, item.x - width / 2, y - height / 2, width, height);
      } else {
        drawIcon(ctx, item.kind, item.x, y, size);
      }
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1, size * .065);
      ctx.beginPath();
      ctx.strokeStyle = "#19222c";
      ctx.arc(item.x, y, size * .68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.strokeStyle = config.glow;
      ctx.arc(item.x, y, size * .68, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, item.remaining / (item.lifetime ?? config.lifetime)));
      ctx.stroke();
      ctx.restore();
    }
  }

  return { create, update, draw, drawIcon, pullRange, pullGem, activate, rescale };
})();
