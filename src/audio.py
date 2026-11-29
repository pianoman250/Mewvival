import math
import random
import logging
from array import array

class SoundBank:
    """Small procedural SFX bank; no external audio files or network assets required."""
    def __init__(self):
        self.enabled = True
        self.volume = 0.2475
        self.sounds = {}
        self.error = None
        try:
            import pygame
            if not pygame.mixer.get_init():
                pygame.mixer.init(frequency=22050, size=-16, channels=1, buffer=512)
            pygame.mixer.set_num_channels(24)
            self.pygame = pygame
            self._build()
            logging.info("Audio initialized: %s", pygame.mixer.get_init())
        except Exception as exc:
            self.pygame = None
            self.error = str(exc)
            logging.exception("Audio initialization failed")

    def _tone(self, name, start, end, duration, noise=0.0):
        rate=22050; count=max(1,int(rate*duration)); data=array('h')
        phase=0.0
        for i in range(count):
            t=i/rate; f=start+(end-start)*(i/count)
            phase += 2*math.pi*f/rate
            env=min(1.0,i/(rate*.006))*max(0.0,1-i/count)
            sample=math.sin(phase)*env + random.uniform(-1,1)*noise*env
            data.append(max(-32767,min(32767,int(sample*18000))))
        self.sounds[name]=self.pygame.mixer.Sound(buffer=data.tobytes())

    def _build(self):
        specs={
            'pistol':(760,420,.075,.16),'assault_rifle':(520,260,.045,.12),
            'sniper_rifle':(180,90,.16,.25),'shotgun':(250,100,.12,.30),
            'minigun':(620,400,.035,.08),
            'reload':(220,480,.20,.09),'reload_pistol':(300,560,.14,.07),
            'reload_assault_rifle':(240,500,.19,.10),'reload_sniper_rifle':(170,360,.24,.07),
            'reload_shotgun':(190,420,.26,.07),'reload_minigun':(110,300,.38,.05),
            'reload_complete':(520,760,.11,.015),
            'hit':(190,110,.045,.12),'cat_hurt':(680,520,.16,.025),'kill':(900,1250,.07,.04),
            'xp':(1100,1550,.055,.02),'level':(520,1040,.22,.02),
            'evolution':(360,1450,.42,.025),'emp':(180,65,.24,.08)
        }
        for name,spec in specs.items(): self._tone(name,*spec)

    def play(self,name):
        if not self.enabled or self.pygame is None: return
        sound=self.sounds.get(name)
        if sound:
            sound.set_volume(self.volume)
            # Reuse a channel instead of allowing unlimited overlap.
            channel = self.pygame.mixer.find_channel()
            if channel is not None:
                channel.play(sound)

    def set_volume(self,value):
        self.volume=max(0.0,min(1.0,float(value)))

    def toggle(self):
        self.enabled=not self.enabled
        return self.enabled

BANK=None
def init():
    global BANK
    BANK=SoundBank()
    if BANK.pygame is None:
        print(f"[Audio] 초기화 실패: {BANK.error}")
    else:
        print(f"[Audio] 초기화 완료: {BANK.pygame.mixer.get_init()}")
    return BANK
def play(name):
    if BANK is not None: BANK.play(name)
