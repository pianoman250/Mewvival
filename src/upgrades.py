import random
from config import PLAYER_SPEED, PLAYER_MAX_HP
from weapon_types import WEAPON_TYPES, BASE_WEAPON_KEYS, EVOLUTION_TYPES

# One weapon upgrade improves several weapon attributes together.

UPGRADE_TYPES = {
    # Common
    'vitality': dict(name='최대 체력 강화', description='최대 체력 +10%', category='player', stat='max_hp', value=0.10, operation='percent_add', rarity='common', max_stack=5),
    'magnet': dict(name='경험치 흡수 범위', description='경험치 흡수 범위 +10%', category='player', stat='collection_range', value=0.10, operation='percent_add', rarity='common', max_stack=5),
    'projectile_speed': dict(name='투사체 속도 강화', description='투사체 속도 +10%', category='player', stat='projectile_speed', value=0.10, operation='percent_add', rarity='common', max_stack=5),
    # Rare
    'speed': dict(name='이동속도 강화', description='이동속도 +5%', category='player', stat='movement_speed', value=0.05, operation='percent_add', rarity='rare', max_stack=5),
    'wisdom': dict(name='경험치 획득량 증가', description='경험치 획득량 +10%', category='player', stat='xp_multiplier', value=0.10, operation='percent_add', rarity='rare', max_stack=5),
    'magazine': dict(name='탄창 확장', description='탄창 용량 +5%', category='player', stat='magazine_capacity', value=0.05, operation='percent_add', rarity='rare', max_stack=5),
    'damage_reduction': dict(name='피해 감소', description='받는 피해 -5%', category='player', stat='damage_reduction', value=0.05, operation='percent_add', rarity='rare', max_stack=5),
    # Epic
    'regeneration': dict(name='체력 재생', description='초당 체력 +0.5', category='player', stat='regeneration', value=0.5, operation='add', rarity='epic', max_stack=5),
    'familiar': dict(name='전투 드론', description='전투 드론 1대 추가', category='auxiliary', stat='summon_count', value=1, operation='add', rarity='rare', max_stack=5),
    'emp': dict(name='전기 자기장', description='전기 자기장을 활성화하거나 피해를 강화', category='auxiliary', stat='emp_damage', value=4, operation='add', rarity='epic', max_stack=5),
    'slow_field': dict(name='교란 자기장', description='교란 자기장을 활성화하거나 감속을 강화', category='auxiliary', stat='slow_strength', value=0.10, operation='add', rarity='epic', max_stack=5),
    'kill_heal': dict(name='처치 회복', description='적 처치 시 체력 1 회복', category='player', stat='kill_heal', value=1, operation='add', rarity='epic', max_stack=5),
    # Legendary
    'reload_speed': dict(name='재장전 속도 강화', description='재장전 시간 -10%', category='player', stat='reload_time', value=0.10, operation='percent_add', rarity='legendary', max_stack=5),
    'critical': dict(name='치명타 확률', description='치명타 확률 +10%p', category='player', stat='critical_chance', value=0.10, operation='add', rarity='legendary', max_stack=5),
    'weapon_upgrade': dict(name='무기 업그레이드', description='무기별 특성 강화', category='weapon', stat='weapon_stats', value=1, operation='special', rarity='rare', max_stack=5),
}

RARITY_WEIGHTS = {'common': 50, 'rare': 30, 'epic': 15, 'legendary': 5}
CATEGORY_WEIGHTS = {'weapon_upgrade': 30, 'weapon_change': 10, 'other': 60}
ITEM_WEIGHTS = {
    'common': {'vitality': 1, 'magnet': 1, 'projectile_speed': 1},
    'rare': {'speed': 1, 'wisdom': 1, 'magazine': 1, 'damage_reduction': 1, 'familiar': 1},
    'epic': {'regeneration': 1, 'emp': 1, 'slow_field': 1, 'kill_heal': 1},
    'legendary': {'reload_speed': 1, 'critical': 1},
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
    # Evolution is a direct reward for reaching weapon upgrade Lv.5.
    # Check this before pending-upgrade count so it appears immediately.
    if current_level >= 5 and current_kind not in EVOLUTION_TYPES:
        s.upgrade_choices = [f'evolve:{key}' for key, data in EVOLUTION_TYPES.items()
                             if data['parent'] == current_kind][:3]
        return

    if not s.pending_upgrades:
        return

    current_family = EVOLUTION_TYPES[current_kind]['parent'] if current_kind in EVOLUTION_TYPES else current_kind
    weapon_changes = [f'weapon:{kind}' for kind in BASE_WEAPON_KEYS
                      if kind != current_kind and kind != current_family]
    selected = []

    def eligible_other():
        result = {}
        for rarity, weights in ITEM_WEIGHTS.items():
            candidates = {}
            for key, weight in weights.items():
                data = UPGRADE_TYPES[key]
                level = stacks(s, key)
                if data['max_stack'] is not None and level >= data['max_stack']:
                    continue
                if key == 'emp' and level == 0:
                    pass
                if key == 'slow_field' and level == 0:
                    pass
                candidates[key] = weight
            if candidates:
                result[rarity] = candidates
        return result

    for _ in range(3):
        available = []
        if current_level < 5 and 'weapon_upgrade' not in selected:
            available.append(('weapon_upgrade', CATEGORY_WEIGHTS['weapon_upgrade']))
        if weapon_changes and any(f'weapon:{k}' not in selected for k in BASE_WEAPON_KEYS):
            available.append(('weapon_change', CATEGORY_WEIGHTS['weapon_change']))
        other_by_rarity = eligible_other()
        if any(any(k not in selected for k in items) for items in other_by_rarity.values()):
            available.append(('other', CATEGORY_WEIGHTS['other']))
        if not available:
            break

        category = random.choices([x[0] for x in available], weights=[x[1] for x in available], k=1)[0]
        if category == 'weapon_upgrade':
            selected.append('weapon_upgrade')
        elif category == 'weapon_change':
            candidates = [f'weapon:{kind}' for kind in BASE_WEAPON_KEYS
                          if kind != current_kind and kind != current_family and f'weapon:{kind}' not in selected]
            if candidates:
                selected.append(random.choice(candidates))
        else:
            rarity_options = {}
            for rarity, items in other_by_rarity.items():
                valid = {k: weight for k, weight in items.items() if k not in selected}
                if valid:
                    rarity_options[rarity] = valid
            rarity = random.choices(list(rarity_options), weights=[RARITY_WEIGHTS[r] for r in rarity_options], k=1)[0]
            items = rarity_options[rarity]
            key = random.choices(list(items), weights=list(items.values()), k=1)[0]
            selected.append(key)

    s.upgrade_choices = selected
    if not selected:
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
