"use strict";

const HudLayout = (() => {
  const coarse=matchMedia("(pointer: coarse)"),portrait=matchMedia("(orientation: portrait)");
  const presets={right:"오른쪽 위",left:"왼쪽 위",custom:"사용자 지정"};
  const modes={auto:"자동",icons:"아이콘 중심",list:"목록 중심"};
  const types=["desktop","landscape","portrait"];
  const defaults={preset:"right",mode:"auto",x:1,y:0,width:null,height:null};
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const norm=(n,fallback)=>Number.isFinite(n)?clamp(n,0,1):fallback;
  function validate(value){
    const out={};
    for(const type of types){
      const p=value?.[type];
      if(!p||typeof p!=="object"||Array.isArray(p))continue;
      out[type]={preset:Object.hasOwn(presets,p.preset)?p.preset:defaults.preset,
        mode:Object.hasOwn(modes,p.mode)?p.mode:defaults.mode,x:norm(p.x,1),y:norm(p.y,0),
        width:norm(p.width,null),height:norm(p.height,null)};
    }
    return out;
  }
  const type=()=>coarse.matches?(portrait.matches?"portrait":"landscape"):"desktop";
  const profile=(profiles,key=type())=>profiles[key]??defaults;
  function bounds(editing=false){
    const visual=window.visualViewport, root=getComputedStyle(document.documentElement);
    const safe=side=>Math.max(8,parseFloat(root.getPropertyValue("--safe-"+side))||0);
    const width=visual?.width||innerWidth,height=visual?.height||innerHeight,x=visual?.offsetLeft||0,y=visual?.offsetTop||0;
    let left=x+safe("left"),right=x+width-safe("right");
    const topLimit=y+safe("top");
    const hud=document.getElementById("hud"),map=document.getElementById("developerMinimap");
    const hudBottom=hud.getBoundingClientRect().bottom;
    let top=Math.max(topLimit+52,hudBottom+8);
    let bottom=y+height-safe("bottom");
    if(coarse.matches){
      const stick=document.getElementById("stickBase"),buttons=document.getElementById("touchButtons");
      const stickRect=stick.getBoundingClientRect(),buttonRect=buttons.getBoundingClientRect();
      if(stickRect.height)bottom=Math.min(bottom,stickRect.top-7,buttonRect.height?buttonRect.top-7:bottom);
      else{
        const h=Math.max(Math.min(height*.28,132*Settings.stickSize/100),2*Math.max(44,Math.min(64*Settings.buttonSize/100,height*.14))+12);
        bottom-=Math.min(height*.43,h+20);
      }
      if(portrait.matches)bottom=Math.min(bottom,document.getElementById("health").getBoundingClientRect().top-7);
    }else bottom-=50;
    if(!map.hidden&&!editing){
      const rect=map.getBoundingClientRect();
      if(bottom-rect.bottom>=180)top=Math.max(top,rect.bottom+8);
      else if(right-rect.right>=134)left=rect.right+8;
      else if(rect.left-left>=134)right=Math.min(right,rect.left-8,coarse.matches?x+width/2-8:right);
      else if(rect.bottom<bottom-66)top=Math.max(top,rect.bottom+8);
    }
    const footer=editing?document.getElementById("hudEditorToolbar").getBoundingClientRect():null;
    if(footer?.height)top=Math.max(top,footer.bottom+8);
    top=clamp(top,topLimit,Math.max(topLimit,bottom-58));
    return {left,top,width:Math.max(1,right-left),height:Math.max(1,bottom-top)};
  }
  function box(p,zone,key=type()){
    const widths={desktop:256,landscape:224,portrait:184}, heights={desktop:224,landscape:155,portrait:175};
    const w=clamp(p.width===null?widths[key]:zone.width*p.width,Math.min(126,zone.width),zone.width);
    const h=clamp(p.height===null?heights[key]:zone.height*p.height,Math.min(72,zone.height),zone.height);
    return {x:zone.left+(zone.width-w)*(p.preset==="left"?0:p.preset==="right"?1:p.x),
      y:zone.top+(zone.height-h)*(p.preset==="custom"?p.y:0),w,h};
  }
  function fromBox(p,zone,b){
    return {...p,preset:"custom",x:zone.width>b.w?norm((b.x-zone.left)/(zone.width-b.w),0):0,
      y:zone.height>b.h?norm((b.y-zone.top)/(zone.height-b.h),0):0,
      width:Math.min(1,b.w/zone.width),height:Math.min(1,b.h/zone.height)};
  }
  function change(b,zone,edge,dx,dy){
    const right=zone.left+zone.width,bottom=zone.top+zone.height;
    const minW=Math.min(126,zone.width),minH=Math.min(72,zone.height);
    let x=b.x,y=b.y,w=b.w,h=b.h;
    if(edge==="move")return {x:clamp(x+dx,zone.left,right-w),y:clamp(y+dy,zone.top,bottom-h),w,h};
    if(edge.includes("w")){x=clamp(x+dx,zone.left,b.x+b.w-minW);w=b.x+b.w-x;}
    if(edge.includes("e"))w=clamp(w+dx,minW,right-x);
    if(edge.includes("n")){y=clamp(y+dy,zone.top,b.y+b.h-minH);h=b.y+b.h-y;}
    if(edge.includes("s"))h=clamp(h+dy,minH,bottom-y);
    return {x,y,w,h};
  }
  function place(node,b,mode){
    node.style.left=b.x+"px";node.style.top=b.y+"px";node.style.width=b.w+"px";node.style.height=b.h+"px";
    node.dataset.mode=mode;
  }
  function watch(callback){
    coarse.addEventListener("change",callback);portrait.addEventListener("change",callback);
    addEventListener("resize",callback);visualViewport?.addEventListener("resize",callback);visualViewport?.addEventListener("scroll",callback);
  }
  return {presets,modes,defaults,validate,type,profile,bounds,box,fromBox,change,place,watch};
})();
