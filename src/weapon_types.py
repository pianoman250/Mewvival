WEAPON_TYPES = {
    'magic_staff': {
        'name': 'Magic Staff',
        'description': 'Fires a magic projectile at the nearest enemy.',
        'attack_type': 'projectile', 'target_type': 'nearest',
        'stats': {'damage': 40, 'attack_speed': 2.0, 'attack_range': 500,
                  'projectile_speed': 1000, 'projectile_count': 1, 'pierce': 0, 'spread': 0},
        'graphics': {'projectile': {'shape': 'circle', 'radius': 6,
                     'color': (127,183,241), 'border_color': (200,230,255), 'border_width': 2}}
    }
}
