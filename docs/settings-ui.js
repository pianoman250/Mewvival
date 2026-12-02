(() => {
  "use strict";

  const panel = document.createElement("dialog");
  panel.id = "settingsPanel";
  panel.hidden = true;
  panel.setAttribute("aria-labelledby", "settingsTitle");
  panel.innerHTML = `
    <div id="settingsWindow">
      <header class="settingsHeader">
        <h2 id="settingsTitle">환경설정</h2>
        <input id="settingsSearch" type="search" placeholder="설정 검색" aria-label="설정 이름과 설명 검색">
        <button id="settingsClose" type="button" autofocus>닫기</button>
      </header>
      <div class="settingsBody">
        <nav id="settingsCategories" aria-label="설정 카테고리"></nav>
        <div class="settingsMain">
          <label class="settingsCategoryPicker">
            <span>카테고리</span>
            <select id="settingsCategorySelect"></select>
          </label>
          <div id="settingsRows" tabindex="-1"></div>
        </div>
      </div>
      <footer class="settingsFooter">
        <p id="settingsNotice" role="status"></p>
        <div id="settingsFooter"></div>
      </footer>
    </div>`;
  document.body.append(panel);
  I18n.bindMarkup(panel);

  const q = id => document.getElementById(id);
  const rows = q("settingsRows");
  const nav = q("settingsCategories");
  const picker = q("settingsCategorySelect");
  const search = q("settingsSearch");
  const headings = ["◉", "◈", "♪", "▤", "⌘", "◷"];
  const controls = { auto: "자동 감지", pc: "PC", mobile: "모바일", all: "모두 표시" };
  const deviceDetails = { pc: "PC", mobile: "모바일", all: "PC 및 모바일" };
  const mobileKeys = new Set(["stickSize", "stickOpacity", "stickMode", "buttonSize", "layout", "vibration"]);
  const primary = [];
  const advanced = [];
  for (const [label, ordinary, developer] of SettingGroups) {
    if (ordinary.length) primary.push({ id: "main-" + primary.length, get label() { return label === "일반" ? t("settings.general") : label; }, entries: ordinary });
    if (developer.length) advanced.push({ id: "advanced-" + advanced.length, label, entries: developer, advanced: true });
  }
  const advancedHome = { id: "advanced", label: "개발자 모드", entries: [], advanced: true };
  const keyNames = { up: "위로 이동", down: "아래로 이동", left: "왼쪽으로 이동", right: "오른쪽으로 이동", reload: "재장전", stats: "스탯 확인", fps: "FPS 표시", mute: "전체 음소거", pause: "일시정지" };
  const mobileNames = ["재장전", "스탯", "일시정지", "음소거"];
  const detail = {enemyLimit:'동시 존재 상한은 최대 500까지 설정할 수 있습니다. 낮추면 기존 몹은 그대로 두고 새 생성을 멈춥니다.',hashMode:'AABB는 충돌 영역이 닿는 모든 셀에, Center는 중심 셀에 등록합니다.',enemyFarInterval:'화면과 플레이어에서 멀리 떨어진 몹의 이동을 묶어 처리하는 주기입니다.',scale:'객체의 그림 크기만 변경합니다. 충돌 판정은 유지됩니다.',cap:'초당 렌더링 횟수를 제한합니다. 게임 진행 속도는 유지됩니다.',motion:'이동 및 대기 애니메이션을 켜거나 끕니다.',particles:'적 처치 등의 입자 효과를 표시합니다.',grid:'배경 격자를 표시합니다.',fullscreen:'브라우저 전체 화면을 전환합니다.',master:'모든 사운드의 전체 출력 크기입니다.',combat:'무기 발사음의 출력 크기입니다.',effects:'피격 및 경험치 등 효과음의 출력 크기입니다.',ui:'레벨업 등 UI 효과음의 출력 크기입니다.',music:'배경 음악 출력 크기입니다.',uiScale:'HUD의 표시 크기를 변경합니다.',opacity:'HUD의 불투명도를 변경합니다.',hp:'플레이어 체력 바를 표시합니다.',ammo:'탄창 바를 표시합니다.',damage:'적에게 가한 피해량을 표시합니다.',xp:'획득 경험치를 표시합니다.',unit:'주무기 상세 정보에 나오는 사거리 참고 단위를 변경합니다.',language:'게임 표시 언어를 변경합니다.',autoReload:'탄창이 비면 자동으로 재장전합니다.',bindings:'PC 단축키를 변경합니다.',stickSize:'모바일 조이스틱 크기를 변경합니다.',stickOpacity:'조이스틱 불투명도를 변경합니다.',stickMode:'고정 위치 또는 터치 위치에 조이스틱을 배치합니다.',buttonSize:'모바일 버튼 크기를 변경합니다.',layout:'모바일 버튼을 드래그하여 배치합니다.',vibration:'지원 기기에서 피격 시 진동합니다.',countdown:'게임 시작 전 대기 시간입니다.',backgroundPause:'페이지가 숨겨지면 게임을 정지합니다.',backgroundMute:'페이지가 숨겨지면 소리를 끕니다.',reset:'모든 설정을 기본값으로 복원합니다.',baseResolution:'렌더링 기준 해상도를 선택합니다. 화면 비율은 유지됩니다.',customW:'사용자 지정 기준 가로 픽셀 수입니다.',customH:'사용자 지정 기준 가로 픽셀 수입니다.',resolution:'기준 해상도에 적용할 배율입니다.',density:'생성하는 파티클 수의 배율입니다.',smoothing:'이미지 확대 시 보간을 적용합니다.',voices:'동시 재생할 효과음의 최대 개수입니다.',fps:'실제 렌더링 FPS를 표시합니다. F2로 전환할 수 있습니다.',frameTime:'렌더링 프레임 간 평균 시간입니다.',hitboxes:'노란 사각형은 몹끼리의 충돌 영역, 파란 점선 원은 투사체 피격 범위, 녹색 원은 플레이어 몸체입니다.',objects:'현재 게임 객체 수를 표시합니다.',camera:'카메라의 월드 좌표를 표시합니다.',audioDebug:'오디오 활성 음성과 상태를 표시합니다.',profiler:'실행 세션 동안만 성능을 측정합니다. 기본적으로 꺼져 있으며 측정 자료는 JSON/CSV로 로컬 저장할 수 있습니다.',autosave:'설정 변경을 브라우저에 자동 저장합니다.'};
  Object.assign(detail, {
    fieldVisuals:"자기장 그림 표시를 켜거나 끕니다.",
    fieldOpacity:"자기장 그림의 불투명도를 조절합니다.",
    statusHud:"획득한 조건부 효과와 쿨타임을 표시합니다.",
    statusHudOpacity:"상태 효과 HUD의 불투명도를 조절합니다.",
    hudPreset:"현재 화면 유형의 HUD 위치를 선택합니다.",
    hudMode:"현재 화면 유형의 상태 효과 배치를 선택합니다.",
    hudEdit:"HUD를 끌어 위치와 크기를 편집합니다.",
    hudReset:"현재 화면 유형의 HUD 배치를 복원합니다.",
    unit: "카메라 디버그 좌표에 표시할 단위를 선택합니다.",
    rangeOpacity: "사거리와 경험치 흡수 범위 점선의 불투명도를 조절합니다.",
    attackRange: "현재 주무기의 사거리를 플레이어 주변에 점선으로 표시합니다.",
    xpAttractionRange: "일반 경험치 흡수 범위를 민트색 점선으로 표시합니다. 경험치 자석의 전체 맵 효과는 원 크기에 반영되지 않습니다.",
    developerMinimap: "전체 맵의 플레이어, 몬스터, 카메라 영역을 초당 10회 갱신해 표시합니다.",
    records: "이 브라우저에 저장된 모든 버전의 플레이 기록을 삭제합니다.",
    controlEnvironment: "현재 입력 장치에 맞는 조작 설정을 표시합니다. 이 옵션은 게임 조작 자체에 영향을 주지 않습니다.",
    preventCtrlShortcuts: "게임 진행 중 브라우저에서 취소할 수 있는 Ctrl 단축키를 차단합니다.",
    expression: "피격 및 레벨업 시 플레이어 표정을 변경합니다.",
    allStats: "미획득 일반 업그레이드와 보조 장비를 능력치 패널에 Lv.0으로 표시합니다.",
    hashCellSize: "충돌 후보를 찾는 공간 해싱 격자의 한 칸 크기입니다.",
    enemyCollision: "몹끼리의 몸체 충돌과 위치 보정을 켜거나 끕니다.",
    playerEnemyCollision: "플레이어와 몹이 서로 파고들지 않도록 위치를 보정합니다. 접촉 피해는 유지됩니다.",
    collisionPushSpeed: "몹 충돌 위치 보정에 허용할 초당 최대 이동 거리입니다.",
    collisionIterations: "한 시뮬레이션 틱의 최대 충돌 보정 반복 횟수입니다.",
    hashGrid: "현재 공간 해싱 셀 크기로 월드 격자를 표시합니다.",
    enemyDistanceOptimization: "먼 몹의 이동을 묶어서 처리합니다.",
    enemyActiveRange: "플레이어 주변에서 몹을 매 틱 갱신할 거리입니다.",
    enemyViewMargin: "화면 밖에서도 몹을 매 틱 갱신할 여유 범위입니다.",
    overloadEnabled: "동시에 살아 있는 몹 수에 따른 과밀 경고와 이벤트를 켜거나 끕니다.",
    overloadCautionPercent: "동시 존재 상한 대비 이 비율에 도달하면 노란 경고를 표시합니다.",
    overloadDangerPercent: "동시 존재 상한 대비 이 비율에 도달하면 붉은 경고와 게이지를 표시합니다.",
    overloadTriggerPercent: "동시 존재 상한 대비 이 비율에 도달하면 과밀 이벤트가 시작됩니다.",
    overloadReleasePercent: "몹 수가 이 비율 이하로 줄면 과밀이 해제됩니다. 실제 해제 기준은 발동 기준보다 낮게 유지됩니다.",
    overloadSpeedMultiplier: "과밀 중 몹 이동속도에 적용할 배율입니다.",
    overloadDamageMultiplier: "과밀 중 몹 접촉 피해에 적용할 배율입니다.",
    customH: "사용자 지정 기준 세로 픽셀 수입니다."
  });
  const enemyFieldDetails = {
    hp: "몹의 최대 체력입니다. 진행 중에 바꾸면 현재 체력 비율을 유지합니다.",
    speed: "과밀 배율이 적용되기 전 몹의 이동속도입니다.",
    damage: "과밀 배율이 적용되기 전 몹의 접촉 피해입니다.",
    spawnStart: "이 시간이 지나면 이 종류가 생성되기 시작합니다.",
    spawnInitial: "등장 시작 시점의 초당 생성량입니다.",
    spawnStep: "증가 주기마다 이 종류의 초당 생성량에 더하는 값입니다.",
    spawnPeriod: "초당 생성량이 한 단계 오르기까지 걸리는 시간입니다.",
    spawnRateLimit: "이 종류의 초당 목표 생성량 상한입니다."
  };
  for (const id of EnemyTypes.ids) {
    for (const [field, description] of Object.entries(enemyFieldDetails)) detail[EnemyTypes.settingKey(id,field)] = description;
  }

  const inputMedia = Object.fromEntries([
    "(pointer: coarse)", "(any-pointer: coarse)", "(pointer: fine)", "(any-pointer: fine)",
    "(hover: hover)", "(any-hover: hover)"
  ].map(query => [query, matchMedia(query)]));
  let keyboardSeen = false;
  let category = primary[0];
  let editor = null;
  let capture = null;
  let confirmation = null;

  function detectedEnvironment() {
    const matches = query => inputMedia[query].matches;
    const touch = navigator.maxTouchPoints > 0 || matches("(pointer: coarse)") || matches("(any-pointer: coarse)");
    const desktop = keyboardSeen || matches("(pointer: fine)") || matches("(any-pointer: fine)") ||
      matches("(hover: hover)") || matches("(any-hover: hover)");
    return touch ? (desktop ? "all" : "mobile") : "pc";
  }

  function activeEnvironment() {
    return Settings.controlEnvironment === "auto" ? detectedEnvironment() : Settings.controlEnvironment;
  }

  function visibleEntries(group) {
    if (group.advanced && !Settings.developerUnlocked) return [];
    const environment = activeEnvironment();
    return group.entries.filter(([key]) => {
      if ((key === "customW" || key === "customH") && Settings.baseResolution !== "custom") return false;
      if (key === "bindings") return environment !== "mobile";
      if (mobileKeys.has(key)) return environment !== "pc";
      return true;
    });
  }

  function button(label, onClick, parent, disabled = false) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = I18n.text(label);
    element.disabled = disabled;
    element.onclick = onClick;
    parent.append(element);
    return element;
  }

  function textElement(tag, text, parent) {
    const el = document.createElement(tag);
    el.textContent = I18n.text(text);
    parent.append(el);
    return el;
  }

  function notice(message = "") {
    q("settingsNotice").textContent = I18n.text(message);
  }

  function trimSearch(text) {
    return text.trim().normalize("NFKC").toLocaleLowerCase();
  }

  function setCategory(group, focusKey) {
    category = group;
    editor = capture = null;
    search.value = "";
    notice();
    refresh(false);
    if (focusKey) {
      const target = q("setting-" + focusKey);
      if (!target) return;
      target.scrollIntoView({ block: "center" });
      target.focus({ preventScroll: true });
      target.classList.add("settingHighlight");
      setTimeout(() => target.classList.remove("settingHighlight"), 1800);
    }
  }

  function addCategory(group, icon, nested) {
    const selected = category === group;
    const element = button("", () => {
      setCategory(group);
      nav.querySelector(`[data-category="${group.id}"]`)?.focus();
    }, nav);
    element.dataset.category = group.id;
    if (nested) element.classList.add("settingsSubcategory");
    const symbol = textElement("span", icon, element);
    symbol.className = "settingsNavIcon";
    symbol.setAttribute("aria-hidden", "true");
    textElement("span", group.label, element);
    if (selected) element.setAttribute("aria-current", "page");
  }

  function renderNavigation() {
    nav.replaceChildren();
    picker.replaceChildren();
    for (const [index, group] of primary.entries()) {
      addCategory(group, headings[index], false);
      picker.add(new Option(I18n.text(group.label), group.id));
    }
    addCategory(advancedHome, Settings.developerUnlocked ? "⚙" : "▣", false);
    picker.add(new Option(I18n.text(advancedHome.label), advancedHome.id));
    if (Settings.developerUnlocked) {
      const options = document.createElement("optgroup");
      options.label = I18n.text(advancedHome.label);
      for (const group of advanced) {
        addCategory(group, "·", true);
        options.append(new Option(I18n.text(group.label), group.id));
      }
      picker.append(options);
    }
    picker.value = category.id;
  }

  picker.onchange = () => {
    const group = [...primary, advancedHome, ...advanced].find(group => group.id === picker.value);
    if (group) {
      setCategory(group);
      picker.focus();
    }
  };

  function renderSearch(query) {
    const terms = query.split(/\s+/);
    const groups = Settings.developerUnlocked ? [...primary, ...advanced] : primary;
    let found = false;
    textElement("h3", "검색 결과", rows);
    for (const group of groups) {
      for (const [key, label] of visibleEntries(group)) {
        if (!terms.every(term => trimSearch(I18n.text(label) + " " + I18n.text(detail[key] || "") + " " + label + " " + (detail[key] || "")).includes(term))) continue;
        found = true;
        const link = button("", () => setCategory(group, key), rows);
        link.className = "settingsSearchResult";
        textElement("strong", label, link);
        textElement("span", group.advanced ? "개발자 모드 / " + group.label : group.label, link);
      }
    }
    if (!found) textElement("p", "일치하는 설정이 없어요.", rows);
  }

  function confirmationBox(message, accept, title, acceptLabel = "확인") {
    if (confirmation) return;
    const dialog = document.createElement("dialog");
    confirmation = dialog;
    dialog.className = "gameConfirm";
    dialog.setAttribute("aria-labelledby", "gameConfirmTitle");
    dialog.setAttribute("aria-describedby", "gameConfirmMessage");
    textElement("h2", title, dialog).id = "gameConfirmTitle";
    textElement("p", message, dialog).id = "gameConfirmMessage";
    const actions = document.createElement("div");
    actions.className = "confirmActions";
    dialog.append(actions);
    const cancel = button("취소", dismissConfirmation, actions);
    button(acceptLabel, () => { dismissConfirmation(); accept(); }, actions);
    document.body.append(dialog);
    dialog.addEventListener("cancel", event => {
      event.preventDefault();
      dismissConfirmation();
    });
    dialog.showModal();
    cancel.focus();
  }

  function dismissConfirmation() {
    if (!confirmation) return;
    const dialog = confirmation;
    confirmation = null;
    dialog.close();
    dialog.remove();
  }

  window.gameConfirm = (message, accept, title = "확인", acceptLabel) => confirmationBox(message, accept, title, acceptLabel);

  function actionKey(key) {
    return key === "bindings" ? "keys" : key === "layout" ? "layout" : key;
  }

  function isChanged(key, defaultValue) {
    if (key === "bindings") return Object.keys(DefaultKeys).some(key => Settings.keys[key] !== DefaultKeys[key]);
    if (key === "layout") return Object.keys(Settings.layout).length > 0;
    return defaultValue !== "action" && (settingValue(key) !== defaultValue || Boolean(Settings.mutes[key]));
  }

  function choiceLabel(key, value) {
    if(key==="hudPreset")return HudLayout.presets[value];
    if(key==="hudMode")return HudLayout.modes[value];
    if (key === "language") return value === "ko" ? "한국어" : "English";
    if (key === "controlEnvironment") return controls[value];
    if (key === "baseResolution") {
      return { auto: "자동", hd: "HD 1280 × 720", fhd: "FHD 1920 × 1080", qhd: "QHD 2560 × 1440", "4k": "4K 3840 × 2160", custom: "사용자 지정" }[value];
    }
    if (key === "cap") return value === "0" ? "제한 없음" : value + " FPS";
    if (key === "countdown") return value === "0" ? "없음" : value + "초";
    return value;
  }

  function createRow(entry) {
    const [key, label, initial, min, max, step] = entry;
    const pending = entry.includes("pending");
    const row = document.createElement("div");
    row.id = "setting-" + key;
    row.className = "settingRow";
    row.tabIndex = -1;
    rows.append(row);

    const info = document.createElement("div");
    const title = textElement("strong", label, info);
    title.id = row.id + "-title";
    const description = textElement("p", detail[key] || label, info);
    description.id = row.id + "-description";
    if (pending) textElement("small", "추후 지원", info);
    const control = document.createElement("div");
    control.className = "settingControl";
    row.append(info, control);

    let reset;
    function updateModified() {
      const changed = isChanged(key, initial);
      row.toggleAttribute("data-modified", changed);
      if (reset) reset.disabled = pending || !changed;
    }

    function labelled(element) {
      element.setAttribute("aria-labelledby", title.id);
      element.setAttribute("aria-describedby", description.id);
      return element;
    }

    if (initial === "action") {
      const labels = { fullscreen: "전환", reset: "전체 초기화", records: "기록 삭제", profiler: window.performanceProfilerEnabled?.() ? "측정 중지" : "측정 시작" };
      button(labels[key] || "편집", () => action(key), control, pending);
    } else if (typeof initial === "boolean") {
      const toggle = button("", () => { changeSetting(key, !Settings[key]); updateToggle(); }, control, pending);
      function updateToggle() {
        toggle.textContent = Settings[key] ? "ON" : "OFF";
        toggle.setAttribute("aria-label", t(Settings[key] ? "{0} 켜짐" : "{0} 꺼짐", I18n.text(label)));
        toggle.setAttribute("aria-pressed", Settings[key]);
        updateModified();
      }
      updateToggle();
    } else if (typeof initial === "number") {
      if (key in Settings.mutes) {
        const mute = button("", () => {
          Settings.mutes[key] = !Settings.mutes[key];
          saveSettings();
          window.applyGameSettings?.();
          updateMute();
          updateModified();
        }, control, pending);
        function updateMute() {
          mute.textContent = t(Settings.mutes[key] ? "음소거 해제" : "음소거");
          mute.setAttribute("aria-pressed", Settings.mutes[key]);
        }
        updateMute();
      }
      const input = labelled(document.createElement("input"));
      input.type = key.startsWith("custom") || enemyNumericSettings.has(key) ? "number" : "range";
      input.min = min;
      input.max = max;
      input.step = step;
      input.value = Settings[key];
      input.disabled = pending || (key === "density" && !Settings.particles);
      control.append(input);
      const suffix = key.startsWith("custom") ? "px" : settingNumberSuffix[key] || "%";
      const value = textElement("span", Settings[key] + suffix, control);
      value.className = "settingsValue";
      const update = () => {
        if (input.value !== "") changeSetting(key, Math.max(min, Math.min(max, Number(input.value))));
        if (input.type === "number") input.value = Settings[key];
        value.textContent = I18n.text(Settings[key] + suffix);
        updateModified();
      };
      if (input.type === "number") input.onchange = update;
      else input.oninput = update;
      if (key === "resolution") textElement("small", "", control).id = "actualResolution";
    } else {
      const select = labelled(document.createElement("select"));
      for (const choice of min) select.add(new Option(I18n.text(choiceLabel(key, choice)), choice));
      select.value = settingValue(key);
      select.disabled = pending;
      select.onchange = () => {
        changeSetting(key, select.value);
        if (key === "language") {
          q("setting-" + key)?.querySelector("select")?.focus({ preventScroll: true });
        } else if (key === "baseResolution" || key === "controlEnvironment") {
          refresh();
          q("setting-" + key)?.querySelector("select")?.focus({ preventScroll: true });
        } else updateModified();
      };
      control.append(select);
      if (key === "controlEnvironment" && Settings.controlEnvironment === "auto") {
        textElement("small", "자동 감지 · " + deviceDetails[detectedEnvironment()], control);
      }
    }

    if (initial !== "action" || key === "bindings" || key === "layout") {
      reset = button("기본값", () => {
        resetSetting(actionKey(key));
        refresh();
        q("setting-" + key)?.focus({ preventScroll: true });
      }, control, pending);
      reset.className = "settingsReset";
      reset.setAttribute("aria-label", t("{0} 기본값 복원", I18n.text(label)));
    }
    updateModified();
  }

  function resetAll() {
    confirmationBox("모든 환경설정을 기본값으로 되돌릴까요?", () => {
      Object.assign(Settings, cloneSettings(Defaults));
      saveSettings(true);
      window.applyGameSettings?.();
      setCategory(primary[0]);
    }, "전체 설정 초기화");
  }

  function renderAdvanced() {
    if (Settings.developerUnlocked) {
      textElement("h3", "개발자 모드", rows);
      const links = document.createElement("div");
      links.className = "settingsAdvancedLinks";
      rows.append(links);
      for (const group of advanced) button(group.label, () => setCategory(group), links);
      button("개발자 모드 잠그기", () => {
        Settings.developerUnlocked = false;
        saveSettings(true);
        window.applyGameSettings?.();
        setCategory(advancedHome);
      }, rows);
      return;
    }
    textElement("h3", "개발자 모드 잠금 해제", rows);
    const form = document.createElement("form");
    form.className = "settingsUnlock";
    const password = document.createElement("input");
    password.type = "password";
    password.inputMode = "numeric";
    password.maxLength = 11;
    password.placeholder = "비밀번호";
    password.setAttribute("aria-label", t("개발자 모드 비밀번호"));
    password.oninput = () => { password.value = password.value.replace(/[^0-9]/g, ""); };
    form.append(password);
    button("잠금 해제", null, form).type = "submit";
    form.onsubmit = event => {
      event.preventDefault();
      if (password.value !== "31415926535") {
        notice("비밀번호가 일치하지 않아요.");
        return;
      }
      Settings.developerUnlocked = true;
      saveSettings(true);
      window.applyGameSettings?.();
      setCategory(advanced[0]);
    };
    rows.append(form);
  }

  function renderEditor() {
    button("조작 설정으로", () => {
      const previous = editor;
      editor = capture = null;
      notice();
      refresh(false);
      q("setting-" + previous)?.focus({ preventScroll: true });
    }, rows);
    textElement("h3", editor === "bindings" ? "단축키 편집" : "모바일 버튼 위치", rows);
    if (editor === "bindings") {
      for (const key of Object.keys(DefaultKeys)) {
        const row = document.createElement("div");
        row.className = "settingRow";
        textElement("strong", keyNames[key], row);
        const actions = document.createElement("div");
        actions.className = "settingControl";
        const target = button(keyLabel(Settings.keys[key]), () => {
          capture = key;
          target.textContent = t("키 입력 대기");
          notice("새 단축키를 누르세요.");
        }, actions);
        target.setAttribute("aria-label", t("{0} 단축키 변경", t(keyNames[key])));
        button("기본값", () => {
          if (Object.entries(Settings.keys).some(([name, value]) => name !== key && value === DefaultKeys[key])) {
            notice("다른 단축키가 이 키를 사용 중이에요.");
            return;
          }
          Settings.keys[key] = DefaultKeys[key];
          saveSettings();
          renderContent();
        }, actions);
        row.append(actions);
        rows.append(row);
      }
      return;
    }
    const preview = document.createElement("div");
    preview.id = "layoutPreview";
    preview.setAttribute("aria-label", t("버튼 배치 미리보기"));
    rows.append(preview);
    for (const [index, id] of TOUCH_LAYOUT_IDS.entries()) {
      const label = mobileNames[index];
      const marker = button(label, null, preview);
      const position = Settings.layout[id] || { x: .72 + index % 2 * .17, y: .55 + Math.floor(index / 2) * .3 };
      marker.style.left = position.x * 100 + "%";
      marker.style.top = position.y * 100 + "%";
      marker.onpointerdown = event => marker.setPointerCapture(event.pointerId);
      marker.onpointermove = event => {
        if (!marker.hasPointerCapture(event.pointerId)) return;
        const bounds = preview.getBoundingClientRect();
        const x = Math.max(.1, Math.min(.9, (event.clientX - bounds.left) / bounds.width));
        const y = Math.max(.15, Math.min(.85, (event.clientY - bounds.top) / bounds.height));
        Settings.layout[id] = { x, y };
        marker.style.left = x * 100 + "%";
        marker.style.top = y * 100 + "%";
        saveSettings();
        window.applyGameSettings?.();
      };
      marker.onkeydown = event => {
        const delta = { ArrowLeft: [-.03, 0], ArrowRight: [.03, 0], ArrowUp: [0, -.03], ArrowDown: [0, .03] }[event.key];
        if (!delta) return;
        event.preventDefault();
        const x = Math.max(.1, Math.min(.9, parseFloat(marker.style.left) / 100 + delta[0]));
        const y = Math.max(.15, Math.min(.85, parseFloat(marker.style.top) / 100 + delta[1]));
        Settings.layout[id] = { x, y };
        marker.style.left = x * 100 + "%";
        marker.style.top = y * 100 + "%";
        saveSettings();
        window.applyGameSettings?.();
      };
      button(label + " 기본값", () => {
        delete Settings.layout[id];
        saveSettings();
        window.applyGameSettings?.();
        renderContent();
      }, rows);
    }
  }

  function action(key) {
    if (key === "reset") return resetAll();
    if(key==="hudEdit")return StatusHud.open();
    if(key==="hudReset"){
      if(!StatusHud.reset())notice("HUD 설정을 저장하지 못했어요.");
      return refresh();
    }
    if (key === "records") return PlayRecordsUI.confirmClear(notice);
    if (key === "profiler") {
      window.togglePerformanceProfiler?.();
      return refresh();
    }
    if (key === "fullscreen") {
      const full = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
      if (!full) notice("전체 화면을 지원하지 않는 브라우저예요.");
      else full.catch(() => notice("전체 화면으로 전환하지 못했어요."));
      return;
    }
    editor = key;
    capture = null;
    notice();
    renderContent(false);
  }

  function renderContent(keepScroll = true) {
    const scroll = keepScroll ? rows.scrollTop : 0;
    rows.replaceChildren();
    const query = trimSearch(search.value);
    const entries = visibleEntries(category);
    if (query) renderSearch(query);
    else if (category === advancedHome) renderAdvanced();
    else if (editor && entries.some(([key]) => key === editor)) renderEditor();
    else {
      editor = capture = null;
      textElement("h3", category.label, rows);
      for (const entry of entries) createRow(entry);
      window.updateResolutionLabel?.();
    }
    rows.scrollTop = scroll;
    resetCategory.disabled = Boolean(query) || category === advancedHome || entries.length === 0;
    saveButton.disabled = Settings.autosave;
  }

  function refresh(keepScroll = true) {
    renderNavigation();
    renderContent(keepScroll);
  }
  window.refreshGameSettings=()=>{if(panel.open)refresh();};
  HudLayout.watch(()=>{if(panel.open&&!StatusHud.isOpen())refresh();});

  const footer = q("settingsFooter");
  const resetCategory = button("현재 카테고리 초기화", () => {
    const keys = visibleEntries(category).map(([key]) => actionKey(key));
    confirmationBox(`${category.label}에 표시된 설정을 기본값으로 되돌릴까요?`, () => {
      resetSettings(keys);
      editor = capture = null;
      refresh();
    }, "카테고리 초기화");
  }, footer);
  const resetAllButton = button("전체 설정 초기화", resetAll, footer);
  const saveButton = button("수동 저장", () => {
    notice(saveSettings(true) ? "설정을 저장했어요." : "브라우저 저장소에 저장하지 못했어요.");
  }, footer);

  I18n.onChange(() => {
    resetCategory.textContent = t("현재 카테고리 초기화");
    resetAllButton.textContent = t("전체 설정 초기화");
    saveButton.textContent = t("수동 저장");
    if (panel.open) { refresh(); window.updateResolutionLabel?.(); }
  });
  search.oninput = () => {
    editor = capture = null;
    notice();
    renderContent(false);
  };

  function close() {
    if (!panel.open) return;
    panel.close();
    panel.hidden = true;
    editor = capture = null;
    window.onSettingsClose?.();
  }

  q("settingsClose").onclick = close;
  panel.addEventListener("cancel", event => { event.preventDefault(); close(); });

  window.openSettings = () => {
    if (panel.open) return;
    panel.hidden = false;
    search.value = "";
    notice();
    window.onSettingsOpen?.();
    refresh(false);
    panel.showModal();
  };

  for (const query of Object.values(inputMedia)) {
    query.addEventListener("change", () => {
      if (!panel.hidden && Settings.controlEnvironment === "auto") renderContent();
    });
  }

  window.addEventListener("keydown", event => {
    if (event.ctrlKey || event.key === "Control") return;
    if (confirmation) {
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        event.preventDefault();
        dismissConfirmation();
      }
      return;
    }

    const textInput = event.target.matches?.("input:not([type=range]),textarea,[contenteditable]");
    if (!keyboardSeen && event.isTrusted && event.code && event.code !== "Unidentified" && !textInput && !capture) {
      const environment = activeEnvironment();
      keyboardSeen = true;
      if (Settings.controlEnvironment === "auto" && environment !== activeEnvironment() && !panel.hidden) {
        requestAnimationFrame(() => { if (panel.open && !capture) renderContent(); });
      }
    }
    if (panel.hidden) return;
    if (capture) {
      event.stopImmediatePropagation();
      event.preventDefault();
      const key = event.key.toLowerCase();
      const reserved = ["f5", "f11", "f12", "control", "alt", "shift", "meta", "1", "2", "3"];
      if (reserved.includes(key) || Object.entries(Settings.keys).some(([name, value]) => name !== capture && value === key)) {
        notice("사용할 수 없거나 중복된 키예요.");
        return;
      }
      Settings.keys[capture] = key;
      capture = null;
      saveSettings();
      renderContent();
      notice("단축키를 변경했어요.");
    } else if (event.key === "Escape") {
      event.stopImmediatePropagation();
      event.preventDefault();
      close();
    }
  }, true);
})();
