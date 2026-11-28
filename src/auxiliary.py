import math
from config import MAP_WIDTH, MAP_HEIGHT
from state import clamp
from projectiles import spawn_projectile
import effects

AUXILIARY_TYPES = {
    'familiar': dict(damage=10, attack_speed=1., attack_range=350,
                     projectile_speed=800, follow_speed=650, radius=8,
                     color=(85,191,139)),
    'pulse': dict(damage=15, attack_speed=.5, attack_range=120,
                  duration=.3, color=(178,155,229)),
}

def update(s, dt):
    p=s.player; c=AUXILIARY_TYPES['familiar']
    count=s.auxiliary_upgrades.get('familiar',0)
    while len(s.familiars)<count:
        s.familiars.append(dict(x=p['x'],y=p['y'],prev_x=p['x'],prev_y=p['y'],cooldown=0.))
    dx=p['x']-p['prev_x']; dy=p['y']-p['prev_y']
    if dx or dy: s.follow_angle=math.atan2(dy,dx)
    for i,f in enumerate(s.familiars):
        row=i//5; slot=i%5; slots=min(5,count-row*5)
        angle=s.follow_angle+math.pi+(slot-(slots-1)/2)*.48
        distance=42+row*22
        tx=clamp(p['x']+math.cos(angle)*distance,c['radius'],MAP_WIDTH-c['radius'])
        ty=clamp(p['y']+math.sin(angle)*distance,c['radius'],MAP_HEIGHT-c['radius'])
        dx,dy=tx-f['x'],ty-f['y']; d=math.hypot(dx,dy)
        if d:
            step=min(d,c['follow_speed']*dt); f['x']+=dx/d*step; f['y']+=dy/d*step
        f['cooldown']=max(0.,f['cooldown']-dt)
        if not s.attack_enabled or f['cooldown']>1e-9: continue
        target=None; best=c['attack_range']**2
        for e in s.enemies:
            d=(e['x']-f['x'])**2+(e['y']-f['y'])**2
            if e['hp']>0 and d<=best: target=e; best=d
        if target is not None:
            definition=dict(stats=dict(damage=c['damage'],attack_range=c['attack_range'],projectile_speed=c['projectile_speed'],pierce=0),graphics=dict(projectile=dict(radius=3,color=c['color'],border_color=(170,240,200),border_width=1)))
            spawn_projectile(s,f['x'],f['y'],math.atan2(target['y']-f['y'],target['x']-f['x']),definition)
            f['cooldown']=1/c['attack_speed']
    c=AUXILIARY_TYPES['pulse']; count=s.auxiliary_upgrades.get('pulse',0)
    for wave in s.pulse_waves: wave['age']+=dt
    s.pulse_waves[:]=[w for w in s.pulse_waves if w['age']<c['duration']]
    if not count or not s.attack_enabled: return
    s.pulse_cooldown=max(0.,s.pulse_cooldown-dt)
    if s.pulse_cooldown>1e-9: return
    s.pulse_cooldown=1/c['attack_speed']
    s.pulse_waves.append(dict(x=p['x'],y=p['y'],age=0.))
    for e in s.enemies:
        if e['hp']>0 and (e['x']-p['x'])**2+(e['y']-p['y'])**2 <= (c['attack_range']+e['graphics']['radius'])**2:
            damage=min(e['hp'],c['damage']*count); e['hp']-=damage; effects.hit(s,e,damage)
