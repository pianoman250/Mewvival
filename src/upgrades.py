import random
from config import PLAYER_SPEED, PLAYER_MAX_HP

UPGRADE_TYPES = {
    'familiar': dict(name='Familiar', category='auxiliary', stat='summon_count', value=1, operation='add', weight=100, max_stack=None),
    'pulse': dict(name='Pulse', category='auxiliary', stat='pulse_damage', value=15, operation='add', weight=100, max_stack=None),
    'power': dict(name='Power', category='weapon', stat='damage', value=.10, operation='percent_add', weight=100, max_stack=None),
    'haste': dict(name='Haste', category='weapon', stat='attack_speed', value=.10, operation='percent_add', weight=100, max_stack=None),
    'reach': dict(name='Reach', category='weapon', stat='attack_range', value=.10, operation='percent_add', weight=100, max_stack=None),
    'velocity': dict(name='Velocity', category='weapon', stat='projectile_speed', value=.10, operation='percent_add', weight=100, max_stack=None),
    'vitality': dict(name='Vitality', category='player', stat='max_hp', value=.10, operation='percent_add', weight=100, max_stack=None),
    'speed': dict(name='Speed', category='player', stat='movement_speed', value=.05, operation='percent_add', weight=100, max_stack=None),
    'magnet': dict(name='Magnet', category='player', stat='collection_range', value=.15, operation='percent_add', weight=100, max_stack=None),
    'wisdom': dict(name='Wisdom', category='player', stat='xp_multiplier', value=.10, operation='percent_add', weight=100, max_stack=None),
    'regeneration': dict(name='Regeneration', category='player', stat='regeneration', value=.5, operation='add', weight=100, max_stack=None),
}

def stacks(s, key):
    return (s.main_weapon['upgrades'] if UPGRADE_TYPES[key]['category']=='weapon' else s.auxiliary_upgrades if UPGRADE_TYPES[key]['category']=='auxiliary' else s.passive_upgrades).get(key,0)

def stat(s, category, name, base):
    flat=percent=0.
    for key,u in UPGRADE_TYPES.items():
        if u['category']==category and u['stat']==name:
            amount=stacks(s,key)*u['value']
            if u['operation']=='add': flat+=amount
            else: percent+=amount
    return base*(1+percent)+flat

def offer(s):
    if not s.pending_upgrades or s.upgrade_choices: return
    pool=[k for k,u in UPGRADE_TYPES.items() if u['weight']>0 and (u['max_stack'] is None or stacks(s,k)<u['max_stack'])]
    for category in ('weapon','auxiliary'):
        subset=[k for k in pool if UPGRADE_TYPES[k]['category']==category]
        if subset:
            k=random.choices(subset,weights=[UPGRADE_TYPES[k]['weight'] for k in subset])[0]
            pool.remove(k); s.upgrade_choices.append(k)
    while pool and len(s.upgrade_choices)<3:
        k=random.choices(pool,weights=[UPGRADE_TYPES[k]['weight'] for k in pool])[0]
        pool.remove(k); s.upgrade_choices.append(k)
    if not s.upgrade_choices: s.pending_upgrades=0

def choose(s,index):
    if not s.pending_upgrades or not 0<=index<len(s.upgrade_choices): return False
    k=s.upgrade_choices[index]; u=UPGRADE_TYPES[k]
    target=s.main_weapon['upgrades'] if u['category']=='weapon' else s.auxiliary_upgrades if u['category']=='auxiliary' else s.passive_upgrades
    target[k]=target.get(k,0)+1
    p=s.player; old=p['max_hp']; p['max_hp']=stat(s,'player','max_hp',PLAYER_MAX_HP)
    p['hp']=min(p['max_hp'],p['hp']+p['max_hp']-old)
    p['speed']=stat(s,'player','movement_speed',PLAYER_SPEED)
    p['regeneration']=stat(s,'player','regeneration',0)
    s.pending_upgrades-=1; s.upgrade_choices.clear(); offer(s)
    return True
