import random
from config import PLAYER_SPEED, PLAYER_MAX_HP
from weapon_types import WEAPON_TYPES

# One weapon upgrade improves several weapon attributes together.

UPGRADE_TYPES = {
    'familiar': dict(name='Familiar', description='Summon an additional familiar.', category='auxiliary', stat='summon_count', value=1, operation='add', weight=100, max_stack=None),
    'pulse': dict(name='Pulse', description='Increase Pulse damage.', category='auxiliary', stat='pulse_damage', value=15, operation='add', weight=100, max_stack=None),
    'weapon_upgrade': dict(name='Weapon Upgrade', description='Improve this weapon’s specialized stats.', category='weapon', stat='weapon_stats', value=1, operation='special', weight=100, max_stack=None),
    'vitality': dict(name='Vitality', description='Increase maximum health.', category='player', stat='max_hp', value=0.10, operation='percent_add', weight=100, max_stack=None),
    'speed': dict(name='Speed', description='Increase movement speed.', category='player', stat='movement_speed', value=0.05, operation='percent_add', weight=100, max_stack=None),
    'magnet': dict(name='Magnet', description='Increase experience collection range.', category='player', stat='collection_range', value=0.15, operation='percent_add', weight=100, max_stack=None),
    'wisdom': dict(name='Wisdom', description='Increase experience gained.', category='player', stat='xp_multiplier', value=0.10, operation='percent_add', weight=100, max_stack=None),
    'regeneration': dict(name='Regeneration', description='Regenerate health over time.', category='player', stat='regeneration', value=0.5, operation='add', weight=100, max_stack=None),
}


def is_weapon_change(key):
    return key.startswith('weapon:')


def weapon_change_type(key):
    return key.split(':', 1)[1] if is_weapon_change(key) else None


def choice_info(key):
    if is_weapon_change(key):
        kind = weapon_change_type(key)
        definition = WEAPON_TYPES[kind]
        weapon_names = {'pistol': '권총', 'assault_rifle': '돌격소총', 'sniper_rifle': '저격소총', 'shotgun': '샷건', 'minigun': '미니건'}
        short_descriptions = {'pistol': '균형 잡힌 단발 무기', 'assault_rifle': '안정적인 연사 무기', 'sniper_rifle': '강력한 단발 공격', 'shotgun': '여러 발사체를 넓게 발사', 'minigun': '매우 빠른 연사 공격'}
        return dict(name=f"무기 교체: {weapon_names[kind]}", description=short_descriptions[kind],
                    category='weapon_change', stat='weapon', value=0, operation='special')
    return UPGRADE_TYPES[key]


def stacks(s, key):
    if is_weapon_change(key):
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
    if not s.pending_upgrades or s.upgrade_choices:
        return

    # Weapon changes are offered alongside the unified weapon upgrade.
    weapon_pool = [
        ('weapon_upgrade', UPGRADE_TYPES['weapon_upgrade']['weight'])
    ]
    for kind in WEAPON_TYPES:
        if kind != s.main_weapon['type']:
            weapon_pool.append((f'weapon:{kind}', 8))

    auxiliary_pool = [
        (key, u['weight']) for key, u in UPGRADE_TYPES.items()
        if u['category'] == 'auxiliary'
        and (u['max_stack'] is None or stacks(s, key) < u['max_stack'])
    ]
    other_pool = [
        (key, u['weight']) for key, u in UPGRADE_TYPES.items()
        if u['category'] == 'player'
        and (u['max_stack'] is None or stacks(s, key) < u['max_stack'])
    ]

    def draw(pool):
        if not pool:
            return None
        keys, weights = zip(*pool)
        selected = random.choices(keys, weights=weights)[0]
        pool[:] = [(key, weight) for key, weight in pool if key != selected]
        return selected

    weapon_choice = draw(weapon_pool)
    auxiliary_choice = draw(auxiliary_pool)
    if weapon_choice:
        s.upgrade_choices.append(weapon_choice)
    if auxiliary_choice:
        s.upgrade_choices.append(auxiliary_choice)

    remaining = weapon_pool + auxiliary_pool + other_pool
    while remaining and len(s.upgrade_choices) < 3:
        selected = draw(remaining)
        if selected:
            s.upgrade_choices.append(selected)

    if not s.upgrade_choices:
        s.pending_upgrades = 0


def choose(s, index):
    if not s.pending_upgrades or not 0 <= index < len(s.upgrade_choices):
        return False

    key = s.upgrade_choices[index]
    if is_weapon_change(key):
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

    s.pending_upgrades -= 1
    s.upgrade_choices.clear()
    offer(s)
    return True
