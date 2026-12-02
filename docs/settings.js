const SettingGroups=[
['그래픽',[['scale','객체 그래픽 크기',150,75,200,5],['cap','FPS 제한','0',['30','60','120','144','165','240','0']],['fullscreen','전체 화면','action']], [['fps','FPS 표시',false],['resolution','렌더링 해상도',100,25,100,5],['particles','파티클 효과',true],['density','파티클 표시량',100,25,200,25],['motion','이동 애니메이션',true],['expression','표정 애니메이션',true],['grid','맵 격자 표시',true]]],
['사운드',[['master','전체 볼륨',45,0,100,1],['combat','무기 사운드 볼륨',100,0,100,1],['effects','효과음 볼륨',100,0,100,1],['ui','UI 사운드 볼륨',100,0,100,1],['music','배경 음악 볼륨',50,0,100,1]], [['voices','최대 동시 재생 수','32',['8','16','32','64']],['backgroundMute','백그라운드 음소거',true]]],
['인터페이스',[['uiScale','UI 크기',100,75,150,5],['hp','플레이어 체력 바',true],['ammo','탄창 표시',true],['language','언어 설정',I18n.detect(),['ko','en']]], [['opacity','UI 투명도',100,25,100,5],['damage','피해량 표시',false],['xp','경험치 획득량 표시',false],['allStats','미획득 스탯 표시',false],['unit','거리 단위 표시','m',['m','내부 단위']]]],
['조작',[['bindings','단축키 변경','action'],['autoReload','자동 재장전',true],['stickSize','모바일 조이스틱 크기',100,50,200,5],['buttonSize','모바일 버튼 크기',100,50,200,5],['vibration','모바일 진동',false]], [['stickOpacity','모바일 조이스틱 투명도',70,10,100,5],['stickMode','모바일 조이스틱 위치','고정형',['고정형','터치 위치 기반']],['layout','모바일 버튼 위치','action']]],
['시스템',[['countdown','게임 시작 전 카운트다운','3',['0','3','5']],['reset','설정 초기화','action']], [['backgroundPause','백그라운드 자동 일시정지',true],['autosave','설정 자동 저장',true],['records','플레이 기록 초기화','action']]]];
const oldGroups=SettingGroups.splice(0), rowsByKey=Object.fromEntries(oldGroups.flatMap(g=>[...g[1],...g[2]]).map(r=>[r[0],r]));
rowsByKey.motion[1]='애니메이션'; rowsByKey.resolution[1]='렌더링 배율';
const extra=[['baseResolution','기준 해상도','auto',['auto','hd','fhd','qhd','4k','custom']],['customW','사용자 지정 가로',1920,320,4096,1],['customH','사용자 지정 세로',1080,320,4096,1],['smoothing','이미지 스무딩',true],['frameTime','프레임타임 표시',false],['hitboxes','충돌 판정 표시',false],['objects','객체 수 표시',false],['camera','카메라 좌표 표시',false],['audioDebug','오디오 엔진 상태 표시',false],['profiler','성능 프로파일러','action']];
for(const r of extra)rowsByKey[r[0]]=r;
const enemyFields=[
 ['hp','최대 체력',1,10000,1,'HP'],
 ['speed','이동속도',0,2000,1,'단위/초'],
 ['damage','접촉 피해',0,1000,1,'HP'],
 ['spawnStart','등장 시작 시간',0,3600,1,'초'],
 ['spawnInitial','초기 초당 생성량',0,5,.05,'마리/초'],
 ['spawnStep','구간별 생성량 증가량',0,5,.0001,'마리/초'],
 ['spawnPeriod','생성량 증가 주기',1,600,.5,'초'],
 ['spawnRateLimit','최대 초당 생성량',0,5,.05,'마리/초']
];
const enemyTypeGroups=EnemyTypes.ids.map(id=>{
 const {name,hp,speed,damage,spawn}=EnemyTypes.definitions[id];
 const defaults=[hp,speed,damage,spawn.start,spawn.initial,spawn.step,spawn.period,spawn.cap];
 return [name+" 몹",[],enemyFields.map(([field,label,min,max,step],i)=>
  [EnemyTypes.settingKey(id,field),name+" "+label,defaults[i],min,max,step])];
});
const enemySettingGroups=[
 ['몹 생성',[],[
  ['enemyLimit','최대 동시 존재 몹 수',150,1,500,1]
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
 ]],
 ['과밀 이벤트',[],[
  ['overloadEnabled','과밀 이벤트 활성화',true],
  ['overloadCautionPercent','주의 단계 기준',80,1,100,1],
  ['overloadDangerPercent','위험 단계 기준',90,1,100,1],
  ['overloadTriggerPercent','과밀 발동 기준',100,1,100,1],
  ['overloadReleasePercent','과밀 해제 기준',80,0,100,1],
  ['overloadSpeedMultiplier','과밀 몹 이동속도 배율',2,1,10,.1],
  ['overloadDamageMultiplier','과밀 몹 접촉 피해 배율',2,1,10,.1]
 ]],
 ...enemyTypeGroups
];
const enemyNumericSettings=new Map(enemySettingGroups.flatMap(([, ,rows])=>rows)
 .filter(([, ,value])=>typeof value==='number').map(row=>[row[0],row]));
