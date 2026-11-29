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
