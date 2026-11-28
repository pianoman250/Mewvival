import math
import upgrades
from weapon_types import WEAPON_TYPES
from projectiles import spawn_projectile

def equip(s, kind='magic_staff'):
    s.main_weapon = {'type': kind, 'cooldown': 0., 'upgrades': {}}

def effective_stats(s):
    base=WEAPON_TYPES[s.main_weapon['type']]['stats']
    return {k: upgrades.stat(s,'weapon',k,v) if k in ('damage','attack_speed','attack_range','projectile_speed') else v for k,v in base.items()}

def update(s, dt):
    w=s.main_weapon; definition=WEAPON_TYPES[w['type']]; stats=effective_stats(s); definition=dict(definition,stats=stats)
    w['cooldown']=max(0.,w['cooldown']-dt)
    if w['cooldown']>1e-9 or stats['attack_speed']<=0: return
    p=s.player; target=None; best=stats['attack_range']**2
    for e in s.enemies:
        d=(e['x']-p['x'])**2+(e['y']-p['y'])**2
        if d<=best: best=d; target=e
    if target is None: return
    angle=math.atan2(target['y']-p['y'],target['x']-p['x'])
    count=stats['projectile_count']
    for i in range(count):
        offset=math.radians(stats['spread'])*(i/(count-1)-.5) if count>1 else 0
        spawn_projectile(s,p['x'],p['y'],angle+offset,definition)
    w['cooldown']=1/stats['attack_speed']
