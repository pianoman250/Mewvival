"use strict";

const PlayRecords = (() => {
  const storageKey = "surmowval.demo.playRecords";
  const legacyKey = "surmowval.playRecords";
  const schemaVersion = 1;
  const slots = ["optic", "magazine", "barrel"];
  const optionalSlots = ["stock", "frame"];
  const recordTypes = ["normal", "custom"];
  const endReasons = ["game_over", "quit"];

  const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const isText = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
  const isCount = (value, minimum) => Number.isSafeInteger(value) && value >= minimum;

  function isDate(value) {
    if (typeof value !== "string") return false;
    const time = Date.parse(value);
    return Number.isFinite(time) && new Date(time).toISOString() === value;
  }

  function isEquipment(value) {
    return isObject(value) && isText(value.id, 128) && isText(value.name, 160) && isCount(value.level, 1) &&
      (value.rarity === undefined || ["common", "uncommon", "rare", "epic", "legendary"].includes(value.rarity)) &&
      (value.active === undefined || typeof value.active === "boolean") &&
      (value.effects === undefined || (Array.isArray(value.effects) && value.effects.length <= 8 &&
        value.effects.every(effect => Array.isArray(effect) && effect.length <= 2 && isText(effect[0], 240) &&
          (effect.length === 1 || ["buff", "debuff", "inactive"].includes(effect[1])))));
  }

  function isScore(score, record) {
    if (!isObject(score) || !isCount(score.total, 0) || !isCount(score.defeatPoints, 0) ||
        !isCount(score.survivalPoints, 0) || !isObject(score.killsByType)) return false;
    const counts = Object.entries(score.killsByType);
    return ["normal", "fast", "heavy"].every(id => Object.hasOwn(score.killsByType, id)) &&
      counts.every(([id, count]) => /^[a-z0-9_]{1,32}$/.test(id) && isCount(count, 0)) &&
      counts.reduce((sum, [, count]) => sum + count, 0) === record.kills &&
      score.survivalPoints === Math.floor(record.survivalSeconds) &&
      score.total === score.defeatPoints + score.survivalPoints;
  }

  function isRecord(record) {
    return isObject(record) && isText(record.id, 128) &&
      isText(record.version, 64) && /^\d+\.\d+\.\d+(?:[-+][\w.+-]+)?$/.test(record.version) &&
      isDate(record.startedAt) && isDate(record.endedAt) && Date.parse(record.startedAt) <= Date.parse(record.endedAt) &&
      Number.isFinite(record.survivalSeconds) && record.survivalSeconds >= 0 && record.survivalSeconds <= Number.MAX_SAFE_INTEGER &&
      isCount(record.kills, 0) && isCount(record.playerLevel, 1) &&
      (record.score === undefined || isScore(record.score, record)) &&
      isEquipment(record.weapon) && isObject(record.parts) &&
      slots.every(slot => record.parts[slot] === null || isEquipment(record.parts[slot])) &&
      optionalSlots.every(slot => record.parts[slot] == null || isEquipment(record.parts[slot])) &&
      Array.isArray(record.upgrades) && record.upgrades.every(isEquipment) &&
      new Set(record.upgrades.map(upgrade => upgrade.id)).size === record.upgrades.length &&
      recordTypes.includes(record.type) && endReasons.includes(record.endReason);
  }

  function parse(text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("올바른 JSON 형식이 아니에요.");
    }
    if (!isObject(data) || !Array.isArray(data.records)) throw new Error("플레이 기록 파일 형식이 아니에요.");
    if (data.schemaVersion !== schemaVersion) throw new Error("지원하지 않는 기록 데이터 버전이에요.");
    const unique = new Map();
    for (const [index, record] of data.records.entries()) {
      if (!isRecord(record)) throw new Error(`${index + 1}번째 기록의 필수 데이터가 올바르지 않아요.`);
      if (!unique.has(record.id)) unique.set(record.id, record);
    }
    return [...unique.values()];
  }

  function read() {
    let text;
    try {
      text = localStorage.getItem(storageKey);
    } catch {
      throw new Error("브라우저에서 플레이 기록 저장소를 열 수 없어요.");
    }
    if (text === null) return migratePublicRecords();
    try {
      return parse(text);
    } catch (error) {
      throw new Error(`저장된 플레이 기록을 읽을 수 없어요. ${error.message}`);
    }
  }

  function serialize(records, indent = 0) {
    return JSON.stringify({ schemaVersion, records }, null, indent);
  }

  function migratePublicRecords() {
    let entries;
    try {
      const legacy=JSON.parse(localStorage.getItem(legacyKey)??"null");
      if(legacy?.schemaVersion===schemaVersion&&Array.isArray(legacy.records))entries=legacy.records;
    } catch {}
    const publicVersion=version=>{
      const match=/^0\.(\d+)\.(\d+)$/.exec(version);
      return match&&(Number(match[1])<10||Number(match[1])===10&&Number(match[2])<=7);
    };
    const records=new Map();
    for(const record of entries??[]){
      if(isRecord(record)&&publicVersion(record.version)&&!records.has(record.id))records.set(record.id,record);
    }
    const restored=[...records.values()];
    try{write(restored);}catch{}
    return restored;
  }

  function write(records) {
    try {
      localStorage.setItem(storageKey, serialize(records));
    } catch {
      throw new Error("플레이 기록을 저장하지 못했어요. 브라우저의 저장 공간이나 권한을 확인해 주세요.");
    }
  }

  function merge(incoming) {
    const records = read();
    const ids = new Set(records.map(record => record.id));
    const added = incoming.filter(record => !ids.has(record.id));
    if (added.length) write(records.concat(added));
    return added.length;
  }

  function add(record) {
    if (!isRecord(record)) throw new Error("현재 플레이 기록의 데이터가 올바르지 않아요.");
    return merge([record]);
  }

  function importJson(text) {
    return merge(parse(text));
  }

  function remove(id) {
    const records = read();
    const kept = records.filter(record => record.id !== id);
    if (kept.length !== records.length) write(kept);
  }

  function clear() {
    try {
      // Keep the empty demo namespace so deleting records never reimports the old list.
      write([]);
    } catch {
      throw new Error("플레이 기록을 삭제하지 못했어요. 브라우저의 저장 권한을 확인해 주세요.");
    }
  }

  function createId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  }

  function personalBests(records) {
    let best = null;
    for (const record of records) {
      if (record.type !== "normal") continue;
      if (!best) best = { survivalSeconds: 0, kills: 0, playerLevel: 0, score: null };
      best.survivalSeconds = Math.max(best.survivalSeconds, record.survivalSeconds);
      best.kills = Math.max(best.kills, record.kills);
      best.playerLevel = Math.max(best.playerLevel, record.playerLevel);
      if (record.score !== undefined) best.score = Math.max(best.score ?? 0, record.score.total);
    }
    return best;
  }

  return { storageKey, createId, read, add, remove, clear, serialize, importJson, personalBests };
})();
