import math
import upgrades

XP_CONFIG = dict(base_xp=5, initial_growth=1.08, curve_power=1,
                 curve_shift=1, max_required_xp=90000, cap_level=50)
XP_GEM_TYPES = {'normal': dict(xp=1, radius=7.5, color=(85,191,139))}
XP_COLLECTION_CONFIG = dict(collection_range=30, attraction_speed=1000,
                            xp_multiplier=1.0, persistent_attraction=True)

def build_requirements(c):
    base, cap, target = c['base_xp'], c['cap_level'], c['max_required_xp']
    ts = [i/(cap-1) for i in range(cap-1)]
    shapes = [math.sin(math.pi*t**c['curve_shift'])**c['curve_power'] for t in ts]
    logs = [math.log(c['initial_growth'])*(1-t) for t in ts]
    amp = (math.log(target/base)-sum(logs))/sum(shapes)
    values = [base]; value = float(base)
    for log, shape in zip(logs, shapes):
        value *= math.exp(log+amp*shape)
        values.append(round(value))
    values[-1] = target
    return tuple(values)

XP_REQUIREMENTS = build_requirements(XP_CONFIG)

def required_xp(level):
    return XP_REQUIREMENTS[min(level, XP_CONFIG['cap_level'])-1]

def gain_xp(s, amount):
    p = s.player
    p['xp'] += amount * upgrades.stat(s,'player','xp_multiplier',XP_COLLECTION_CONFIG['xp_multiplier'])
    while p['xp'] >= required_xp(p['level']):
        p['xp'] -= required_xp(p['level'])
        p['level'] += 1
        s.pending_upgrades += 1
        try:
            import audio
            audio.play('level')
        except Exception:
            pass
    upgrades.offer(s)

def spawn_gem(s, x, y, kind='normal', xp=None):
    g = XP_GEM_TYPES[kind].copy()
    g.update(x=x, y=y, prev_x=x, prev_y=y, attracting=False)
    if xp is not None: g['xp'] = xp
    s.xp_gems.append(g)

def update(s, dt):
    p = s.player; c = XP_COLLECTION_CONFIG
    radius = p['radius'] + upgrades.stat(s,'player','collection_range',c['collection_range']); speed = c['attraction_speed']*dt
    remaining = []; collected = 0
    for g in s.xp_gems:
        dx, dy = p['x']-g['x'], p['y']-g['y']
        d2 = dx*dx+dy*dy
        contact = p['radius']+g['radius']
        if d2 <= contact*contact:
            collected += g['xp']; continue
        if d2 <= radius*radius: g['attracting'] = True
        elif not c['persistent_attraction']: g['attracting'] = False
        if g['attracting']:
            d = math.sqrt(d2)
            if d <= speed+contact:
                collected += g['xp']; continue
            g['x'] += dx/d*speed; g['y'] += dy/d*speed
        remaining.append(g)
    s.xp_gems[:] = remaining
    if collected:
        gain_xp(s, collected)
        try:
            import audio
            audio.play('xp')
        except Exception:
            pass
