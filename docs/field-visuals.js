"use strict";

const FieldVisuals = (() => {
  const colors={electric:"#82dcff",disruption:"#ba8bff",repulsion:"#ffd45e",healing:"#64ee9c"};
  const electricHz=15;
  const electricSegments=64, electricJitter=5;
  const dashOuter=[9,6], dashInner=[3,5];
  let sample=-1, outline, lastRadius;
  function electricPath(now,baseRadius){
    const step=Math.floor(now*electricHz);
    if(step===sample&&baseRadius===lastRadius)return outline;
    sample=step;lastRadius=baseRadius;
    let seed=(step+1)*11701;
    const shape=new Path2D();
    for(let i=0;i<electricSegments;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const radius=baseRadius+(seed/4294967296*2-1)*electricJitter;
      const angle=i*2*Math.PI/electricSegments,x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
      if(i===0)shape.moveTo(x,y);
      else shape.lineTo(x,y);
    }
    shape.closePath();outline=shape;
    return shape;
  }
  const visible=(view,x,y,r)=>x+r>=view.x&&x-r<=view.x+view.width&&y+r>=view.y&&y-r<=view.y+view.height;
  function ring(ctx,x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);}
  function pulse(ctx,data,now,duration,color,opacity,healing,view){
    const radius=GrowthData.tuning.fieldRadius;
    if(!data||!visible(view,data.x,data.y,radius+8))return;
    const age=(now-data.at)/duration;
    if(age<0||age>=1)return;
    ctx.globalAlpha=opacity*(1-age)*.86;ctx.strokeStyle=color;ctx.lineWidth=3;
    ring(ctx,data.x,data.y,radius*Math.max(.15,age));ctx.stroke();
    if(healing){
      ctx.lineWidth=3;ctx.lineCap="round";ctx.beginPath();
      for(let i=-1;i<=1;i++){
        const x=data.x+i*34,y=data.y+age*(-20-Math.abs(i)*15);
        ctx.moveTo(x-5,y);ctx.lineTo(x+5,y);ctx.moveTo(x,y-5);ctx.lineTo(x,y+5);
      }
      ctx.stroke();
    }
  }
  function draw(ctx,state,view,opacity,rings){
    const {x,y}=state.p,now=state.elapsed,a=state.support;
    const {electric,disruption}=rings;
    ctx.save();
    if(electric&&visible(view,x,y,RangeRings.radius(electric)+electric.outer)){
      const radius=RangeRings.radius(electric);
      ctx.save();ctx.translate(x,y);
      RangeRings.trace(ctx,radius);
      ctx.fillStyle=colors.electric;ctx.globalAlpha=opacity*.03;ctx.fill();
      if(electric.mask)ctx.clip(electric.mask);
      const path=electricPath(now,radius);
      ctx.strokeStyle=colors.electric;ctx.globalAlpha=opacity*.27;ctx.lineWidth=6;ctx.stroke(path);
      ctx.strokeStyle="#d9f6ff";ctx.globalAlpha=opacity*.9;ctx.lineWidth=1.8;ctx.stroke(path);
      ctx.restore();
    }
    if(disruption&&visible(view,x,y,RangeRings.radius(disruption)+disruption.outer)){
      const radius=RangeRings.radius(disruption);
      ctx.save();ctx.translate(x,y);
      if(disruption.mask)ctx.clip(disruption.mask);
      ctx.strokeStyle=colors.disruption;ctx.globalAlpha=opacity*.82;ctx.lineWidth=2;
      ctx.setLineDash(dashOuter);RangeRings.trace(ctx,radius);ctx.stroke();
      ctx.setLineDash(dashInner);RangeRings.trace(ctx,radius-6);ctx.stroke();
      ctx.restore();
    }
    pulse(ctx,a.repulsionFx,now,GrowthData.tuning.repulsionFx,colors.repulsion,opacity,false,view);
    pulse(ctx,a.healingFx,now,GrowthData.tuning.healingFx,colors.healing,opacity,true,view);
    ctx.restore();
  }
  return {draw,colors};
})();
