import math
import upgrades
from weapon_types import WEAPON_TYPES, DEFAULT_WEAPON, EVOLUTION_TYPES
from projectiles import spawn_projectile
from config import PLAYER_SPEED


def equip(s, kind=DEFAULT_WEAPON):
    if kind not in WEAPON_TYPES:
        kind = DEFAULT_WEAPON
    definition = WEAPON_TYPES[kind]
    s.main_weapon = {
        'type': kind, 'cooldown': 0.0, 'upgrades': {},
        'ammo': definition['magazine_size'], 'reload_timer': 0.0, 'post_reload_delay': 0.0,
    }
    # A weapon change resets its growth, magazine and firing cycle.
    s.projectiles.clear()
    apply_player_speed(s)


def apply_player_speed(s):
    kind = s.main_weapon.get('type', DEFAULT_WEAPON)
    weapon_factor = WEAPON_TYPES[kind].get('movement_speed', 1.0)
    passive_factor = 1.0 + s.passive_upgrades.get('speed', 0) * 0.05
    level = s.main_weapon.get('upgrades', {}).get('weapon_upgrade', 0)
    # Weapon upgrades recover up to +7.5 percentage points of weapon movement penalty.
    recovery = min(0.075, level * 0.015) if weapon_factor < 1.0 else 0.0
    recovered_factor = min(1.0, weapon_factor + recovery)
    s.player['speed'] = PLAYER_SPEED * recovered_factor * passive_factor


def magazine_capacity(s, base):
    bonus = s.passive_upgrades.get('magazine', 0) * 0.05
    return max(1, math.ceil(base * (1.0 + bonus)))


def reload_weapon(s, manual=False):
    """Start a reload. Manual reload is allowed with rounds still in the magazine."""
    w = s.main_weapon
    definition = WEAPON_TYPES[w['type']]
    capacity = magazine_capacity(s, definition['magazine_size'])
    if w.get('reload_timer', 0.0) > 0.0 or w.get('ammo', capacity) >= capacity:
        return False
    if not manual and w.get('ammo', capacity) > 0:
        return False
    w['reload_timer'] = definition['reload_time'] * max(0.5, 1.0 - s.passive_upgrades.get('reload_speed', 0) * 0.10)
    w['cooldown'] = 0.0
    try:
        import audio
        family = EVOLUTION_TYPES[w['type']]['parent'] if w['type'] in EVOLUTION_TYPES else w['type']
        audio.play(f'reload_{family}')
    except Exception:
        pass
    return True


def effective_stats(s):
    kind = s.main_weapon['type']
    definition = WEAPON_TYPES[kind]
    base = definition['stats']
    level = s.main_weapon.get('upgrades', {}).get('weapon_upgrade', 0)
    bonuses = definition['upgrade']
    stats = {k: v * (1 + level * bonuses.get(k, 0.0))
             if k in ('damage', 'attack_speed', 'attack_range', 'projectile_speed') else v
             for k, v in base.items()}
    stats['projectile_speed'] *= 1.0 + s.passive_upgrades.get('projectile_speed', 0) * 0.10
    # Sniper Rifle and Shotgun gain one additional target penetration at Lv.3 and Lv.5.
    parent = EVOLUTION_TYPES[kind]['parent'] if kind in EVOLUTION_TYPES else kind
    if parent in ('sniper_rifle', 'shotgun'):
        stats['pierce'] = base['pierce'] + (1 if level >= 3 else 0) + (1 if level >= 5 else 0)
    return stats


def update(s, dt):
    w = s.main_weapon
    definition = WEAPON_TYPES[w['type']]
    stats = effective_stats(s)
    p = s.player
    target = None
    best = stats['attack_range'] ** 2
    for enemy in s.enemies:
        if enemy['hp'] <= 0:
            continue
        distance_sq = (enemy['x'] - p['x']) ** 2 + (enemy['y'] - p['y']) ** 2
        if distance_sq <= best:
            best = distance_sq
            target = enemy
    if target is not None:
        dx = target['x'] - p['x']
        dy = target['y'] - p['y']
        length = math.hypot(dx, dy)
        if length > 1e-9:
            p['attack_facing_x'], p['attack_facing_y'] = dx / length, dy / length
        p['attack_release_timer'] = 0.5
    else:
        p['attack_release_timer'] = max(0.0, p.get('attack_release_timer', 0.0) - dt)

    # Reloading is automatic. Player movement is handled independently by the simulation.
    if w.get('reload_timer', 0.0) > 0.0:
        w['reload_timer'] = max(0.0, w['reload_timer'] - dt)
        if w['reload_timer'] <= 1e-9:
            w['ammo'] = magazine_capacity(s, definition['magazine_size'])
            try:
                import audio
                audio.play('reload_complete')
            except Exception:
                pass
            w['post_reload_delay'] = 0.1
        return

    if w.get('post_reload_delay', 0.0) > 0.0:
        w['post_reload_delay'] = max(0.0, w['post_reload_delay'] - dt)
        return

    w['cooldown'] = max(0.0, w['cooldown'] - dt)
    if w['ammo'] <= 0:
        reload_weapon(s)
        return
    if w['cooldown'] > 1e-9 or stats['attack_speed'] <= 0 or target is None:
        return

    angle = math.atan2(target['y'] - p['y'], target['x'] - p['x'])
    count = stats['projectile_count']
    shot_definition = dict(definition, stats=stats)
    for i in range(count):
        offset = math.radians(stats['spread']) * (i / (count - 1) - 0.5) if count > 1 else 0
        spawn_projectile(s, p['x'], p['y'], angle + offset, shot_definition)
    # One trigger pull consumes one round, even when a shotgun fires multiple pellets.
    w['ammo'] -= 1
    w['cooldown'] = 1 / stats['attack_speed']
    try:
        import audio
        family = EVOLUTION_TYPES[w['type']]['parent'] if w['type'] in EVOLUTION_TYPES else w['type']
        audio.play(family)
    except Exception:
        pass
