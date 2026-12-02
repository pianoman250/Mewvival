"use strict";

const StatusHud = (() => {
  const $=id=>document.getElementById(id);
  const box=$("statusHud"),editor=$("hudEditor"),preview=$("hudPreview");
  const preset=$("hudEditorPreset"),mode=$("hudEditorMode"),hint=$("hudEditorNotice");
  let draft=null,drag=null,zone=null,lastState=null,lastTime=-Infinity,shownAcceleration=0,layoutKey="",liveBounds,refreshQueued=false,onOpen,onClose;
  const cards=new WeakMap();
  function render(panel,rows){
    const content=panel.querySelector(".statusHudItems");
    let nodes=cards.get(panel);
    if(!nodes){nodes=new Map();cards.set(panel,nodes);}
    const pending=new Set(nodes.keys());
    let index=0,changed=false;
    for(const row of rows){
      let node=nodes.get(row.id);
      if(!node){
        node=document.createElement("li");
        node.innerHTML='<span class="statusIcon" aria-hidden="true"></span><span class="statusName"></span><span class="statusText"></span><span class="statusShort" aria-hidden="true"></span><progress max="1"></progress>';
        nodes.set(row.id,node);
        node.style.setProperty("--status-color",row.color);
        node.children[0].textContent=row.icon;
        changed=true;
      }
      const current=content.children[index++];
      if(current!==node)content.insertBefore(node,current??null);
      pending.delete(row.id);
      for(const [i,value] of [[1,row.title],[2,row.name],[3,row.short]])if(node.children[i].textContent!==value){
        node.children[i].textContent=value;changed=true;
      }
      if(node.getAttribute("aria-label")!==row.title+" · "+row.name)node.setAttribute("aria-label",row.title+" · "+row.name);
      if(Math.abs(node.lastChild.value-row.progress)>.005)node.lastChild.value=row.progress;
      if(node.lastChild.getAttribute("aria-label")!==row.title)node.lastChild.setAttribute("aria-label",row.title);
    }
    for(const id of pending){nodes.get(id).remove();nodes.delete(id);changed=true;}
    const more=panel.querySelector(".statusMore");
    if(!rows.length){more.hidden=true;return;}
    if(more.textContent!==t("상태 더 보기"))more.textContent=t("상태 더 보기");
    if(rows.length>1){if(changed)scheduleOverflow();}
    else{more.hidden=true;panel.removeAttribute("data-overflow");}
  }
  function scheduleOverflow(){
    if(refreshQueued)return;
    refreshQueued=true;
    requestAnimationFrame(()=>{
      refreshQueued=false;
      for(const panel of [box,preview]){
        if(!panel.getClientRects().length)continue;
        const list=panel.querySelector("ul"),more=panel.querySelector(".statusMore");
        const available=list.clientHeight+(more.hidden?0:more.offsetHeight);
        const overflow=list.scrollHeight>available+1;
        if(more.hidden===overflow)more.hidden=!overflow;
      }
    });
  }
  for(const panel of [box,preview]){
    const list=panel.querySelector("ul");
    panel.querySelector(".statusMore").onclick=()=>{list.scrollTop=list.scrollTop+list.clientHeight>=list.scrollHeight-2?0:list.scrollTop+Math.max(24,list.clientHeight-14);};
  }
  function layout(){
    const p=HudLayout.profile(Settings.hudLayouts),key=HudLayout.type(),area=HudLayout.bounds();
    const next=HudLayout.box(p,area,key),signature=JSON.stringify([next,p.mode,Settings.statusHudOpacity]);
    if(signature!==layoutKey){
      layoutKey=signature;
      liveBounds=next;
      HudLayout.place(box,next,p.mode);
      box.style.opacity=Settings.statusHudOpacity/100;
    }
    if(editor.open){
      if(drag&&drag.screen!==key)drag=null;
      if(!drag){zone=HudLayout.bounds(true);renderDraft();}
    }
    scheduleOverflow();
  }
  function renderDraft(){
    const p=HudLayout.profile(draft),b=HudLayout.box(p,zone);
    HudLayout.place(preview,b,p.mode);
    preset.value=p.preset;mode.value=p.mode;
    hint.textContent=t("HUD 크기 {0} × {1} px",Math.round(b.w),Math.round(b.h));
    scheduleOverflow();
  }
  function addOptions(element,options){
    element.replaceChildren(...Object.entries(options).map(([key,label])=>new Option(t(label),key)));
  }
  function open(){
    if(editor.open)return;
    draft=HudLayout.validate(Settings.hudLayouts);
    drag=null;addOptions(preset,HudLayout.presets);addOptions(mode,HudLayout.modes);
    hint.textContent="—";
    editor.showModal();onOpen?.();zone=HudLayout.bounds(true);
    render(preview,StatusEffects.sample());renderDraft();
  }
  function edit(key,value){
    const screen=HudLayout.type();
    draft[screen]={...HudLayout.profile(draft,screen),[key]:value};
    renderDraft();
  }
  preset.onchange=()=>edit("preset",preset.value);
  mode.onchange=()=>edit("mode",mode.value);
  $("hudEditorReset").onclick=()=>{delete draft[HudLayout.type()];renderDraft();};
  $("hudEditorCancel").onclick=()=>editor.close();
  $("hudEditorSave").onclick=()=>{
    const original=Settings.hudLayouts;
    Settings.hudLayouts=HudLayout.validate(draft);
    if(!saveSettings(true)){Settings.hudLayouts=original;hint.textContent=t("HUD 설정을 저장하지 못했어요.");return;}
    editor.close();layout();window.refreshGameSettings?.();
  };
  // A captured resize gesture can suppress the next synthesized click on touch.
  for(const id of ["hudEditorSave","hudEditorCancel","hudEditorReset"]){
    const control=$(id);
    let start=null;
    control.addEventListener("touchstart",e=>{start=e.touches.length===1?e.touches[0]:null;},{passive:true});
    control.addEventListener("touchcancel",()=>{start=null;});
    control.addEventListener("touchend",e=>{
      const end=e.changedTouches[0],from=start;
      start=null;
      if(!from||from.identifier!==end.identifier||Math.hypot(end.clientX-from.clientX,end.clientY-from.clientY)>10||
         !control.contains(document.elementFromPoint(end.clientX,end.clientY)))return;
      e.preventDefault();
      control.click();
    },{passive:false});
  }
  editor.addEventListener("close",()=>{drag=null;draft=null;onClose?.();});
  for(const grip of preview.querySelectorAll("[data-grip]")){
    const edge=grip.dataset.grip;
    const use=(base,dx,dy)=>{
      const screen=HudLayout.type();
      draft[screen]=HudLayout.fromBox(HudLayout.profile(draft,screen),zone,HudLayout.change(base,zone,edge,dx,dy));
      renderDraft();
    };
    grip.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();grip.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,screen:HudLayout.type(),x:e.clientX,y:e.clientY,box:HudLayout.box(HudLayout.profile(draft),zone),use};
    };
    grip.onkeydown=e=>{
      const steps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      if(!steps[e.key])return;
      e.preventDefault();const [x,y]=steps[e.key],step=e.shiftKey?24:8;
      use(HudLayout.box(HudLayout.profile(draft),zone),x*step,y*step);
    };
  }
  editor.addEventListener("pointermove",e=>{
    if(e.pointerType==="mouse"&&(e.buttons&1)===0)drag=null;
    if(drag?.id===e.pointerId)drag.use(drag.box,e.clientX-drag.x,e.clientY-drag.y);
  });
  for(const event of ["pointerup","pointercancel"]){
    editor.addEventListener(event,e=>{if(drag?.id===e.pointerId){drag=null;layout();}});
  }
  function update(state,active,force=false){
    if(!active||!Settings.statusHud){
      if(!box.hidden){box.hidden=true;render(box,[]);}
      lastState=null;return;
    }
    const acceleration=state.effects.acceleration;
    const accelerationReset=shownAcceleration>0&&acceleration===0;
    if(!force&&!accelerationReset&&lastState===state&&state.elapsed>=lastTime&&state.elapsed-lastTime<.099)return;
    lastState=state;lastTime=state.elapsed;
    shownAcceleration=acceleration;
    const rows=StatusEffects.model(state);
    box.hidden=!rows.length;
    if(rows.length)render(box,rows);
  }
  function reset(){
    const previous=Settings.hudLayouts;
    Settings.hudLayouts={...previous};
    delete Settings.hudLayouts[HudLayout.type()];
    if(!saveSettings(true)){Settings.hudLayouts=previous;return false;}
    layout();return true;
  }
  function bind(opened,closed){
    onOpen=opened;onClose=closed;
    HudLayout.watch(layout);
    const watcher=new ResizeObserver(layout);
    for(const id of ["hud","developerMinimap","touchControls","stickBase","touchButtons"])watcher.observe($(id));
    layout();
  }
  return {bind,open,layout,update,reset,bounds:()=>box.hidden?null:liveBounds,isOpen:()=>editor.open};
})();
