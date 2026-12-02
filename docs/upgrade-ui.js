"use strict";

const UpgradeUI = (() => {
  const cards = document.getElementById("cards");
  const panel = document.getElementById("upgradeDetail");
  const title = document.getElementById("upgradeDetailTitle");
  const content = document.getElementById("upgradeDetailContent");
  const closeButton = document.getElementById("closeUpgradeDetail");
  const hover = matchMedia("(hover: hover) and (pointer: fine)");
  let anchor = null, pinned = false, closeTimer = 0;

  const stats = {
    damage: ["공격력", value => damageLabel(value)],
    rate: ["공격속도", value => t("{0}회/s",WorldUnits.number(value))],
    mag: ["장탄수", value => value + "발"],
    movement: ["이동속도", value => movementLabel(value*(1+GrowthEffects.speedBonus(s)))],
    range: ["사거리", WorldUnits.distance],
    pierce: ["관통", String],
    speed: ["투사체 속도", value => WorldUnits.speed(value)],
    reloadTime: ["재장전 시간", value => t("{0}초",WorldUnits.number(value)), true],
    aimDelayMs: ["최초 조준 지연", value => value + "ms", true],
    count: ["발사당 투사체", value => value + "발"],
    spread: ["투사체 확산각", value => value + "°"]
  };
  const partStats = {
    optic: ["range", "aimDelayMs"], magazine: ["mag", "movement", "reloadTime"],
    barrel: ["damage", "pierce", "speed"], stock: ["rate", "movement"], frame: ["rate", "movement"]
  };
  const generalStats = {
    magnet: ["경험치 흡수 범위", lv => MapItems.pullRange(lv), WorldUnits.distance],
    projectile_speed: ["투사체 속도", lv => weaponStats(s.weapon, s.weaponLevel, undefined, { ...s.stacks, projectile_speed: lv }).speed, value => WorldUnits.speed(value)],
    vitality: ["최대 체력", lv => playerMaxHp(lv), value => value + " HP"],
    speed: ["이동속도", lv => weaponStats(s.weapon, s.weaponLevel, undefined, { ...s.stacks, speed: lv }).movement, stats.movement[1]],
    wisdom: ["경험치 획득량", lv => 1 + lv * UP.wisdom.v, value => partPercent(value) + "%"],
    familiar: ["전투 드론", lv => lv, value => value + "대"],
    kill_heal: ["처치 회복", lv => lv * UP.kill_heal.v, value => t("{0} HP/처치",WorldUnits.number(value))],
    emp: ["전기 자기장 피해", lv => lv * UP.emp.v, value => value + "/틱"],
    slow_field: ["교란 자기장 감속", lv => Math.min(.50, lv * UP.slow_field.v), value => partPercent(value) + "%"]
  };
  const generalNotes = {
    magnet: "플레이어 근처에서 경험치 구슬을 끌어오기 시작하는 범위입니다.",
    projectile_speed: "장착 중인 배럴의 투사체 속도 효과까지 반영한 값입니다.",
    vitality: "최대 체력이 늘어난 만큼 현재 체력도 회복됩니다.",
    speed: "현재 무기와 적용 중인 파츠까지 반영한 이동속도입니다.",
    wisdom: "획득한 경험치 구슬의 보상에 이 비율을 적용합니다.",
    familiar: "전투 드론이 플레이어를 따라다니며 사거리 안의 적을 자동으로 공격합니다.",
    kill_heal: "적을 한 마리 처치할 때마다 체력을 회복합니다.",
    emp: "플레이어 주변의 적에게 0.25초마다 피해를 주는 자기장입니다.",
    slow_field: "플레이어 주변 적의 이동속도를 최대 50%까지 낮춥니다."
  };

  function row(label, before, after, format, lowerIsBetter = false, neutral = false, limit) {
    const a = format(before), b = format(after);
    const diff = after - before;
    const change = neutral || a === b || Math.abs(diff) < 1e-9 ? "" : (diff < 0) === lowerIsBetter ? "buff" : "debuff";
    const delta=Math.abs(diff)<1e-9||a===b||(neutral&&lowerIsBetter&&!before)?"":(diff>0?"+":"−")+format(Math.abs(diff));
    const maximum=limit===undefined?"":t(lowerIsBetter?"최소 {0}":"최대 {0}",format(limit));
    return { label, before: a, after: b, change, delta, maximum, direction: diff > 0 ? "↑" : "↓" };
  }

  function compare(current, next, limit, keys = Object.keys(stats)) {
    return keys.map(key => {
      const [label, format, lowerIsBetter] = stats[key];
      return row(label, current[key], next[key], format, lowerIsBetter, key === "spread",limit[key]);
    });
  }

  function highlights(rows) {
    return ["buff", "debuff"].flatMap(kind => {
      const changes = rows.filter(item => item.change === kind).slice(0, 2);
      return changes.map(item=>[t(item.label)+" "+item.after+" ("+item.maximum+")",kind]);
    });
  }

  function partChanges(from, to) {
    const disabled = [], enabled = [];
    for (const [slot, name] of Object.entries(PART_SLOT_NAMES)) {
      if (!s.parts[slot] || !partManuallyEnabled(slot)) continue;
      const before = partApplies(from, slot), after = partApplies(to, slot);
      if (before && !after) disabled.push(t(name));
      if (!before && after) enabled.push(t(name));
    }
    return [
      ...(disabled.length ? [[disabled.join(" · ") + " 비활성화", "inactive"]] : []),
      ...(enabled.length ? [[enabled.join(" · ") + " 효과 활성화", "buff"]] : [])
    ];
  }

  function preview(choice) {
    const upgrade = UP[choice];
    const current = weaponStats();
    if (upgrade) {
      const level = s.stacks[choice] || 0;
      if (GrowthData.effects[choice]) {
        const next = Math.min(level + 1,upgrade.max);
        const lower=choice==="repulsion_field",limit=GrowthData.value(choice,upgrade.max);
        const comparison = row(upgrade.name,GrowthData.value(choice,level),GrowthData.value(choice,next),
          amount=>GrowthData.formatAmount(choice,amount),lower,!level&&lower,limit);
        const details = [upgrade.desc,GrowthData.detail(choice,next)].filter(Boolean);
        if(choice==="healing_field")details.push(t("슬라임 개체당 {0} HP 회복 (최대 {1} HP)",GrowthData.value(choice,next),limit));
        const status = GrowthEffects.status(s,choice);
        const rows=[comparison];
        if(choice==="recon_drone"){
          const times=GrowthData.reconCooldown;
          rows.push(row("탐색 쿨타임",times[level-1]??0,times[next-1],amount=>amount?t("{0}초",amount):t("미획득"),true,!level,times.at(-1)));
        }
        return { name:upgrade.name, category:SUPPORT_UPGRADES.has(choice)?"보조 장비":"플레이어 업그레이드",
          rarity:upgrade.rarity, levels:`Lv.${level} → Lv.${next} · ${t("최대 Lv.{0}",upgrade.max)}`,
          summary:[[upgrade.desc,"buff"],...rows.map(item=>[t(item.label)+" "+item.after+" ("+item.maximum+")"]),
            ...(choice==="healing_field"?[[details.at(-1),"debuff"]]:[])],
          rows,sections:[["효과 설명",[...details.map(text=>[text]),...(status?[[status]]:[])]]] };
      }
      const [label, value, format] = generalStats[choice];
      const comparison = row(label, value(level), value(level + 1), format,false,false,value(upgrade.max));
      const fixed=choice==="emp"?[[t("자기장 반경 {0}",rangeLabel(GrowthData.tuning.electricRadius))]]:
        choice==="slow_field"?[[t("자기장 반경 {0}",rangeLabel(GrowthData.tuning.disruptionRadius))]]:choice==="familiar"?[[t("드론 사거리 {0} · 투사체 속도 {1}",rangeLabel(350),WorldUnits.speed(800))]]:[];
      return { name: upgrade.name, category: SUPPORT_UPGRADES.has(choice)?"보조 장비":"플레이어 업그레이드", rarity: upgrade.rarity,
        levels: `Lv.${level} → Lv.${level + 1} · ${t("최대 Lv.{0}",upgrade.max)}`, summary: [[upgrade.desc, "buff"],[comparison.after+" ("+comparison.maximum+")"]],
        rows: [comparison], sections: [["효과 설명", [[generalNotes[choice]],...fixed]]] };
    }
    if (choice.startsWith("part:")) {
      const id = choice.slice(5), part = PARTS[id], slot = part.slot;
      const equipped = s.parts[slot];
      const level = equipped?.id === id ? equipped.level + 1 : 1;
      const next = weaponStats(s.weapon, s.weaponLevel, { ...part, id, level });
      const max = weaponStats(s.weapon,s.weaponLevel,{...part,id,level:5});
      const effects = partEffectLines(slot, next, false, id);
      const active = partApplies(s.weapon, slot, id);
      const transition = equipped && equipped.id !== id
        ? `${PARTS[equipped.id].name} Lv.${equipped.level} → Lv.1`
        : `Lv.${equipped?.level ?? 0} → Lv.${level}`;
      const levels=transition+" · "+t("최대 Lv.{0}",5);
      const potential=active?next:weaponStats(s.weapon,s.weaponLevel,{...part,id,level},s.stacks,slot);
      const potentialMax=active?max:weaponStats(s.weapon,s.weaponLevel,{...part,id,level:5},s.stacks,slot);
      const potentialLines=partEffectLines(slot,potential,true), maxLines=partEffectLines(slot,potentialMax,true);
      const summary=potentialLines.map(([text,kind],index)=>{
        const current=I18n.text(text), maximum=I18n.text(maxLines[index][0]);
        return [current===maximum?current:current+" ("+t("최대 효과 {0}",maximum)+")",kind];
      });
      return { name: part.name, category: PART_SLOT_NAMES[slot] + " 파츠", rarity: part.rarity, levels,
        summary: active ? summary : [...effects,...summary],
        rows: compare(current, next, max,partStats[slot]),
        sections: [
          ...(equipped && partApplies(s.weapon, slot) ? [["현재 파츠 효과", partEffectLines(slot, current)]] : []),
          [active ? "강화·교체 후 파츠 효과" : "파츠 적용 상태", effects],
          ["최대 강화 효과",maxLines],
          ...(slot === "barrel" && active ? [["관통 구성", [[pierceBreakdown(current) + " → " + pierceBreakdown(next)]]]] : [])
        ] };
    }
    const switching = choice.startsWith("weapon:");
    const weapon = switching ? choice.slice(7) : s.weapon;
    const level = switching ? 1 : s.weaponLevel + 1;
    const next = weaponStats(weapon, level), rows = compare(current, next,weaponStats(weapon,5));
    const changes = partChanges(s.weapon, weapon);
    const equipment = Object.entries(PART_SLOT_NAMES).flatMap(([slot, label]) => {
      const active = partApplies(weapon, slot);
      const equipped = equippedPart(slot);
      if (!equipped) return active ? [] : [[label + " 효과 비활성화", "inactive"]];
      if (!active && partManuallyEnabled(slot) && partApplies(s.weapon, slot)) return [];
      return partEffectLines(slot, next).map(([text, kind]) => [t(label) + " · " + I18n.text(text), kind]);
    });
    return { name: WEAPONS[weapon].name, category: switching ? "주무기 교체" : "주무기 강화",
      levels: (switching ? `${WEAPONS[s.weapon].name} Lv.${s.weaponLevel} → ${WEAPONS[weapon].name} Lv.1` : `Lv.${s.weaponLevel} → Lv.${level}`)+" · "+t("최대 Lv.{0}",5),
      summary: [...highlights(rows), ...changes], rows, nextLabel: switching ? "교체 후" : "강화 후",
      sections: [
        ["무기 고유 효과", [
          [`강화 1레벨당 기본 공격력 +${partPercent(WEAPONS[weapon].upgrade[0])}% · 기본 공격속도 +${partPercent(WEAPONS[weapon].upgrade[1])}%`],
          ...(WEAPONS[weapon].pierceLevels ? [[`Lv.${WEAPONS[weapon].pierceLevels.join("·")}에서 관통 +1씩`]] : []),
          [`관통 구성 · 현재 ${pierceBreakdown(current)} / 변경 후 ${pierceBreakdown(next)}`]
        ]],
        ...(equipment.length || changes.length ? [["파츠 효과 및 호환성", [...changes, ...equipment]]] : [])
      ] };
  }

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = I18n.text(text);
    return element;
  }

  function effect([text, kind], tag = "li") {
    return node(tag, kind ? "effect-" + kind : "", text);
  }

  function renderDetails(model) {
    title.textContent = I18n.text(model.name);
    content.replaceChildren();
    content.append(node("p", "upgrade-detail-context", model.context ?? model.levels));
    if (model.values) {
      const list = node("dl", "stat-detail-values");
      for (const [label, value] of model.values) list.append(node("dt", "", label), node("dd", "", value));
      content.append(list);
    }
    if (model.rows?.length) {
      const table = node("table", "upgrade-compare");
      const header = table.createTHead().insertRow();
      for (const text of ["능력치", "현재", model.nextLabel ?? "변경 후","최대 강화"]) {
        const cell = node("th", "", text);
        cell.scope = "col";
        header.append(cell);
      }
      const body = table.createTBody();
      for (const item of model.rows) {
        const tr = body.insertRow(), label = node("th", "", item.label);
        label.scope = "row";
        const after=node("td", item.change ? "effect-" + item.change : "", item.after);
        if(item.delta)after.append(node("small","comparisonDelta",item.delta));
        tr.append(label, node("td", "", item.before),after,node("td","",item.maximum));
      }
      content.append(table);
    }
    for (const [heading, lines] of model.sections) {
      const list = node("ul", "upgrade-detail-effects");
      list.append(...lines.map(line => effect(line)));
      content.append(node("h3", "", heading), list);
    }
    content.scrollTop = 0;
  }

  function position() {
    if (!anchor) return;
    if (!hover.matches) {
      panel.style.left = panel.style.top = "";
      return;
    }
    const margin = 8, gap = 6;
    const width = innerWidth, height = innerHeight;
    const rect = anchor.getBoundingClientRect(), panelWidth = panel.offsetWidth;
    const right = rect.right + gap, left = rect.left - gap - panelWidth;
    let x = (width - panelWidth) / 2, y = (height - panel.offsetHeight) / 2;
    if (right + panelWidth + margin <= width || left >= margin) {
      x = right + panelWidth + margin <= width ? right : left;
      y = rect.bottom - panel.offsetHeight;
    } else {
      x = rect.left + (rect.width - panelWidth) / 2;
      if (rect.top >= height - rect.bottom) {
        panel.style.maxHeight = Math.max(76, rect.top - gap - margin) + "px";
        y = rect.top - gap - panel.offsetHeight;
      } else {
        panel.style.maxHeight = Math.max(76, height - rect.bottom - gap - margin) + "px";
        y = rect.bottom + gap;
      }
    }
    panel.style.left = Math.max(margin, Math.min(width - panelWidth - margin, x)) + "px";
    panel.style.top = Math.max(margin, Math.min(height - panel.offsetHeight - margin, y)) + "px";
  }

  function close(restoreFocus = false) {
    clearTimeout(closeTimer);
    if (!anchor) return false;
    const previous = anchor;
    anchor = null;
    pinned = false;
    previous.setAttribute("aria-expanded", "false");
    panel.hidden = true;
    if (restoreFocus) previous.focus({ preventScroll: true });
    return true;
  }

  function open(button, model, pin) {
    clearTimeout(closeTimer);
    if (anchor !== button) {
      close();
      anchor = button;
      anchor.setAttribute("aria-expanded", "true");
      renderDetails(model);
    }
    pinned = pin;
    panel.hidden = false;
    panel.style.maxHeight = "";
    position();
  }

  function scheduleClose(event) {
    if (!anchor || pinned || panel.contains(event.relatedTarget) || anchor.contains(event.relatedTarget)) return;
    clearTimeout(closeTimer);
    closeTimer = setTimeout(close, 180);
  }

  panel.addEventListener("pointerenter", () => clearTimeout(closeTimer));
  panel.addEventListener("pointerleave", scheduleClose);
  closeButton.onclick = () => close(true);
  function reposition() {
    if (!anchor) return;
    panel.style.maxHeight = "";
    position();
  }
  addEventListener("resize", reposition);
  hover.addEventListener("change", reposition);
  document.addEventListener("click", event => {
    if (!anchor || panel.contains(event.target) || event.target.closest?.("[data-detail-trigger]")) return;
    if (event.target.closest?.("#closeStats, [data-part-toggle]")) { close(); return; }
    event.preventDefault();
    event.stopImmediatePropagation();
    close();
  }, true);
  document.getElementById("stats").addEventListener("scroll", () => {
    if (!anchor?.closest("#stats")) return;
    const rect = anchor.getBoundingClientRect(), bounds = anchor.closest("#stats").getBoundingClientRect();
    if (rect.bottom <= bounds.top || rect.top >= bounds.bottom) close();
    else {
      panel.style.maxHeight = "";
      position();
    }
  });

  function bindInfo(info, name, getModel) {
    info.type = "button";
    info.dataset.detailTrigger = "";
    info.setAttribute("aria-label", t("{0} 상세 정보", I18n.text(name)));
    info.setAttribute("aria-controls", panel.id);
    info.setAttribute("aria-expanded", "false");
    info.setAttribute("aria-haspopup", "dialog");
    info.addEventListener("pointerenter", event => {
      if (hover.matches && event.pointerType === "mouse" && !pinned) open(info, getModel(), false);
    });
    info.addEventListener("pointerleave", scheduleClose);
    info.onclick = event => {
      if (anchor === info && pinned) close(true);
      else {
        open(info, getModel(), true);
        if (event.detail === 0) closeButton.focus({ preventScroll: true });
      }
    };
  }

  function statDetails(key) {
    const current = weaponStats();
    if (key === "weapon") {
      const base = WEAPONS[s.weapon];
      const equipment = Object.keys(PART_SLOT_NAMES).flatMap(slot => {
        const part = equippedPart(slot);
        return part ? partEffectLines(slot, current).map(([text, kind]) => [t(part.name) + " · " + I18n.text(text), kind]) : [];
      });
      return {
        name: base.name, context: `주무기 · Lv.${s.weaponLevel}`,
        values: Object.entries(stats).filter(([field]) => field !== "count" || current.weapon === "shotgun")
          .map(([field, [label, format]]) => [
            field === "count" ? "펠릿 수" : field === "damage" && current.weapon === "shotgun" ? "펠릿당 공격력" : label,
            field === "count" ? String(current[field]) : format(current[field], current.weapon)
          ]),
        sections: [
          ["무기 고유 효과", [
            [`사거리 참고 · ${rangeLabel(current.range)}`],
            [movementDetails(base)],
            [`레벨당 기본 공격력 +${partPercent(base.upgrade[0])}% · 공격속도 +${partPercent(base.upgrade[1])}%`],
            [`관통 구성 · ${pierceBreakdown(current)}`],
            ...(base.pierceLevels ? [[`Lv.${base.pierceLevels.join("·")}에서 관통 +1씩`]] : []),
            ...(base.disabledParts?.length ? [[t("{0} 효과 비활성화",base.disabledParts.map(slot => t(PART_SLOT_NAMES[slot])).join(" · ")), "inactive"]] : [])
          ]],
          ...(equipment.length ? [["장착 파츠", equipment]] : [])
        ]
      };
    }
    if (key.startsWith("part:")) {
      const slot = key.slice(5), part = equippedPart(slot);
      if (!part) return { name: PART_SLOT_NAMES[slot], context: "파츠 · 미장착", sections: [] };
      const active = partApplies(s.weapon, slot);
      const potentialTitle = partManuallyEnabled(slot) ? "호환 장비 사용 시 파츠 효과"
        : weaponSupportsPart(s.weapon, slot) ? "파츠 활성화 시 효과" : "호환 장비에서 파츠를 활성화했을 때의 효과";
      return {
        name: part.name, context: t("{0} 파츠 · {1} · Lv.{2}", t(PART_SLOT_NAMES[slot]), rarityName(part.rarity), part.level) + (part.level === 5 ? " " + t("(최대)") : ""),
        values: partStats[slot].map(field => [stats[field][0], stats[field][1](current[field], current.weapon)]),
        sections: [
          [active ? "현재 적용 효과" : "파츠 적용 상태", partEffectLines(slot, current)],
          ...(!active ? [[potentialTitle,
            partEffectLines(slot, weaponStats(s.weapon, s.weaponLevel, undefined, s.stacks, slot), true)]] : [])
        ]
      };
    }
    const upgrade = UP[key], level = s.stacks[key] || 0;
    const category = SUPPORT_UPGRADES.has(key) ? "보조 장비 · {0} · Lv.{1}" : "플레이어 업그레이드 · {0} · Lv.{1}";
    const context = t(category, rarityName(upgrade.rarity), level) + (level === 0 ? " " + t("(미획득)") : level === upgrade.max ? " " + t("(최대)") : "");
    if(GrowthData.effects[key]){
      const details=[upgrade.desc,GrowthData.detail(key,level),GrowthEffects.status(s,key)].filter(Boolean);
      return {name:upgrade.name,context,values:[[t("최대 Lv.{0}",upgrade.max),t("현재 {0} · 최대 {1}",GrowthData.format(key,level),GrowthData.format(key,upgrade.max))]],
        sections:[["효과 설명",details.map(text=>[text])]]};
    }
    const [label, value, format] = generalStats[key];
    return { name: upgrade.name, context,
      values: [[label, format(value(level))]],
      sections: [["효과 설명", [[generalNotes[key]], [`레벨당 효과 · ${upgrade.desc}`]]]] };
  }

  function render(choices, select) {
    close();
    cards.replaceChildren();
    for (const [index, choice] of choices.entries()) {
      const model = preview(choice);
      const card = node("article", "card " + (model.rarity ?? "weapon-card"));
      const summary = node("button", "upgrade-pick");
      summary.type = "button";
      summary.onclick = () => select(index);
      summary.append(
        node("span", "upgrade-category", `${index + 1}. ${I18n.text(model.category)}${model.rarity ? " · " + rarityName(model.rarity) : ""}`),
        node("strong", "upgrade-name", model.name),
        node("span", "upgrade-levels", model.levels)
      );
      if (model.summary.length) {
        const effects = node("span", "upgrade-effects");
        effects.append(...model.summary.map(line => effect(line, "span")));
        summary.append(effects);
      }
      const info = node("button", "upgrade-info", model.nextLabel === "교체 후" ? "상세 능력치 비교" : "상세 정보");
      bindInfo(info, model.name, () => model);
      card.append(summary, info);
      cards.append(card);
    }
  }

  return { render, close, bindStatInfo: (button, key, name) => bindInfo(button, name, () => statDetails(key)) };
})();
