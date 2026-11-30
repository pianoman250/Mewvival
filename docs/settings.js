const SettingGroups=[
['그래픽',[['scale','객체 그래픽 크기',150,75,200,5],['cap','FPS 제한','0',['30','60','120','144','165','240','0']],['fullscreen','전체 화면','action']], [['fps','FPS 표시',false],['resolution','렌더링 해상도',100,25,100,5],['particles','파티클 효과',true],['density','파티클 표시량',100,25,200,25],['motion','이동 애니메이션',true],['expression','표정 애니메이션',true,'pending'],['grid','맵 격자 표시',true]]],
['사운드',[['master','전체 볼륨',45,0,100,1],['combat','무기 사운드 볼륨',100,0,100,1],['effects','효과음 볼륨',100,0,100,1],['ui','UI 사운드 볼륨',100,0,100,1],['music','배경 음악 볼륨',50,0,100,1,'pending']], [['voices','최대 동시 재생 수','32',['8','16','32','64']],['backgroundMute','백그라운드 음소거',true]]],
['인터페이스',[['uiScale','UI 크기',100,75,150,5],['hp','플레이어 체력 바',true],['ammo','탄창 표시',true],['language','언어 설정','한국어',['한국어','English'],'pending']], [['opacity','UI 투명도',100,25,100,5],['damage','피해량 표시',false],['xp','경험치 획득량 표시',false],['allStats','미획득 스탯 표시',false],['unit','거리 단위 표시','m',['m','내부 단위']]]],
['조작',[['bindings','단축키 변경','action'],['autoReload','자동 재장전',true],['stickSize','모바일 조이스틱 크기',100,50,200,5],['buttonSize','모바일 버튼 크기',100,50,200,5],['vibration','모바일 진동',false]], [['stickOpacity','모바일 조이스틱 투명도',70,10,100,5],['stickMode','모바일 조이스틱 위치','고정형',['고정형','터치 위치 기반']],['layout','모바일 버튼 위치','action']]],
['시스템',[['countdown','게임 시작 전 카운트다운','3',['0','3','5']],['reset','설정 초기화','action']], [['backgroundPause','백그라운드 자동 일시정지',true],['autosave','설정 자동 저장',true],['records','플레이 기록 초기화','action','pending']]]];
const oldGroups=SettingGroups.splice(0), rowsByKey=Object.fromEntries(oldGroups.flatMap(g=>[...g[1],...g[2]]).map(r=>[r[0],r]));
rowsByKey.motion[1]='애니메이션'; rowsByKey.resolution[1]='렌더링 배율';
const extra=[['baseResolution','기준 해상도','auto',['auto','hd','fhd','qhd','4k','custom']],['customW','사용자 지정 가로',1920,320,4096,1],['customH','사용자 지정 세로',1080,320,4096,1],['smoothing','이미지 스무딩',true],['frameTime','프레임타임 표시',false],['hitboxes','충돌 판정 표시',false],['objects','객체 수 표시',false],['camera','카메라 좌표 표시',false],['audioDebug','오디오 엔진 상태 표시',false],['profiler','성능 프로파일러','action']];
for(const r of extra)rowsByKey[r[0]]=r;
const enemySettingGroups=[
 ['몹 생성',[],[
  ['spawnInitial','초기 초당 생성량',1,0,20,.1],
  ['spawnSlope','초기 기울기',.01,0,1,.001],
  ['spawnSlopeStep','기울기 증가량',.01,0,1,.001],
  ['spawnPeriod','기울기 변경 주기',30,1,600,.5],
  ['spawnTransition','기울기 전환 시간',15,.5,600,.5],
  ['spawnRateLimit','최대 초당 생성량',20,0,20,.1],
  ['enemyLimit','최대 동시 존재 몹 수',500,1,500,1]
 ]],
 ['공간 해싱·충돌',[],[
  ['hashMode','공간 해싱 방식','Center',['AABB','Center']],
  ['hashCellSize','공간 해싱 셀 크기',25,8,500,1],
  ['enemyCollision','몹끼리 물리 충돌',true],
  ['playerEnemyCollision','플레이어와 몹의 물리 충돌',true],
  ['collisionPushSpeed','최대 밀어내기 속도',600,0,2000,10],
  ['collisionIterations','틱당 충돌 처리 반복 횟수',2,1,8,1],
  ['hashGrid','공간 해싱 격자 표시',false]
 ]],
 ['거리 최적화',[],[
  ['enemyDistanceOptimization','거리 기반 업데이트',true],
  ['enemyActiveRange','플레이어 주변 활성 범위',1500,0,7500,25],
  ['enemyViewMargin','화면 외부 활성 여유 범위',200,0,3000,25],
  ['enemyFarInterval','비활성 몹 업데이트 주기',.1,.02,1,.01]
 ]]
];
const enemyNumericSettings=new Map(enemySettingGroups.flatMap(([, ,rows])=>rows)
 .filter(([, ,value])=>typeof value==='number').map(row=>[row[0],row]));
