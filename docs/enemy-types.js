"use strict";

const EnemyTypes = (() => {
  const directions = ["right", "down_right", "down", "down_left", "left", "up_left", "up", "up_right"];
  const base = { radius: 15, width: 44, height: 36, shotRadius: 25, spriteSize: 42 };
  const standardXp = [[1, 60], [2, 20], [3, 15], [5, 5]];
  const definitions = {
    normal: { name: "일반형", scale: 1, hp: 50, speed: 300, damage: 10, points: 10, xp: standardXp,
      spawn: { start: 0, initial: .2, step: .075, period: 30, cap: 5 } },
    fast: { name: "신속형", scale: .7, hp: 25, speed: 450, damage: 5, points: 10, xp: standardXp.map(entry => [...entry]),
      spawn: { start: 60, initial: .25, step: .0625, period: 30, cap: 2.5 } },
    heavy: { name: "중장형", scale: 1.5, hp: 200, speed: 150, damage: 20, points: 30,
      xp: [[3, 60], [5, 20], [10, 15], [20, 5]],
      spawn: { start: 120, initial: .1, step: .05, period: 60, cap: 1 } }
  };
  const ids = Object.keys(definitions);
  for (const type of Object.values(definitions)) {
    type.body = Object.fromEntries(Object.entries(base).map(([key, value]) => [key, value * type.scale]));
  }

  function settingKey(id, field) {
    return id === "normal" && ["spawnInitial", "spawnStep", "spawnPeriod", "spawnRateLimit"].includes(field)
      ? field : id + field[0].toUpperCase() + field.slice(1);
  }

  function rollXp(type, roll = Math.random()) {
    const table = definitions[type].xp;
    const percentile = roll * 100;
    let cumulative = 0;
    for (const [xp, chance] of table) {
      cumulative += chance;
      if (percentile < cumulative) return xp;
    }
    return table.at(-1)[0];
  }

  return { ids, definitions, directions, settingKey, rollXp, baseRadius: base.radius };
})();
