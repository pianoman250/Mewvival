import math
import random
from array import array

class SoundBank:
    """Small procedural SFX bank; no external audio files or network assets required."""
    def __init__(self):
        self.enabled = True
        self.volume = 0.22
        self.sounds = {}
        try:
            import pygame
            if not pygame.mixer.get_init():
                pygame.mixer.init(frequency=22050, size=-16, channels=1, buffer=256)
            self.pygame = pygame
            self._build()
        except Exception:
            self.pygame = None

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
            'minigun':(620,400,.035,.08),'reload':(480,700,.11,.04),
            'hit':(190,110,.045,.12),'kill':(900,1250,.07,.04),
            'xp':(1100,1550,.055,.02),'level':(520,1040,.22,.02),
            'evolution':(360,1450,.42,.025),'emp':(180,65,.24,.08)
        }
        for name,spec in specs.items(): self._tone(name,*spec)

    def play(self,name):
        if not self.enabled or self.pygame is None: return
        sound=self.sounds.get(name)
        if sound:
            sound.set_volume(self.volume)
            # Limit overlapping channels for high-rate weapons.
            sound.play()

    def set_volume(self,value):
        self.volume=max(0.0,min(1.0,float(value)))

    def toggle(self):
        self.enabled=not self.enabled
        return self.enabled

BANK=None
def init():
    global BANK
    BANK=SoundBank()
    return BANK
def play(name):
    if BANK is not None: BANK.play(name)
