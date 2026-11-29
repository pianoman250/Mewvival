import copy
class Benchmark:
    def __init__(self): self.saved=None
    def save(self,s): self.saved=copy.deepcopy((s.player,s.enemies,s.projectiles,s.xp_gems,s.main_weapon,s.next_uid,s.kills,s.passive_upgrades,s.auxiliary_upgrades,s.pending_upgrades,s.upgrade_choices,s.elapsed_ticks,s.spawn_credit,s.damage_texts,s.familiars,s.emp_fields,s.emp_cooldown,s.slow_field_active,s.follow_angle,s.spawn_rng.getstate()))
    def restore(self,s):
        if self.saved is None: return False
        s.player,s.enemies,s.projectiles,s.xp_gems,s.main_weapon,s.next_uid,s.kills,s.passive_upgrades,s.auxiliary_upgrades,s.pending_upgrades,s.upgrade_choices,s.elapsed_ticks,s.spawn_credit,s.damage_texts,s.familiars,s.emp_fields,s.emp_cooldown,s.slow_field_active,s.follow_angle,rng_state=copy.deepcopy(self.saved)
        s.spawn_rng.setstate(rng_state)
        s.snapshot_positions(); s.update_camera(); s.reset_debug()
        return True
    def clear(self): self.saved=None
