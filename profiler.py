import time, math
from collections import deque,defaultdict
from contextlib import contextmanager
from config import TPS_LIMIT

class PerformanceProfiler:
    names=('Input Update','Snapshot','Player Update','Camera Update','Spawn Update','Effects Update','Enemy Update','Spatial Hash','Collision Solve','Damage Update','Weapon Update','Auxiliary Update','Projectile Update','Experience Update','Gem Render','Range Render','Projectile Render','Render Camera','Map Render','Player Render','Auxiliary Render','Enemy Render','Damage Text Render','Hitbox Render','Minimap Render','UI Render','Display Flip','Profiler Render')
    def __init__(self,sample_count=120):
        self.enabled=False; self.sample_count=sample_count; self.reset()
    def reset(self):
        self.frames=deque(maxlen=self.sample_count); self.samples=defaultdict(lambda:deque(maxlen=self.sample_count)); self.tick_samples=defaultdict(lambda:deque(maxlen=self.sample_count)); self.current=defaultdict(float); self.tick_current=None; self.last=None; self.start=None
    def toggle(self): self.enabled=not self.enabled; self.reset()
    def begin_frame(self):
        if not self.enabled: return
        now=time.perf_counter()
        if self.last is not None: self.frames.append((now-self.last)*1000)
        self.last=self.start=now; self.current.clear()
    def end_frame(self):
        if not self.enabled or self.start is None: return
        self.current['Total Work']=(time.perf_counter()-self.start)*1000
        for n in (*self.names,'Total Work'): self.samples[n].append(self.current[n])
    def begin_tick(self):
        if self.enabled: self.tick_current=defaultdict(float)
    def end_tick(self,debug):
        if self.tick_current is None: return
        for n in ('Spatial Hash','Collision Solve'): self.tick_samples[n].append(self.tick_current[n])
        for n in ('checks','contacts','duplicates','cells','entries','density'): self.tick_samples[n].append(debug[n])
        self.tick_current=None
    @contextmanager
    def measure(self,name):
        if not self.enabled: yield; return
        start=time.perf_counter()
        try: yield
        finally:
            elapsed=(time.perf_counter()-start)*1000; self.current[name]+=elapsed
            if self.tick_current is not None: self.tick_current[name]+=elapsed
    @staticmethod
    def avg(values): return sum(values)/len(values) if values else 0.
    def draw(self,screen,font,s,sim,saved):
        if not self.enabled: return
        import pygame
        z=s.scale; S=lambda n:max(1,round(n*z))
        width=min(screen.get_width(),S(480)); height=S(975); x=max(0,screen.get_width()-width-S(20)); y=max(0,min(S(190),screen.get_height()-height))
        panel=pygame.Surface((width,height),pygame.SRCALPHA); panel.fill((15,20,25,230)); screen.blit(panel,(x,y)); pygame.draw.rect(screen,(100,120,140),(x,y,width,height),1)
        def text(t,px,py,color=(220,230,240)): screen.blit(font.render(t,True,color),(x+S(px),y+S(py)))
        avg=self.avg(self.frames); slow=sorted(self.frames,reverse=True)[:max(1,math.ceil(len(self.frames)*.01))]; low=self.avg(slow)
        lines=['Performance Profiler',f'Average FPS: {1000/avg if avg else 0:.1f}',f'Frame Time: {avg:.3f} ms',f'1% Low: {1000/low if low else 0:.1f} FPS',f'Target / Actual TPS: {TPS_LIMIT} / {sim.actual:.1f}',f'Tick Time: {sim.tick_time:.3f} ms',f'Tick Load: {sim.tick_time*TPS_LIMIT/10:.1f}% | Dropped: {sim.dropped:.3f}s',f'Cell Size: {s.cell_size} | Enemies: {len(s.enemies)}',f'Hash / Tick: {self.avg(self.tick_samples["Spatial Hash"]):.3f} ms',f'Solve / Tick: {self.avg(self.tick_samples["Collision Solve"]):.3f} ms',f'Checks / Tick: {self.avg(self.tick_samples["checks"]):.0f}',f'Duplicate / Tick: {self.avg(self.tick_samples["duplicates"]):.0f}',f'Contacts / Tick: {self.avg(self.tick_samples["contacts"]):.0f}',f'Cells: {self.avg(self.tick_samples["cells"]):.0f} | Entries: {self.avg(self.tick_samples["entries"]):.0f}',f'Max Cell Density (avg): {self.avg(self.tick_samples["density"]):.1f}','Average Time Per Frame']
        for i,line in enumerate(lines): text(line,15,10+i*23,(127,183,241) if i in (0,15) else (220,230,240))
        values=[self.avg(self.samples[n]) for n in self.names]; maximum=max(.001,*values)
        for i,(n,v) in enumerate(zip(self.names,values)):
            row=390+i*18; text(n,15,row); text(f'{v:6.3f} ms',340,row)
            pygame.draw.rect(screen,(50,62,74),(x+S(225),y+S(row+5),S(100),S(10)))
            pygame.draw.rect(screen,(224,155,101) if v==maximum else (127,183,241),(x+S(225),y+S(row+5),round(S(100)*v/maximum),S(10)))
        text(f'Total Work: {self.avg(self.samples["Total Work"]):.3f} ms',15,880)
        text(f'Frames: {len(self.frames)} | Ticks: {len(self.tick_samples["checks"])}',15,903)
        text(f'F12 Snapshot: {"Saved" if saved else "None"} | {s.collision_mode.upper()}',15,926)
