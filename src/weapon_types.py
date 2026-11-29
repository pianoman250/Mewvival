WEAPON_TYPES = {
    'pistol': {
        'name': 'Pistol',
        'description': 'A balanced, reliable single-shot weapon.',
        'attack_type': 'projectile', 'target_type': 'nearest',
        'stats': {'damage': 40, 'attack_speed': 2.0, 'attack_range': 500,
                  'projectile_speed': 1000, 'projectile_count': 1, 'pierce': 0, 'spread': 0},
        'movement_speed': 1.00, 'magazine_size': 12, 'reload_time': 1.10,
        'upgrade': {'damage': 0.10, 'attack_speed': 0.06, 'attack_range': 0.04, 'projectile_speed': 0.04},
        'graphics': {'projectile': {'shape': 'circle', 'radius': 5,
                     'color': (225, 215, 175), 'border_color': (255, 245, 215), 'border_width': 1.5}}
    },
    'assault_rifle': {
        'name': 'Assault Rifle',
        'description': 'A versatile automatic weapon with a steady fire rate.',
        'attack_type': 'projectile', 'target_type': 'nearest',
        'stats': {'damage': 19, 'attack_speed': 5.0, 'attack_range': 560,
                  'projectile_speed': 1150, 'projectile_count': 1, 'pierce': 0, 'spread': 0},
        'movement_speed': 0.97, 'magazine_size': 30, 'reload_time': 1.55,
        'upgrade': {'damage': 0.07, 'attack_speed': 0.08, 'attack_range': 0.03, 'projectile_speed': 0.04},
        'graphics': {'projectile': {'shape': 'circle', 'radius': 4,
                     'color': (245, 190, 95), 'border_color': (255, 225, 160), 'border_width': 1}}
    },
    'sniper_rifle': {
        'name': 'Sniper Rifle',
        'description': 'A slow, powerful shot that can pass through an enemy.',
        'attack_type': 'projectile', 'target_type': 'nearest',
        'stats': {'damage': 145, 'attack_speed': 0.7, 'attack_range': 900,
                  'projectile_speed': 1750, 'projectile_count': 1, 'pierce': 0, 'spread': 0},
        'movement_speed': 0.85, 'magazine_size': 5, 'reload_time': 2.15,
        'upgrade': {'damage': 0.14, 'attack_speed': 0.035, 'attack_range': 0.04, 'projectile_speed': 0.06},
        'graphics': {'projectile': {'shape': 'circle', 'radius': 6,
                     'color': (105, 205, 235), 'border_color': (205, 245, 255), 'border_width': 2}}
    },
    'shotgun': {
        'name': 'Shotgun',
        'description': 'Fires a spread of several projectiles at once.',
        'attack_type': 'projectile', 'target_type': 'nearest',
        'stats': {'damage': 17, 'attack_speed': 1.15, 'attack_range': 360,
                  'projectile_speed': 850, 'projectile_count': 6, 'pierce': 0, 'spread': 38},
        'movement_speed': 0.95, 'magazine_size': 6, 'reload_time': 1.85,
        'upgrade': {'damage': 0.09, 'attack_speed': 0.045, 'attack_range': 0.035, 'projectile_speed': 0.04},
        'graphics': {'projectile': {'shape': 'circle', 'radius': 4,
                     'color': (235, 135, 100), 'border_color': (255, 205, 175), 'border_width': 1}}
    },
    'minigun': {
        'name': 'Minigun',
        'description': 'An extremely fast-firing weapon with low damage per shot.',
        'attack_type': 'projectile', 'target_type': 'nearest',
        'stats': {'damage': 8, 'attack_speed': 12.0, 'attack_range': 540,
                  'projectile_speed': 1250, 'projectile_count': 1, 'pierce': 0, 'spread': 0},
        'movement_speed': 0.85, 'magazine_size': 100, 'reload_time': 3.40,
        'upgrade': {'damage': 0.045, 'attack_speed': 0.09, 'attack_range': 0.035, 'projectile_speed': 0.035},
        'graphics': {'projectile': {'shape': 'circle', 'radius': 3,
                     'color': (180, 225, 125), 'border_color': (225, 255, 190), 'border_width': 1}}
    },
}

DEFAULT_WEAPON = 'pistol'


