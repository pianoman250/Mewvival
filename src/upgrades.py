import random
from config import PLAYER_SPEED, PLAYER_MAX_HP
from weapon_types import WEAPON_TYPES, BASE_WEAPON_KEYS, EVOLUTION_TYPES

# One weapon upgrade improves several weapon attributes together.

UPGRADE_TYPES = {
    'familiar': dict(name='Familiar', description='Summon an additional familiar.', category='auxiliary', stat='summon_count', value=1, operation='add', weight=100, max_stack=None),
    'emp': dict(name='EMP Field', description='Create a persistent electromagnetic damage field.', category='auxiliary', stat='emp_damage', value=1, operation='add', weight=100, max_stack=None),
    'slow_field': dict(name='Slow Field', description='Reduce movement speed of nearby enemies.', category='auxiliary', stat='slow_strength', value=0.18, operation='add', weight=100, max_stack=3),
    'weapon_upgrade': dict(name='Weapon Upgrade', description='Improve this weapon’s specialized stats.', category='weapon', stat='weapon_stats', value=1, operation='special', weight=100, max_stack=None),
    'vitality': dict(name='Vitality', description='Increase maximum health.', category='player', stat='max_hp', value=0.10, operation='percent_add', weight=100, max_stack=None),
    'speed': dict(name='Speed', description='Increase movement speed.', category='player', stat='movement_speed', value=0.05, operation='percent_add', weight=100, max_stack=None),
    'magnet': dict(name='Magnet', description='Increase experience collection range.', category='player', stat='collection_range', value=0.15, operation='percent_add', weight=100, max_stack=None),
    'wisdom': dict(name='Wisdom', description='Increase experience gained.', category='player', stat='xp_multiplier', value=0.10, operation='percent_add', weight=100, max_stack=None),
    'regeneration': dict(name='Regeneration', description='Regenerate health over time.', category='player', stat='regeneration', value=0.5, operation='add', weight=100, max_stack=None),
}


def is_weapon_change(key):
    return key.startswith('weapon:')

def is_evolution(key):
    return key.startswith('evolve:')


def weapon_change_type(key):
    return key.split(':', 1)[1] if is_weapon_change(key) else None

def evolution_type(key):
    return key.split(':', 1)[1] if is_evolution(key) else None


def choice_info(key):
    if is_evolution(key):
        kind = evolution_type(key)
        return dict(name=WEAPON_TYPES[kind]['name'], description=WEAPON_TYPES[kind]['description'], category='evolution', stat='weapon', value=0, operation='special')
    if is_weapon_change(key):
        kind = weapon_change_type(key)
        definition = WEAPON_TYPES[kind]
        weapon_names = {'pistol': '권총', 'assault_rifle': '돌격소총', 'sniper_rifle': '저격소총', 'shotgun': '샷건', 'minigun': '미니건'}
        short_descriptions = {'pistol': '균형 잡힌 단발 무기', 'assault_rifle': '안정적인 연사 무기', 'sniper_rifle': '강력한 단발 공격', 'shotgun': '여러 발사체를 넓게 발사', 'minigun': '매우 빠른 연사 공격'}
        return dict(name=f"무기 교체: {weapon_names[kind]}", description=short_descriptions[kind],
                    category='weapon_change', stat='weapon', value=0, operation='special')
    return UPGRADE_TYPES[key]


def stacks(s, key):
    if is_weapon_change(key) or is_evolution(key):
        return 0
    category = UPGRADE_TYPES[key]['category']
    target = s.main_weapon['upgrades'] if category == 'weapon' else s.auxiliary_upgrades if category == 'auxiliary' else s.passive_upgrades
    return target.get(key, 0)


def stat(s, category, name, base):
    if category == 'weapon':
        from weapons import effective_stats
        return effective_stats(s).get(name, base)

    flat = percent = 0.0
    for key, u in UPGRADE_TYPES.items():
        if u['category'] == category and u['stat'] == name:
            amount = stacks(s, key) * u['value']
            if u['operation'] == 'add':
                flat += amount
            elif u['operation'] == 'percent_add':
                percent += amount
    return base * (1 + percent) + flat


