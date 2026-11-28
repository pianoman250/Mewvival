HIT_CONFIG=dict(flash_duration=0.1,text_duration=0.6,text_speed=45, max_texts=1000)

def hit(s,e,damage):
    e['hit_flash']=HIT_CONFIG['flash_duration']
    if s.show_damage_text:
        s.damage_texts.append(dict(x=e['x'],y=e['y']-e['graphics']['radius']-10,damage=damage,age=0.))
        if len(s.damage_texts)>HIT_CONFIG['max_texts']: del s.damage_texts[0]

def update(s,dt):
    for e in s.enemies:
        if e.get('hit_flash',0)>0: e['hit_flash']=max(0,e['hit_flash']-dt)
    for t in s.damage_texts: t['age']+=dt
    s.damage_texts[:]=[t for t in s.damage_texts if t['age']<HIT_CONFIG['text_duration']]
