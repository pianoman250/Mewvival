"use strict";

const GrowthEffects = (() => {
  const { tuning:f, percent, value } = GrowthData;
  const resumeDuration=1, resumeCooldown=10;
  const ratio = (state,id) => percent(state.stacks,id);
  const rank = (state,id) => value(id,state.stacks[id]);
  const healingMultiplier=state=>1+ratio(state,"healing_efficiency");
  const safeRegenRate=(state,digits=2)=>GrowthData.formatAmount("safe_regen",rank(state,"safe_regen")*healingMultiplier(state),digits);
  function create() {
    return {acceleration:0, accelerationStopped:0, stopped:0, moving:false, burstAt:-Infinity,
      lastHit:null, shield:0, shieldAt:0, emergencyAt:0, protectionUsed:false, protectedUntil:0,
      displayedRegen:0, nextRegenNotice:0, resumePending:false, resumeUntil:0, resumeReady:0};
  }
  function burstFactor(state) {
    const age=state.elapsed-state.effects.burstAt;
    return Math.max(0,Math.min(1,(f.burstDuration+f.burstRelease-age)/f.burstRelease));
  }
  function movement(state, willMove) {
    const e=state.effects, now=state.elapsed;
    if (willMove && !e.moving && state.stacks.burst_acceleration && e.stopped+1e-9>=f.burstIdle &&
        now-e.burstAt+1e-9>=f.burstCooldown) e.burstAt=now;
    return 1+speedBonus(state);
  }
  function emergencyMobility(state) {
    const missing=Math.max(0,Math.min(1,1-state.p.hp/state.p.maxHp));
    return ratio(state,"emergency_mobility")*missing;
  }
  function speedBonus(state) {
    const e=state.effects,now=state.elapsed;
    return ratio(state,"acceleration")*e.acceleration
      +ratio(state,"burst_acceleration")*burstFactor(state)
      +ratio(state,"hit_acceleration")*Number(e.lastHit!==null && now-e.lastHit<f.hitBoostDuration)
      +emergencyMobility(state);
  }
  function trackMovement(state, moved, dt) {
    const e=state.effects;
    if(state.stacks.acceleration){
      if(moved){
        e.accelerationStopped=0;
        e.acceleration=Math.min(1,e.acceleration+dt/f.accelerationTime);
      }else if(e.accelerationStopped<f.accelerationGrace){
        const stopped=e.accelerationStopped+dt;
        if(stopped+1e-9>=f.accelerationGrace){
          e.accelerationStopped=f.accelerationGrace;
          e.acceleration=0;
        }else e.accelerationStopped=stopped;
      }
    }
    e.stopped=moved||state.elapsed-e.burstAt+1e-9<f.burstCooldown?0:Math.min(f.burstIdle,e.stopped+dt);
    e.moving=moved;
  }
  function heal(state, amount, kind) {
    if (amount<=0 || state.p.hp<=0) return 0;
    const before=state.p.hp;
    const extra=kind==="medkit"?ratio(state,"medkit_boost"):0;
    state.p.hp=Math.min(state.p.maxHp,before+amount*(healingMultiplier(state)+extra));
    return state.p.hp-before;
  }
  function emergencyHeal(state) {
    if(!state.stacks.emergency_heal||state.p.hp<=0||state.p.hp/state.p.maxHp>f.emergencyThreshold||
       state.elapsed+1e-9<state.effects.emergencyAt)return 0;
    const amount=heal(state,state.p.maxHp*ratio(state,"emergency_heal"));
    if(amount)state.effects.emergencyAt=state.elapsed+f.emergencyCooldown;
    return amount;
  }
  function tick(state, dt, showHealing) {
    const max=rank(state,"shield"), e=state.effects;
    if(max && e.shieldAt && state.elapsed+1e-9>=e.shieldAt){e.shield=max;e.shieldAt=0;}
    const regen=rank(state,"regeneration")+(state.elapsed-(e.lastHit??0)+1e-9>=f.safeRegenDelay?rank(state,"safe_regen"):0);
    const restored=heal(state,regen*dt);
    if(restored>0)e.displayedRegen+=restored;
    if(showHealing&&e.displayedRegen>0&&state.elapsed>=e.nextRegenNotice){
      showHealing(e.displayedRegen);
      e.displayedRegen=0;
      e.nextRegenNotice=state.elapsed+1;
    }
    return emergencyHeal(state);
  }
  function setRank(state,id,previous) {
    const e=state.effects,level=state.stacks[id]||0;
    if(id==="shield"){
      const max=rank(state,"shield");
      if(!max){e.shield=0;e.shieldAt=0;}
      else if(!e.shieldAt)e.shield=Math.min(max,Math.max(0,e.shield+Math.max(0,max-value("shield",previous))));
    }else if(!level){
      if(id==="acceleration"){e.acceleration=0;e.accelerationStopped=0;}
      if(id==="burst_acceleration"){e.burstAt=-Infinity;e.stopped=0;}
      if(id==="emergency_heal")e.emergencyAt=0;
      if(id==="emergency_protection"){e.protectionUsed=false;e.protectedUntil=0;}
      if(id==="safe_regen"||id==="regeneration"){e.displayedRegen=0;e.nextRegenNotice=0;}
      if(id==="reroll")state.rerolled=false;
    }
  }
  function updateResumeProtection(state,dt,visible){
    const e=state.effects;
    if(!visible){
      // Background play can be enabled, but it cannot spend either protection timer.
      if(e.resumeUntil>state.elapsed)e.resumeUntil+=dt;
      if(e.resumeReady>state.elapsed)e.resumeReady+=dt;
      return;
    }
    if(!e.resumePending)return;
    e.resumePending=false;
    if(state.elapsed+1e-9<e.resumeReady)return;
    e.resumeUntil=state.elapsed+resumeDuration;
    e.resumeReady=state.elapsed+resumeCooldown;
  }
  const resumeProgress=state=>Math.max(0,(state.effects.resumeUntil-state.elapsed)/resumeDuration);
  function canTakeDamage(state) {
    return state.p.hp>0 && state.p.damageCd<=0 &&
      state.elapsed+1e-9>=Math.max(state.p.upgradeProtectedUntil,state.effects.protectedUntil,state.effects.resumeUntil);
  }
  function damage(state, amount, random=Math.random) {
    if(amount<=0||!canTakeDamage(state))return null;
    const p=state.p,e=state.effects, before=p.hp, chance=ratio(state,"evasion");
    p.damageCd=.25;
    if(chance && random()<chance)return {evaded:true,hpLoss:0,recovered:0};
    const absorbed=Math.min(e.shield,amount);
    e.shield-=absorbed;
    if(absorbed>0&&e.shield===0)e.shieldAt=state.elapsed+f.shieldCooldown;
    p.hp=Math.max(0,p.hp-(amount-absorbed));
    if(!p.hp && state.stacks.emergency_protection && !e.protectionUsed){
      e.protectionUsed=true;
      p.hp=1;
      e.protectedUntil=state.elapsed+f.protectionDuration;
    }
    const hpLoss=Math.max(0,before-p.hp);
    if(!p.hp)return {evaded:false,hpLoss,recovered:0};
    e.lastHit=state.elapsed;
    return {evaded:false,hpLoss,recovered:emergencyHeal(state)};
  }
  function gemReward(state,gem,onDuplicate,random=Math.random) {
    const chance=ratio(state,"xp_duplication"), bonus=gem.magnetPull?ratio(state,"magnet_boost"):0;
    const duplicated=chance>0&&random()<chance;
    if(duplicated)onDuplicate?.();
    return gem.xp*(1+(state.stacks.wisdom||0)*.10)*(1+bonus)*(duplicated?2:1);
  }
  function status(state,id) {
    if(!state.stacks[id])return "";
    const now=state.elapsed,e=state.effects,a=state.support;
    const wait=at=>t("다음 발동까지 {0}초",Math.max(1,Math.ceil(at-now)));
    switch(id){
      case "shield":return e.shieldAt?t("보호막 재생성까지 {0}초",Math.max(0,Math.ceil(e.shieldAt-now))):t("보호막 {0} / {1}",WorldUnits.number(e.shield),rank(state,id));
      case "emergency_protection":return t(e.protectionUsed?"사용 완료":"사용 가능");
      case "emergency_heal":return e.emergencyAt>now?wait(e.emergencyAt):t("발동 가능");
      case "safe_regen":return now-(e.lastHit??0)+1e-9>=f.safeRegenDelay?t("회복 활성화 · {0}",safeRegenRate(state)):wait((e.lastHit??0)+f.safeRegenDelay);
      case "repulsion_field":return wait(a.repulsionNext);
      case "healing_field":return wait(a.healingNext);
      case "hit_acceleration":return t(e.lastHit!==null&&now-e.lastHit<f.hitBoostDuration?"활성화 중":"발동 대기");
      case "burst_acceleration":return burstFactor(state)>0?t("활성화 중"):now<e.burstAt+f.burstCooldown?wait(e.burstAt+f.burstCooldown):t("발동 가능");
      case "collection_drone":return t(a.collection?.target?"보석 수집 중":"탐색 중");
      case "recon_drone":return a.recon?.cargo?t("아이템 전달 중"):a.recon?.target?t("아이템 회수 중"):a.recon?.ready>now?wait(a.recon.ready):t("탐색 중");
      default:return "";
    }
  }
  return {create,ratio,rank,speedBonus,emergencyMobility,movement,trackMovement,heal,tick,setRank,safeRegenRate,updateResumeProtection,resumeProgress,canTakeDamage,damage,gemReward,status};
})();
