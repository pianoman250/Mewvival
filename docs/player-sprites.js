"use strict";

const PlayerSprites = (() => {
  const directions = EnemyTypes.directions;
  const forward = new Set(["left", "down_left", "down", "down_right", "right"]);
  const priority = ["hurt", "level_up"];
  const durations = { hurt: .35, level_up: 1 };
  const urls = Object.fromEntries(["normal", ...priority].map(expression => [
    expression, Object.fromEntries(directions.filter(direction => expression === "normal" || forward.has(direction)).map(direction => [
      direction, `./assets/player/${expression}/player_${direction}${expression === "normal" ? "" : "_" + expression}.png`
    ]))
  ]));
  const images = Object.fromEntries(Object.entries(urls).map(([expression, entries]) => [
    expression, Object.fromEntries(Object.entries(entries).map(([direction, url]) => {
      const image = new Image();
      image.src = url;
      return [direction, image];
    }))
  ]));
  function create() {
    return { hurt: 0, level_up: 0 };
  }
  function trigger(state, type, now) { state[type] = now + durations[type]; }
  function select(player, now, enabled) {
    const angle = player.attackRelease > 0
      ? Math.atan2(player.attackY, player.attackX) : Math.atan2(player.moveY, player.moveX);
    const direction = directions[(Math.round(angle / (Math.PI / 4)) + 8) % 8];
    const state = player.expression;
    if (enabled && state) {
      for (const expression of priority) {
        if (state[expression] > now) {
          const image = images[expression][direction];
          if (image?.complete && image.naturalWidth) return image;
          break;
        }
      }
    }
    return images.normal[direction];
  }
  return { create, trigger, select };
})();