# Lv.5 special evolutions. Each evolution preserves the parent weapon's identity
# while changing its role and selected combat statistics.
BASE_WEAPON_KEYS = tuple(WEAPON_TYPES.keys())
EVOLUTION_TYPES = {
    'revolver': dict(parent='pistol', name='Revolver', description='강력한 단발 공격. 공격 속도와 탄창 용량 감소.', damage=1.75, attack_speed=0.72, magazine_size=6, reload_time=1.65, movement_speed=1.00),
    'automatic_pistol': dict(parent='pistol', name='Automatic Pistol', description='빠른 연사와 대용량 탄창.', damage=0.78, attack_speed=1.75, magazine_size=24, reload_time=1.45, movement_speed=1.00),
    'heavy_pistol': dict(parent='pistol', name='Heavy Pistol', description='공격력을 높인 강화 권총.', damage=1.45, attack_speed=0.90, magazine_size=10, reload_time=1.25, movement_speed=1.00),
    'smg': dict(parent='assault_rifle', name='SMG', description='빠른 연사와 높은 기동성.', damage=0.78, attack_speed=1.45, magazine_size=40, reload_time=1.35, movement_speed=1.00),
    'lmg': dict(parent='assault_rifle', name='LMG', description='대용량 탄창과 지속 화력. 이동속도 감소.', damage=1.18, attack_speed=0.88, magazine_size=75, reload_time=2.5, movement_speed=0.90),
    'advanced_assault_rifle': dict(parent='assault_rifle', name='Advanced Assault Rifle', description='전반적인 성능을 강화한 돌격소총.', damage=1.30, attack_speed=1.12, magazine_size=35, reload_time=1.7, movement_speed=0.96),
    'anti_materiel': dict(parent='sniper_rifle', name='Anti-Materiel Rifle', description='매우 높은 공격력과 관통력. 재장전 시간 증가.', damage=2.25, attack_speed=0.72, magazine_size=3, reload_time=3.0, movement_speed=0.82, pierce_bonus=2),
    'light_sniper': dict(parent='sniper_rifle', name='Light Sniper', description='기동성과 재장전 속도를 개선한 저격소총.', damage=0.82, attack_speed=1.45, magazine_size=8, reload_time=1.55, movement_speed=0.93),
    'advanced_sniper': dict(parent='sniper_rifle', name='Advanced Sniper', description='공격력과 조작성을 균형 있게 강화.', damage=1.55, attack_speed=1.08, magazine_size=6, reload_time=2.0, movement_speed=0.88, pierce_bonus=1),
    'double_barrel': dict(parent='shotgun', name='Double Barrel', description='발사체 수는 줄지만 각 발사체의 위력이 증가.', damage=1.8, attack_speed=0.72, magazine_size=2, reload_time=2.0, movement_speed=0.95, projectile_count=2),
    'automatic_shotgun': dict(parent='shotgun', name='Automatic Shotgun', description='빠른 연사에 특화된 산탄총.', damage=0.78, attack_speed=1.65, magazine_size=10, reload_time=2.15, movement_speed=0.92),
    'heavy_shotgun': dict(parent='shotgun', name='Heavy Shotgun', description='발사체 수와 관통력을 강화.', damage=1.25, attack_speed=0.82, magazine_size=5, reload_time=2.2, movement_speed=0.90, projectile_count=8, pierce_bonus=1),
    'heavy_minigun': dict(parent='minigun', name='Heavy Minigun', description='공격력과 탄창 용량 증가. 이동속도 감소.', damage=1.65, attack_speed=0.92, magazine_size=140, reload_time=4.2, movement_speed=0.78),
    'light_minigun': dict(parent='minigun', name='Light Minigun', description='기동성과 재장전 속도를 개선.', damage=0.78, attack_speed=1.08, magazine_size=85, reload_time=2.3, movement_speed=0.93),
    'advanced_minigun': dict(parent='minigun', name='Advanced Minigun', description='지속 화력을 강화한 미니건.', damage=1.25, attack_speed=1.18, magazine_size=120, reload_time=3.6, movement_speed=0.82),
}

# Materialize evolved definitions for the same runtime weapon pipeline.
for evolution_key, evolution in EVOLUTION_TYPES.items():
    parent = WEAPON_TYPES[evolution['parent']]
    evolved = {k: (v.copy() if isinstance(v, dict) else v) for k, v in parent.items()}
    evolved['stats'] = parent['stats'].copy()
    evolved['stats']['damage'] *= evolution.get('damage', 1.0)
    evolved['stats']['attack_speed'] *= evolution.get('attack_speed', 1.0)
    evolved['stats']['projectile_count'] = evolution.get('projectile_count', evolved['stats']['projectile_count'])
    evolved['stats']['pierce'] += evolution.get('pierce_bonus', 0)
    evolved['name'] = evolution['name']
    evolved['description'] = evolution['description']
    evolved['movement_speed'] = evolution['movement_speed']
    evolved['magazine_size'] = evolution['magazine_size']
    evolved['reload_time'] = evolution['reload_time']
    evolved['upgrade'] = parent['upgrade'].copy()
    WEAPON_TYPES[evolution_key] = evolved
