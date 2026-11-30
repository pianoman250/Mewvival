"use strict";

const EnemySimulation = (() => {
  const PLAYER_RADIUS = 15;
  const NORMAL_ENEMY = Object.freeze({ radius: 15, width: 25, height: 25 });
  const CONTACT_EPSILON = .001;

  function spawnProfile(seconds, settings, out) {
    const period = settings.spawnPeriod;
    const transition = Math.min(settings.spawnTransition, period);
    const half = transition / 2;
    const started = Math.floor((seconds + half) / period);
    let addedArea = 0;
    let addedSlope = 0;
    if (started > 0) {
      // Each completed, symmetric transition has the same area as a step at its midpoint.
      const completed = started - 1;
      const sinceStart = seconds - (started * period - half);
      const u = Math.max(0, Math.min(1, sinceStart / transition));
      addedArea = completed * (seconds - period * started / 2);
      // Integral of smoothstep(u) over the current transition, then a constant slope.
      addedArea += transition * u ** 3 * (1 - u / 2) + Math.max(0, sinceStart - transition);
      addedSlope = completed + u * u * (3 - 2 * u);
    }
    const raw = settings.spawnInitial + settings.spawnSlope * seconds + settings.spawnSlopeStep * addedArea;
    const limited = raw >= settings.spawnRateLimit;
    const rate = limited ? settings.spawnRateLimit : raw;
    if (out) {
      out.targetRate = rate;
      out.slope = limited ? 0 : settings.spawnSlope + settings.spawnSlopeStep * addedSlope;
      out.rateLimited = limited;
    }
    return rate;
  }

  function advanceSpawn(state, dt, settings, spawn, stats) {
    const rate = spawnProfile(state.elapsed, settings, stats);
    const room = settings.enemyLimit - state.enemies.length;
    if (room <= 0) {
      state.spawnCredit = 0;
      return 0;
    }
    const credit = state.spawnCredit + rate * dt;
    const whole = Math.floor(credit);
    state.spawnCredit = whole < room ? credit - whole : 0;
    let spawned = 0;
    for (let i = 0; i < Math.min(whole, room); i++) {
      if (spawn()) spawned++;
    }
    return spawned;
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

  function resolve(a, b, map) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const overlapX = (a.width + b.width) / 2 - Math.abs(dx);
    const overlapY = (a.height + b.height) / 2 - Math.abs(dy);
    if (overlapX <= 0 || overlapY <= 0) return;
    const horizontal = overlapX <= overlapY;
    const axis = horizontal ? "x" : "y";
    const direction = (horizontal ? dx : dy) >= 0 ? 1 : -1;
    const marginA = Math.max(a.radius, (horizontal ? a.width : a.height) / 2);
    const marginB = Math.max(b.radius, (horizontal ? b.width : b.height) / 2);
    const roomA = direction > 0 ? a[axis] - marginA : map - marginA - a[axis];
    const roomB = direction > 0 ? map - marginB - b[axis] : b[axis] - marginB;
    const push = Math.max(0, Math.min((horizontal ? overlapX : overlapY) / 2, a.pushLeft, b.pushLeft, roomA, roomB));
    a[axis] -= push * direction;
    b[axis] += push * direction;
    a.pushLeft -= push;
    b.pushLeft -= push;
  }

  function solve(enemies, dt, settings, map, profiler) {
    if (!settings.enemyCollision || enemies.length === 0) return;
    const stats = profiler?.enemyMetrics;
    const center = settings.hashMode === "Center";
    const size = settings.hashCellSize;
    const iterations = settings.collisionIterations;
    const push = settings.collisionPushSpeed * dt / iterations;
    const visit = (a, b) => {
      const first = enemies[a], second = enemies[b];
      if (stats) stats.checks++;
      // Compare the positions indexed for this pass. Separation can create new contacts
      // which are picked up by the next pass when both hashes are rebuilt.
      if (Math.abs(first.hashX - second.hashX) >= (first.width + second.width) / 2 ||
          Math.abs(first.hashY - second.hashY) >= (first.height + second.height) / 2) return;
      if (stats) stats.contacts++;
      if (first.pushLeft > 0 && second.pushLeft > 0) resolve(first, second, map);
    };
    for (let i = 0; i < iterations; i++) {
      const hashStart = profiler?.beginScope("update.spatialHash");
      for (const e of enemies) {
        e.hashX = e.x;
        e.hashY = e.y;
        e.pushLeft = push;
      }
      const grid = center ? buildCenterHash(enemies, size) : buildSpatialHash(enemies, size);
      if (profiler) profiler.endScope("update.spatialHash", hashStart);
      const solveStart = profiler?.beginScope("update.collisionSolve");
      if (center) centerPairs(grid, visit);
      else aabbPairs(grid, visit, stats);
      if (stats && i === iterations - 1) {
        stats.cells = grid.cells.length;
        for (const { indices } of grid.cells) {
          stats.entries += indices.length;
          stats.maxDensity = Math.max(stats.maxDensity, indices.length);
        }
        stats.iterations = iterations;
      }
      if (profiler) profiler.endScope("update.collisionSolve", solveStart);
    }
  }

  function active(enemy, player, view, settings) {
    if (!settings.enemyDistanceOptimization) return true;
    const dx = enemy.x - player.x, dy = enemy.y - player.y;
    const margin = settings.enemyViewMargin + Math.max(enemy.radius, enemy.width / 2, enemy.height / 2);
    return dx * dx + dy * dy <= settings.enemyActiveRange ** 2 ||
      (enemy.x >= view.x - margin && enemy.x <= view.x + view.width + margin &&
       enemy.y >= view.y - margin && enemy.y <= view.y + view.height + margin);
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

  function move(enemy, player, dt, slowLevel, settings, map) {
    const dx = player.x - enemy.x, dy = player.y - enemy.y;
    const distance = Math.hypot(dx, dy);
    const minimum = settings.playerEnemyCollision ? minimumDistance(enemy) : 0;
    if (distance > minimum) {
      const slow = slowLevel && distance <= 190 ? Math.min(.50, slowLevel * .10) : 0;
      const step = Math.min(enemy.speed * (1 - slow) * dt, distance - minimum);
      enemy.x += dx / distance * step;
      enemy.y += dy / distance * step;
    }
    clampEnemy(enemy, map);
  }

  function updateMovement(enemies, player, view, dt, slowLevel, settings, map) {
    const nearby = [];
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      let near = active(e, player, view, settings);
      e.farTime += dt;
      if (near || e.farTime + 1e-9 >= settings.enemyFarInterval) {
        move(e, player, e.farTime, slowLevel, settings, map);
        e.farTime = 0;
        if (!near) near = active(e, player, view, settings);
      }
      e.active = near;
      if (near) nearby.push(e);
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

  function solvePlayerContacts(player, enemies, map) {
    let playerPushLeft = Math.hypot(player.x - player.prevX, player.y - player.prevY);
    let touched = false;
    let displaced = false;
    for (const enemy of enemies) {
      const x = player.x, y = player.y;
      if (separatePlayer(player, enemy, map, playerPushLeft)) touched = true;
      if (x !== player.x || y !== player.y) {
        playerPushLeft = Math.max(0, playerPushLeft - Math.hypot(player.x - x, player.y - y));
        displaced = true;
      }
    }
    // A later correction may put the player back in contact with an earlier enemy.
    if (displaced) for (const enemy of enemies) separatePlayer(player, enemy, map, 0);
    return touched;
  }

  function touchingPlayer(player, enemy) {
    return (player.x - enemy.x) ** 2 + (player.y - enemy.y) ** 2 <=
      (minimumDistance(enemy) + CONTACT_EPSILON) ** 2;
  }

  return {
    PLAYER_RADIUS, NORMAL_ENEMY, spawnProfile, advanceSpawn, cameraView, bounds,
    buildSpatialHash, buildCenterHash, aabbPairs, centerPairs, overlaps, solve,
    clampEnemy, updateMovement, solvePlayerContacts, touchingPlayer
  };
})();
