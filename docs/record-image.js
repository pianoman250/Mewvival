"use strict";

const RecordImage = (() => {
  const width = 1080, margin = 48, gap = 16;
  const text = "#e3edf7", muted = "#b8c7d6", green = "#a5dcbd", amber = "#ffd389";
  const dialog = document.getElementById("recordShare");
  const preview = document.getElementById("recordShareImage");
  const status = document.getElementById("recordShareStatus");
  const save = document.getElementById("saveRecordImage");
  const copy = document.getElementById("copyRecordImage");
  const share = document.getElementById("systemRecordShare");
  const formatCount = PlayRecordsUI.formatCount;
  let session = null;

  function filename(record) {
    const date = new Date(record.endedAt);
    const pad = value => String(value).padStart(2, "0");
    const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("");
    const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join("");
    const version = record.version.replace(/[^a-zA-Z0-9.-]/g, "-");
    return `Surmowval-v${version}-${day}-${time}${record.score ? "-Score" + record.score.total : ""}.png`;
  }

  function createCanvas(record) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("이미지 캔버스를 사용할 수 없어요.");
    const colours = getComputedStyle(document.documentElement);
    const font = (size, weight = 400) => `${weight} ${size}px system-ui,"Malgun Gothic","Noto Sans CJK KR",sans-serif`;
    const segments = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("ko", { granularity: "grapheme" }) : null;
    const wrap = (value, maxWidth, style) => {
      ctx.font = style;
      const lines = [];
      let line = "";
      for (const word of String(value).trim().split(/\s+/)) {
        const joined = line ? line + " " + word : word;
        if (ctx.measureText(joined).width <= maxWidth) { line = joined; continue; }
        if (line) lines.push(line);
        line = "";
        const letters = segments ? Array.from(segments.segment(word), item => item.segment) : Array.from(word);
        for (const letter of letters) {
          if (line && ctx.measureText(line + letter).width > maxWidth) { lines.push(line); line = ""; }
          line += letter;
        }
      }
      if (line) lines.push(line);
      return lines;
    };

    const draw = [];
    function rect(x, y, w, h, fill, border) {
      draw.push(() => {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 13);
        ctx.fillStyle = fill;
        ctx.fill();
        if (border) { ctx.strokeStyle = border; ctx.lineWidth = 2; ctx.stroke(); }
      });
    }
    function write(value, x, y, size, weight, color, maxWidth = width - 2 * margin) {
      const style = font(size, weight), lineHeight = Math.ceil(size * 1.34);
      const lines = wrap(I18n.text(value), maxWidth, style);
      draw.push(() => {
        ctx.font = style;
        ctx.fillStyle = color;
        lines.forEach((line, i) => ctx.fillText(line, x, y + size + i * lineHeight));
      });
      return lines.length * lineHeight;
    }
    let y = 32;
    function heading(label) { y += write(label, margin, y, 26, 700, text) + 12; }
    function tiles(items, columns) {
      const size = (width - 2 * margin - gap * (columns - 1)) / columns;
      for (let i = 0; i < items.length; i += columns) {
        const row = items.slice(i, i + columns), start = draw.length;
        const heights = row.map(({ label, name, detail, accent }, j) => {
          const x = margin + j * (size + gap) + 16, fit = size - 32;
          let top = y + 10;
          if (label) top += write(label, x, top, 18, 500, muted, fit);
          top += write(name, x, top, 25, 650, accent || text, fit);
          if (detail) top += write(detail, x, top, 18, 500, accent || muted, fit);
          return top - y + 14;
        });
        const height = Math.max(...heights);
        const lines = draw.splice(start);
        row.forEach((item, j) => rect(margin + j * (size + gap), y, size, height, "#1b2a39", item.accent || "#3d5268"));
        draw.push(...lines);
        y += height + gap;
      }
    }
    function equipment(item, label, recorded = true) {
      if (!item) return { label, name: recorded ? "미장착" : "미기록" };
      const knownGrade = typeof item.rarity === "string" && Object.hasOwn(RNAME, item.rarity);
      const grade = knownGrade ? rarityName(item.rarity) : label === "주무기" ? "" : "등급 미기록";
      const accent = knownGrade ? colours.getPropertyValue("--rarity-" + item.rarity).trim() : undefined;
      return { label, name: item.name, detail: [grade, `Lv.${item.level}`, item.active === false ? "비활성화" : ""].filter(Boolean).join(" · "), accent };
    }
    const date = PlayRecordsUI.formatDate(record.endedAt);
    y += write("Surmowval", margin, y, 44, 800, text);
    y += write(`v${record.version}  ·  ${date}`, margin, y, 23, 500, muted);
    y += write(record.type === "custom" ? "커스텀 플레이" : "일반 플레이", margin, y, 23, 700, record.type === "custom" ? amber : green) + 16;
    const score = record.score;
    y += write("최종 점수", margin, y, 24, 650, muted);
    y += write(score ? formatCount(score.total) + "점" : "미기록", margin, y, 82, 800, green) + 12;
    tiles([
      { label: "생존 시간", name: PlayRecordsUI.formatDuration(record.survivalSeconds) },
      { label: "전체 무력화", name: formatCount(record.kills) + "마리" },
      { label: "최종 레벨", name: "Lv." + formatCount(record.playerLevel) }
    ], 3);
    heading("세부 결과");
    const countLabel = (id) => score && Object.hasOwn(score.killsByType, id) ? formatCount(score.killsByType[id]) + "마리" : "미기록";
    tiles(EnemyTypes.ids.map(id => ({ label: EnemyTypes.definitions[id].name + " 무력화", name: countLabel(id) })), 3);
    tiles([
      { label: "무력화 점수", name: score ? formatCount(score.defeatPoints) + "점" : "미기록" },
      { label: "생존 점수", name: score ? formatCount(score.survivalPoints) + "점" : "미기록" }
    ], 2);
    heading("최종 장비");
    tiles([
      equipment(record.weapon, "주무기"),
      { label: "특수 진화", name: typeof record.weapon.evolution === "string" && record.weapon.evolution
        ? record.weapon.evolution.slice(0, 160) : record.weapon.evolution === null ? "없음" : "미기록" },
      ...Object.entries(PART_SLOT_NAMES).map(([slot, label]) => equipment(record.parts[slot], label, Object.hasOwn(record.parts, slot)))
    ], 2);
    heading("플레이어 업그레이드");
    if (record.upgrades.length) tiles(record.upgrades.map(item => equipment(item)), 2);
    else y += write("획득한 업그레이드 없음", margin, y, 23, 500, muted) + 14;
    canvas.height = y + 24;
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    draw.forEach(paint => paint());
    return canvas;
  }

  function reset() {
    if (session?.url) URL.revokeObjectURL(session.url);
    session = null;
    preview.removeAttribute("src");
    preview.hidden = true;
    save.disabled = true;
    copy.hidden = share.hidden = true;
    status.textContent = "";
  }

  function open(record) {
    if (!record || dialog.open) return;
    reset();
    const request = { name: filename(record), url: null, blob: null, file: null };
    session = request;
    status.textContent = t("공유 이미지를 만드는 중입니다.");
    dialog.showModal();
    setTimeout(() => {
      if (session !== request || !dialog.open) return;
      const fail = () => {
        if (session === request && dialog.open) status.textContent = t("이미지를 만들지 못했습니다.");
      };
      try {
        createCanvas(record).toBlob(blob => {
          if (session !== request || !dialog.open) return;
          if (!blob) { fail(); return; }
          try {
            request.blob = blob;
            request.url = URL.createObjectURL(blob);
            preview.src = request.url;
            preview.hidden = false;
            save.disabled = false;
            copy.hidden = !(navigator.clipboard?.write && typeof ClipboardItem === "function" &&
              (!ClipboardItem.supports || ClipboardItem.supports("image/png")));
            if (navigator.share && navigator.canShare && typeof File === "function") {
              request.file = new File([blob], request.name, { type: "image/png" });
              try { share.hidden = !navigator.canShare({ files: [request.file] }); } catch { share.hidden = true; }
            }
            status.textContent = "";
          } catch { fail(); }
        }, "image/png");
      } catch { fail(); }
    }, 0);
  }

  save.onclick = () => {
    if (!session?.url) return;
    const link = document.createElement("a");
    link.href = session.url;
    link.download = session.name;
    document.body.append(link);
    link.click();
    link.remove();
  };
  copy.onclick = async () => {
    const request = session;
    if (!request?.blob || copy.hidden) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": request.blob })]);
      if (session === request && dialog.open) status.textContent = t("이미지를 복사했습니다.");
    } catch {
      if (session === request && dialog.open) status.textContent = t("이미지 복사에 실패했습니다. PNG 저장은 사용할 수 있습니다.");
    }
  };
  share.onclick = async () => {
    const request = session;
    if (!request?.file || share.hidden) return;
    try {
      await navigator.share({ files: [request.file] });
    } catch (error) {
      if (error.name !== "AbortError" && session === request && dialog.open) {
        status.textContent = t("시스템 공유에 실패했습니다. PNG 저장은 사용할 수 있습니다.");
      }
    }
  };
  document.getElementById("closeRecordShare").onclick = () => dialog.close();
  dialog.addEventListener("close", () => { if (!dialog.open) reset(); });
  return { open };
})();