const settingNumberSuffix={
 spawnInitial:'마리/초',spawnRateLimit:'마리/초',spawnSlope:'마리/초²',spawnSlopeStep:'마리/초²',
 spawnPeriod:'초',spawnTransition:'초',enemyLimit:'마리',hashCellSize:'단위',
 collisionPushSpeed:'단위/초',collisionIterations:'회',enemyActiveRange:'단위',enemyViewMargin:'단위',enemyFarInterval:'초'
};
function validEnemyNumber(key,value){
 const [, ,fallback,min,max,step]=enemyNumericSettings.get(key);
 if(!Number.isFinite(value))return fallback;
 const bounded=Math.max(min,Math.min(max,value));
 if(key==='enemyLimit'||key==='hashCellSize'||key==='collisionIterations')return Math.round(bounded);
 return Number((min+Math.round((bounded-min)/step)*step).toFixed(3));
}
const pick=(...keys)=>keys.map(k=>rowsByKey[k]);
SettingGroups.push(['그래픽',pick('scale','cap','motion','particles','grid','fullscreen'),[]],['사운드',pick('master','combat','effects','ui','music'),[]],['인터페이스',pick('uiScale','opacity','hp','ammo','damage','xp','unit','language'),[]],['조작',pick('autoReload','bindings','stickSize','stickOpacity','stickMode','buttonSize','layout','vibration'),[]],['시스템',pick('countdown','backgroundPause','backgroundMute','reset'),[]],['렌더링',[],pick('baseResolution','customW','customH','resolution','density','smoothing')],['오디오 엔진',[],pick('voices')],['디버깅',[],pick('fps','frameTime','hitboxes','objects','camera','audioDebug','profiler')],['데이터 관리',[],pick('autosave','records')]);
SettingGroups.push(...enemySettingGroups);
const SettingRows=SettingGroups.flatMap(g=>[...g[1],...g[2]]), DefaultKeys={up:'w',down:'s',left:'a',right:'d',reload:'r',stats:'tab',fps:'f2',mute:'m',pause:'escape'};
const Defaults=Object.fromEntries(SettingRows.filter(r=>r[2]!=='action').map(r=>[r[0],r[2]]));Object.assign(Defaults,{mutes:{master:false,combat:false,effects:false,ui:false,music:false},keys:DefaultKeys,layout:{},developerUnlocked:false});
const cloneSettings=x=>JSON.parse(JSON.stringify(x));
const Settings=cloneSettings(Defaults);
try{const saved=JSON.parse(localStorage.getItem('surmowval.settings')||'{}');for(const [k,n,d,a,b] of SettingRows){const v=saved[k];if(typeof d==='number'&&Number.isFinite(v))Settings[k]=Math.max(a,Math.min(b,v));else if(typeof d==='boolean'&&typeof v==='boolean')Settings[k]=v;else if(Array.isArray(a)&&a.includes(v))Settings[k]=v;}Settings.developerUnlocked=saved.developerUnlocked===true;for(const k of Object.keys(Defaults.mutes))if(typeof saved.mutes?.[k]==='boolean')Settings.mutes[k]=saved.mutes[k];for(const k of Object.keys(DefaultKeys))if(typeof saved.keys?.[k]==='string')Settings.keys[k]=saved.keys[k];for(const k of ['touchReload','touchStats','touchPause','touchMute']){let p=saved.layout?.[k];if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))Settings.layout[k]={x:Math.max(0,Math.min(1,p.x)),y:Math.max(0,Math.min(1,p.y))};}}catch{}
function saveSettings(force=false){if(!force&&!Settings.autosave)return;try{localStorage.setItem('surmowval.settings',JSON.stringify(Settings));return true}catch{return false}}
for(const key of enemyNumericSettings.keys())Settings[key]=validEnemyNumber(key,Settings[key]);
function changeSetting(k,v){Settings[k]=enemyNumericSettings.has(k)?validEnemyNumber(k,v):v;saveSettings(k==='autosave');window.applyGameSettings?.();}
function resetSetting(k){if(k in Defaults)Settings[k]=cloneSettings(Defaults[k]);if(k in Settings.mutes)Settings.mutes[k]=false;saveSettings();window.applyGameSettings?.();}
