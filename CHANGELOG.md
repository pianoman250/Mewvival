# Survivor

프로젝트 버전은 `version.py`에서 관리합니다. 실행 진입점은 `main.py`입니다.

## 실행

```sh
python -m pip install -r requirements.txt
python main.py
```

## 조작키

WASD/방향키 이동, ESC 종료. F1 적 1개, F4 적 100개 생성. F2 게임 초기화(벤치마크 저장도 삭제), F3 히트박스, F5 프로파일러, F6 측정 초기화.

F7/F8/F9/F10/F11: 셀 크기 25/32/48/64/128. TPS는 60 고정. 기본 셀 25. TAB: 중심 좌표 방식(CENTER, 기본)과 기존 방식(LEGACY) 전환. 전환 시 저장 배치 복원 및 측정 초기화.
F12: 살아 있는 현재 배치를 메모리에 저장(다시 누르면 덮어쓰기). 이후 셀 또는 알고리즘 변경 시 저장 배치 복원 및 측정 초기화. 저장하지 않으면 현재 배치 유지. 저장은 실행 중에만 유지됩니다.

## 벤치마크

동일 창 크기, 동일 입력 및 동일 측정 시간으로 비교하세요. F12 저장 후 각 셀 키를 누르고 동일 시간 경과 후 기록하세요. 적 배치는 충돌 결과에 따라 달라질 수 있습니다. 게임 오버 후 측정은 유효하지 않습니다.

Hash/Solve per Tick은 최근 120틱 평균, 프레임 항목은 최근 120프레임 평균입니다. 검사/중복/보정 수는 두 반복의 합, 셀 수/등록 수/최대 밀도는 마지막 반복의 값에 대한 평균입니다. 1% Low는 짧은 표본의 참고값입니다. 추가 통계 자체의 비용이 있으므로 이전 버전과 완전히 동일한 측정 환경은 아닙니다.

## 모듈

main: 실행 및 입력 이벤트 / version: 전체 버전 / config: 설정 / state: 상태 / entities: 이동·생성 / collision: 충돌 / simulation: 고정 틱 / renderer: 출력 / profiler: 측정 / benchmark: 배치 저장.

## v0.2.8

CENTER는 중심 셀 하나에 등록하고 같은 셀 및 한쪽 방향의 인접 셀을 검사합니다. 큰 히트박스는 검사 범위를 확장합니다. 두 반복마다 해시를 다시 생성합니다. 보정 도중 위치가 변하므로 검사 순서에 따라 결과가 달라질 수 있습니다.


## v0.3.0 — Magic Staff

Automatic magic projectiles: 25 damage, 2 attacks/s, 500 range, 1000 speed. R toggles range display; T toggles automatic attacks (off for collision benchmarks). F12 snapshots include combat state. Weapon definitions live in weapon_types.py. Upgrade application and weapon selection UI are not implemented yet.

## v0.3.1 — Experience System

Magic Staff 공격력 40. 적 제거 시 XP 보석 생성, 중심 반경 45에서 흡수 시작, 속도 1000/s, 접촉 시 수집. 레벨별 필요 XP는 experience.py에서 사인 곡선으로 미리 계산하며 Lv.50 이후 100,000 고정. 초과 XP 이월, F2 초기화 및 F12 경험치 상태 복원. 업그레이드 UI는 미구현.

## v0.3.2
Level-up pauses simulation and offers three distinct weighted upgrades. Select with mouse or 1–3. Pending levels are processed in order. All percentage bonuses to the same stat add together. Vitality adds the gained maximum HP to current HP. F2 resets upgrades; benchmark snapshots include pending choices. Nine stat upgrades are defined in upgrades.py; multishot, auxiliary attacks, rarity and weapon switching are deferred.