const recordBalanceSettings=enemySettingGroups.flatMap(([, ,rows])=>rows.map(([key])=>key))
 .filter(key=>!["hashMode","hashCellSize","hashGrid","overloadCautionPercent","overloadDangerPercent"].includes(key));
const settingNumberSuffix={
 ...Object.fromEntries(EnemyTypes.ids.flatMap(id=>enemyFields.map(([field,,,,,suffix])=>[EnemyTypes.settingKey(id,field),suffix]))),
 enemyLimit:'마리',hashCellSize:'단위',
 collisionPushSpeed:'단위/초',collisionIterations:'회',enemyActiveRange:'단위',enemyViewMargin:'단위',enemyFarInterval:'초',
 overloadSpeedMultiplier:'배',overloadDamageMultiplier:'배'
};
function validEnemyNumber(key,value){
 const [, ,fallback,min,max,step]=enemyNumericSettings.get(key);
 if(!Number.isFinite(value))return fallback;
 const bounded=Math.max(min,Math.min(max,value));
 if(key==='enemyLimit'||key==='hashCellSize'||key==='collisionIterations')return Math.round(bounded);
 return Number((min+Math.round((bounded-min)/step)*step).toFixed(4));
}
const pick=(...keys)=>keys.map(k=>rowsByKey[k]);
rowsByKey.controlEnvironment=['controlEnvironment','조작 환경','auto',['auto','pc','mobile','all']];
rowsByKey.preventCtrlShortcuts=['preventCtrlShortcuts','Ctrl 단축키 방지',true];
rowsByKey.attackRange=['attackRange','사거리 표시',true];
rowsByKey.xpAttractionRange=['xpAttractionRange','경험치 흡수 범위 표시',true];
rowsByKey.rangeOpacity=['rangeOpacity','범위 표시 불투명도',75,10,100,1];
rowsByKey.fieldVisuals=['fieldVisuals','자기장 시각 효과 표시',true];
rowsByKey.fieldOpacity=['fieldOpacity','자기장 효과 불투명도',100,10,100,1];
rowsByKey.statusHud=['statusHud','상태 효과 HUD 표시',true];
rowsByKey.statusHudOpacity=['statusHudOpacity','상태 효과 HUD 불투명도',85,25,100,1];
rowsByKey.hudPreset=['hudPreset','상태 효과 HUD 위치','right',Object.keys(HudLayout.presets)];
rowsByKey.hudMode=['hudMode','상태 효과 HUD 표시 방식','auto',Object.keys(HudLayout.modes)];
rowsByKey.hudEdit=['hudEdit','HUD 편집','action'];
rowsByKey.hudReset=['hudReset','HUD 위치 및 크기 초기화','action'];
rowsByKey.developerMinimap=['developerMinimap','개발자 미니맵',false];
rowsByKey.unit[1]='디버그 좌표 단위';
SettingGroups.push(
 ['일반',pick('language','fullscreen','cap'),[]],
 ['그래픽',pick('scale','motion','particles','grid','expression'),[]],
 ['오디오',pick('master','combat','effects','ui','music'),[]],
 ['인터페이스',pick('uiScale','opacity','hp','ammo','attackRange','xpAttractionRange','rangeOpacity','fieldVisuals','fieldOpacity','statusHud','statusHudOpacity','hudPreset','hudMode','hudEdit','hudReset','damage','xp','allStats'),[]],
 ['조작',pick('autoReload','controlEnvironment','bindings','preventCtrlShortcuts','stickSize','stickOpacity','stickMode','buttonSize','layout','vibration'),[]],
 ['시스템',pick('countdown','backgroundPause','backgroundMute','profiler','reset'),[]],
 ['렌더링',[],pick('baseResolution','customW','customH','resolution','density','smoothing')],
 ['오디오 엔진',[],pick('voices')],
 ['디버깅',[],pick('fps','frameTime','hitboxes','objects','camera','unit','developerMinimap','audioDebug')],
 ['데이터 관리',[],pick('autosave','records')]
);
SettingGroups.push(...enemySettingGroups);
const SettingRows=SettingGroups.flatMap(g=>[...g[1],...g[2]]), DefaultKeys={up:'w',down:'s',left:'a',right:'d',reload:'r',stats:'tab',fps:'f2',mute:'m',pause:'escape'};
const keyLabel=key=>({escape:"Esc",tab:"Tab"," ":"Space"}[key]||key.toUpperCase());
const hudProfileKey=key=>key==="hudPreset"?"preset":key==="hudMode"?"mode":null;
const Defaults=Object.fromEntries(SettingRows.filter(r=>r[2]!=='action'&&!hudProfileKey(r[0])).map(r=>[r[0],r[2]]));Object.assign(Defaults,{mutes:{master:false,combat:false,effects:false,ui:false,music:false},keys:DefaultKeys,layout:{},hudLayouts:{},developerUnlocked:false});
const cloneSettings=x=>JSON.parse(JSON.stringify(x));
const Settings=cloneSettings(Defaults);
const SETTINGS_STORAGE_KEY='surmowval.demo.settings';
const SETTINGS_SCHEMA_VERSION=10;
const TOUCH_LAYOUT_IDS=['touchReload','touchStats','touchPause','touchMute'];
function settingValue(key){
 const property=hudProfileKey(key);
 return property?HudLayout.profile(Settings.hudLayouts)[property]:Settings[key];
}
function storeSetting(key,value){
 const property=hudProfileKey(key);
 if(property){
  const screen=HudLayout.type();
  Settings.hudLayouts[screen]={...HudLayout.profile(Settings.hudLayouts,screen),[property]:value};
 }else Settings[key]=value;
}

