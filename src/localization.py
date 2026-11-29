KO = {
    "level_up": "레벨 업!",
    "choose": "업그레이드를 선택하세요 | 남은 선택: {count}",
    "stack": "Lv.{new}",
    "weapon_change": "무기 교체",
    "weapon_upgrade_effect": "무기별 특성 강화",
}

NAMES = dict(
    weapon_upgrade="무기 업그레이드",
    vitality="최대 체력 강화",
    magnet="경험치 흡수 범위",
    projectile_speed="투사체 속도 강화",
    speed="이동속도 강화",
    wisdom="경험치 획득량 증가",
    magazine="탄창 확장",
    damage_reduction="피해 감소",
    regeneration="체력 재생",
    familiar="전투 드론",
    emp="전기 자기장",
    slow_field="교란 자기장",
    kill_heal="처치 회복",
    reload_speed="재장전 속도 강화",
    critical="치명타 확률",
)

CATEGORIES = dict(
    weapon="주력 무기",
    weapon_change="무기 교체",
    evolution="특수 진화",
    auxiliary="보조 장비",
    player="플레이어 능력치",
)

STATS = dict(
    weapon_stats="무기 능력치",
    max_hp="최대 체력",
    movement_speed="이동속도",
    collection_range="경험치 흡수 범위",
    xp_multiplier="경험치 획득량",
    regeneration="초당 체력 회복",
    summon_count="전투 드론 수",
    emp_damage="전기 자기장 피해량",
    slow_strength="교란 자기장 감속",
    projectile_speed="투사체 속도",
    magazine_capacity="탄창 용량",
    damage_reduction="받는 피해",
    reload_time="재장전 시간",
    critical_chance="치명타 확률",
    kill_heal="처치 회복량",
)

def upgrade_name(key):
    return NAMES.get(key, key)

def category_name(key):
    return CATEGORIES.get(key, key)

def stat_name(key):
    return STATS.get(key, key)

def korean_font(pygame, size, bold=False):
    for name in ("malgungothic", "malgun gothic", "notosanscjkkr", "nanumgothic", "applegothic"):
        path = pygame.font.match_font(name, bold=bold)
        if path:
            return pygame.font.Font(path, size)
    import os
    path = os.path.join(os.environ.get("WINDIR", r"C:\\Windows"), "Fonts", "malgunbd.ttf" if bold else "malgun.ttf")
    if os.path.isfile(path):
        return pygame.font.Font(path, size)
    return pygame.font.SysFont(None, size, bold=bold)
