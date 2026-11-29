import math
import effects
from experience import spawn_gem
from config import MAP_WIDTH, MAP_HEIGHT

def spawn_projectile(s,x,y,angle,definition):
    stats=definition['stats']; speed=stats['projectile_speed']
    s.projectiles.append(dict(x=x,y=y,prev_x=x,prev_y=y,vx=math.cos(angle)*speed,
        vy=math.sin(angle)*speed,remaining=stats['attack_range'],damage=stats['damage'],
        pierce=stats['pierce'],graphics=definition['graphics']['projectile'],hit_ids=set()))

def update(s,dt):
    survivors=[]
    for b in s.projectiles:
        x,y=b['x'],b['y']; dx,dy=b['vx']*dt,b['vy']*dt
        length=math.hypot(dx,dy)
        if length<=0: continue
        factor=min(1.,b['remaining']/length); dx*=factor; dy*=factor
        a=dx*dx+dy*dy; hits=[]
        for e in s.enemies:
            if e['hp']<=0 or e['uid'] in b['hit_ids']: continue
            ox=x-e['x']; oy=y-e['y']; r=b['graphics']['radius']+e['graphics']['radius']
            c=ox*ox+oy*oy-r*r
            if c<=0: t=0.
            elif a>0:
                dot=ox*dx+oy*dy; disc=dot*dot-a*c
                if disc<0: continue
                t=(-dot-math.sqrt(disc))/a
                if not 0<=t<=1: continue
            else: continue
            hits.append((t,e))
        consumed=False
        for _,e in sorted(hits,key=lambda pair:pair[0]):
            damage_value=b['damage']
            try:
                from state import clamp
                import random
                crit=s.passive_upgrades.get('critical',0)*0.10
                if random.random()<crit: damage_value*=2.0
            except Exception:
                pass
            damage=min(e['hp'],damage_value)
            e['hp']=max(0,e['hp']-damage_value); b['hit_ids'].add(e['uid'])
            effects.hit(s,e,damage)
            if b['pierce']<=0: consumed=True; break
            b['pierce']-=1
        b['x']=x+dx; b['y']=y+dy; b['remaining']-=length*factor
        if not consumed and b['remaining']>1e-9 and 0<=b['x']<=MAP_WIDTH and 0<=b['y']<=MAP_HEIGHT: survivors.append(b)
    s.projectiles[:]=survivors
    for e in s.enemies:
        if e['hp']<=0:
            spawn_gem(s,e['x'],e['y'],xp=e['xp_reward']); s.kills+=1
            heal=s.passive_upgrades.get('kill_heal',0)*1
            if heal: s.player['hp']=min(s.player['max_hp'],s.player['hp']+heal)
            try:
                import audio
                audio.play('kill')
            except Exception:
                pass
    s.enemies[:]=[e for e in s.enemies if e['hp']>0]
