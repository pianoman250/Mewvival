"use strict";

const PlayRecordsUI = (() => {
  const pageSize = 40;
  const typeName = { normal: "일반", custom: "커스텀" };
  const reasonName = { game_over: "게임 오버", quit: "게임 포기" };
  const dateFormats = new Map(["ko-KR", "en-US"].map(locale => [locale, new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" })]));
  const byId = id => document.getElementById(id);
  const formatCount = value => value.toLocaleString(I18n.locale());
  const formatDate = iso => dateFormats.get(I18n.locale()).format(new Date(iso));
  const formatEquipment = item => item ? `${I18n.text(item.name)} Lv.${item.level}` : "미장착";

  function formatDuration(seconds) {
    const centiseconds = Math.round(seconds * 100);
    const minutes = Math.floor(centiseconds / 6000);
    const wholeSeconds = Math.floor(centiseconds / 100) % 60;
    return `${String(minutes).padStart(2, "0")}:${String(wholeSeconds).padStart(2, "0")}.${String(centiseconds % 100).padStart(2, "0")}`;
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = I18n.text(text);
    if (className) node.className = className;
    return node;
  }

  function addDetail(list, label, value, effects = []) {
    const detail = element("dd", value);
    for (const [text, kind] of effects) detail.append(element("small", text, kind ? "effect-"+kind : undefined));
    list.append(element("dt", label), detail);
  }

  function createScoreBreakdown(score) {
    const list = element("dl", undefined, "run-breakdown");
    const rows = [
      ["무력화 점수", formatCount(score.defeatPoints)],
      ["생존 점수", formatCount(score.survivalPoints)],
      ["합계 점수", formatCount(score.total)],
      ...Object.entries(score.killsByType).map(([id, count]) => [
        (Object.hasOwn(EnemyTypes.definitions, id) ? EnemyTypes.definitions[id].name : id) + " 무력화", formatCount(count) + "마리"
      ])
    ];
    for (const [label, value] of rows) {
      const cell = element("div");
      addDetail(cell, label, value);
      list.append(cell);
    }
    return list;
  }

  function confirmClear(report) {
    gameConfirm("이 브라우저에 저장된 모든 버전의 플레이 기록을 삭제할까요?", () => {
      try {
        PlayRecords.clear();
        report("전체 플레이 기록을 삭제했어요.");
      } catch (error) {
        report(error.message, true);
      }
    }, "전체 기록 삭제");
  }

  function create(version) {
    const panel = byId("recordsPanel"), versionSelect = byId("recordsVersion");
    const typeSelect = byId("recordsType"), sortSelect = byId("recordsSort");
    const list = byId("recordsList"), more = byId("recordsMore");
    const fileInput = byId("recordsFile"), importButton = byId("recordsImport");
    let records = [], visible = [], renderedCount = 0;

    function report(message, failed = false) {
      const notice = byId("recordsNotice");
      notice.textContent = I18n.text(message);
      notice.toggleAttribute("data-error", failed);
    }

    function buildRecord(record) {
      const details = element("details", undefined, "record-entry");
      details.dataset.recordId = record.id;
      const summary = element("summary", undefined, "record-summary");
      const date = element("span", undefined, "record-date");
      date.append(element("time", formatDate(record.startedAt)), element("small", `v${record.version}`));
      date.firstChild.dateTime = record.startedAt;
      summary.append(date);
      for (const [label, value] of [
        ["생존", formatDuration(record.survivalSeconds)],
        ["점수", record.score === undefined ? "미기록" : formatCount(record.score.total)],
        ["무력화", formatCount(record.kills)],
        ["레벨", formatCount(record.playerLevel)]
      ]) {
        const metric = element("span", undefined, "record-metric");
        metric.append(element("small", label), element("strong", value));
        summary.append(metric);
      }
      const status = element("span", undefined, "record-status");
      status.append(element("span", typeName[record.type], `record-type ${record.type}`), element("small", reasonName[record.endReason]));
      summary.append(status);
      details.append(summary);

      details.addEventListener("toggle", () => {
        if (!details.open || details.children.length > 1) return;
        const content = element("div", undefined, "record-detail");
        content.append(element("h4", "점수 내역"), record.score === undefined
          ? element("p", "점수 미기록") : createScoreBreakdown(record.score));
        const equipment = element("dl");
        addDetail(equipment, "종료 일시", formatDate(record.endedAt));
        addDetail(equipment, "주무기", formatEquipment(record.weapon), record.weapon.effects);
        for (const [slot, label] of Object.entries(PART_SLOT_NAMES)) {
          if (!Object.hasOwn(record.parts, slot)) continue;
          const part = record.parts[slot];
          const rarity = part?.rarity ? ` · ${rarityName(part.rarity)}` : "";
          addDetail(equipment, label, formatEquipment(part) + rarity, part?.effects);
        }
        content.append(equipment, element("h4", "획득 업그레이드"));
        if (record.upgrades.length) {
          const upgrades = element("ul");
          for (const upgrade of record.upgrades) upgrades.append(element("li", formatEquipment(upgrade)));
          content.append(upgrades);
        } else content.append(element("p", "획득한 업그레이드가 없어요."));

        const remove = element("button", "이 기록 삭제", "ui-button");
        const share = element("button", "이미지 공유", "ui-button");
        share.type = "button";
        share.onclick = () => RecordImage.open(record);
        remove.type = "button";
        remove.onclick = () => gameConfirm("선택한 플레이 기록을 삭제할까요?", () => {
          try {
            PlayRecords.remove(record.id);
            reload();
            byId("recordsTitle").focus();
            report("플레이 기록을 삭제했어요.");
          } catch (error) {
            report(error.message, true);
          }
        }, "기록 삭제");
        const actions = element("div", undefined, "record-share-actions");
        actions.append(share, remove);
        content.append(actions);
        details.append(content);
      });
      return details;
    }

    function showMore() {
      const end = Math.min(visible.length, renderedCount + pageSize);
      const fragment = document.createDocumentFragment();
      for (const record of visible.slice(renderedCount, end)) fragment.append(buildRecord(record));
      list.append(fragment);
      renderedCount = end;
      more.hidden = end === visible.length;
    }

    function render() {
      const chosenVersion = versionSelect.value;
      const chosenType = typeSelect.value;
      const sortBy = sortSelect.value;
      const inVersion = records.filter(record => chosenVersion === "all" || record.version === chosenVersion);
      const best = PlayRecords.personalBests(inVersion);
      byId("bestSurvival").textContent = best ? formatDuration(best.survivalSeconds) : "—";
      byId("bestScore").textContent = best ? best.score === null ? t("미기록") : formatCount(best.score) : "—";
      byId("bestKills").textContent = best ? formatCount(best.kills) : "—";
      byId("bestLevel").textContent = best ? formatCount(best.playerLevel) : "—";
      visible = inVersion.filter(record => chosenType === "all" || record.type === chosenType);
      const sortValue = record => sortBy === "score" ? record.score?.total ?? -1 : record[sortBy];
      visible.sort((a, b) => (sortBy === "recent" ? 0 : sortValue(b) - sortValue(a)) ||
        b.startedAt.localeCompare(a.startedAt) || b.endedAt.localeCompare(a.endedAt));
      byId("recordsCount").textContent = t("{0}건",formatCount(visible.length));
      const empty = byId("recordsEmpty");
      empty.hidden = visible.length > 0 || !byId("recordsStorageError").hidden;
      empty.textContent = t(records.length ? "필터에 맞는 기록이 없어요." : "저장된 플레이 기록이 없어요.");
      list.replaceChildren();
      renderedCount = 0;
      showMore();
    }

    function reload() {
      const storageError = byId("recordsStorageError");
      let errorMessage = "";
      try {
        records = PlayRecords.read();
      } catch (error) {
        records = [];
        errorMessage = error.message;
      }
      storageError.hidden = !errorMessage;
      storageError.textContent = I18n.text(errorMessage);
      const previousVersion = versionSelect.value;
      const previousVersions = [...new Set(records.map(record => record.version))].filter(item => item !== version);
      previousVersions.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
      versionSelect.replaceChildren(new Option(t("전체 버전"), "all"), new Option(t("현재 버전 (v{0})", version), version),
        ...previousVersions.map(item => new Option(`v${item}`, item)));
      versionSelect.value = previousVersion === "all" || previousVersions.includes(previousVersion) ? previousVersion : version;
      byId("recordsClear").disabled = !errorMessage && !records.length;
      byId("recordsExport").disabled = Boolean(errorMessage) || !records.length;
      render();
    }

    for (const control of [versionSelect, typeSelect, sortSelect]) {
      control.onchange = () => {
        byId("recordsContent").scrollTop = 0;
        render();
      };
    }
    more.onclick = () => {
      const firstNew = renderedCount;
      showMore();
      list.children[firstNew]?.querySelector("summary").focus({ preventScroll: true });
    };
    byId("recordsClose").onclick = () => panel.close();
    byId("recordsClear").onclick = () => confirmClear((message, failed) => {
      if (!failed) {
        reload();
        byId("recordsTitle").focus();
      }
      report(message, failed);
    });
    byId("recordsExport").onclick = () => {
      try {
        const file = new Blob([PlayRecords.serialize(PlayRecords.read(), 2)], { type: "application/json" });
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = `Surmowval-play-records-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.append(link);
        try {
          link.click();
        } finally {
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        report("전체 플레이 기록을 JSON으로 내보냈어요.");
      } catch (error) {
        report(error.message, true);
      }
    };
    importButton.onclick = () => fileInput.click();
    fileInput.onchange = async () => {
      const file = fileInput.files[0];
      fileInput.value = "";
      if (!file) return;
      importButton.disabled = true;
      try {
        const added = PlayRecords.importJson(await file.text());
        reload();
        report(added ? `새 플레이 기록 ${formatCount(added)}건을 가져왔어요.` : "추가할 새 기록이 없어요.");
      } catch (error) {
        report(`가져오지 못했어요. ${error.message}`, true);
      } finally {
        importButton.disabled = false;
      }
    };
    addEventListener("storage", event => {
      if (panel.open && (event.key === PlayRecords.storageKey || event.key === null)) reload();
    });

    I18n.onChange(() => { if (panel.open) reload(); });
    return {
      open() {
        if (panel.open) return;
        typeSelect.value = "all";
        sortSelect.value = "recent";
        versionSelect.value = version;
        report("");
        reload();
        panel.showModal();
        byId("recordsContent").scrollTop = 0;
      }
    };
  }

  return { create, confirmClear, formatCount, formatDate, formatDuration, createScoreBreakdown };
})();
