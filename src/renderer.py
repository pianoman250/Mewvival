import pygame
import math
import upgrades, weapons, spawner, auxiliary
from localization import KO, upgrade_name, category_name, stat_name, korean_font
from effects import HIT_CONFIG
from config import *
from version import VERSION
from state import clamp
from weapon_types import WEAPON_TYPES, EVOLUTION_TYPES
from upgrades import UPGRADE_TYPES, RARITY_WEIGHTS
from experience import required_xp

class Renderer:
    def __init__(self,s,sim,p,benchmark):
        self.s,self.sim,self.p,self.benchmark=s,sim,p,benchmark
        self.sprites={}
        self.game_over_restart_rect=pygame.Rect(0,0,0,0)
        asset_dir=__import__('os').path.join(__import__('os').path.dirname(__file__),'assets')
        for i in range(8):
            path=__import__('os').path.join(asset_dir,f'player_{i}.png')
            try: self.sprites[f'player_{i}']=pygame.image.load(path).convert_alpha()
            except Exception: pass
        try: self.sprites['enemy']=pygame.image.load(__import__('os').path.join(asset_dir,'enemy_normal.png')).convert_alpha()
        except Exception: pass
        self.resize()
    def resize(self):
        s=self.s
        self.font=pygame.font.SysFont('consolas',max(8,self.size(18)))
        self.large=pygame.font.SysFont('consolas',self.size(64),bold=True)
        self.upgrade_font=korean_font(pygame,max(8,self.size(18)))
        self.upgrade_large=korean_font(pygame,self.size(64),bold=True)
        self.overlay=pygame.Surface((s.width,s.height),pygame.SRCALPHA); self.overlay.fill((0,0,0,150))
        self.scaled_sprites={}
        for key,sprite in self.sprites.items():
            size=self.size(72 if key.startswith('player_') else 42)
            self.scaled_sprites[key]=pygame.transform.smoothscale(sprite,(size,size))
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
            enemy_sprite=self.scaled_sprites.get('enemy')
            if enemy_sprite:
                sprite=pygame.transform.smoothscale(enemy_sprite,(self.size(42),self.size(42)))
                if s.show_hit_flash and e.get('hit_flash',0)>0:
                    sprite=sprite.copy(); sprite.fill((255,150,150,255),special_flags=pygame.BLEND_RGBA_MULT)
                screen.blit(sprite,sprite.get_rect(center=pos))
            else:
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
            # Compact rounded support drone with side pods and a blue sensor.
            body=pygame.Rect(x-r,y-round(r*.62),r*2,round(r*1.24))
            pygame.draw.ellipse(screen,(55,70,88),body)
            pygame.draw.ellipse(screen,(105,190,225),body.inflate(-self.size(5),-self.size(5)),self.size(2))
            for side in (-1,1):
                pod=pygame.Rect(x+side*self.size(8)-self.size(3),y-self.size(3),self.size(6),self.size(7))
                pygame.draw.ellipse(screen,(85,105,125),pod)
            pygame.draw.circle(screen,(130,220,255),(x,y),self.size(3))
        emp=auxiliary.AUXILIARY_TYPES['emp']
        for field in self.s.emp_fields:
            progress=field['age']/emp['duration']
            radius=self.size(emp['attack_range'])
            center=self.point(field['x'],field['y'])
            alpha=max(35,round(125*(1-progress)))
            color=(*emp['color'],alpha)
            surface=pygame.Surface((radius*2+4,radius*2+4),pygame.SRCALPHA)
            pygame.draw.circle(surface,color,(radius+2,radius+2),radius,self.size(3))
            screen.blit(surface,(center[0]-radius-2,center[1]-radius-2))
        slow_count=self.s.auxiliary_upgrades.get('slow_field',0)
        if slow_count:
            slow=auxiliary.AUXILIARY_TYPES['slow_field']
            radius=self.size(slow['attack_range'])
            center=self.point(self.s.player['x'],self.s.player['y'])
            surface=pygame.Surface((radius*2+4,radius*2+4),pygame.SRCALPHA)
            pygame.draw.circle(surface,(*slow['color'],45),(radius+2,radius+2),radius)
            pygame.draw.circle(surface,(*slow['color'],150),(radius+2,radius+2),radius,self.size(2))
            screen.blit(surface,(center[0]-radius-2,center[1]-radius-2))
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
        p=self.s.player
        color=PLAYER_HIT_COLOR if p['damage_timer']>PLAYER_DAMAGE_COOLDOWN-.1 else PLAYER_COLOR
        px,py=self.point(*self.sim.position(p)); radius=self.size(p['radius'])

        # Attack facing takes priority while a target is present and for 0.5s after it disappears.
        if p.get('attack_release_timer',0.0)>0:
            facing_x=p.get('attack_facing_x',p.get('facing_x',0.0))
            facing_y=p.get('attack_facing_y',p.get('facing_y',1.0))
        else:
            facing_x=p.get('facing_x',0.0)
            facing_y=p.get('facing_y',1.0)

        angle=math.atan2(facing_y,facing_x)
        # Source sheet order is not a clockwise 8-direction sequence.
        # The available views are reused with horizontal flips where appropriate.
        if -math.pi/8 <= angle < math.pi/8:
            sprite_key,flip='player_3',False                 # right
        elif math.pi/8 <= angle < 3*math.pi/8:
            sprite_key,flip='player_2',False                 # down-right
        elif 3*math.pi/8 <= angle < 5*math.pi/8:
            sprite_key,flip='player_1',False                 # down
        elif 5*math.pi/8 <= angle < 7*math.pi/8:
            sprite_key,flip='player_0',True                  # down-left
        elif angle >= 7*math.pi/8 or angle < -7*math.pi/8:
            sprite_key,flip='player_4',False                 # left
        elif -7*math.pi/8 <= angle < -5*math.pi/8:
            sprite_key,flip='player_6',False                 # up-left
        elif -5*math.pi/8 <= angle < -3*math.pi/8:
            sprite_key,flip='player_5',False                 # up
        else:
            sprite_key,flip='player_6',True                  # up-right

        sprite=self.scaled_sprites.get(sprite_key)
        if sprite:
            if flip:
                sprite=pygame.transform.flip(sprite,True,False)
            if p['damage_timer']>0:
                sprite=sprite.copy()
                sprite.fill((255,170,170,255),special_flags=pygame.BLEND_RGBA_MULT)
            screen.blit(sprite,sprite.get_rect(center=(px,py)))
        else:
            pygame.draw.circle(screen,color,(px,py),radius)

        # Health is displayed above the character.
        hp_ratio=clamp(p['hp']/max(1,p['max_hp']),0,1)
        bar_w=self.size(54); bar_h=max(3,self.size(5))
        hp_x=px-bar_w//2; hp_y=py-self.size(48)
        hp_label=self.font.render(f'HP {p["hp"]:.0f}/{p["max_hp"]:.0f}',True,TEXT_COLOR)
        screen.blit(hp_label,hp_label.get_rect(center=(px,hp_y-self.size(9))))
        pygame.draw.rect(screen,(25,30,36),(hp_x,hp_y,bar_w,bar_h),border_radius=self.size(2))
        hp_color=(85,191,139) if hp_ratio>0.3 else (239,100,100)
        pygame.draw.rect(screen,hp_color,(hp_x,hp_y,round(bar_w*hp_ratio),bar_h),border_radius=self.size(2))

        # Ammo and reload progress are displayed below the character.
        weapon=self.s.main_weapon
        definition=WEAPON_TYPES[weapon['type']]
        capacity=weapons.magazine_capacity(self.s,definition['magazine_size'])
        ammo=max(0,min(capacity,weapon.get('ammo',capacity)))
        ratio=ammo/capacity if capacity else 0.0
        ammo_y=py+self.size(39)
        if weapon.get('reload_timer',0)>0:
            ratio=1.0-weapon['reload_timer']/definition['reload_time']
            label='RELOADING'
            bar_color=(235,180,85)
        else:
            label=f'{ammo}/{capacity}'
            bar_color=(85,191,139) if ratio>0.25 else (239,100,100)
        ammo_label=self.font.render(label,True,TEXT_COLOR)
        screen.blit(ammo_label,ammo_label.get_rect(center=(px,ammo_y)))
        bar_y=ammo_y+self.size(9)
        pygame.draw.rect(screen,(25,30,36),(hp_x,bar_y,bar_w,bar_h),border_radius=self.size(2))
        pygame.draw.rect(screen,bar_color,(hp_x,bar_y,round(bar_w*clamp(ratio,0,1)),bar_h),border_radius=self.size(2))

    def minimap(self,screen):
        s=self.s; size=self.size(150); margin=self.size(20); x=s.width-size-margin; y=margin; kx=size/MAP_WIDTH; ky=size/MAP_HEIGHT
        rect=pygame.Rect(x,y,size,size); pygame.draw.rect(screen,BACKGROUND_COLOR,rect); pygame.draw.rect(screen,TEXT_COLOR,rect,1)
        c=s.render_camera; cr=pygame.Rect(round(x+c['x']*kx),round(y+c['y']*ky),max(1,round(s.view_width*kx)),max(1,round(s.view_height*ky))).clip(rect)
        if cr.width and cr.height: pygame.draw.rect(screen,PLAYER_COLOR,cr,1)
        for e in s.enemies:
            ex,ey=self.sim.position(e); pygame.draw.circle(screen,e['graphics']['border_color'],(round(x+ex*kx),round(y+ey*ky)),self.size(2))
        px,py=self.sim.position(s.player); pygame.draw.circle(screen,PLAYER_COLOR,(round(x+px*kx),round(y+py*ky)),self.size(3))
    def ui(self,screen,clock):
        s=self.s; p=s.player; sim=self.sim
        self.text(screen,f'v{VERSION}  |  FPS: {clock.get_fps():.0f}  |  TPS: {sim.actual:.0f}',(self.size(20),self.size(16)))
        need=required_xp(p['level']); w=min(self.size(400),s.width//3); h=self.size(28); x=(s.width-w)//2; y=self.size(20)
        pygame.draw.rect(screen,HEALTH_BACKGROUND_COLOR,(x,y,w,h)); pygame.draw.rect(screen,(85,191,139),(x,y,int(w*clamp(p['xp']/need,0,1)),h)); pygame.draw.rect(screen,TEXT_COLOR,(x,y,w,h),self.size(2))
        self.text(screen,f'Lv. {p["level"]} | XP: {p["xp"]:g} / {need:,}',(x+w//2,y+h//2),center=True)
        seconds=s.elapsed_ticks//TPS_LIMIT
        self.text(screen,f'{seconds//60:02d}:{seconds%60:02d} | Kills: {s.kills}',(s.width//2,y+h+self.size(18)),center=True)
        w=min(self.size(400),s.width-20); h=self.size(28); x=(s.width-w)//2; y=s.height-h-self.size(30); ratio=clamp(p['hp']/p['max_hp'],0,1)
        pygame.draw.rect(screen,HEALTH_BACKGROUND_COLOR,(x,y,w,h)); pygame.draw.rect(screen,LOW_HEALTH_COLOR if ratio<=.3 else HEALTH_COLOR,(x,y,int(w*ratio),h)); pygame.draw.rect(screen,TEXT_COLOR,(x,y,w,h),self.size(2)); self.text(screen,f'HP: {p["hp"]:.1f} / {p["max_hp"]:g}',(x+w//2,y+h//2),center=True)
        if p['hp']<=0:
            screen.blit(self.overlay,(0,0))
            self.text(screen,'게임 오버',(s.width//2,s.height//2-self.size(90)),LOW_HEALTH_COLOR,self.upgrade_large,True)
            self.text(screen,f'생존 시간 {self.s.elapsed_ticks/60:05.2f} · 처치 {s.kills}',(s.width//2,s.height//2-self.size(35)),font=self.upgrade_font,center=True)
            bw=min(self.size(220),s.width-self.size(40)); bh=self.size(58)
            self.game_over_restart_rect=pygame.Rect((s.width-bw)//2,s.height//2+self.size(15),bw,bh)
            pygame.draw.rect(screen,(67,142,213),self.game_over_restart_rect,border_radius=self.size(9))
            pygame.draw.rect(screen,(160,205,245),self.game_over_restart_rect,self.size(2),border_radius=self.size(9))
            self.text(screen,'다시 시작',(s.width//2,self.game_over_restart_rect.centery),color=(255,255,255),font=self.upgrade_font,center=True)
            self.text(screen,'F2',(s.width//2,self.game_over_restart_rect.bottom+self.size(18)),font=self.font,center=True)
    def upgrade_rects(self):
        s=self.s; gap=self.size(18); w=min(self.size(280),(s.width-4*gap)//3); h=self.size(270)
        n=len(s.upgrade_choices); left=(s.width-n*w-(n-1)*gap)//2
        return [pygame.Rect(left+i*(w+gap),(s.height-h)//2,w,h) for i in range(n)]
    def upgrade_menu(self,screen):
        s=self.s
        if not s.upgrade_choices or s.player['hp']<=0: return
        screen.blit(self.overlay,(0,0))
        is_evolution_offer = bool(s.upgrade_choices) and all(upgrades.is_evolution(key) for key in s.upgrade_choices)
        title = '특수 진화' if is_evolution_offer else KO['level_up']
        subtitle = '무기 진화 형태를 선택하세요' if is_evolution_offer else KO['choose'].format(count=s.pending_upgrades)
        self.text(screen,title, (s.width//2,s.height//2-self.size(175)),font=self.upgrade_large,center=True)
        self.text(screen,subtitle,(s.width//2,s.height//2-self.size(130)),font=self.upgrade_font,center=True)
        for i,(key,rect) in enumerate(zip(s.upgrade_choices,self.upgrade_rects())):
            u=upgrades.choice_info(key)
            rarity_colors={'common':(145,153,163),'rare':(67,142,213),'epic':(167,122,224),'legendary':(214,163,72)}
            color=rarity_colors.get(u.get('rarity'),(224,155,101) if u['category'] in ('weapon','weapon_change','evolution') else (85,191,139) if u['category']=='auxiliary' else PLAYER_COLOR)
            pygame.draw.rect(screen,(32,40,49),rect,border_radius=self.size(8))
            pygame.draw.rect(screen,color,rect,self.size(2),border_radius=self.size(8))
            if upgrades.is_evolution(key):
                kind=upgrades.evolution_type(key)
                definition=WEAPON_TYPES[kind]
                stats=definition['stats']
                title=definition['name']
                card_lines=[f'{i+1}. {title}','특수 진화',
                            f'공격력 {stats["damage"]:g}',
                            f'공격 속도 {stats["attack_speed"]:g}/s',
                            f'사거리 {stats["attack_range"]:g}',
                            f'이동속도 {definition["movement_speed"]*100:g}%',
                            f'탄창 {definition["magazine_size"]}발 · 재장전 {definition["reload_time"]:g}초',
                            '기존 강화 단계 유지']
            elif upgrades.is_weapon_change(key):
                kind=upgrades.weapon_change_type(key)
                definition=WEAPON_TYPES[kind]
                stats=definition['stats']
                names={'pistol':'권총','assault_rifle':'돌격소총','sniper_rifle':'저격소총','shotgun':'샷건','minigun':'미니건'}
                title=names.get(kind,definition['name'])
                damage_line=f'공격력 {stats["damage"]:g}'
                if kind=='shotgun':
                    damage_line=f'펠릿 공격력 {stats["damage"]:g} × {stats["projectile_count"]}'
                card_lines=[f'{i+1}. 무기 교체: {title}',
                            damage_line,
                            f'공격 속도 {stats["attack_speed"]:g}/s',
                            f'사거리 {stats["attack_range"]:g}',
                            f'이동속도 {definition["movement_speed"]*100:g}%',
                            f'탄창 {definition["magazine_size"]}발 · 재장전 {definition["reload_time"]:g}초',
                            '현재 무기 강화 단계 초기화']
            elif key=='weapon_upgrade':
                title=upgrade_name(key)
                kind=s.main_weapon['type']; level=upgrades.stacks(s,key)+1
                definition=WEAPON_TYPES[kind]; growth=definition['upgrade']
                names={'pistol':'권총','assault_rifle':'돌격소총','sniper_rifle':'저격소총','shotgun':'샷건','minigun':'미니건'}
                card_lines=[f'{i+1}. 무기 업그레이드',names.get(kind,definition['name']),
                            f'공격력 +{growth.get("damage",0)*100:g}%',
                            f'공격 속도 +{growth.get("attack_speed",0)*100:g}%',
                            f'사거리 +{growth.get("attack_range",0)*100:g}%']
                movement=definition['movement_speed']
                if movement < 1.0:
                    recovery=min(0.075,level*0.015)-min(0.075,(level-1)*0.015)
                    if recovery>0: card_lines.append(f'이동속도 회복 +{recovery*100:.1f}%p')
                if kind in ('sniper_rifle','shotgun') and level in (3,5):
                    card_lines.append('관통 +1')
                card_lines.append(f'무기 업그레이드 Lv.{level}')
            else:
                title=upgrade_name(key)
                detail=stat_name(u['stat'])
                if u['category']=='auxiliary':
                    effect=f'+{u["value"]:g}'
                elif u['operation']=='percent_add':
                    effect=f'+{u["value"]*100:g}%'
                elif u['operation']=='add':
                    effect=f'초당 +{u["value"]:g}'
                else:
                    effect=f'+{u["value"]:g}'
                card_lines=[f'{i+1}. {title}',u.get('rarity','').upper(),category_name(u['category']),detail,effect,
                            f'Lv.{upgrades.stacks(s,key)+1}']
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

    def upgrade_status(self,screen):
        s=self.s
        if not s.show_upgrade_status or s.upgrade_choices or s.player['hp']<=0:
            return
        panel_w=min(self.size(760),s.width-self.size(40))
        panel_h=min(self.size(620),s.height-self.size(40))
        panel=pygame.Rect((s.width-panel_w)//2,(s.height-panel_h)//2,panel_w,panel_h)
        shade=pygame.Surface((s.width,s.height),pygame.SRCALPHA)
        shade.fill((0,0,0,165))
        screen.blit(shade,(0,0))
        pygame.draw.rect(screen,(27,34,43),panel,border_radius=self.size(12))
        pygame.draw.rect(screen,(110,150,190),panel,self.size(2),border_radius=self.size(12))

        left=panel.left+self.size(28)
        y=panel.top+self.size(24)
        line=self.size(29)
        self.text(screen,'플레이어 스탯',(panel.centerx,y),font=self.upgrade_large,center=True)
        y+=self.size(52)
        tab_img=self.upgrade_font.render('TAB: 닫기',True,(175,190,205)); screen.blit(tab_img,tab_img.get_rect(topright=(panel.right-self.size(20),panel.top+self.size(22))))

        weapon=s.main_weapon
        kind=weapon['type']
        definition=WEAPON_TYPES[kind]
        level=weapon.get('upgrades',{}).get('weapon_upgrade',0)
        stats=weapons.effective_stats(s)
        self.text(screen,'주력 무기',(left,y),color=(235,180,105),font=self.upgrade_font)
        y+=line
        base_stats=definition['stats']
        self.text(screen,f"{definition['name']}  |  무기 업그레이드 Lv.{level}",(left,y),font=self.upgrade_font)
        y+=line
        self.text(screen,f"공격력 {base_stats['damage']:g} → {stats['damage']:.1f}  |  공격 속도 {base_stats['attack_speed']:g} → {stats['attack_speed']:.2f}/s",(left,y),font=self.upgrade_font)
        y+=line
        self.text(screen,f"사거리 {stats['attack_range']:.0f}  |  관통 {stats.get('pierce',0)}  |  탄창 {weapon.get('ammo',0)}/{definition['magazine_size']}",(left,y),font=self.upgrade_font)
        y+=line
        self.text(screen,f"이동속도 {s.player['speed']:.1f} ({s.player['speed']/PLAYER_SPEED*100:.1f}%)",(left,y),font=self.upgrade_font)
        y+=self.size(38)

        self.text(screen,'플레이어 업그레이드',(left,y),color=(110,205,150),font=self.upgrade_font)
        y+=line
        player_names={'vitality':'최대 체력 강화','speed':'이동 속도 강화','magnet':'경험치 흡수 범위 강화','wisdom':'경험치 획득량 강화','regeneration':'체력 재생','reload_speed':'재장전 속도 강화','magazine':'탄창 확장','damage_reduction':'피해 감소','projectile_speed':'투사체 속도 강화','critical':'치명타 확률','kill_heal':'처치 회복'}
        player_items=[(key,player_names.get(key,key),value) for key,value in s.passive_upgrades.items() if value>0]
        if player_items:
            for key,name,value in player_items:
                data=upgrades.UPGRADE_TYPES.get(key,{})
                per=data.get('value',0)
                if data.get('operation')=='percent_add':
                    sign='-' if key in ('damage_reduction','reload_speed') else '+'
                    contribution=f'{sign}{per*value*100:g}%'
                elif key=='critical':
                    contribution=f'+{per*value*100:g}%p'
                elif key=='kill_heal':
                    contribution=f'+{per*value:g}HP/처치'
                elif key=='regeneration':
                    contribution=f'+{per*value:g}/초'
                else:
                    contribution=f'+{per*value:g}'
                self.text(screen,f'{name}  Lv.{value}  ({contribution})',(left,y),font=self.upgrade_font); y+=line
        else:
            self.text(screen,'없음',(left,y),color=(165,175,185),font=self.upgrade_font); y+=line
        y+=self.size(18)

        self.text(screen,'보조 공격',(left,y),color=(110,205,150),font=self.upgrade_font)
        y+=line
        auxiliary_names={'familiar':'전투 드론','emp':'전기 자기장','slow_field':'교란 자기장'}
        auxiliary_items=[(key,auxiliary_names.get(key,key),value) for key,value in s.auxiliary_upgrades.items() if value>0]
        if auxiliary_items:
            for key,name,value in auxiliary_items:
                data=upgrades.UPGRADE_TYPES.get(key,{})
                per=data.get('value',0)
                if key=='emp': contribution=f'+{per*value:g} 피해/틱'
                elif key=='slow_field': contribution=f'+{per*value*100:g}%p 감속'
                else: contribution=f'+{per*value:g}대'
                self.text(screen,f'{name}  Lv.{value}  ({contribution})',(left,y),font=self.upgrade_font); y+=line
        else:
            self.text(screen,'없음',(left,y),color=(165,175,185),font=self.upgrade_font); y+=line

        if kind in EVOLUTION_TYPES:
            self.text(screen,f"특수 진화: {definition['name']}",(left,panel.bottom-self.size(38)),color=(235,180,105),font=self.upgrade_font)

    def draw(self,screen,clock):
        with self.p.measure('Render Camera'): self.s.render_camera=self.s.camera_at(*self.sim.position(self.s.player))
        for name,fn in [('Map Render',self.map),('Range Render',self.attack_range),('Gem Render',self.gems),('Projectile Render',self.projectiles),('Enemy Render',self.enemies),('Hitbox Render',self.hitboxes),('Auxiliary Render',self.auxiliary),('Player Render',self.player),('Damage Text Render',self.damage_text),('Minimap Render',self.minimap)]:
            with self.p.measure(name): fn(screen)
        with self.p.measure('UI Render'): self.ui(screen,clock)
        with self.p.measure('Profiler Render'): self.p.draw(screen,self.font,self.s,self.sim,self.benchmark.saved is not None)
        self.upgrade_menu(screen)
        self.upgrade_status(screen)
        if getattr(self.s,'auto_paused',False):
            self.text(screen,'일시정지됨',(self.s.width//2,self.s.height//2-self.size(20)),font=self.upgrade_large,center=True)
            self.text(screen,'P 키를 눌러 계속',(self.s.width//2,self.s.height//2+self.size(24)),font=self.upgrade_font,center=True)
