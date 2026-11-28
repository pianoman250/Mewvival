import time
import upgrades
import pygame
from config import *
from version import VERSION
from state import GameState
from entities import reset,spawn,spawn_many
from simulation import Simulation
from profiler import PerformanceProfiler
from renderer import Renderer
from benchmark import Benchmark

def main():
    pygame.init()
    try:
        screen=pygame.display.set_mode((WINDOW_WIDTH,WINDOW_HEIGHT),pygame.RESIZABLE)
        pygame.display.set_caption(f'Survivor v{VERSION}')
        s=GameState(); s.resize(*screen.get_size()); reset(s)
        p=PerformanceProfiler(PROFILER_SAMPLE_COUNT); sim=Simulation(s,p); bench=Benchmark(); renderer=Renderer(s,sim,p,bench)
        clock=pygame.time.Clock(); last=time.perf_counter(); running=True
        cells={pygame.K_F7:25,pygame.K_F8:32,pygame.K_F9:48,pygame.K_F10:64,pygame.K_F11:128}
        while running:
            clock.tick(FPS_LIMIT); now=time.perf_counter(); dt=now-last; last=now; restart=False
            for event in pygame.event.get():
                if event.type==pygame.QUIT: running=False
                elif event.type==pygame.VIDEORESIZE:
                    w=max(MIN_WINDOW_WIDTH,event.w); h=max(MIN_WINDOW_HEIGHT,event.h)
                    screen=pygame.display.set_mode((w,h),pygame.RESIZABLE) if (w,h)!=(event.w,event.h) else pygame.display.get_surface()
                    s.resize(*screen.get_size()); renderer.resize(); restart=True
                elif event.type==pygame.MOUSEBUTTONDOWN and event.button==1 and s.pending_upgrades and s.player['hp']>0:
                    for i,rect in enumerate(renderer.upgrade_rects()):
                        if rect.collidepoint(event.pos):
                            restart=upgrades.choose(s,i); break
                elif event.type==pygame.KEYDOWN:
                    k=event.key
                    if k==pygame.K_ESCAPE: running=False
                    elif s.pending_upgrades and s.player['hp']>0 and k!=pygame.K_F2:
                        if k in (pygame.K_1,pygame.K_2,pygame.K_3): restart=upgrades.choose(s,k-pygame.K_1)
                    elif k==pygame.K_F1 and s.player['hp']>0: spawn(s,'normal',s.player['x']+400,s.player['y'])
                    elif k==pygame.K_F2: reset(s); bench.clear(); restart=True
                    elif k==pygame.K_F3: s.show_hitboxes=not s.show_hitboxes
                    elif k==pygame.K_F4 and s.player['hp']>0: spawn_many(s,TEST_SPAWN_COUNT)
                    elif k==pygame.K_y: s.spawn_enabled=not s.spawn_enabled; s.spawn_credit=0.; restart=True
                    elif k==pygame.K_h: s.show_enemy_hp=not s.show_enemy_hp
                    elif k==pygame.K_j: s.show_damage_text=not s.show_damage_text; s.damage_texts.clear()
                    elif k==pygame.K_k: s.show_hit_flash=not s.show_hit_flash
                    elif k==pygame.K_r: s.show_range=not s.show_range
                    elif k==pygame.K_t: s.attack_enabled=not s.attack_enabled; s.projectiles.clear(); s.pulse_waves.clear(); restart=True
                    elif k==pygame.K_F5: p.toggle()
                    elif k==pygame.K_F6: restart=True
                    elif k in cells: s.cell_size=cells[k]; bench.restore(s); restart=True
                    elif k==pygame.K_TAB:
                        s.collision_mode = "legacy" if s.collision_mode == "center" else "center"
                        bench.restore(s); restart=True
                    elif s.pending_upgrades and s.player['hp']>0 and k!=pygame.K_F2:
                        if k in (pygame.K_1,pygame.K_2,pygame.K_3): restart=upgrades.choose(s,k-pygame.K_1)
                    elif k==pygame.K_F12 and s.player['hp']>0: bench.save(s); restart=True
            if not running: break
            if restart: sim.reset(); p.reset(); dt=0.; last=time.perf_counter()
            p.begin_frame()
            with p.measure('Input Update'):
                keys=pygame.key.get_pressed(); dx=int(keys[pygame.K_d] or keys[pygame.K_RIGHT])-int(keys[pygame.K_a] or keys[pygame.K_LEFT]); dy=int(keys[pygame.K_s] or keys[pygame.K_DOWN])-int(keys[pygame.K_w] or keys[pygame.K_UP])
            sim.update(dt,dx,dy); renderer.draw(screen,clock)
            with p.measure('Display Flip'): pygame.display.flip()
            p.end_frame()
    finally: pygame.quit()

if __name__=='__main__': main()
