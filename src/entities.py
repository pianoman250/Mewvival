import math, random, copy
from config import *
from state import clamp
SLOW_FIELD_RANGE = 190
SLOW_FIELD_PER_STACK = 0.10
SLOW_FIELD_MAX = 0.50

def radius(e): return e['graphics']['radius']

def clamp_enemy(e):
    r=radius(e)
    mx=max(r,e['collision']['width']/2)
    my=max(r,e['collision']['height']/2)
    e['x']=clamp(e['x'],mx,MAP_WIDTH-mx)
    e['y']=clamp(e['y'],my,MAP_HEIGHT-my)

def spawn(s,kind,x,y):
    e=copy.deepcopy(ENEMY_TYPES[kind])
    e.update(type=kind,hp=e['max_hp'],x=x,y=y,far_timer=0.)
    clamp_enemy(e)
    e.update(prev_x=e['x'],prev_y=e['y'])
    e['uid']=s.next_uid; s.next_uid+=1
    s.enemies.append(e)

def spawn_many(s,count):
    for _ in range(count):
        a=random.uniform(0,math.tau); d=random.uniform(400,1200)
        spawn(s,'normal',s.player['x']+math.cos(a)*d,s.player['y']+math.sin(a)*d)

def reset(s):
    s.player.update(facing_x=0.0,facing_y=1.0,attack_facing_x=0.0,attack_facing_y=1.0,attack_release_timer=0.0,x=MAP_WIDTH/2,y=MAP_HEIGHT/2,hp=PLAYER_MAX_HP,max_hp=PLAYER_MAX_HP,speed=PLAYER_SPEED,regeneration=0.,damage_timer=0.,level=1,xp=0.)
    s.enemies.clear(); s.projectiles.clear(); s.xp_gems.clear(); s.next_uid=0; s.kills=0; s.reset_debug()
    s.passive_upgrades.clear(); s.auxiliary_upgrades.clear()
    from weapons import equip
    equip(s); s.pending_upgrades=0; s.upgrade_choices.clear()
    s.familiars.clear(); s.emp_fields.clear(); s.emp_cooldown=0.; s.slow_field_active=False; s.follow_angle=0.
    s.elapsed_ticks=0; s.spawn_credit=0.; s.damage_texts.clear(); s.show_upgrade_status=False
    s.snapshot_positions(); s.update_camera()

def update_player(s,dx,dy,dt):
    p=s.player; length=math.hypot(dx,dy)
    if length:
        dx/=length; dy/=length
        p['facing_x'],p['facing_y']=dx,dy
    p['x']=clamp(p['x']+dx*p['speed']*dt,p['radius'],MAP_WIDTH-p['radius'])
    p['y']=clamp(p['y']+dy*p['speed']*dt,p['radius'],MAP_HEIGHT-p['radius'])

def active(s,e):
    x,y=e['x'],e['y']; p=s.player; c=s.camera
    if (x-p['x'])**2+(y-p['y'])**2<=COLLISION_RANGE**2: return True
    m=COLLISION_MARGIN+max(radius(e),e['collision']['width']/2,e['collision']['height']/2)
    return c['x']-m<=x<=c['x']+s.view_width+m and c['y']-m<=y<=c['y']+s.view_height+m

def move(s,e,dt):
    dx=s.player['x']-e['x']; dy=s.player['y']-e['y']; d=math.hypot(dx,dy)
    minimum=s.player['radius']+radius(e)
    if d>minimum:
        speed=e['speed']
        slow_level=s.auxiliary_upgrades.get('slow_field',0)
        if slow_level and d <= SLOW_FIELD_RANGE:
            slow=min(SLOW_FIELD_MAX, slow_level*SLOW_FIELD_PER_STACK)
            speed *= (1.0-slow)
        step=min(speed*dt,d-minimum)
        e['x']+=dx/d*step; e['y']+=dy/d*step
    clamp_enemy(e)

def update_enemies(s,dt):
    for e in s.enemies:
        e['far_timer']+=dt
        if active(s,e) or e['far_timer']>=FAR_UPDATE_INTERVAL:
            move(s,e,e['far_timer']); e['far_timer']=0.

def update_damage(s,dt):
    p=s.player; p['damage_timer']=max(0,p['damage_timer']-dt)
    if p['damage_timer']>0: return
    for e in s.enemies:
        if (p['x']-e['x'])**2+(p['y']-e['y'])**2<=(p['radius']+radius(e)+.001)**2:
            damage=e['contact_damage']*(1.0-min(0.75,s.passive_upgrades.get('damage_reduction',0)*0.05))
            p['hp']=max(0,p['hp']-damage); p['damage_timer']=PLAYER_DAMAGE_COOLDOWN
            try:
                import audio
                audio.play('cat_hurt')
            except Exception:
                pass
            break
