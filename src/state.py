from config import *
import random

def clamp(v, lo, hi):
    return max(lo, min(v, hi))

class GameState:
    def __init__(self):
        self.player = dict(facing_x=0.0,facing_y=1.0,attack_facing_x=0.0,attack_facing_y=1.0,attack_release_timer=0.0,x=MAP_WIDTH/2,y=MAP_HEIGHT/2,prev_x=MAP_WIDTH/2,prev_y=MAP_HEIGHT/2,radius=PLAYER_RADIUS,speed=PLAYER_SPEED,hp=PLAYER_MAX_HP,max_hp=PLAYER_MAX_HP,damage_timer=0.,level=1,xp=0.)
        self.enemies = []
        self.projectiles = []
        self.xp_gems = []
        self.next_uid = 0
        self.kills = 0
        self.elapsed_ticks = 0
        self.spawn_credit = 0.
        self.spawn_rng = random.Random()
        self.damage_texts = []
        self.show_damage_text = True
        self.show_enemy_hp = True
        self.show_hit_flash = True
        self.main_weapon = {}
        self.pending_upgrades = 0
        self.upgrade_choices = []
        self.show_upgrade_status = False
        self.auto_paused = False
        self.passive_upgrades = {}
        self.auxiliary_upgrades = {}
        self.familiars = []
        self.emp_fields = []
        self.emp_cooldown = 0.
        self.slow_field_active = False
        self.follow_angle = 0.
        self.show_range = False
        self.attack_enabled = True
        self.camera = dict(x=0.,y=0.)
        self.render_camera = self.camera.copy()
        self.cell_size = SPATIAL_CELL_SIZE
        self.collision_mode = "center"
        self.show_hitboxes = False
        self.debug = {}
        self.resize(WINDOW_WIDTH, WINDOW_HEIGHT)

    def resize(self,w,h):
        self.width,self.height = w,h
        self.scale = h/BASE_VIEW_HEIGHT
        self.view_width,self.view_height = w/self.scale,BASE_VIEW_HEIGHT
        self.update_camera()

    def camera_at(self,x,y):
        def axis(p,view,extent):
            return (extent-view)/2 if view>=extent else clamp(p-view/2,0,extent-view)
        return dict(x=axis(x,self.view_width,MAP_WIDTH),y=axis(y,self.view_height,MAP_HEIGHT))

    def update_camera(self):
        self.camera = self.camera_at(self.player['x'],self.player['y'])

    def snapshot_positions(self):
        for e in [self.player,*self.enemies,*self.projectiles,*self.xp_gems,*self.familiars]:
            e['prev_x'],e['prev_y']=e['x'],e['y']

    def reset_debug(self):
        self.debug = dict(active=0,far=0,visible=0,checks=0,contacts=0,duplicates=0,cells=0,entries=0,density=0)
