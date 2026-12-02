"use strict";

const RangeRings = (() => {
  const gapPixels=5, maxOffsetPixels=16, maxOffsetUnits=36;
  const tuning=GrowthData.tuning;
  const band=(id,radius,inner,outer)=>({id,radius,inner,outer,offset:0,mask:null});
  let previousScale,previousAttack,previousXp,previousElectric,previousDisruption,previousLayout;

  // Project ordered radii onto the spacing constraints. Removing cumulative
  // spacing turns this into bounded isotonic regression of the nominal radii.
  function spread(rings,gap,limit){
    const blocks=[],distances=[];
    let distance=0;
    for(let i=0;i<rings.length;i++){
      const item=rings[i];
      if(i)distance+=rings[i-1].outer+item.inner+gap;
      distances.push(distance);
      const movable=item.id==="attack"?0:limit;
      const target=item.radius-distance;
      const low=Math.max(Math.min(item.radius,item.inner+1),item.radius-movable)-distance;
      const high=target+movable;
      blocks.push({start:i,end:i,total:target,low,high,value:target});
      while(blocks.length>1&&blocks.at(-2).value>blocks.at(-1).value){
        const right=blocks.pop(),left=blocks.at(-1);
        left.end=right.end;left.total+=right.total;
        left.low=Math.max(left.low,right.low);left.high=Math.min(left.high,right.high);
        if(left.low>left.high)return false;
        left.value=Math.max(left.low,Math.min(left.high,left.total/(left.end-left.start+1)));
      }
    }
    for(const block of blocks)for(let i=block.start;i<=block.end;i++){
      const item=rings[i];item.offset=block.value+distances[i]-item.radius;
    }
    return true;
  }

  // In crowded groups, use complementary arcs while retaining each ring's stroke.
  function separateArcs(rings,gap){
    for(let start=0;start<rings.length;){
      let end=start+1;
      while(end<rings.length){
        const a=rings[end-1],b=rings[end];
        if(b.radius+b.offset-b.inner-(a.radius+a.offset+a.outer)>=gap-1e-7)break;
        end++;
      }
      const count=end-start;
      if(count>1)for(let i=0;i<count;i++){
        const item=rings[start+i],path=new Path2D(),turn=2*Math.PI/(3*count),reach=item.radius+item.offset+item.outer+2;
        for(let repeat=0;repeat<3;repeat++){
          const angle=(repeat*count+i)*turn+.025;
          path.moveTo(0,0);path.arc(0,0,reach,angle,angle+turn-.05);path.closePath();
        }
        item.mask=path;
      }
      start=end;
    }
  }

  function layout(unitsPerPixel,attack,xp,electric,disruption){
    if(previousScale===unitsPerPixel&&previousAttack===attack&&previousXp===xp&&
       previousElectric===electric&&previousDisruption===disruption)return previousLayout;
    previousScale=unitsPerPixel;previousAttack=attack;previousXp=xp;
    previousElectric=electric;previousDisruption=disruption;
    const half=.75*unitsPerPixel;
    const result={attack:attack?band("attack",attack,half,half):null,
      xp:xp?band("xp",xp,half,half):null,
      electric:electric?band("electric",tuning.electricRadius,8,8):null,
      disruption:disruption?band("disruption",tuning.disruptionRadius,7,1):null};
    const rings=Object.values(result).filter(Boolean).sort((a,b)=>a.radius-b.radius);
    const gap=gapPixels*unitsPerPixel,limit=Math.min(maxOffsetUnits,maxOffsetPixels*unitsPerPixel);
    if(!spread(rings,gap,limit)){
      spread(rings,0,limit);
      separateArcs(rings,gap);
    }
    return previousLayout=result;
  }
  const radius=ring=>ring.radius+ring.offset;
  function trace(ctx,r){ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);}
  return {layout,radius,trace};
})();
