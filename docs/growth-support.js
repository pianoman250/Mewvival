"use strict";

const GrowthSupport = (() => {
  const { tuning:f, reconCooldown } = GrowthData;
  const colors={collection_drone:"#62d6b0",recon_drone:"#ffad59"};
  const idleX=48,idleY=24, innerRadius=85, outerStandbyRadius=145;
  const droneHalfSize=26, skinClearance=6, visualFollow=14;
  const idleRadius=scale=>Math.max(innerRadius,39*scale+skinClearance);
  const outerRadius=scale=>Math.max(outerStandbyRadius,idleRadius(scale)+24*scale+3);
  function create(){return {collection:null,recon:null,repulsionNext:0,healingNext:0,repulsionFx:null,healingFx:null};}
  function clearRecon(state){
    const d=state.support.recon;
    if(d?.cargo){
      const item=d.cargo;
      item.x=d.x;item.y=d.y;item.attract=false;state.mapItems.items.push(item);
    }
    state.support.recon=null;
  }
  function setRank(state,id,previous){
    const a=state.support,p=state.p,now=state.elapsed;
    if(!state.stacks[id]){
      if(id==="collection_drone")a.collection=null;
      else if(id==="recon_drone")clearRecon(state);
      else if(id==="repulsion_field"){a.repulsionNext=0;a.repulsionFx=null;}
      else if(id==="healing_field"){a.healingNext=0;a.healingFx=null;}
      return;
    }
    if(id==="collection_drone"&&!a.collection)a.collection={x:p.x+48,y:p.y+24,scan:now,target:null};
    if(id==="recon_drone"){
      const cadence=reconCooldown[state.stacks[id]-1];
      if(!a.recon)a.recon={x:p.x-48,y:p.y+24,ready:now+cadence,scan:now,target:null,cargo:null};
      else if(previous && !a.recon.target && !a.recon.cargo)a.recon.ready=Math.max(now,a.recon.ready+cadence-reconCooldown[previous-1]);
    }
    if(id==="repulsion_field"){
      const period=GrowthEffects.rank(state,id);
      if(!previous)a.repulsionNext=now+period;
      else if(state.stacks[id]>previous)a.repulsionNext=Math.min(a.repulsionNext,now+period);
      else a.repulsionNext=Math.max(now,a.repulsionNext+period-GrowthData.value(id,previous));
    }
    if(id==="healing_field"&&!previous)a.healingNext=now+f.healFieldPeriod;
  }
  function move(drone,x,y,step,reach){
    const dx=x-drone.x,dy=y-drone.y, distance=Math.hypot(dx,dy);
    if(distance>0){
      const portion=Math.min(1,step/distance);
      drone.x+=dx*portion;drone.y+=dy*portion;
    }
    return distance<=step+reach;
  }
  function inView(gem,view){
    return gem.x>=view.x&&gem.x<=view.x+view.width&&gem.y>=view.y&&gem.y<=view.y+view.height;
  }
  function nearest(objs,drone,valid){
    let best=null,dist=Infinity;
    for(const obj of objs){
      if(!valid(obj))continue;
      const d=(obj.x-drone.x)**2+(obj.y-drone.y)**2;
      if(d<dist){dist=d;best=obj;}
    }
    return best;
  }
  function collect(state,view,dt,grant){
    const d=state.support.collection,p=state.p,now=state.elapsed;
    const valid=g=>!g.removed&&!g.attract&&inView(g,view);
    if(d.target&&!valid(d.target)){d.target=null;d.scan=now;}
    if(!d.target&&now>=d.scan){d.target=nearest(state.gems,d,valid);d.scan=now+f.collectionScan;}
    const speed=GrowthEffects.rank(state,"collection_drone")*dt;
    if(d.target){
      if(move(d,d.target.x,d.target.y,speed,f.droneReach)){
        d.target.removed=true;grant(d.target);
        d.target=null;d.scan=now;
      }
    }else move(d,p.x+idleX,p.y+idleY,speed,0);
  }
  function recon(state,dt,deliver){
    const d=state.support.recon,p=state.p,now=state.elapsed,itemList=state.mapItems.items;
    const speed=GrowthEffects.rank(state,"recon_drone")*dt;
    if(d.cargo){
      if(move(d,p.x,p.y,speed,f.droneDelivery)){
        deliver(d.cargo);d.cargo=null;
        d.ready=now+reconCooldown[state.stacks.recon_drone-1];
      }
      return;
    }
    if(d.target&&!itemList.includes(d.target)){d.target=null;d.scan=now;}
    if(!d.target&&now>=d.ready&&now>=d.scan){
      d.target=nearest(itemList,d,()=>true);d.scan=now+f.reconIdleScan;
    }
    if(d.target){
      if(move(d,d.target.x,d.target.y,speed,f.droneReach)){
        const index=itemList.indexOf(d.target);
        if(index>=0){d.cargo=d.target;itemList.splice(index,1);}
        d.target=null;
      }
    }else d.returning=!move(d,p.x-idleX,p.y+idleY,speed,0);
  }
  function updateDrones(state,view,dt,grant,deliver){
    if(state.support.recon)recon(state,dt,deliver);
    if(state.support.collection)collect(state,view,dt,grant);
  }
  function updateFields(state,map,heal){
    const now=state.elapsed,p=state.p,a=state.support;
    if(a.repulsionFx&&now-a.repulsionFx.at>=f.repulsionFx)a.repulsionFx=null;
    if(a.healingFx&&now-a.healingFx.at>=f.healingFx)a.healingFx=null;
    const repel=a.repulsionNext>0&&now+1e-9>=a.repulsionNext;
    const restore=a.healingNext>0&&now+1e-9>=a.healingNext;
    if(!repel&&!restore)return;
    if(repel){a.repulsionNext=now+GrowthEffects.rank(state,"repulsion_field");a.repulsionFx={x:p.x,y:p.y,at:now};}
    const amount=restore?GrowthEffects.rank(state,"healing_field"):0;
    if(restore){a.healingNext=now+f.healFieldPeriod;a.healingFx={x:p.x,y:p.y,at:now};heal(amount);}
    for(const enemy of state.enemies){
      if(enemy.hp<=0)continue;
      let dx=enemy.x-p.x,dy=enemy.y-p.y;
      const distance=Math.hypot(dx,dy);
      if(distance>f.fieldRadius+enemy.radius-EnemyTypes.baseRadius)continue;
      if(restore)enemy.hp=Math.min(enemy.maxHp,enemy.hp+amount);
      if(repel){
        if(!distance){dx=1;dy=0;}
        const step=f.repulsionDistance/(distance||1);
        enemy.x+=dx*step;enemy.y+=dy*step;
        EnemySimulation.clampEnemy(enemy,map);
      }
    }
  }
  function draw(ctx,state,view,scale,droneImage,items,profiler){
    const a=state.support;
    for(const [id,d] of [["collection_drone",a.collection],["recon_drone",a.recon]]){
      if(!d)continue;
      const half=droneHalfSize*scale, side=id==="collection_drone"?-1:1;
      const inMission=d.target||d.cargo;
      const targetX=inMission?d.x:state.p.x+side*idleRadius(scale),targetY=inMission?d.y:state.p.y;
      const blend=1-Math.exp(-visualFollow*Math.max(0,state.elapsed-(d.drawAt??state.elapsed)));
      if(Boolean(inMission)!==d.drawMission){
        d.offsetX=(d.drawX??targetX)-targetX;d.offsetY=(d.drawY??targetY)-targetY;
        d.drawMission=Boolean(inMission);
      }
      d.drawAt=state.elapsed;
      if(inMission){
        d.offsetX*=1-blend;d.offsetY*=1-blend;
        d.drawX=targetX+d.offsetX;d.drawY=targetY+d.offsetY;
      }else{
        d.drawX=(d.drawX??targetX)+(targetX-(d.drawX??targetX))*blend;
        d.drawY=(d.drawY??targetY)+(targetY-(d.drawY??targetY))*blend;
      }
      const x=d.drawX,y=d.drawY;
      if(x+half<view.x||x-half>view.x+view.width||y+half*1.7<view.y||y-half>view.y+view.height)continue;
      ctx.save();
      if(droneImage?.complete&&droneImage.naturalWidth){
        profiler?.countImageDraw();ctx.drawImage(droneImage,x-half,y-half,2*half,2*half);
      }
      ctx.strokeStyle=colors[id];ctx.fillStyle=colors[id];ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(x,y,half*.77,0,Math.PI*2);ctx.stroke();
      ctx.beginPath();ctx.arc(x,y+half*.73,3*scale,0,Math.PI*2);ctx.fill();
      const cargo=d.cargo&&items[d.cargo.kind];
      if(cargo?.complete&&cargo.naturalWidth){
        profiler?.countImageDraw();ctx.drawImage(cargo,x-half*.4,y+half*.7,half*.8,half*.8);
      }else if(d.cargo)MapItems.drawIcon(ctx,d.cargo.kind,x,y+half,half*.8);
      ctx.restore();
    }
    if(state.stacks.shield&&state.effects.shield>0){
      ctx.save();ctx.strokeStyle="#9dcfff";ctx.fillStyle="#5799d4";ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(state.p.x,state.p.y,32*scale,0,Math.PI*2);
      ctx.globalAlpha=.13;ctx.fill();ctx.globalAlpha=.6;ctx.stroke();ctx.restore();
    }
  }
  function drawDetection(ctx,state,view,screenW,screenH,scaleX,scaleY,icons,layout){
    const range=GrowthEffects.rank(state,"item_detection");
    if(!range||!state.mapItems.items.length)return;
    const p=state.p;
    ctx.save();ctx.setTransform(1,0,0,1,0,0);
    const pixel=screenH/(layout.height||screenH);
    const padX=36*pixel, top=Math.min(screenH*.43,layout.top*pixel), bottom=Math.max(screenH*.58,screenH-layout.bottom*pixel);
    const left=Math.min(screenW*.4,padX+layout.left*pixel),right=Math.max(screenW*.6,screenW-padX-layout.right*pixel),midX=screenW/2,midY=(top+bottom)/2;
    ctx.font="700 "+Math.round(12*pixel)+"px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
    let previous=null;
    for(const item of state.mapItems.items){
      if(inView(item,view))continue;
      const dx=item.x-p.x,dy=item.y-p.y,d=Math.hypot(dx,dy);
      if(d>range)continue;
      const vx=dx*scaleX,vy=dy*scaleY, angle=Math.atan2(vy,vx);
      const k=Math.min(vx>0?(right-midX)/vx:vx<0?(left-midX)/vx:Infinity,vy>0?(bottom-midY)/vy:vy<0?(top-midY)/vy:Infinity);
      let x=midX+vx*k,y=midY+vy*k;
      if(previous&&Math.hypot(x-previous.x,y-previous.y)<68*pixel){
        if(Math.abs(vx)>Math.abs(vy))y=y+42*pixel>bottom?y-42*pixel:y+42*pixel;
        else x=x+70*pixel>right?x-70*pixel:x+70*pixel;
      }
      previous={x,y};
      ctx.fillStyle="#142230";ctx.beginPath();ctx.roundRect(x-32*pixel,y-15*pixel,64*pixel,30*pixel,6*pixel);ctx.fill();
      ctx.save();ctx.translate(x-25*pixel,y);ctx.rotate(angle);ctx.fillStyle=item.kind==="medkit"?"#a8f18b":"#83caff";
      ctx.beginPath();ctx.moveTo(4*pixel,0);ctx.lineTo(-3*pixel,-4*pixel);ctx.lineTo(-3*pixel,4*pixel);ctx.fill();ctx.restore();
      const image=icons[item.kind];
      if(image?.complete&&image.naturalWidth)ctx.drawImage(image,x-18*pixel,y-8*pixel,16*pixel,16*pixel);
      else MapItems.drawIcon(ctx,item.kind,x-10*pixel,y,15*pixel);
      ctx.fillStyle="#e4edf6";ctx.fillText(WorldUnits.distance(Math.round(d/10)*10),x+14*pixel,y);
    }
    ctx.restore();
  }
  return {create,setRank,updateDrones,updateFields,draw,drawDetection,idleRadius,outerRadius};
})();
