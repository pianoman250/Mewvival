"use strict";

const DeveloperMinimap = (() => {
  const panel = document.getElementById("developerMinimap");
  const canvas = document.getElementById("minimapCanvas");
  const ctx = canvas.getContext("2d");
  const hud = document.getElementById("hud");
  const total = document.getElementById("minimapTotal");
  const meter = document.getElementById("minimapMeter");
  const dots = {
    normal: { color: "#55bf8b", radius: 1.65, count: 0, label: document.getElementById("minimapNormal") },
    fast: { color: "#f2be65", radius: 1.15, count: 0, label: document.getElementById("minimapFast") },
    heavy: { color: "#ef7777", radius: 2.25, count: 0, label: document.getElementById("minimapHeavy") }
  };
  const groups = Object.values(dots);
  const interval = 1000 / 10;
  const compact = matchMedia("(max-width: 850px), (max-height: 440px), (pointer: coarse) and (orientation: portrait)");
  let nextRefresh = 0;
  let previousTotal = -1, previousLimit = -1, hudBottom = -1;
  I18n.onChange(() => { previousTotal = -1; });

  function draw(state, view, mapSize, limit) {
    const k = canvas.width / mapSize;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const group of groups) group.count = 0;
    let living = 0, color = "";
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const dot = dots[enemy.type];
      dot.count++;
      living++;
      if (dot.color !== color) ctx.fillStyle = color = dot.color;
      ctx.beginPath();
      ctx.arc(enemy.x * k, enemy.y * k, dot.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    const left = Math.max(0, view.x), top = Math.max(0, view.y);
    const right = Math.min(mapSize, view.x + view.width), bottom = Math.min(mapSize, view.y + view.height);
    const x1 = Math.max(.5, left * k), y1 = Math.max(.5, top * k);
    const x2 = Math.min(canvas.width - .5, right * k), y2 = Math.min(canvas.height - .5, bottom * k);
    ctx.strokeStyle = "#7fb7f1";
    ctx.lineWidth = 1;
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(state.p.x * k, state.p.y * k, 3, 0, Math.PI * 2);
    ctx.fill();

    if (previousTotal !== living || previousLimit !== limit) {
      total.textContent = t("몬스터 {0} / {1}", living, limit);
      meter.max = limit;
      meter.value = Math.min(living, limit);
      previousTotal = living;
      previousLimit = limit;
    }
    if (panel.dataset.stage !== state.overloadStage) panel.dataset.stage = state.overloadStage;
    for (const group of groups) {
      const count = String(group.count);
      if (group.label.textContent !== count) group.label.textContent = count;
    }
    if (compact.matches) {
      const bottom = Math.ceil(hud.getBoundingClientRect().bottom);
      if (bottom !== hudBottom) {
        hudBottom = bottom;
        panel.style.setProperty("--minimap-hud-bottom", bottom + "px");
      }
    }
  }

  function setVisible(visible) {
    if (panel.hidden === !visible) return;
    panel.hidden = !visible;
    nextRefresh = 0;
  }

  function tick(now, state, getView, mapSize, limit, profiler) {
    if (panel.hidden || now < nextRefresh) return;
    nextRefresh = !nextRefresh || now - nextRefresh >= interval ? now + interval : nextRefresh + interval;
    const mark = profiler?.beginScope("render.minimap");
    draw(state, getView(), mapSize, limit);
    if (profiler) profiler.endScope("render.minimap", mark);
  }

  return { setVisible, tick };
})();