def offer(s):
    if s.upgrade_choices:
        return

    current_level = stacks(s, 'weapon_upgrade')
    current_kind = s.main_weapon['type']

    # Reaching Lv.5 immediately opens the three evolution choices.
    if current_level >= 5 and current_kind not in EVOLUTION_TYPES:
        evolution_keys = [f'evolve:{key}' for key, data in EVOLUTION_TYPES.items()
                          if data['parent'] == current_kind]
        s.upgrade_choices = evolution_keys[:3]
        return

    if not s.pending_upgrades:
        return

    current_family = EVOLUTION_TYPES[current_kind]['parent'] if current_kind in EVOLUTION_TYPES else current_kind

    weapon_candidates = []
    if current_level < 5:
        weapon_candidates.append('weapon_upgrade')
    for kind in BASE_WEAPON_KEYS:
        # Never offer the currently equipped weapon or its base form after evolution.
        if kind != current_kind and kind != current_family:
            weapon_candidates.append(f'weapon:{kind}')

    auxiliary_candidates = [
        key for key, data in UPGRADE_TYPES.items()
        if data['category'] == 'auxiliary'
        and (data['max_stack'] is None or stacks(s, key) < data['max_stack'])
    ]
    other_candidates = [
        key for key, data in UPGRADE_TYPES.items()
        if data['category'] == 'player'
        and (data['max_stack'] is None or stacks(s, key) < data['max_stack'])
    ]

    # Three independent roulette draws, weighted by category.
    # The category weights are relative: weapon upgrade 15, weapon change 10,
    # all other upgrades 65. Drawn individual choices cannot repeat.
    pools = {
        'weapon_upgrade': weapon_candidates[:1],
        'weapon_change': [key for key in weapon_candidates if is_weapon_change(key)],
        'other': auxiliary_candidates + other_candidates,
    }
    weights = {'weapon_upgrade': 15, 'weapon_change': 10, 'other': 65}

    selected = []
    for _ in range(3):
        available_categories = [
            category for category, candidates in pools.items()
            if any(candidate not in selected for candidate in candidates)
        ]
        if not available_categories:
            break
        category_weights = [weights[category] for category in available_categories]
        category = random.choices(available_categories, weights=category_weights, k=1)[0]
        candidates = [candidate for candidate in pools[category] if candidate not in selected]
        selected.append(random.choice(candidates))

    s.upgrade_choices = selected
    if not s.upgrade_choices:
        s.pending_upgrades = 0


def choose(s, index):
    if not 0 <= index < len(s.upgrade_choices):
        return False
    key = s.upgrade_choices[index]
    is_free_evolution = is_evolution(key)
    if not s.pending_upgrades and not is_free_evolution:
        return False
    if is_evolution(key):
        try:
            import audio
            audio.play('evolution')
        except Exception:
            pass
        from weapons import equip
        kind = evolution_type(key)
        level = stacks(s, 'weapon_upgrade')
        equip(s, kind)
        s.main_weapon['upgrades']['weapon_upgrade'] = level
    elif is_weapon_change(key):
        from weapons import equip
        equip(s, weapon_change_type(key))
    else:
        u = UPGRADE_TYPES[key]
        target = s.main_weapon['upgrades'] if u['category'] == 'weapon' else s.auxiliary_upgrades if u['category'] == 'auxiliary' else s.passive_upgrades
        target[key] = target.get(key, 0) + 1

    p = s.player
    old = p['max_hp']
    p['max_hp'] = stat(s, 'player', 'max_hp', PLAYER_MAX_HP)
    p['hp'] = min(p['max_hp'], p['hp'] + p['max_hp'] - old)
    from weapons import apply_player_speed
    apply_player_speed(s)
    p['regeneration'] = stat(s, 'player', 'regeneration', 0)

    if not is_free_evolution:
        s.pending_upgrades = max(0, s.pending_upgrades - 1)
    s.upgrade_choices.clear()
    offer(s)
    return True
