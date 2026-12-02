"use strict";

const StarterWeapons = (() => {
  const dialog=document.getElementById("starterDialog"), list=document.getElementById("starterGear");
  const key="surmowval.demo.lastStarterWeapon";
  let weapons,startRun,selected;
  function text(tag,value){
    const node=document.createElement(tag);
    node.textContent=value;
    return node;
  }
  function render(){
    list.replaceChildren();
    for(const [id,weapon] of Object.entries(weapons)){
      const card=document.createElement("article");
      card.className="starterCard";
      const stats=weaponStats(id,1,undefined,{},undefined,{});
      card.append(text("h3",t(weapon.name)),
        text("p",t("{0} 피해 · 초당 {1}회 · 탄창 {2}발",damageLabel(stats.damage),WorldUnits.number(stats.rate),stats.mag)),
        text("p",t("사거리 {0} · 재장전 {1}초",rangeLabel(stats.range),WorldUnits.number(stats.reloadTime))),
        text("p",t("이동속도 {0} · 투사체 속도 {1}",WorldUnits.speed(stats.movement),WorldUnits.speed(stats.speed))));
      if(stats.count>1)card.append(text("p",t("펠릿 {0}발 · 위 피해는 펠릿당 수치",stats.count)));
      if(id===selected)card.append(text("small",t("마지막 선택")));
      const button=text("button",t("이 무기로 시작"));
      button.type="button";button.className="ui-button";button.dataset.weapon=id;
      button.setAttribute("aria-label",t(weapon.name)+" · "+button.textContent);
      button.onclick=()=>{
        if(!dialog.open)return;
        selected=id;
        try{localStorage.setItem(key,id);}catch{}
        dialog.close();
        startRun(id);
      };
      card.append(button);list.append(card);
    }
  }
  function bind(data,onStart){
    weapons=data;startRun=onStart;
    try{const saved=localStorage.getItem(key);if(Object.hasOwn(weapons,saved))selected=saved;}catch{}
    document.getElementById("closeStarter").onclick=()=>dialog.close();
    I18n.onChange(()=>{if(dialog.open)render();});
  }
  function open(){
    if(dialog.open)return;
    render();dialog.showModal();
  }
  return {bind,open};
})();