function loadSettings(){
 try{
  const current=localStorage.getItem(SETTINGS_STORAGE_KEY);
  const saved=JSON.parse(current??localStorage.getItem('surmowval.settings')??'null');
  if(!saved||typeof saved!=='object'||Array.isArray(saved))return;
  // The previous public release used schema 9. Later schemas may belong to a different edition.
  if(current===null&&(!Number.isInteger(saved.schemaVersion??0)||(saved.schemaVersion??0)<0||(saved.schemaVersion??0)>9))return;
  for(const [key,,fallback,min,max] of SettingRows){
   if(hudProfileKey(key))continue;
   const value=key==='language'?(saved[key]==='한국어'?'ko':saved[key]==='English'?'en':saved[key]):saved[key];
   if(enemyNumericSettings.has(key)){
    Settings[key]=validEnemyNumber(key,value);
   }else if(typeof fallback==='number'&&Number.isFinite(value)){
    Settings[key]=Math.max(min,Math.min(max,value));
   }else if(typeof fallback==='boolean'&&typeof value==='boolean'){
    Settings[key]=value;
   }else if(Array.isArray(min)&&min.includes(value)){
    Settings[key]=value;
   }
  }
  if(saved.spawnStep===undefined&&saved.spawnPeriod===30&&
     ((saved.spawnInitial===.1&&saved.spawnRateLimit===10)||(saved.spawnInitial===1&&saved.spawnRateLimit===20))){
   Settings.spawnInitial=Defaults.spawnInitial;
  }
  if((saved.schemaVersion??0)<3&&saved.fastDamage===10)Settings.fastDamage=Defaults.fastDamage;
  if((saved.schemaVersion??0)<4){
   const previousHeavyDefaults={heavySpawnInitial:.5,heavySpawnStep:.25,heavySpawnRateLimit:2};
   for(const [key,value] of Object.entries(previousHeavyDefaults))if(saved[key]===value)Settings[key]=Defaults[key];
  }
  if((saved.schemaVersion??0)<5){
   if(saved.schemaVersion===4&&saved.heavySpawnInitial===.25)Settings.heavySpawnInitial=Defaults.heavySpawnInitial;
   if(saved.heavySpawnPeriod===30)Settings.heavySpawnPeriod=Defaults.heavySpawnPeriod;
  }
  const previousSchema=saved.schemaVersion??0;
  // Older saves stored every default alongside custom settings.
  if(previousSchema<9&&saved.enemyLimit===500)Settings.enemyLimit=Defaults.enemyLimit;
  if(previousSchema<7){
   const oldSteps={
    spawnStep:previousSchema<6?.2:.15,
    fastSpawnStep:previousSchema<6?.25:.125,
    heavySpawnStep:previousSchema<4?.25:.1
   };
   for(const [key,value] of Object.entries(oldSteps))if(saved[key]===value)Settings[key]=Defaults[key];
  }
  Settings.developerUnlocked=saved.developerUnlocked===true;
  Settings.hudLayouts=HudLayout.validate(saved.hudLayouts);
  for(const key of Object.keys(Defaults.mutes)){
   if(typeof saved.mutes?.[key]==='boolean')Settings.mutes[key]=saved.mutes[key];
  }
  for(const key of Object.keys(DefaultKeys)){
   if(typeof saved.keys?.[key]==='string')Settings.keys[key]=saved.keys[key];
  }
  for(const key of TOUCH_LAYOUT_IDS){
   const position=saved.layout?.[key];
   if(Number.isFinite(position?.x)&&Number.isFinite(position?.y)){
    Settings.layout[key]={x:Math.max(0,Math.min(1,position.x)),y:Math.max(0,Math.min(1,position.y))};
   }
  }
  // Normal spawn keys are unchanged. Absent per-type keys keep their new defaults.
  if(current===null||!saved.schemaVersion||saved.schemaVersion<SETTINGS_SCHEMA_VERSION)saveSettings(true);
 }catch{}
}
function saveSettings(force=false){
 if(!force&&!Settings.autosave)return;
 try{
  localStorage.setItem(SETTINGS_STORAGE_KEY,JSON.stringify({schemaVersion:SETTINGS_SCHEMA_VERSION,...Settings}));
  return true;
 }catch{return false}
}
function changeSetting(key,value){
 storeSetting(key,enemyNumericSettings.has(key)?validEnemyNumber(key,value):value);
 saveSettings(key==='autosave');
 window.applyGameSettings?.();
}
function resetSettings(keys){
 for(const key of keys){
  const property=hudProfileKey(key);
  if(property)storeSetting(key,HudLayout.defaults[property]);
  else if(key in Defaults)storeSetting(key,cloneSettings(Defaults[key]));
  if(key in Settings.mutes)Settings.mutes[key]=false;
 }
 saveSettings(keys.includes('autosave'));
 window.applyGameSettings?.();
}
function resetSetting(key){resetSettings([key])}
loadSettings();
I18n.set(Settings.language);
