"use strict";

const GrowthData = (() => {
  const tuning = Object.freeze({
    accelerationTime: 5, accelerationGrace: .25, burstIdle: .5, burstDuration: 5, burstRelease: 2.5, burstCooldown: 15,
    safeRegenDelay: 10, hitBoostDuration: 2, shieldCooldown: 30, emergencyThreshold: .20,
    emergencyCooldown: 120, protectionDuration: 3, fieldRadius: 180,
    electricRadius: 180, disruptionRadius: 190, healFieldPeriod: 5,
    repulsionDistance: 42, repulsionFx: .35, healingFx: .35, droneReach: 16, droneDelivery: 22,
    collectionScan: .25, reconIdleScan: .25
  });
  const effects = {};
  const labels = {};
  function register(id, rarity, name, english, desc, translation, values, unit, note = "", englishNote = "", support = false) {
    effects[id] = { name, rarity, desc, values, unit, note, support, max: values.length };
    labels[name] = english;
    labels[desc] = translation;
    if (note) labels[note] = englishNote;
  }
  register("attraction_speed","common","흡수 속도","Pickup Attraction Speed","보석과 맵 아이템 흡인 속도 증가","Increases gem and map item attraction speed",[10,20,30,40,50],"%","경험치 자석으로 흡인할 때도 적용됩니다.","Also applies to gems pulled by an XP Magnet.");
  register("item_duration","common","아이템 지속시간","Item Duration","맵 아이템 유지 시간 증가","Increases map item lifetime",[10,20,30,40,50],"%");
  register("item_detection","common","아이템 탐지","Item Detection","화면 밖 구급상자와 자석의 방향 및 거리 표시","Marks the direction and distance of off-screen medkits and magnets",[300,600,900,1200,1500],"distance");
  register("recycling","common","재활용","Recycling","선택 안 함을 누르면 실제 요구 경험치의 일부 반환","Skipping refunds part of the actual XP cost",[5,10,15,20,25],"%","재추첨이나 일반 경험치 보너스와는 연동되지 않습니다.","Rerolls and gem XP bonuses do not apply.");
  register("item_frequency","common","아이템 생성 빈도","Item Spawn Frequency","맵 아이템 생성률 증가","Increases the spawn rate of map items",[5,10,15,20,25],"%");
  register("medkit_boost","uncommon","구급상자 강화","Medkit Enhancement","구급상자 회복량 증가","Increases medkit healing",[10,20,30,40,50],"%","회복 효율과 합산됩니다.","Adds to Healing Efficiency.");
  register("healing_efficiency","uncommon","회복 효율","Healing Efficiency","일반 체력 회복량 증가","Increases ordinary healing",[10,20,30,40,50],"%","최대 체력 증가량과 긴급 보호의 1 HP 설정에는 적용되지 않습니다.","Does not modify max-HP adjustments or Emergency Protection's 1 HP.");
  register("level_heal","uncommon","레벨업 회복","Level-up Healing","레벨이 오를 때 최대 HP의 일부 회복","Restores a portion of max HP for every level gained",[2,4,6,8,10],"%");
  register("acceleration","uncommon","가속","Acceleration","계속 이동하면 최대 이동속도 보너스 증가","Sustained movement builds a speed bonus",[3,6,9,12,15],"%","실제 이동을 {0}초 누적하면 최대 효과에 도달합니다. 정지 중에는 누적량을 유지하며, 연속으로 {1}초 이상 정지하면 초기화됩니다.","Reaches full strength after {0}s of actual movement. The bonus holds while stopped and resets after {1}s of continuous inactivity.");
  register("burst_acceleration","uncommon","순간 가속","Burst Acceleration","정지 후 이동을 시작할 때 이동속도 증가","Gain movement speed when starting after a stop",[5,10,15,20,25],"%","정지 {0}초, 유지 {1}초, 감소 {2}초, 발동 기준 쿨타임 {3}초.","Rest {0}s, full bonus {1}s, fade {2}s, cooldown {3}s from activation.");
  register("evasion","rare","회피","Evasion","피해를 무효화할 확률","Chance to negate incoming damage",[3,6,9,12,15],"%");
  register("regeneration","rare","자연 회복","Natural Regeneration","게임 진행 중 초당 체력 회복","Regenerates HP per second during play",[.2]," HP/s");
  register("safe_regen","rare","비피격 회복","Out-of-combat Regeneration","피격 없이 지내면 초당 체력 회복","Regenerates HP per second after avoiding hits",[.1,.2,.3,.4,.5]," HP/s","마지막 유효 피격 후 {0}초부터 적용됩니다.","Activates {0}s after the last valid hit.");
  register("hit_acceleration","epic","피격 가속","Hit Acceleration","유효 피격 후 이동속도 증가","Increases movement speed after a valid hit",[10,20,30,40,50],"%","{0}초간 유지되며 다시 피격되면 지속시간이 갱신됩니다.","Lasts {0}s. Another valid hit refreshes the duration.");
  register("emergency_mobility","rare","위기 탈출","Emergency Mobility","잃은 체력 비율에 따라 이동속도 증가","Increases movement speed in proportion to missing HP",[5,10,15,20,25],"%");
  register("xp_duplication","rare","경험치 복제","XP Duplication","보석 하나의 경험치가 두 배가 될 확률","Chance to double the XP from each gem",[5,7.5,10,12.5,15],"%");
  register("magnet_boost","rare","자석 강화","Magnet Enhancement","경험치 자석으로 수집한 보석 보상 증가","Increases XP from gems collected by an XP Magnet",[5,10,15,20,25],"%");
  register("collection_drone","epic","수집 드론","Collection Drone","화면 안의 경험치 보석을 회수하는 드론 1대","One drone collects XP gems inside the camera view",[300,375,450,525,600],"speed","","",true);
  register("recon_drone","rare","정찰 드론","Recon Drone","맵에서 구급상자 또는 자석을 회수하는 드론 1대","One drone retrieves medkits or magnets from the map",[500,550,600,650,700],"speed","전달 후 다음 탐색까지 {0}초.","Waits {0}s after delivery before scanning again.",true);
  register("shield","epic","보호막","Shield","체력에 앞서 피해를 흡수하는 보호막","Shield absorbs damage before health",[10,20,30,40,50]," HP","완전히 소진된 뒤 {0}초 후 재생성됩니다.","Regenerates {0}s after being fully depleted.");
  register("emergency_heal","epic","긴급 회복","Emergency Healing","위기 시 최대 HP의 일부 즉시 회복","Instantly restores a portion of max HP in an emergency",[10,20,30,40,50],"%","체력 {0}% 이하에서 발동하며 쿨타임은 {1}초입니다.","Triggers at {0}% HP or below with a {1}s cooldown.");
  register("learning","epic","학습 효율","Learning Efficiency","레벨업 요구 경험치 감소","Reduces the XP required to level up",[3,6,9,12,15],"%");
  register("luck","epic","행운","Luck","에픽·전설 등급 추첨 가중치 증가","Multiplies Epic and Legendary rarity weights",[5,10,15,20,25],"%");
  register("reroll","rare","재추첨","Reroll","선택 기회마다 카드 전체를 한 번 재추첨","Reroll all cards once per choice",[1],"","재추첨은 레벨업 선택 기회를 소비하지 않습니다.","Rerolling does not consume the upgrade choice.");
  register("repulsion_field","epic","반발 자기장","Repulsion Field","범위 내 슬라임을 바깥 방향으로 밀어냄","Pushes nearby slimes outward",[10,9,8,7,6]," s","반경 {0}m. 직접 피해는 없습니다.","Radius {0}m. Deals no direct damage.",true);
  register("healing_field","legendary","회복 자기장","Healing Field","플레이어와 범위 내 슬라임의 체력 회복","Heals the player and slimes in range",[3,6,9,12,15]," HP","반경 {0}m, 발동 주기 {1}초. 플레이어 회복량에만 회복 효율이 적용됩니다.","Radius {0}m, period {1}s. Healing Efficiency only affects the player.",true);
  register("emergency_protection","legendary","긴급 보호","Emergency Protection","치명타를 한 번 막고 1 HP로 생존","Survive lethal damage once at 1 HP",[1],"","발동 후 {0}초간 피해를 막습니다.","Prevents damage for {0}s after triggering.");
  const reconCooldown = [30,27.5,25,22.5,20];
  const value = (id, level) => level > 0 ? effects[id].values[Math.min(level,effects[id].max)-1] : 0;
  const percent = (stacks,id) => value(id,stacks[id]) / 100;
  function detail(id, level) {
    const f=tuning, radius=WorldUnits.meters(f.fieldRadius);
    const args = {
      acceleration:[f.accelerationTime,f.accelerationGrace], burst_acceleration:[f.burstIdle,f.burstDuration,f.burstRelease,f.burstCooldown],
      safe_regen:[f.safeRegenDelay], hit_acceleration:[f.hitBoostDuration],
      recon_drone:[level ? reconCooldown[level-1] : reconCooldown[0]],
      shield:[f.shieldCooldown], emergency_heal:[100*f.emergencyThreshold,f.emergencyCooldown],
      repulsion_field:[radius], healing_field:[radius,f.healFieldPeriod], emergency_protection:[f.protectionDuration]
    };
    return t(effects[id].note,...(args[id] || []));
  }
  function formatAmount(id, amount, digits=2) {
    amount=WorldUnits.number(amount,digits);
    if(id==="reroll")return t("{0}회/선택",amount);
    if(id==="emergency_protection")return t("{0}회/판",amount);
    if(effects[id].unit===" HP/s")return t("{0} HP/초",amount);
    if(id==="repulsion_field")return Number(amount)?t("{0}초",amount):t("미획득");
    if(effects[id].unit==="distance")return WorldUnits.distance(Number(amount));
    if(effects[id].unit==="speed")return WorldUnits.speed(Number(amount));
    return amount+effects[id].unit;
  }
  const format=(id,level)=>formatAmount(id,value(id,level));
  for (const [key,english] of Object.entries(labels)) {
    MESSAGES_KO[key] = key;
    MESSAGES_EN[key] = english;
  }
  return { effects, tuning, value, percent, detail, format, formatAmount, reconCooldown };
})();
