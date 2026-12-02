"use strict";

const GrowthDraw = (() => {
  const categories = { upgrade:35, part:40, weapon_upgrade:15, weapon_change:10 };
  const rarities = { common:50, uncommon:30, rare:15, epic:4, legendary:1 };
  const levels = Object.keys(rarities);
  function pick(entries, random) {
    let roll = random() * entries.reduce((sum, entry) => sum + entry[1],0);
    for (const [id,weight] of entries) {
      roll -= weight;
      if (roll < 0) return id;
    }
    return entries.at(-1)[0];
  }
  function draw(state, upgrades, parts, weapons, random = Math.random) {
    const pools = {upgrade:[],part:[],weapon_upgrade:[],weapon_change:[]};
    for (const [id,item] of Object.entries(upgrades)) {
      const level = state.stacks[id] || 0;
      if (level < item.max) pools.upgrade.push({id,rarity:item.rarity,weight:level ? 2 : 1});
    }
    for (const [id,item] of Object.entries(parts)) {
      const equipped = state.parts[item.slot], same = equipped?.id === id;
      if (same && equipped.level >= 5) continue;
      const current=equipped&&parts[equipped.id];
      if (current && item.family===current.family && levels.indexOf(item.rarity) < levels.indexOf(current.rarity)) continue;
      pools.part.push({id:"part:"+id,rarity:item.rarity,weight:same ? 2 : 1});
    }
    if (state.weaponLevel < 5) pools.weapon_upgrade.push({id:"weapon_upgrade"});
    for (const id of Object.keys(weapons)) if (id !== state.weapon) pools.weapon_change.push({id:"weapon:"+id});
    const luck = 1 + GrowthData.percent(state.stacks,"luck");
    const chosen = [];
    for (let slot=0; slot<3; slot++) {
      const active = Object.entries(categories).filter(([type]) => pools[type].length);
      if (!active.length) break;
      const category = pick(active,random), pool = pools[category];
      let id;
      if (category === "upgrade" || category === "part") {
        const valid = Object.entries(rarities)
          .filter(([grade]) => pool.some(item => item.rarity === grade))
          .map(([grade,weight]) => [grade, weight * (grade === "epic" || grade === "legendary" ? luck : 1)]);
        const grade = pick(valid,random);
        id = pick(pool.filter(item => item.rarity === grade).map(item => [item.id,item.weight]),random);
      } else id = pool.length === 1 ? pool[0].id : pool[Math.floor(random()*pool.length)].id;
      chosen.push(id);
      pool.splice(pool.findIndex(item => item.id === id),1);
    }
    return chosen;
  }
  return {draw};
})();
