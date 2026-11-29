import math
import random
from config import MAP_WIDTH, MAP_HEIGHT, ENEMY_TYPES
from entities import spawn

SPAWN_CONFIG = dict(
    initial_spawn_rate=0.5,
    initial_growth=1.1,
    max_spawn_rate=30,
    curve_power=2.5,
    curve_shift=0.55,
    curve_delay=120,
    cap_time=1200,
    max_alive_enemies=500,
    min_screen_margin=200,
    max_screen_margin=600
)

def build_rates():
    c=SPAWN_CONFIG; n=400
    weights=[math.sin(math.pi*(i/n)**c['curve_shift'])**c['curve_power'] for i in range(n)]
    baseline=[math.log(c['initial_growth'])*(1-i/n)/20 for i in range(n)]
    amp=(math.log(c['max_spawn_rate']/c['initial_spawn_rate'])-sum(baseline))/sum(weights)
    rates=[c['initial_spawn_rate']]
    for b,w in zip(baseline,weights): rates.append(rates[-1]*math.exp(b+amp*w))
    rates[-1]=c['max_spawn_rate']
    return rates

RATES=build_rates()

def rate(seconds):
    active_time=max(0.0, seconds-SPAWN_CONFIG['curve_delay'])
    duration=max(1.0, SPAWN_CONFIG['cap_time']-SPAWN_CONFIG['curve_delay'])
    t=max(0,min(1,active_time/duration))*(len(RATES)-1)
    i=int(t)
    if i==len(RATES)-1: return RATES[i]
    return RATES[i]+(RATES[i+1]-RATES[i])*(t-i)

def spawn_outside(s):
    c=SPAWN_CONFIG; x=s.camera['x']; y=s.camera['y']; w=s.view_width; h=s.view_height
    e=ENEMY_TYPES['normal']; r=max(e['graphics']['radius'],e['collision']['width']/2,e['collision']['height']/2)
    lo,hi=c['min_screen_margin']+r,c['max_screen_margin']+r

    # Disjoint strips around the camera, clipped to the playable map.
    rects=[(x-hi,y-hi,x-lo,y+h+hi),(x+w+lo,y-hi,x+w+hi,y+h+hi),
           (x-lo,y-hi,x+w+lo,y-lo),(x-lo,y+h+lo,x+w+lo,y+h+hi)]

    valid=[]; weights=[]
    for l,t,rr,b in rects:
        l,t,rr,b=max(r,l),max(r,t),min(MAP_WIDTH-r,rr),min(MAP_HEIGHT-r,b)
        if rr>l and b>t: valid.append((l,t,rr,b)); weights.append((rr-l)*(b-t))

    if not valid: return False

    l,t,rr,b=s.spawn_rng.choices(valid,weights=weights,k=1)[0]
    spawn(s,'normal',s.spawn_rng.uniform(l,rr),s.spawn_rng.uniform(t,b)); return True

def update(s,dt):
    s.spawn_credit+=rate(s.elapsed_ticks*dt)*dt
    count=int(s.spawn_credit); s.spawn_credit-=count

    for _ in range(min(count,max(0,SPAWN_CONFIG['max_alive_enemies']-len(s.enemies)))):
        spawn_outside(s)