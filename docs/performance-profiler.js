(function (global) {
  "use strict";

  const CAPACITY = 16384;
  const WINDOW_MS = 30000;
  const UI_INTERVAL_MS = 500;
  const SYSTEMS = [
    ["update.player", "업데이트 · 플레이어"],
    ["update.spawn", "Enemy Spawn · 적 생성"],
    ["update.enemies", "Enemy Update · 적 이동 및 접촉"],
    ["update.spatialHash", "Spatial Hash · 격자 구축"],
    ["update.collisionSolve", "Collision Solve · 몹 충돌 처리"],
    ["update.combat", "업데이트 · 전투"],
    ["update.drones", "업데이트 · 드론"],
    ["update.fields", "업데이트 · 자기장"],
    ["update.growthFields", "업데이트 · 성장 자기장"],
    ["update.growthDrones", "업데이트 · 수집 및 정찰 드론"],
    ["update.projectiles", "업데이트 · 투사체"],
    ["update.experience", "업데이트 · 경험치"],
    ["update.mapItems", "업데이트 · 맵 아이템"],
    ["update.effects", "업데이트 · 효과"],
    ["render.background", "렌더링 · 배경/격자"],
    ["render.enemies", "렌더링 · 적"],
    ["render.effects", "렌더링 · 파티클"],
    ["render.objects", "렌더링 · 경험치/보조물"],
    ["render.growth", "렌더링 · 성장 효과"],
    ["render.mapItems", "렌더링 · 맵 아이템"],
    ["render.minimap", "렌더링 · 미니맵"],
    ["render.player", "렌더링 · 플레이어"],
    ["render.text", "렌더링 · 텍스트"],
    ["render.ui", "렌더링 · HUD/UI"],
    ["other", "기타 · 미계측 잔여"]
  ];
  const OBJECTS = [
    ["player", "플레이어"],
    ["enemies", "적"],
    ["gems", "경험치"],
    ["shots", "투사체"],
    ["drones", "드론"],
    ["fields", "자기장"],
    ["particles", "파티클"],
    ["texts", "부유 텍스트"],
    ["mapItems", "맵 아이템"]
  ];
  const SYSTEM_INDEX = Object.fromEntries(SYSTEMS.map(([key], index) => [key, index]));
  const ENEMY_FIELDS = [
    "targetRate", "actualRate", "rateLimited", "overloadActive", "spawned", "enemies", "active", "inactive",
    ...EnemyTypes.ids.flatMap(id=>[id+"Count",id+"Rate"]),
    "checks", "contacts", "duplicates", "cells", "entries", "maxDensity", "hashMode", "cellSize",
    "iterations", "configuredIterations"
  ];

  class PerformanceProfiler {
    constructor(simulationHz) {
      this.enabled = false;
      this.head = 0;
      this.length = 0;
      this.startedAt = 0;
      this.stoppedAt = null;
      this.startedAtWallTime = 0;
      this.stoppedAtWallTime = null;
      this.inactiveSince = null;
      this.inactiveMs = 0;
      this.segment = 0;
      this.previousFrameAt = null;
      this.previousRenderAt = null;
      this.lastUiAt = 0;
      this.frameSystemTimes = new Float64Array(SYSTEMS.length);
      this.systemSums = new Float64Array(SYSTEMS.length);
      this.objectLatest = new Uint16Array(OBJECTS.length);
      this.scopeCostMs = 0;
      this.drawCalls = 0;
      this.metadata = null;
      this.metadataProvider = null;
      this.buffers = null;
      this.systemRows = [];
      this.intervalScratch = null;
      this.simulationHz = simulationHz;
      this.enemyMetrics = {};
      this.elements = {};
      this.createPanel();
      this.createSystemRows();
      this.bindEvents();
    }

    createPanel() {
      this.panel = document.getElementById("performanceProfiler");
      if (!this.panel) throw new Error("Performance profiler panel is missing.");
      for (const id of [
        "profilerStatus", "profilerContent", "profilerCollapse", "profilerStop",
        "profilerFPS", "profilerIntervals", "profilerCPU", "profilerDrawCalls",
        "profilerCost", "profilerObjects", "profilerEnemies", "profilerSystems", "profilerGraph",
        "profilerExportJson", "profilerExportCsv", "profilerMessage"
      ]) {
        const element = document.getElementById(id);
        if (!element) throw new Error(`Performance profiler element #${id} is missing.`);
        this.elements[id] = element;
      }
      this.graphContext = this.elements.profilerGraph.getContext("2d");
      if (!this.graphContext) throw new Error("Performance profiler graph canvas is unavailable.");
    }

    createSystemRows() {
      const container = this.elements.profilerSystems;
      for (const [key, label] of SYSTEMS) {
        const row = document.createElement("div");
        row.className = "profiler-system";
        const heading = document.createElement("div");
        heading.className = "profiler-system-heading";
        const name = document.createElement("span");
        name.textContent = t(label);
        const value = document.createElement("span");
        value.textContent = "0.000 ms · 0.0%";
        const track = document.createElement("div");
        track.className = "profiler-track";
        const bar = document.createElement("div");
        bar.className = "profiler-bar";
        track.append(bar);
        heading.append(name, value);
        row.append(heading, track);
        container.append(row);
        this.systemRows.push({ key, name, label, value, bar });
      }
    }

    bindEvents() {
      this.elements.profilerCollapse.addEventListener("click", () => {
        const collapsed = !this.elements.profilerContent.hidden;
        this.elements.profilerContent.hidden = collapsed;
        this.elements.profilerCollapse.textContent = t(collapsed ? "펼치기" : "접기");
        this.elements.profilerCollapse.setAttribute("aria-expanded", String(!collapsed));
      });
      this.elements.profilerStop.addEventListener("click", () => this.stop());
      this.elements.profilerExportJson.addEventListener("click", () => this.export("json"));
      this.elements.profilerExportCsv.addEventListener("click", () => this.export("csv"));
      I18n.onChange(() => {
        for (const row of this.systemRows) row.name.textContent = t(row.label);
        if (this.panel.hidden) return;
        this.elements.profilerCollapse.textContent = t(this.elements.profilerContent.hidden ? "펼치기" : "접기");
        this.updateStatus();
        if (this.message) this.elements.profilerMessage.textContent = I18n.text(this.message);
        this.refresh(performance.now());
      });
      document.addEventListener("visibilitychange", () => this.setPageActive(!document.hidden && document.hasFocus()));
      window.addEventListener("blur", () => this.setPageActive(false));
      window.addEventListener("focus", () => this.setPageActive(!document.hidden));
    }

    get collecting() {
      return this.enabled && this.inactiveSince === null;
    }

    updateStatus() {
      const label = !this.enabled ? "측정 중지 · 표본 보존됨"
        : this.collecting ? "측정 중" : "측정 일시정지 · 화면 비활성화";
      this.elements.profilerStatus.textContent = t(label);
    }

    setPageActive(active) {
      if (!this.enabled || active === this.collecting) return;
      const now = performance.now();
      if (active) {
        this.inactiveMs += now - this.inactiveSince;
        this.inactiveSince = null;
        this.segment++;
      } else this.inactiveSince = now;
      this.previousFrameAt = this.previousRenderAt = null;
      this.lastUiAt = 0;
      this.updateStatus();
      this.refresh(now);
    }

    activeTimeAt(now) {
      // Time spent away does not displace samples from the 30-second window.
      return Math.max(0, (this.inactiveSince ?? now) - this.startedAt - this.inactiveMs);
    }

    observeLayout() {
      if (this.layoutObserver) return;
      const layout = () => this.layoutPanel();
      this.touchPointer = matchMedia("(pointer: coarse)");
      this.touchPointer.addEventListener("change", layout);
      this.touchPortrait = matchMedia("(pointer: coarse) and (orientation: portrait)");
      this.touchPortrait.addEventListener("change", layout);
      this.gameCanvas = document.getElementById("game");
      this.touchControls = document.getElementById("touchControls");
      this.fpsCounter = document.getElementById("fpsCounter");
      this.runHud = document.getElementById("runHud");
      this.hud = document.getElementById("hud");
      this.minimap = document.getElementById("developerMinimap");
      this.health = document.getElementById("health");
      this.touchTargets = Array.from(this.touchControls.querySelectorAll("#stickBase, .touchBtn"));
      this.layoutObserver = new ResizeObserver(layout);
      for (const target of [this.fpsCounter, this.runHud, this.hud, this.minimap, this.health, this.touchControls, ...this.touchTargets]) this.layoutObserver.observe(target);
    }

    layoutPanel() {
      if (this.panel.hidden) return;
      const margin = 12, gap = 8;
      const portrait = this.touchPortrait.matches;
      const { width, height } = this.gameCanvas.getBoundingClientRect();
      const safe = getComputedStyle(document.documentElement);
      const edge = side => Math.max(margin, parseFloat(safe.getPropertyValue("--safe-" + side)) || 0);
      const fpsBottom = this.fpsCounter.getBoundingClientRect().bottom;
      const top = Math.max(edge("top"), !portrait && fpsBottom ? fpsBottom + gap : 0,
        (portrait ? this.hud : this.runHud).getBoundingClientRect().bottom + gap);
      const maxHeight = Math.min(720, height * (portrait ? .35 : .72));
      const bounds = { left: edge("left"), right: width - edge("right"), top, bottom: height - edge("bottom") };
      let placement = { left: bounds.left, bottom: bounds.bottom,
        width: Math.min(520, bounds.right - bounds.left), height: Math.min(maxHeight, bounds.bottom - bounds.top) };
      if (this.touchPointer.matches && this.touchControls.getClientRects().length) {
        const targets = portrait ? [...this.touchTargets, this.health, this.fpsCounter, this.minimap] : this.touchTargets;
        const obstacles = targets.map(target => target.getBoundingClientRect()).filter(rect => rect.width && rect.height)
          .map(rect => ({ left: rect.left - gap, right: rect.right + gap, top: rect.top - gap, bottom: rect.bottom + gap }));
        const tops = [bounds.top, ...obstacles.map(rect => rect.bottom)];
        const bottoms = [bounds.bottom, ...obstacles.map(rect => rect.top)];
        const lefts = [bounds.left, ...obstacles.map(rect => rect.right)];
        placement = null;
        // Fit between real touch targets, including controls moved in Settings.
        for (const rawTop of tops) for (const rawBottom of bottoms) {
          const top = Math.max(bounds.top, rawTop), bottom = Math.min(bounds.bottom, rawBottom);
          const height = Math.min(maxHeight, bottom - top);
          if (height < 52) continue;
          const row = obstacles.filter(rect => rect.top < bottom && rect.bottom > bottom - height);
          for (const rawLeft of lefts) {
            const left = Math.max(bounds.left, rawLeft);
            let right = bounds.right;
            for (const rect of row) if (rect.right > left) right = Math.min(right, rect.left);
            const width = Math.min(520, right - left);
            if (width < 132) continue;
            if (!placement || width * height > placement.width * placement.height ||
                (width * height === placement.width * placement.height && left < placement.left)) {
              placement = { left, bottom, width, height };
            }
          }
        }
      }
      this.panel.toggleAttribute("data-no-space", !placement);
      if (!placement) return;
      for (const [key, value] of Object.entries({
        left: placement.left, bottom: height - placement.bottom, width: placement.width, height: placement.height
      })) this.panel.style.setProperty("--profiler-" + key, value + "px");
    }

    setMetadataProvider(provider) {
      if (typeof provider !== "function") throw new TypeError("Metadata provider must be a function.");
      this.metadataProvider = provider;
    }

    allocateBuffers() {
      if (this.buffers) return;
      const floats = () => new Float32Array(CAPACITY);
      this.buffers = {
        time: new Float64Array(CAPACITY),
        activeTime: new Float64Array(CAPACITY),
        segment: new Uint32Array(CAPACITY),
        rafInterval: floats(),
        renderInterval: floats(),
        cpu: floats(),
        profilerCost: floats(),
        rendered: new Uint8Array(CAPACITY),
        drawCalls: new Uint16Array(CAPACITY),
        objectCounts: OBJECTS.map(() => new Uint16Array(CAPACITY)),
        systems: SYSTEMS.map(() => floats()),
        enemy: ENEMY_FIELDS.map(() => new Float64Array(CAPACITY))
      };
      this.intervalScratch = new Float32Array(CAPACITY);
      this.enemySpawnWindow = new Uint16Array(this.simulationHz);
    }

    resetBuffers() {
      this.head = 0;
      this.length = 0;
      this.inactiveSince = null;
      this.inactiveMs = 0;
      this.segment = 0;
      this.previousFrameAt = null;
      this.previousRenderAt = null;
      this.lastUiAt = 0;
      this.frameSystemTimes.fill(0);
      this.scopeCostMs = 0;
      this.drawCalls = 0;
      this.resetEnemyWorld();
      for (const buffer of Object.values(this.buffers)) {
        if (Array.isArray(buffer)) {
          for (const item of buffer) item.fill(0);
        } else {
          buffer.fill(0);
        }
      }
    }

    start() {
      if (this.enabled) return;
      if (!this.metadataProvider) throw new Error("Performance profiler metadata is not configured.");
      this.allocateBuffers();
      this.resetBuffers();
      this.startedAt = performance.now();
      this.stoppedAt = null;
      this.startedAtWallTime = Date.now();
      this.stoppedAtWallTime = null;
      this.metadata = this.metadataProvider();
      this.enabled = true;
      if (document.hidden || !document.hasFocus()) this.inactiveSince = this.startedAt;
      this.panel.hidden = false;
      this.observeLayout();
      this.layoutPanel();
      this.panel.dataset.running = "true";
      this.updateStatus();
      this.setMessage("최근 30초 표본을 기록합니다.");
      this.elements.profilerContent.hidden = false;
      this.elements.profilerCollapse.textContent = t("접기");
      this.elements.profilerCollapse.setAttribute("aria-expanded", "true");
      this.refresh(performance.now());
    }

    stop() {
      if (!this.enabled) return;
      this.enabled = false;
      this.stoppedAt = performance.now();
      this.stoppedAtWallTime = Date.now();
      this.panel.dataset.running = "false";
      this.updateStatus();
      this.setMessage("최근 30초 데이터를 내보낼 수 있습니다. 다시 시작하면 새 측정으로 교체됩니다.");
      this.refresh(performance.now());
    }

    toggle() {
      if (this.enabled) this.stop();
      else this.start();
    }

    beginFrame() {
      const workStarted = performance.now();
      this.frameSystemTimes.fill(0);
      this.scopeCostMs = 0;
      this.drawCalls = 0;
      const stats = this.enemyMetrics;
      stats.spawned = stats.checks = stats.contacts = stats.duplicates = 0;
      this.scopeCostMs = performance.now() - workStarted;
    }

    resetEnemyWorld() {
      for (const key of ENEMY_FIELDS) this.enemyMetrics[key] = 0;
      this.enemySpawnWindow.fill(0);
      this.enemySpawnHead = this.enemySpawnTotal = 0;
    }

    recordEnemyTick(spawned) {
      const window = this.enemySpawnWindow;
      const index = this.enemySpawnHead;
      this.enemySpawnTotal += spawned - window[index];
      window[index] = spawned;
      this.enemySpawnHead = (index + 1) % window.length;
      const stats = this.enemyMetrics;
      stats.spawned += spawned;
      stats.actualRate = this.enemySpawnTotal;
      stats.cells = stats.entries = stats.maxDensity = stats.iterations = 0;
    }

    enemySample(index) {
      const sample = {};
      for (let i = 0; i < ENEMY_FIELDS.length; i++) {
        const field = ENEMY_FIELDS[i], value = this.buffers.enemy[i][index];
        sample[field] = field === "hashMode" ? (value ? "Center" : "AABB")
          : field === "rateLimited" || field === "overloadActive" ? Boolean(value) : value;
      }
      return sample;
    }

    beginScope(key) {
      const costStart = performance.now();
      const started = performance.now();
      this.scopeCostMs += performance.now() - costStart;
      return started;
    }

    endScope(key, started) {
      const index = SYSTEM_INDEX[key];
      if (index === undefined) throw new Error(`Unknown profiler system: ${key}`);
      const costStart = performance.now();
      const ended = performance.now();
      this.frameSystemTimes[index] += ended - started;
      this.scopeCostMs += performance.now() - costStart;
    }

    countImageDraw() {
      this.drawCalls++;
    }

    finishFrame(now, cpuMs, rendered, enemyCount, gemCount, shotCount, droneCount, fieldCount, particleCount, textCount, mapItemCount) {
      if (!this.collecting) return;
      const workStarted = performance.now();
      const buffers = this.buffers;
      const index = this.head;
      buffers.time[index] = Math.max(0, now - this.startedAt);
      buffers.activeTime[index] = this.activeTimeAt(now);
      buffers.segment[index] = this.segment;
      buffers.rafInterval[index] = this.previousFrameAt === null ? 0 : now - this.previousFrameAt;
      this.previousFrameAt = now;
      buffers.rendered[index] = rendered ? 1 : 0;
      buffers.renderInterval[index] = rendered
        ? this.previousRenderAt === null ? 0 : now - this.previousRenderAt
        : 0;
      if (rendered) this.previousRenderAt = now;
      buffers.cpu[index] = cpuMs;
      buffers.drawCalls[index] = this.drawCalls;
      this.drawCalls = 0;
      buffers.objectCounts[0][index] = 1;
      buffers.objectCounts[1][index] = enemyCount;
      buffers.objectCounts[2][index] = gemCount;
      buffers.objectCounts[3][index] = shotCount;
      buffers.objectCounts[4][index] = droneCount;
      buffers.objectCounts[5][index] = fieldCount;
      buffers.objectCounts[6][index] = particleCount;
      buffers.objectCounts[7][index] = textCount;
      buffers.objectCounts[8][index] = mapItemCount;
      for (let i = 0; i < ENEMY_FIELDS.length; i++) {
        const field = ENEMY_FIELDS[i], value = this.enemyMetrics[field];
        buffers.enemy[i][index] = field === "hashMode" ? Number(value === "Center") : Number(value);
      }
      let measuredSystemMs = 0;
      for (let i = 0; i < SYSTEMS.length; i++) {
        buffers.systems[i][index] = this.frameSystemTimes[i];
        if (i < SYSTEMS.length - 1) measuredSystemMs += this.frameSystemTimes[i];
        this.frameSystemTimes[i] = 0;
      }
      buffers.systems[SYSTEMS.length - 1][index] = Math.max(0, cpuMs - measuredSystemMs);
      this.head = (index + 1) % CAPACITY;
      this.length = Math.min(CAPACITY, this.length + 1);
      if (!this.lastUiAt || now - this.lastUiAt >= UI_INTERVAL_MS) {
        this.refresh(now);
        this.lastUiAt = now;
      }
      buffers.profilerCost[index] = this.scopeCostMs + performance.now() - workStarted;
      this.scopeCostMs = 0;
    }

    rangeStartIndex() {
      return (this.head - this.length + CAPACITY) % CAPACITY;
    }

    frameTiming(activeTime, rangeStart) {
      const buffers = this.buffers;
      const oldest = this.rangeStartIndex();
      const scratch = this.intervalScratch;
      const fpsStart = Math.max(0, activeTime - 1000);
      let count = 0, sum = 0, max = 0, fpsFrames = 0, fpsDuration = 0;
      for (let offset = 0; offset < this.length; offset++) {
        const index = (oldest + offset) % CAPACITY;
        const time = buffers.activeTime[index], interval = buffers.renderInterval[index];
        if (time < rangeStart || interval <= 0) continue;
        scratch[count++] = interval;
        sum += interval;
        max = Math.max(max, interval);
        const overlap = Math.max(0, time - Math.max(fpsStart, time - interval));
        fpsFrames += overlap / interval;
        fpsDuration += overlap;
      }
      if (count) scratch.subarray(0, count).sort();
      return {
        mean: count ? sum / count : null,
        p95: count ? scratch[Math.ceil(count * .95) - 1] : null,
        max: count ? max : null,
        fps: fpsDuration >= 500 ? fpsFrames * 1000 / fpsDuration : null
      };
    }

    refresh(now) {
      if (!this.buffers || !this.length) return;
      const buffers = this.buffers;
      const end = this.stoppedAt ?? now;
      const activeTime = this.activeTimeAt(end);
      const rangeStart = Math.max(0, activeTime - WINDOW_MS);
      const timing = this.frameTiming(activeTime, rangeStart);
      let sampleCount = 0;
      let cpuSum = 0;
      let profilerSum = 0;
      let drawSum = 0;
      let lastIndex = -1;
      const systemSums = this.systemSums;
      const objectLatest = this.objectLatest;
      systemSums.fill(0);
      objectLatest.fill(0);
      const oldest = this.rangeStartIndex();

      for (let offset = 0; offset < this.length; offset++) {
        const index = (oldest + offset) % CAPACITY;
        if (buffers.activeTime[index] < rangeStart) continue;
        sampleCount++;
        cpuSum += buffers.cpu[index];
        profilerSum += buffers.profilerCost[index];
        drawSum += buffers.drawCalls[index];
        for (let i = 0; i < SYSTEMS.length; i++) systemSums[i] += buffers.systems[i][index];
        for (let i = 0; i < OBJECTS.length; i++) objectLatest[i] = buffers.objectCounts[i][index];
        lastIndex = index;
      }
      if (lastIndex < 0) return;

      const averageCpu = sampleCount ? cpuSum / sampleCount : 0;
      const averageProfiler = sampleCount ? profilerSum / sampleCount : 0;
      this.elements.profilerFPS.textContent = timing.fps === null ? t("계산 중") : `${timing.fps.toFixed(1)} FPS`;
      this.elements.profilerIntervals.textContent = timing.mean === null ? t("계산 중") :
        I18n.text(`평균 ${timing.mean.toFixed(2)} ms · P95 ${timing.p95.toFixed(2)} ms · 최대 ${timing.max.toFixed(2)} ms`);
      this.elements.profilerCPU.textContent =
        I18n.text(`최근 콜백 ${buffers.cpu[lastIndex].toFixed(2)} ms · 평균 ${averageCpu.toFixed(2)} ms`);
      this.elements.profilerDrawCalls.textContent =
        I18n.text(`최근 콜백 ${buffers.drawCalls[lastIndex]}회 · 평균 ${sampleCount ? (drawSum / sampleCount).toFixed(1) : "0.0"}회`);
      this.elements.profilerCost.textContent =
        I18n.text(`평균 ${averageProfiler.toFixed(3)} ms/콜백 · 추정치`);
      let objectSummary = "";
      for (let i = 0; i < OBJECTS.length; i++) {
        if (i) objectSummary += " · ";
        objectSummary += `${t(OBJECTS[i][1])} ${objectLatest[i]}`;
      }
      this.elements.profilerObjects.textContent = objectSummary;
      const e = this.enemySample(lastIndex);
      this.elements.profilerEnemies.textContent =
        I18n.text(`목표 ${e.targetRate.toFixed(2)}/초 · 실제 ${e.actualRate.toFixed(2)}/초 · 한도 ${e.rateLimited ? "도달" : "미도달"}\n`) +
        I18n.text(`전체 ${e.enemies} · 활성 ${e.active} · 비활성 ${e.inactive}\n`) +
        EnemyTypes.ids.map(id=>I18n.text(`${EnemyTypes.definitions[id].name} ${e[id+"Count"]} · 목표 ${e[id+"Rate"].toFixed(2)}/초`)).join(" / ")+"\n" +
        I18n.text(`과밀 이벤트 ${e.overloadActive ? "진행 중" : "대기"}\n`) +
        I18n.text(`최근 콜백 검사 ${e.checks} · 충돌 ${e.contacts} · 중복 제외 ${e.duplicates}\n`) +
        I18n.text(`${e.hashMode} · 셀 크기 ${e.cellSize} · 셀 ${e.cells} · 등록 ${e.entries} · 최대 밀집 ${e.maxDensity} · 반복 ${e.iterations}/${e.configuredIterations}`);

      const denominator = cpuSum || 1;
      for (let i = 0; i < this.systemRows.length; i++) {
        const system = this.systemRows[i];
        const average = sampleCount ? systemSums[i] / sampleCount : 0;
        const share = systemSums[i] / denominator * 100;
        system.value.textContent = `${average.toFixed(3)} ms · ${share.toFixed(1)}%`;
        system.bar.style.width = `${Math.max(0, Math.min(100, share))}%`;
      }
      this.drawGraph(rangeStart, end - this.startedAt, timing.max ?? 0);
    }

    drawGraph(rangeStart, currentTime, recentMaximum) {
      const canvas = this.elements.profilerGraph;
      const ctx = this.graphContext;
      const width = canvas.width;
      const height = canvas.height;
      const left = 38;
      const right = width - 8;
      const top = 8;
      const bottom = height - 20;
      const maxInterval = Math.max(33.3, recentMaximum);
      const yMax = Math.max(33.3, Math.ceil(maxInterval / 10) * 10);
      ctx.clearRect(0, 0, width, height);
      ctx.font = "11px system-ui, sans-serif";
      ctx.fillStyle = "#9eacba";
      ctx.strokeStyle = "#344656";
      ctx.lineWidth = 1;
      for (let grid = 0; grid <= 2; grid++) {
        const y = top + (bottom - top) * grid / 2;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
        ctx.fillText(`${(yMax * (1 - grid / 2)).toFixed(0)} ms`, 2, y + 4);
      }
      const oldest = this.rangeStartIndex();
      let wallStart = 0;
      if (rangeStart > 0) {
        for (let offset = 0; offset < this.length; offset++) {
          const index = (oldest + offset) % CAPACITY;
          if (this.buffers.activeTime[index] < rangeStart) continue;
          wallStart = this.buffers.time[index];
          break;
        }
      }
      const span = Math.max(1, currentTime - wallStart);
      ctx.fillText(t(rangeStart > 0 ? "측정 30초 전" : "시작"), left, bottom + 15);
      ctx.textAlign = "right";
      ctx.fillText(t("현재"), right, bottom + 15);
      ctx.textAlign = "left";
      let segment = -1;
      ctx.beginPath();
      ctx.strokeStyle = "#69c9a1";
      ctx.lineWidth = 1.5;
      for (let offset = 0; offset < this.length; offset++) {
        const index = (oldest + offset) % CAPACITY;
        const time = this.buffers.time[index];
        if (this.buffers.activeTime[index] < rangeStart || this.buffers.renderInterval[index] <= 0) continue;
        const x = left + (time - wallStart) / span * (right - left);
        const interval = this.buffers.renderInterval[index];
        const y = bottom - Math.min(yMax, interval) / yMax * (bottom - top);
        if (this.buffers.segment[index] !== segment) {
          ctx.moveTo(x, y);
          segment = this.buffers.segment[index];
        } else {
          ctx.lineTo(x, y);
        }
      }
      if (segment >= 0) ctx.stroke();
    }

    captureSnapshot() {
      if (!this.buffers || !this.length) throw new Error("측정 표본이 없습니다.");
      const end = this.stoppedAt ?? performance.now();
      const activeTime = this.activeTimeAt(end);
      const rangeStart = Math.max(0, activeTime - WINDOW_MS);
      const timing = this.frameTiming(activeTime, rangeStart);
      const samples = [];
      const totals = new Float64Array(SYSTEMS.length);
      let cpuSum = 0;
      let profilerSum = 0;
      const oldest = this.rangeStartIndex();

      for (let offset = 0; offset < this.length; offset++) {
        const index = (oldest + offset) % CAPACITY;
        const time = this.buffers.time[index];
        const measuredTime = this.buffers.activeTime[index];
        if (measuredTime < rangeStart) continue;
        cpuSum += this.buffers.cpu[index];
        profilerSum += this.buffers.profilerCost[index];
        const systemTimes = {};
        const systemShares = {};
        for (let i = 0; i < SYSTEMS.length; i++) {
          const value = this.buffers.systems[i][index];
          totals[i] += value;
          systemTimes[SYSTEMS[i][0]] = value;
          systemShares[SYSTEMS[i][0]] = this.buffers.cpu[index] > 0 ? value / this.buffers.cpu[index] * 100 : 0;
        }
        const objectCounts = {};
        for (let i = 0; i < OBJECTS.length; i++) objectCounts[OBJECTS[i][0]] = this.buffers.objectCounts[i][index];
        samples.push({
          timeSeconds: time / 1000,
          activeTimeSeconds: measuredTime / 1000,
          segment: this.buffers.segment[index],
          requestAnimationFrameIntervalMs: this.buffers.rafInterval[index] || null,
          renderIntervalMs: this.buffers.renderInterval[index] || null,
          rendered: Boolean(this.buffers.rendered[index]),
          frameCpuMs: this.buffers.cpu[index],
          profilerCostEstimateMs: this.buffers.profilerCost[index],
          imageDrawCalls: this.buffers.drawCalls[index],
          systemsMs: systemTimes,
          systemsPercentOfFrameCpu: systemShares,
          objectCounts,
          enemySimulation: this.enemySample(index)
        });
      }

      const sampleCount = samples.length;
      const cpuTotal = cpuSum || 1;
      const systems = {};
      for (let i = 0; i < SYSTEMS.length; i++) {
        systems[SYSTEMS[i][0]] = {
          averageMsPerCallback: sampleCount ? totals[i] / sampleCount : 0,
          cpuSharePercent: totals[i] / cpuTotal * 100
        };
      }
      const summary = {
        renderedFpsLastSecond: timing.fps,
        meanRenderIntervalMs: timing.mean,
        p95RenderIntervalMs: timing.p95,
        maxRenderIntervalMs: timing.max,
        meanFrameCpuMs: sampleCount ? cpuSum / sampleCount : null,
        meanProfilerCostEstimateMs: sampleCount ? profilerSum / sampleCount : null,
        sampledCallbacks: sampleCount,
        measuredWindowSeconds: sampleCount ? samples.at(-1).activeTimeSeconds - samples[0].activeTimeSeconds : 0,
        systems,
        enemySimulation: samples.at(-1)?.enemySimulation ?? null
      };
      return {
        formatVersion: 1,
        metadata: {
          ...this.metadata,
          measurementStartedAt: new Date(this.startedAtWallTime).toISOString(),
          measurementStoppedAt: this.stoppedAtWallTime ? new Date(this.stoppedAtWallTime).toISOString() : null,
          exportedAt: new Date().toISOString(),
          capturedWindowSeconds: Math.min(WINDOW_MS, activeTime) / 1000,
          timelineElapsedSeconds: (end - this.startedAt) / 1000
        },
        summary,
        samples
      };
    }

    setMessage(message) {
      this.message = message;
      this.elements.profilerMessage.textContent = I18n.text(message);
    }

    export(format) {
      try {
        const snapshot = this.captureSnapshot();
        const isJson = format === "json";
        const content = isJson ? JSON.stringify(snapshot, null, 2) : this.toCsv(snapshot);
        const blob = new Blob([content], { type: isJson ? "application/json;charset=utf-8" : "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const date = new Date().toISOString().replace(/[:.]/g, "-");
        link.href = url;
        link.download = `Surmowval-performance-${date}.${format}`;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.setMessage(`${format.toUpperCase()} 파일을 로컬로 저장했습니다.`);
      } catch (error) {
        this.setMessage(`내보내기 실패: ${error.message}`);
        console.error("Performance profiler export failed.", error);
      }
    }

    toCsv(snapshot) {
      const systemFields = SYSTEMS.flatMap(([key]) => [`${key}_ms`, `${key}_percent`]);
      const headers = [
        "record_type", "key", "value", "time_seconds", "request_animation_frame_interval_ms",
        "render_interval_ms", "rendered", "frame_cpu_ms", "profiler_cost_estimate_ms",
        "image_draw_calls", ...OBJECTS.map(([key]) => `objects_${key}`), ...systemFields,
        ...ENEMY_FIELDS.map(key => `enemy_${key}`), "active_time_seconds", "segment"
      ];
      const lines = [headers.map(csvCell).join(",")];
      const addRecord = (record) => lines.push(headers.map((key) => csvCell(record[key] ?? "")).join(","));
      const flatten = (prefix, value) => {
        if (value && typeof value === "object" && !Array.isArray(value)) {
          for (const [key, item] of Object.entries(value)) flatten(prefix ? `${prefix}.${key}` : key, item);
        } else {
          addRecord({ record_type: "metadata", key: prefix, value: Array.isArray(value) ? JSON.stringify(value) : value });
        }
      };
      flatten("", snapshot.metadata);
      for (const [key, value] of Object.entries(snapshot.summary)) {
        if (key !== "systems") addRecord({ record_type: "summary", key, value: key === "enemySimulation" ? JSON.stringify(value) : value });
      }
      for (const [key, value] of Object.entries(snapshot.summary.systems)) {
        addRecord({ record_type: "system_summary", key, value: JSON.stringify(value) });
      }
      for (const sample of snapshot.samples) {
        const record = {
          record_type: "sample",
          time_seconds: sample.timeSeconds,
          active_time_seconds: sample.activeTimeSeconds,
          segment: sample.segment,
          request_animation_frame_interval_ms: sample.requestAnimationFrameIntervalMs,
          render_interval_ms: sample.renderIntervalMs ?? "",
          rendered: sample.rendered,
          frame_cpu_ms: sample.frameCpuMs,
          profiler_cost_estimate_ms: sample.profilerCostEstimateMs,
          image_draw_calls: sample.imageDrawCalls
        };
        for (const [key, value] of Object.entries(sample.objectCounts)) record[`objects_${key}`] = value;
        for (const [key, value] of Object.entries(sample.enemySimulation)) record[`enemy_${key}`] = value;
        for (const [key, value] of Object.entries(sample.systemsMs)) {
          record[`${key}_ms`] = value;
          record[`${key}_percent`] = sample.systemsPercentOfFrameCpu[key];
        }
        addRecord(record);
      }
      return lines.join("\r\n");
    }
  }

  function csvCell(value) {
    const text = String(value);
    return `"${text.replace(/"/g, '""')}"`;
  }

  global.SurmowvalPerformanceProfiler = {
    create: (simulationHz = 60) => new PerformanceProfiler(simulationHz),
    systems: SYSTEMS.map(([key, label]) => ({ key, label }))
  };
})(window);
