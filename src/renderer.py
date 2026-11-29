import pygame
import upgrades, weapons, spawner, auxiliary
from localization import KO, upgrade_name, category_name, stat_name, korean_font
from effects import HIT_CONFIG
from config import *
from version import VERSION
from state import clamp
from weapon_types import WEAPON_TYPES
from experience import required_xp

class Renderer:
    def __init__(self,s,sim,p,benchmark):
        self.s,self.sim,self.p,self.benchmark=s,sim,p,benchmark
        self.resize()
    def resize(self):
        s=self.s
        self.font=pygame.font.SysFont('consolas',max(8,self.size(18)))
        self.large=pygame.font.SysFont('consolas',self.size(64),bold=True)
        self.upgrade_font=korean_font(pygame,max(8,self.size(18)))
        self.upgrade_large=korean_font(pygame,self.size(64),bold=True)
        self.overlay=pygame.Surface((s.width,s.height),pygame.SRCALPHA); self.overlay.fill((0,0,0,150))
    def size(self,n): return max(1,round(n*self.s.scale))
    def point(self,x,y):
        s=self.s; c=s.render_camera
        return round((x-c['x'])*s.scale),round((y-c['y'])*s.scale)
    def text(self,screen,t,pos,color=TEXT_COLOR,font=None,center=False):
        img=(font or self.font).render(t,True,color)
        screen.blit(img,img.get_rect(center=pos) if center else pos)
    def map(self,screen):
        s=self.s; c=s.render_camera
        screen.fill(BACKGROUND_COLOR)
        l,t=self.point(0,0); r,b=self.point(MAP_WIDTH,MAP_HEIGHT)
        rect=pygame.Rect(l,t,r-l,b-t); visible=rect.clip(screen.get_rect())
        if not visible.width or not visible.height: return
        screen.fill(MAP_COLOR,visible)
        for x in range(max(0,int(c['x']//GRID_SIZE)*GRID_SIZE),min(MAP_WIDTH,int(c['x']+s.view_width)+GRID_SIZE)+1,GRID_SIZE):
            px=self.point(x,0)[0]; pygame.draw.line(screen,GRID_COLOR,(px,visible.top),(px,visible.bottom-1))
        for y in range(max(0,int(c['y']//GRID_SIZE)*GRID_SIZE),min(MAP_HEIGHT,int(c['y']+s.view_height)+GRID_SIZE)+1,GRID_SIZE):
            py=self.point(0,y)[1]; pygame.draw.line(screen,GRID_COLOR,(visible.left,py),(visible.right-1,py))
        pygame.draw.rect(screen,BORDER_COLOR,rect,self.size(4))
    def enemies(self,screen):
        s=self.s; c=s.render_camera; s.debug['visible']=0
        for e in s.enemies:
            g=e['graphics']; r=g['radius']; x,y=self.sim.position(e)
            if x+r<c['x'] or x-r>c['x']+s.view_width or y+r<c['y'] or y-r>c['y']+s.view_height: continue
            s.debug['visible']+=1; pos=self.point(x,y); rr=self.size(r)
            color=(255,255,255) if s.show_hit_flash and e.get('hit_flash',0)>0 else g['color']
            pygame.draw.circle(screen,color,pos,rr); pygame.draw.circle(screen,g['border_color'],pos,rr,min(rr,self.size(g['border_width'])))
            if s.show_enemy_hp and e['hp']<e['max_hp']:
                w=self.size(36); h=self.size(4); left=pos[0]-w//2; top=pos[1]-rr-self.size(7)
                pygame.draw.rect(screen,HEALTH_BACKGROUND_COLOR,(left,top,w,h))
                pygame.draw.rect(screen,LOW_HEALTH_COLOR,(left,top,round(w*e['hp']/e['max_hp']),h))
    def damage_text(self,screen):
        if not self.s.show_damage_text: return
        bounds=screen.get_rect().inflate(self.size(80),self.size(40))
        for t in self.s.damage_texts:
            pos=self.point(t['x'],t['y']-t['age']*HIT_CONFIG['text_speed'])
            if not bounds.collidepoint(pos): continue
            img=self.font.render(f"{t['damage']:.1f}".rstrip('0').rstrip('.'),True,(255,209,123))
            img.set_alpha(round(255*max(0,1-t['age']/HIT_CONFIG['text_duration'])))
            screen.blit(img,img.get_rect(center=pos))
    def hitboxes(self,screen):
        if not self.s.show_hitboxes: return
        for e in self.s.enemies:
            x,y=self.sim.position(e); w=e['collision']['width']/2; h=e['collision']['height']/2
            l,t=self.point(x-w,y-h); r,b=self.point(x+w,y+h)
            rect=pygame.Rect(l,t,max(1,r-l),max(1,b-t))
            if rect.colliderect(screen.get_rect()): pygame.draw.rect(screen,HITBOX_COLOR,rect,1)
    def projectiles(self,screen):
        for b in self.s.projectiles:
            g=b['graphics']; pos=self.point(*self.sim.position(b)); r=self.size(g['radius'])
            pygame.draw.circle(screen,g['color'],pos,r)
            pygame.draw.circle(screen,g['border_color'],pos,r,min(r,self.size(g['border_width'])))
    def auxiliary(self,screen):
        c=auxiliary.AUXILIARY_TYPES['familiar']
        for f in self.s.familiars:
            x,y=self.point(*self.sim.position(f)); r=self.size(c['radius'])
            pygame.draw.circle(screen,c['color'],(x,y),r)
            for side in (-1,1): pygame.draw.circle(screen,(25,55,40),(x+side*self.size(3),y-self.size(2)),self.size(1.5))
        c=auxiliary.AUXILIARY_TYPES['pulse']
        for w in self.s.pulse_waves:
            t=w['age']/c['duration']; r=self.size(c['attack_range']*(.25+.75*t))
            color=tuple(round(v*(1-.65*t)) for v in c['color'])
            pygame.draw.circle(screen,color,self.point(w['x'],w['y']),r,min(r,self.size(3)))
    def gems(self,screen):
        bounds=screen.get_rect()
        for g in self.s.xp_gems:
            x,y=self.point(*self.sim.position(g)); r=self.size(g['radius'])
            if bounds.colliderect((x-r,y-r,2*r+1,2*r+1)):
                pygame.draw.circle(screen,g['color'],(x,y),r)
    def attack_range(self,screen):
        if self.s.show_range:
            stats=weapons.effective_stats(self.s)
            pygame.draw.circle(screen,(100,145,185),self.point(*self.sim.position(self.s.player)),self.size(stats['attack_range']),1)
    def player(self,screen):
        p=self.s.player; color=PLAYER_HIT_COLOR if p['damage_timer']>PLAYER_DAMAGE_COOLDOWN-.1 else PLAYER_COLOR
        pygame.draw.circle(screen,color,self.point(*self.sim.position(p)),self.size(p['radius']))
    def minimap(self,screen):
        s=self.s; size=self.size(150); margin=self.size(20); x=s.width-size-margin; y=margin; kx=size/MAP_WIDTH; ky=size/MAP_HEIGHT
        rect=pygame.Rect(x,y,size,size); pygame.draw.rect(screen,BACKGROUND_COLOR,rect); pygame.draw.rect(screen,TEXT_COLOR,rect,1)
        c=s.render_camera; cr=pygame.Rect(round(x+c['x']*kx),round(y+c['y']*ky),max(1,round(s.view_width*kx)),max(1,round(s.view_height*ky))).clip(rect)
        if cr.width and cr.height: pygame.draw.rect(screen,PLAYER_COLOR,cr,1)
        for e in s.enemies:
            ex,ey=self.sim.position(e); pygame.draw.circle(screen,e['graphics']['border_color'],(round(x+ex*kx),round(y+ey*ky)),self.size(2))
        px,py=self.sim.position(s.player); pygame.draw.circle(screen,PLAYER_COLOR,(round(x+px*kx),round(y+py*ky)),self.size(3))
    def ui(self,screen,clock):
        s=self.s; p=s.player; d=s.debug; sim=self.sim
        lines=[f'Version: {VERSION}',f'FPS: {clock.get_fps():.1f}',f'FPS Limit: {FPS_LIMIT or "Unlimited"}',f'TPS: {sim.actual:.1f} / {TPS_LIMIT}',f'Tick Time: {sim.tick_time:.3f} ms',f'Ticks/Frame: {sim.ticks}',f'Dropped: {sim.dropped:.3f}s',f'Interpolation: {sim.alpha:.3f}','',f'Window: {s.width} x {s.height}',f'View: {s.view_width:.0f} x {s.view_height:.0f}',f'Render Scale: {s.scale:.3f}x',f'X: {p["x"]:.1f} | Y: {p["y"]:.1f}',f'Speed: {p["speed"]} px/s',f'Map: {MAP_WIDTH} x {MAP_HEIGHT}','',f'Enemies: {len(s.enemies)}',f'Visible: {d["visible"]} | Active: {d["active"]} | Far: {d["far"]}',f'Cell Size: {s.cell_size} | {s.collision_mode.upper()}',f'Collision Checks: {d["checks"]}',f'Collision Count: {d["contacts"]}',f'Duplicate Pairs: {d["duplicates"]}',f'Collision Range: {COLLISION_RANGE}',f'Hitboxes: {"ON" if s.show_hitboxes else "OFF"}',f'HP: {p["hp"]:.1f} / {p["max_hp"]:g}',f'Damage Timer: {p["damage_timer"]:.2f}s',f'Profiler: {"ON" if self.p.enabled else "OFF"}','','F1: Spawn 1 | F4: Spawn 100','F2: Reset | F3: Hitboxes','F5: Profiler | F6: Reset Samples','F7: 25 | F8: 32 | F9: 48','F10: 64 | F11: 128','F12: Save Snapshot | TAB: Mode']
        weapon_def=WEAPON_TYPES[s.main_weapon["type"]]; weapon_state=s.main_weapon
        reload_text=(f"Reloading: {weapon_state.get('reload_timer', 0):.1f}s" if weapon_state.get('reload_timer', 0)>0 else f"Ammo: {weapon_state.get('ammo', weapon_def['magazine_size'])}/{weapon_def['magazine_size']}")
        lines.extend([f'Weapon: {weapon_def["name"]}',reload_text,f'Projectiles: {len(s.projectiles)} | Kills: {s.kills}',f'R: Range | T: Attack {"ON" if s.attack_enabled else "OFF"}'])
        for i,line in enumerate(lines):
            if line: self.text(screen,line,(self.size(20),self.size(20)+i*self.size(22)))
        w=min(self.size(400),s.width-20); h=self.size(28); x=(s.width-w)//2; y=s.height-h-self.size(30); ratio=clamp(p['hp']/p['max_hp'],0,1)
        pygame.draw.rect(screen,HEALTH_BACKGROUND_COLOR,(x,y,w,h)); pygame.draw.rect(screen,LOW_HEALTH_COLOR if ratio<=.3 else HEALTH_COLOR,(x,y,int(w*ratio),h)); pygame.draw.rect(screen,TEXT_COLOR,(x,y,w,h),self.size(2)); self.text(screen,f'HP: {p["hp"]:.1f} / {p["max_hp"]:g}',(x+w//2,y+h//2),center=True)
        need=required_xp(p['level']); w=min(self.size(400),s.width//3); h=self.size(28); x=(s.width-w)//2; y=self.size(20)
        pygame.draw.rect(screen,HEALTH_BACKGROUND_COLOR,(x,y,w,h)); pygame.draw.rect(screen,(85,191,139),(x,y,int(w*clamp(p['xp']/need,0,1)),h)); pygame.draw.rect(screen,TEXT_COLOR,(x,y,w,h),self.size(2))
        self.text(screen,f'Lv. {p["level"]} | XP: {p["xp"]:g} / {need:,}',(x+w//2,y+h//2),center=True)
        seconds=s.elapsed_ticks//TPS_LIMIT
        self.text(screen,f'{seconds//60:02d}:{seconds%60:02d} | Kills: {s.kills}',(s.width//2,y+h+self.size(18)),center=True)
        self.text(screen,f'Y: Spawn {"ON" if s.spawn_enabled else "OFF"} ({spawner.rate(seconds):.2f}/s) | H: HP | J: Text | K: Flash',(s.width//2,y+h+self.size(42)),center=True)
        if p['hp']<=0:
            screen.blit(self.overlay,(0,0)); self.text(screen,'GAME OVER',(s.width//2,s.height//2-self.size(30)),LOW_HEALTH_COLOR,self.large,True); self.text(screen,'Press F2 to restart',(s.width//2,s.height//2+self.size(35)),center=True)
    def upgrade_rects(self):
        s=self.s; gap=self.size(18); w=min(self.size(280),(s.width-4*gap)//3); h=self.size(270)
        n=len(s.upgrade_choices); left=(s.width-n*w-(n-1)*gap)//2
        return [pygame.Rect(left+i*(w+gap),(s.height-h)//2,w,h) for i in range(n)]
    def upgrade_menu(self,screen):
        s=self.s
        if not s.pending_upgrades or s.player['hp']<=0: return
        screen.blit(self.overlay,(0,0))
        self.text(screen,KO['level_up'], (s.width//2,s.height//2-self.size(175)),font=self.upgrade_large,center=True)
        self.text(screen,KO['choose'].format(count=s.pending_upgrades),(s.width//2,s.height//2-self.size(130)),font=self.upgrade_font,center=True)
        for i,(key,rect) in enumerate(zip(s.upgrade_choices,self.upgrade_rects())):
            u=upgrades.choice_info(key); color=(224,155,101) if u['category'] in ('weapon','weapon_change') else (85,191,139) if u['category']=='auxiliary' else PLAYER_COLOR
            pygame.draw.rect(screen,(32,40,49),rect,border_radius=self.size(8))
            pygame.draw.rect(screen,color,rect,self.size(2),border_radius=self.size(8))
            if upgrades.is_weapon_change(key):
                effect='현재 무기 강화 단계 초기화'
                title=u['name']
                detail=u['description']
                stack_line='새 무기로 교체'
            elif key=='weapon_upgrade':
                effect=KO['weapon_upgrade_effect']
                title=upgrade_name(key)
                kind=s.main_weapon['type']; level=upgrades.stacks(s,key)+1
                detail={'pistol':'균형형 능력치 강화','assault_rifle':'연사 성능 중심 강화','sniper_rifle':'고위력 강화 · Lv.3/5 관통 +1','shotgun':'산탄 성능 강화 · Lv.3/5 관통 +1','minigun':'연사 성능 중심 강화'}[kind]
                stack_line=KO['stack'].format(old=upgrades.stacks(s,key),new=level)
                if kind in ('sniper_rifle','minigun'):
                    movement=WEAPON_TYPES[kind]['movement_speed']
                    recovery_per_level=0.016 if kind=='sniper_rifle' else 0.014
                    recovered=min(0.08, level*recovery_per_level)
                    effect += f'이동속도 회복 +{recovered*100:.1f}%p'
                if kind in ('sniper_rifle','shotgun') and level in (3,5):
                    effect += ' | 관통 +1'
            else:
                effect=f'+{u["value"]*100:g}%' if u['operation']=='percent_add' else f'+{u["value"]:g}/s'
                if u['category']=='auxiliary': effect=f'+{u["value"]:g}'
                elif u['operation']=='add': effect=f'초당 +{u["value"]:g}'
                title=upgrade_name(key)
                detail=stat_name(u['stat'])
                stack_line=KO['stack'].format(old=upgrades.stacks(s,key),new=upgrades.stacks(s,key)+1)
            card_lines=[f'{i+1}. {title}',category_name(u['category']),detail,effect,stack_line]
            wrapped=[]
            max_width=rect.width-self.size(24)
            for line in card_lines:
                current=''
                for char in line:
                    candidate=current+char
                    if current and self.upgrade_font.size(candidate)[0]>max_width:
                        wrapped.append(current); current=char
                    else:
                        current=candidate
                if current: wrapped.append(current)
            line_height=self.size(29)
            total_height=len(wrapped)*line_height
            start_y=rect.centery-total_height//2+line_height//2
            for j,line in enumerate(wrapped):
                self.text(screen,line,(rect.centerx,start_y+j*line_height),color if j==0 else TEXT_COLOR,font=self.upgrade_font,center=True)
    def draw(self,screen,clock):
        with self.p.measure('Render Camera'): self.s.render_camera=self.s.camera_at(*self.sim.position(self.s.player))
        for name,fn in [('Map Render',self.map),('Range Render',self.attack_range),('Gem Render',self.gems),('Projectile Render',self.projectiles),('Enemy Render',self.enemies),('Hitbox Render',self.hitboxes),('Auxiliary Render',self.auxiliary),('Player Render',self.player),('Damage Text Render',self.damage_text),('Minimap Render',self.minimap)]:
            with self.p.measure(name): fn(screen)
        with self.p.measure('UI Render'): self.ui(screen,clock)
        with self.p.measure('Profiler Render'): self.p.draw(screen,self.font,self.s,self.sim,self.benchmark.saved is not None)
        self.upgrade_menu(screen)
