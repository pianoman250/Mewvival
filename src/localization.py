KO = {
    "level_up": "레벨 업!",
    "choose": "업그레이드를 선택하세요 | 남은 선택: {count}",
    "stack": "중첩: {old} → {new}",
    "weapon_change": "무기 교체",
    "weapon_upgrade_effect": "무기별 특성 강화",
}
NAMES = dict(
    weapon_upgrade="무기 업그레이드",
    vitality="최대 체력 강화", speed="이동 속도 강화", magnet="경험치 흡수 범위 강화",
    wisdom="경험치 획득량 강화", regeneration="체력 재생", familiar="전투 드론", emp="전기 자기장", slow_field="교란 자기장",
)
CATEGORIES = dict(weapon="주력 무기", weapon_change="무기 교체", evolution="특수 업그레이드", auxiliary="보조 공격", player="플레이어")
STATS = dict(
    weapon_stats="무기 능력치", max_hp="최대 체력", movement_speed="이동 속도",
    collection_range="경험치 흡수 거리", xp_multiplier="경험치 획득량",
    regeneration="체력 회복", summon_count="소환수 개수", emp_damage="EMP 피해량", slow_strength="감속 효과",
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
    path = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts", "malgunbd.ttf" if bold else "malgun.ttf")
    if os.path.isfile(path):
        return pygame.font.Font(path, size)
    return pygame.font.SysFont(None, size, bold=bold)
