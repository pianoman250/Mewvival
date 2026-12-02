"use strict";

const EnemySimulation = (() => {
  const PLAYER_RADIUS = 15;
  const CONTACT_EPSILON = .001;
  const COLLISION_SLOP = .05;
  const MULTI_CONTACT_DAMPING = 1.6;
  const CROWD_BRAKE = 6;
  const CROWD_BRAKE_DECAY = .5;

  const directionStep = Math.PI / 4;
  const directionThreshold = Math.cos(Math.PI / 8 + Math.PI / 36);
  const directionX = EnemyTypes.directions.map((_, i) => Math.cos(i * directionStep));
  const directionY = EnemyTypes.directions.map((_, i) => Math.sin(i * directionStep));

  function createConfigs(settings) {
    return EnemyTypes.ids.map(id => {
      const read = field => settings[EnemyTypes.settingKey(id, field)];
      return { id, hp: read("hp"), speed: read("speed"), damage: read("damage"),
        start: read("spawnStart"), initial: read("spawnInitial"), step: read("spawnStep"),
        period: read("spawnPeriod"), cap: read("spawnRateLimit") };
    });
  }

  function spawnRate(seconds, config) {
    if (seconds < config.start) return 0;
    const steps = Math.floor((seconds - config.start) / config.period);
    return Math.min(config.cap, config.initial + steps * config.step);
  }

  function spawnProfile(seconds, configs, out) {
    out.targetRate = 0;
    out.rateLimited = false;
    for (const config of configs) {
      const rate = spawnRate(seconds, config);
      out[config.id + "Rate"] = rate;
      out.targetRate += rate;
      if (seconds >= config.start && rate >= config.cap) out.rateLimited = true;
    }
  }

  function advanceSpawn(state, seconds, dt, configs, enemyLimit, spawn) {
    const credits = state.spawnCredits, ready = state.spawnReady;
    let room = enemyLimit - state.enemies.length;
    if (room <= 0) {
      credits.fill(0);
      return 0;
    }
    let queued = 0;
    for (let i = 0; i < configs.length; i++) {
      const rate = spawnRate(seconds, configs[i]);
      const credit = rate > 0 ? credits[i] + rate * dt : 0;
      // Keep exact whole-mob thresholds stable against fixed-tick rounding.
      const whole = Math.floor(credit + 1e-9);
      credits[i] = Math.max(0, credit - whole);
      ready[i] = whole;
      queued += whole;
    }
    if (!queued) return 0;
    const contested = queued > room;
    let spawned = 0;
    let cursor = state.spawnCursor;
    while (room && queued) {
      if (ready[cursor] > 0) {
        ready[cursor]--;
        queued--;
        if (spawn(configs[cursor])) {
          spawned++;
          room--;
        }
      }
      cursor = (cursor + 1) % configs.length;
    }
    // Rotate the next contested slot and discard demand while the world is full.
    if (contested) state.spawnCursor = cursor;
    if (room === 0) credits.fill(0);
    return spawned;
  }

  function directionIndex(dx, dy) {
    return (Math.round(Math.atan2(dy, dx) / directionStep) + directionX.length) % directionX.length;
  }

  function cameraView(player, width, height, map) {
    return {
      x: width >= map ? (map - width) / 2 : Math.min(map - width, Math.max(0, player.x - width / 2)),
      y: height >= map ? (map - height) / 2 : Math.min(map - height, Math.max(0, player.y - height / 2)),
      width, height
    };
  }

  function bounds(enemy) {
    return {
      left: enemy.x - enemy.width / 2, right: enemy.x + enemy.width / 2,
      top: enemy.y - enemy.height / 2, bottom: enemy.y + enemy.height / 2
    };
  }

  function buildHash(enemies, size, center) {
    const rows = new Map();
    const cells = [];
    const homes = center ? null : [];
    let maxWidth = 0;
    let maxHeight = 0;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      let left, right, top, bottom;
      if (center) {
        left = right = Math.floor(e.x / size);
        top = bottom = Math.floor(e.y / size);
        maxWidth = Math.max(maxWidth, e.width);
        maxHeight = Math.max(maxHeight, e.height);
      } else {
        const box = bounds(e);
        left = Math.floor(box.left / size);
        right = Math.floor(box.right / size);
        top = Math.floor(box.top / size);
        bottom = Math.floor(box.bottom / size);
        homes[i] = { x: left, y: top };
      }
      for (let y = top; y <= bottom; y++) {
        let row = rows.get(y);
        if (!row) rows.set(y, row = new Map());
        for (let x = left; x <= right; x++) {
          let cell = row.get(x);
          if (!cell) {
            cell = { x, y, indices: [] };
            row.set(x, cell);
            cells.push(cell);
          }
          cell.indices.push(i);
        }
      }
    }
    return {
      rows, cells, homes,
      reachX: Math.ceil(maxWidth / size), reachY: Math.ceil(maxHeight / size)
    };
  }

  function buildSpatialHash(enemies, size) {
    return buildHash(enemies, size, false);
  }

  function buildCenterHash(enemies, size) {
    return buildHash(enemies, size, true);
  }

  function centerPairs(grid, visit) {
    // Search each same-cell pair and only the forward half of neighboring cells.
    for (const { x, y, indices } of grid.cells) {
      for (let i = 0; i < indices.length; i++) {
        for (let j = i + 1; j < indices.length; j++) visit(indices[i], indices[j]);
      }
      for (let dy = 0; dy <= grid.reachY; dy++) {
        const row = grid.rows.get(y + dy);
        if (!row) continue;
        for (let dx = dy === 0 ? 1 : -grid.reachX; dx <= grid.reachX; dx++) {
          const other = row.get(x + dx);
          if (other) for (const a of indices) for (const b of other.indices) visit(Math.min(a, b), Math.max(a, b));
        }
      }
    }
  }

  function aabbPairs(grid, visit, stats) {
    for (const { x, y, indices } of grid.cells) {
      for (let i = 0; i < indices.length; i++) {
        const a = indices[i], home = grid.homes[a];
        for (let j = i + 1; j < indices.length; j++) {
          const b = indices[j], other = grid.homes[b];
          // The top-left common cell is unique. No per-iteration pair set is needed.
          if (x === Math.max(home.x, other.x) && y === Math.max(home.y, other.y)) visit(a, b);
          else if (stats) stats.duplicates++;
        }
      }
    }
  }

  function overlaps(a, b) {
    return Math.abs(a.x - b.x) < (a.width + b.width) / 2 &&
      Math.abs(a.y - b.y) < (a.height + b.height) / 2;
  }

  function collectContact(a, b, stats) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const overlapX = (a.width + b.width) / 2 - Math.abs(dx);
    if (overlapX <= 0) return;
    const overlapY = (a.height + b.height) / 2 - Math.abs(dy);
    if (overlapY <= 0) return;
    if (stats) stats.contacts++;
    if (Math.min(overlapX, overlapY) <= COLLISION_SLOP) return;
    if (overlapX <= overlapY) {
      const shift = (overlapX - COLLISION_SLOP) / 2;
      const left = dx >= 0 ? a : b, right = dx >= 0 ? b : a;
      left.correctionX -= shift;
      right.correctionX += shift;
      left.contactsX++;
      right.contactsX++;
      left.blockRight = Math.max(left.blockRight, shift);
      right.blockLeft = Math.max(right.blockLeft, shift);
    } else {
      const shift = (overlapY - COLLISION_SLOP) / 2;
      const top = dy >= 0 ? a : b, bottom = dy >= 0 ? b : a;
      top.correctionY -= shift;
      bottom.correctionY += shift;
      top.contactsY++;
      bottom.contactsY++;
      top.blockDown = Math.max(top.blockDown, shift);
      bottom.blockUp = Math.max(bottom.blockUp, shift);
    }
  }

  function applyCorrection(enemy, maxPush, map, player) {
    if (!enemy.correctionX && !enemy.correctionY) return false;
    // Dampen many simultaneous contacts while allowing an isolated pair to separate fully.
    const x = enemy.correctionX / Math.sqrt(Math.max(1, enemy.contactsX / MULTI_CONTACT_DAMPING));
    const y = enemy.correctionY / Math.sqrt(Math.max(1, enemy.contactsY / MULTI_CONTACT_DAMPING));
    const length = Math.sqrt(x * x + y * y);
    const scale = Math.min(1, maxPush / length);
    const oldX = enemy.x, oldY = enemy.y;
    enemy.x += x * scale;
    enemy.y += y * scale;
    clampEnemy(enemy, map);
    if (player) keepOutsidePlayer(enemy, player, oldX, oldY, map);
    return enemy.x !== oldX || enemy.y !== oldY;
  }

  function keepOutsidePlayer(enemy, player, oldX, oldY, map) {
    const minimumSquared = minimumDistance(enemy) ** 2;
    if ((enemy.x - player.x) ** 2 + (enemy.y - player.y) ** 2 >= minimumSquared) return;
    const dx = oldX - player.x, dy = oldY - player.y;
    const radial = ((enemy.x - oldX) * dx + (enemy.y - oldY) * dy) / Math.max(minimumSquared, dx * dx + dy * dy);
    // Slide along the tangent without lengthening the capped displacement.
    enemy.x -= dx * radial;
    enemy.y -= dy * radial;
    clampEnemy(enemy, map);
    if ((enemy.x - player.x) ** 2 + (enemy.y - player.y) ** 2 < minimumSquared - CONTACT_EPSILON) {
      enemy.x = oldX;
      enemy.y = oldY;
    }
  }

  function solve(enemies, dt, settings, map, profiler, player, activeCount = enemies.length) {
    if (!settings.enemyCollision || enemies.length === 0) return;
    if (enemies.length === 1) {
      clearCrowdBrake(enemies[0]);
      return;
    }
    const stats = profiler?.enemyMetrics;
    const center = settings.hashMode === "Center";
    const size = settings.hashCellSize;
    const iterations = settings.collisionIterations;
    const push = settings.collisionPushSpeed * dt / iterations;
    const visit = (a, b) => {
      if (a >= activeCount) return;
      if (stats) stats.checks++;
      collectContact(enemies[a], enemies[b], stats);
    };
    for (let i = 0; i < iterations; i++) {
      const prepareStart = profiler?.beginScope("update.collisionSolve");
      for (const e of enemies) {
        e.correctionX = e.correctionY = e.contactsX = e.contactsY = 0;
        if (i === 0) {
          e.blockLeft = (e.blockLeft || 0) * CROWD_BRAKE_DECAY;
          e.blockRight = (e.blockRight || 0) * CROWD_BRAKE_DECAY;
          e.blockUp = (e.blockUp || 0) * CROWD_BRAKE_DECAY;
          e.blockDown = (e.blockDown || 0) * CROWD_BRAKE_DECAY;
        }
      }
      if (profiler) profiler.endScope("update.collisionSolve", prepareStart);
      const hashStart = profiler?.beginScope("update.spatialHash");
      const grid = center ? buildCenterHash(enemies, size) : buildSpatialHash(enemies, size);
      if (profiler) profiler.endScope("update.spatialHash", hashStart);
      const solveStart = profiler?.beginScope("update.collisionSolve");
      if (center) centerPairs(grid, visit);
      else aabbPairs(grid, visit, stats);
      let moved = false;
      if (push > 0) {
        for (const e of enemies) if (applyCorrection(e, push, map, player)) moved = true;
      }
      if (stats && (!moved || i === iterations - 1)) {
        stats.cells = grid.cells.length;
        for (const { indices } of grid.cells) {
          stats.entries += indices.length;
          stats.maxDensity = Math.max(stats.maxDensity, indices.length);
        }
        stats.iterations = i + 1;
      }
      if (profiler) profiler.endScope("update.collisionSolve", solveStart);
      if (!moved) break;
    }
  }

  function active(enemy, player, view, settings, padding = 0) {
    if (!settings.enemyDistanceOptimization) return true;
    const dx = enemy.x - player.x, dy = enemy.y - player.y;
    const margin = settings.enemyViewMargin + Math.max(enemy.radius, enemy.width / 2, enemy.height / 2) + padding;
    return dx * dx + dy * dy <= (settings.enemyActiveRange + padding) ** 2 ||
      (enemy.x >= view.x - margin && enemy.x <= view.x + view.width + margin &&
       enemy.y >= view.y - margin && enemy.y <= view.y + view.height + margin);
  }

  function collisionCandidates(enemies, nearby, player, view, settings, dt) {
    if (!settings.enemyCollision || nearby.length === 0 || nearby.length === enemies.length) return nearby;
    let maxExtent = 0;
    for (const enemy of nearby) maxExtent = Math.max(maxExtent, enemy.radius, Math.hypot(enemy.width, enemy.height) / 2);
    // Active entries stay first. The dormant fringe can collide with active entries
    // but still uses its original movement schedule and cannot collide with itself.
    const padding = 2 * (maxExtent + dt * settings.collisionPushSpeed);
    let candidates = nearby;
    for (const enemy of enemies) {
      if (enemy.active || enemy.hp <= 0) continue;
      const extent = Math.hypot(enemy.width, enemy.height) / 2;
      if (active(enemy, player, view, settings, padding + extent)) {
        if (candidates === nearby) candidates = nearby.slice();
        candidates.push(enemy);
      }
    }
    return candidates;
  }

  function clampPosition(entity, map, marginX, marginY) {
    entity.x = Math.max(marginX, Math.min(map - marginX, entity.x));
    entity.y = Math.max(marginY, Math.min(map - marginY, entity.y));
  }

  function clampEnemy(enemy, map) {
    clampPosition(enemy, map, Math.max(enemy.radius, enemy.width / 2), Math.max(enemy.radius, enemy.height / 2));
  }

  function minimumDistance(enemy) {
    return PLAYER_RADIUS + enemy.radius;
  }

  function clearCrowdBrake(enemy) {
    enemy.blockLeft = enemy.blockRight = enemy.blockUp = enemy.blockDown = 0;
  }

  function move(enemy, player, dt, slowLevel, settings, map) {
    const dx = player.x - enemy.x, dy = player.y - enemy.y;
    const distance = Math.hypot(dx, dy);
    const minimum = settings.playerEnemyCollision ? minimumDistance(enemy) : 0;
    if (distance > minimum) {
      const slow = slowLevel && distance <= GrowthData.tuning.disruptionRadius + enemy.radius - EnemyTypes.baseRadius ? Math.min(.50, slowLevel * .10) : 0;
      const step = Math.min(enemy.speed * (1 - slow) * dt, distance - minimum);
      let x = dx / distance * step, y = dy / distance * step;
      if (enemy.active && settings.enemyCollision && settings.collisionPushSpeed > 0) {
        // Reduce only the movement component into an occupied side; let the enemy slide.
        const blockX = (x >= 0 ? enemy.blockRight : enemy.blockLeft) || 0;
        const blockY = (y >= 0 ? enemy.blockDown : enemy.blockUp) || 0;
        x -= Math.sign(x) * Math.min(Math.abs(x), blockX * CROWD_BRAKE);
        y -= Math.sign(y) * Math.min(Math.abs(y), blockY * CROWD_BRAKE);
      }
      const oldX = enemy.x, oldY = enemy.y;
      enemy.x += x;
      enemy.y += y;
      clampEnemy(enemy, map);
      if ((enemy.x !== oldX || enemy.y !== oldY) &&
          dx * directionX[enemy.direction] + dy * directionY[enemy.direction] < distance * directionThreshold) {
        enemy.direction = directionIndex(dx, dy);
      }
    } else {
      clampEnemy(enemy, map);
    }
  }

  function updateMovement(enemies, player, view, dt, slowLevel, settings, map, speedMultiplier = 1) {
    const nearby = [];
    const extraMoveTime = dt * (speedMultiplier - 1);
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      let near = active(e, player, view, settings);
      e.farTime += dt;
      // Keep the original update cadence, even when the event changes mid-batch.
      if (extraMoveTime) e.overloadMoveTime = (e.overloadMoveTime || 0) + extraMoveTime;
      if (near || e.farTime + 1e-9 >= settings.enemyFarInterval) {
        move(e, player, e.farTime + (e.overloadMoveTime || 0), slowLevel, settings, map);
        e.farTime = 0;
        if (e.overloadMoveTime) e.overloadMoveTime = 0;
        if (!near) near = active(e, player, view, settings);
      }
      e.active = near;
      if (near) nearby.push(e);
      if (!near || !settings.enemyCollision || settings.collisionPushSpeed === 0) {
        clearCrowdBrake(e);
      }
    }
    return nearby;
  }

  function separateAlongWall(player, enemy, minimum, map) {
    const marginX = Math.max(enemy.radius, enemy.width / 2);
    const marginY = Math.max(enemy.radius, enemy.height / 2);
    const x = enemy.x, y = enemy.y;
    const reachX = Math.sqrt(Math.max(0, minimum ** 2 - (y - player.y) ** 2));
    const reachY = Math.sqrt(Math.max(0, minimum ** 2 - (x - player.x) ** 2));
    let best = Infinity;
    // A clamped radial correction can still overlap at a wall. Use the closest
    // circle intersection reachable while keeping one coordinate fixed.
    const candidates = [[player.x - reachX, y], [player.x + reachX, y],
                        [x, player.y - reachY], [x, player.y + reachY]];
    for (const [nextX, nextY] of candidates) {
      const displacement = (nextX - x) ** 2 + (nextY - y) ** 2;
      if (displacement < best && nextX >= marginX && nextX <= map - marginX &&
          nextY >= marginY && nextY <= map - marginY) {
        enemy.x = nextX;
        enemy.y = nextY;
        best = displacement;
      }
    }
  }

  function separatePlayer(player, enemy, map, playerPushLimit) {
    let dx = player.x - enemy.x, dy = player.y - enemy.y;
    const minimum = minimumDistance(enemy);
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared > (minimum + CONTACT_EPSILON) ** 2) return false;
    const distance = Math.sqrt(distanceSquared);
    if (distance >= minimum) return true;
    if (distance === 0) {
      dx = (player.prevX ?? player.x) - enemy.x;
      dy = (player.prevY ?? player.y) - enemy.y;
      if (!dx && !dy) dx = player.x < map / 2 ? 1 : -1;
    }
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    if (playerPushLimit > 0) {
      const push = Math.min(minimum - distance, playerPushLimit);
      player.x += dx * push;
      player.y += dy * push;
      clampPosition(player, map, PLAYER_RADIUS, PLAYER_RADIUS);
    }
    // Let the enemy take unspent separation if the player is stationary or at a wall.
    if (Math.hypot(player.x - enemy.x, player.y - enemy.y) < minimum) {
      enemy.x = player.x - dx * minimum;
      enemy.y = player.y - dy * minimum;
      clampEnemy(enemy, map);
      if (Math.hypot(player.x - enemy.x, player.y - enemy.y) < minimum - CONTACT_EPSILON) {
        separateAlongWall(player, enemy, minimum, map);
      }
    }
    return true;
  }

  function solvePlayerContacts(player, enemies, map, contactDamage) {
    let playerPushLeft = Math.hypot(player.x - player.prevX, player.y - player.prevY);
    let displaced = false;
    for (const enemy of enemies) {
      const x = player.x, y = player.y;
      if (separatePlayer(player, enemy, map, playerPushLeft)) contactDamage = Math.max(contactDamage, enemy.damage);
      if (x !== player.x || y !== player.y) {
        playerPushLeft = Math.max(0, playerPushLeft - Math.hypot(player.x - x, player.y - y));
        displaced = true;
      }
    }
    // A later correction may put the player back in contact with an earlier enemy.
    if (displaced) for (const enemy of enemies) {
      if (separatePlayer(player, enemy, map, 0)) contactDamage = Math.max(contactDamage, enemy.damage);
    }
    return contactDamage;
  }

  function touchingPlayer(player, enemy) {
    return (player.x - enemy.x) ** 2 + (player.y - enemy.y) ** 2 <=
      (minimumDistance(enemy) + CONTACT_EPSILON) ** 2;
  }

  function maxContactDamage(player, enemies, damage = 0) {
    for (const enemy of enemies) {
      if (enemy.damage > damage && touchingPlayer(player, enemy)) damage = enemy.damage;
    }
    return damage;
  }

  return {
    PLAYER_RADIUS, createConfigs, spawnRate, spawnProfile, advanceSpawn, directionIndex, cameraView, bounds,
    buildSpatialHash, buildCenterHash, aabbPairs, centerPairs, overlaps, solve,
    clampEnemy, updateMovement, collisionCandidates, solvePlayerContacts, touchingPlayer, maxContactDamage
  };
})();
