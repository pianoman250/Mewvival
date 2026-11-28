import time
from collections import deque
from config import *
from entities import update_player,update_enemies,update_damage
import collision
import weapons, projectiles, experience, spawner, effects, auxiliary

class Simulation:
    def __init__(self,s,p):
        self.s,self.p=s,p
        self.reset()
    def reset(self):
        self.accumulator=0.; self.alpha=1.; self.dropped=0.; self.ticks=0
        self.timestamps=deque(); self.samples=deque(maxlen=120)
        self.started=time.perf_counter(); self.actual=0.
        self.s.snapshot_positions()
    def tick(self,dx,dy):
        s,p=self.s,self.p; dt=1/TPS_LIMIT; start=time.perf_counter()
        p.begin_tick()
        with p.measure('Snapshot'): s.snapshot_positions()
        with p.measure('Player Update'):
            update_player(s,dx,dy,dt)
            s.player['hp']=min(s.player['max_hp'],s.player['hp']+s.player.get('regeneration',0)*dt)
        with p.measure('Camera Update'): s.update_camera()
        s.elapsed_ticks+=1
        with p.measure('Spawn Update'): spawner.update(s,dt)
        with p.measure('Effects Update'): effects.update(s,dt)
        with p.measure('Enemy Update'): update_enemies(s,dt)
        collision.update(s,dt,p)
        with p.measure('Damage Update'): update_damage(s,dt)
        with p.measure('Weapon Update'):
            if s.attack_enabled: weapons.update(s,dt)
        with p.measure('Auxiliary Update'): auxiliary.update(s,dt)
        with p.measure('Projectile Update'): projectiles.update(s,dt)
        with p.measure('Experience Update'): experience.update(s,dt)
        p.end_tick(s.debug)
        end=time.perf_counter(); self.samples.append((end-start)*1000); self.timestamps.append(end); self.ticks+=1
    def update(self,raw,dx,dy):
        self.ticks=0; interval=1/TPS_LIMIT
        if self.s.player['hp']>0 and not self.s.pending_upgrades:
            dt=min(raw,MAX_FRAME_TIME); self.dropped+=raw-dt; self.accumulator+=dt
            while self.accumulator>=interval and self.ticks<MAX_TICKS_PER_FRAME and self.s.player['hp']>0 and not self.s.pending_upgrades:
                self.tick(dx,dy); self.accumulator-=interval
            if self.accumulator>=interval and self.s.player['hp']>0 and not self.s.pending_upgrades:
                remainder=self.accumulator%interval; self.dropped+=self.accumulator-remainder; self.accumulator=remainder
            self.alpha=self.accumulator/interval
        if self.s.player['hp']<=0 or self.s.pending_upgrades: self.accumulator=0.; self.alpha=1.
        now=time.perf_counter()
        while self.timestamps and now-self.timestamps[0]>1: self.timestamps.popleft()
        duration=min(1.,now-self.started)
        self.actual=len(self.timestamps)/duration if duration>=.1 else 0.
    @property
    def tick_time(self): return sum(self.samples)/len(self.samples) if self.samples else 0.
    def position(self,e):
        a=self.alpha
        return e['prev_x']+(e['x']-e['prev_x'])*a,e['prev_y']+(e['y']-e['prev_y'])*a
