"use strict";

const StatusEffects = (() => {
  const {tuning:f}=GrowthData;
  const icons={shield:"⬡",acceleration:"»",burst_acceleration:"⏩",hit_acceleration:"⚡",safe_regen:"♥",
    emergency_mobility:"↗",emergency_heal:"✚",emergency_protection:"◆",recon_drone:"⌖",repulsion_field:"◎",healing_field:"✙"};
  const colors={shield:"#93d8ff",acceleration:"#72d9b4",burst_acceleration:"#a2ecff",hit_acceleration:"#ffd17c",
    safe_regen:"#a2e694",emergency_mobility:"#8ee2ab",emergency_heal:"#6eeb9e",emergency_protection:"#e4b8ff",recon_drone:"#ffad59",
    repulsion_field:FieldVisuals.colors.repulsion,healing_field:FieldVisuals.colors.healing};
  const ids=Object.keys(icons);
  const clampRatio=n=>Math.max(0,Math.min(1,n));
  const number=value=>WorldUnits.number(value,1);
  const seconds=value=>t("{0}초",number(Math.ceil(Math.max(0,value)*10-1e-8)/10));
  function read(state,id){
    const now=state.elapsed,e=state.effects,a=state.support;
    const record=(name,short,progress)=>({name,short,progress:clampRatio(progress)});
    const clock=(name,left,max)=>record(t("{0} · {1}",t(name),seconds(left)),seconds(left),left/max);
    const ready=(name,progress=1)=>record(t(name),t(name),progress);
    const rank=GrowthEffects.rank(state,id);
    switch(id){
      case "shield":return e.shieldAt>now?clock("재생성 대기",e.shieldAt-now,f.shieldCooldown):
        record(t("보호막 {0} / {1}",number(e.shield),rank),number(e.shield)+"/"+rank,e.shield/rank);
      case "acceleration":return record(t("현재 {0} · 최대 {1}",number(rank*e.acceleration)+"%",rank+"%"),number(rank*e.acceleration)+"%",e.acceleration);
      case "burst_acceleration":{
        const age=now-e.burstAt, cooldown=Math.max(0,f.burstCooldown-age);
        if(age<f.burstDuration+f.burstRelease){
          const full=age<f.burstDuration, limit=full?f.burstDuration:f.burstDuration+f.burstRelease;
          const result=clock(full?"활성화 중":"효과 감소 중",limit-age,full?f.burstDuration:f.burstRelease);
          result.name+=" · "+t("쿨타임 {0}",seconds(cooldown));
          return result;
        }
        if(cooldown>0)return clock("재사용 대기",cooldown,f.burstCooldown);
        return e.stopped+1e-9>=f.burstIdle?ready("이동하면 발동"):
          clock("정지 조건",f.burstIdle-e.stopped,f.burstIdle);
      }
      case "hit_acceleration":{
        const left=e.lastHit===null?0:f.hitBoostDuration-(now-e.lastHit);
        return left>0?clock("활성화 중",left,f.hitBoostDuration):ready("발동 대기",0);
      }
      case "emergency_mobility":{
        const bonus=GrowthEffects.emergencyMobility(state)*100,shown="+"+number(bonus)+"%";
        return record(t("현재 {0} · 최대 {1}",shown,"+"+rank+"%"),shown,bonus/rank);
      }
      case "safe_regen":{
        const left=f.safeRegenDelay-(now-(e.lastHit??0));
        const rate=GrowthEffects.safeRegenRate(state,1);
        return left>1e-9?clock("회복 대기",left,f.safeRegenDelay):record(t("회복 활성화 · {0}",rate),rate,1);
      }
      case "emergency_heal":return e.emergencyAt>now?clock("재사용 대기",e.emergencyAt-now,f.emergencyCooldown):ready("발동 가능");
      case "emergency_protection":return e.protectedUntil>now?clock("피해 보호 중",e.protectedUntil-now,f.protectionDuration):
        ready(e.protectionUsed?"사용 완료":"사용 가능",e.protectionUsed?0:1);
      case "recon_drone":{
        const d=a.recon;
        if(d?.cargo)return ready("아이템 운반 중");
        if(d?.target)return ready("아이템 회수 중");
        if(d?.ready>now)return clock(d.returning?"복귀 중":"탐색 대기",d.ready-now,GrowthData.reconCooldown[state.stacks[id]-1]);
        return ready(d?.returning?"복귀 중":"탐색 중");
      }
      case "repulsion_field":return a.repulsionFx?ready("발동 중"):clock("발동 대기",a.repulsionNext-now,rank);
      case "healing_field":return a.healingFx?ready("발동 중"):clock("발동 대기",a.healingNext-now,f.healFieldPeriod);
      default:return ready("발동 대기",0);
    }
  }
  function model(state){
    return ids.filter(id=>state.stacks[id]).map(id=>{
      const name=t(UP[id].name);
      return {id,title:id==="emergency_mobility"?t("{0} Lv.{1}",name,state.stacks[id]):name,
        icon:icons[id],color:colors[id],...read(state,id)};
    });
  }
  function sample(){
    const state={elapsed:12,p:{hp:40,maxHp:100},stacks:Object.fromEntries(ids.map(id=>[id,1])),effects:GrowthEffects.create(),support:GrowthSupport.create()};
    Object.assign(state.effects,{acceleration:.6,shield:7,lastHit:11.2,burstAt:8,emergencyAt:56});
    Object.assign(state.support,{repulsionNext:20,healingNext:16,recon:{ready:25}});
    return model(state);
  }
  return {model,sample};
})();
