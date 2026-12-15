// Weapon and reinforcement names follow the Flash release. See docs/research.md.
const weapon = (id,name,kind,damage,rate,ammo,speed,spread=0,pellets=1,extra={}) => ({id,name,kind,damage,rate,ammo,speed,spread,pellets,...extra});
export const WEAPONS = [
 weapon('knife','Combat knife','melee',90,.3,Infinity,0,0,1,{range:78}),
 weapon('barreti','Barreti','pistol',30,.25,Infinity,850),
 weapon('sg200','SG-200','rifle',20,.09,250,980,.006,1,{sustainedSpread:.105}),
 weapon('poncho','Poncho-25','shotgun',35,.62,40,850,.24,6),
 weapon('nayberg','Nayberg NS30','rocket',195,.85,24,640,0,1,{splash:105}),
 weapon('alx','ALX-W30','electric',240,.48,50,1050,0,1,{pierce:2,discharge:true}),
 weapon('cult','Cult Commando','pistol',40,.17,Infinity,920,.015),
 weapon('stingfire','Stingfire 220','rifle',30,.085,280,1080,.02),
 weapon('maisto','P25-Maisto','rocket',245,.78,32,670,0,1,{splash:120}),
 weapon('defender','MC-5 Defender','pistol',51,.15,Infinity,1050),
 weapon('catcher','The Catcher','rifle',40,.075,360,1120,.02),
 weapon('pa4514','PA-4514','shotgun',49,.43,80,850,.27,6),
 weapon('moonshadow','DA Moonshadow','grenade',100,.46,60,640,.65,5,{splash:58,gravity:220}),
 weapon('dragon','Dragon Destructor','shell',780,.95,15,780,0,1,{splash:125,pierce:5}),
 weapon('desert','Desert Rat','pistol',72,.18,Infinity,1160),
 weapon('mk150','MK-150','rifle',54,.07,450,1200,.005,1,{sustainedSpread:.085}),
 weapon('marrugo','C25 Marrugo','rocket',155,.55,60,530,.24,2,{splash:70,homing:true}),
 weapon('avenger','MCP-Avenger','rifle',54,.045,750,1250,.032),
 weapon('double','Double-barreled shotgun','shotgun',65,.54,80,910,.32,10),
 weapon('dominator','Dominator','rocket',190,.55,60,650,.28,3,{splash:80}),
 weapon('lester','Big Lester','rifle',35,.055,500,1180,.07,2),
 weapon('precision','TI Precision','rifle',78,.07,500,1380,0,1,{pierce:2}),
 weapon('driller','Metal Driller','drill',70,.08,Infinity,0,0,1,{range:120}),
 weapon('terminator','Kee-Jerk Terminator','hybrid',62,.055,750,1200,.025,2,{splash:22}),
];
const gunRanges={melee:68,drill:108,pistol:300,rifle:410,shotgun:310,rocket:545,electric:495,grenade:460,shell:590,hybrid:510};
const gunStructureDamage={melee:.05,drill:.14,pistol:.1,rifle:.12,shotgun:.1,rocket:.65,electric:.35,grenade:.5,shell:.65,hybrid:.24};
WEAPONS.forEach((w,i)=>{w.sprite=i;w.range=gunRanges[w.kind];w.structure=gunStructureDamage[w.kind];});
// Long-range fire belongs to earned specialist weapons and deployed artillery.
WEAPONS.find(w=>w.id==='precision').range=555;
WEAPONS.find(w=>w.id==='dragon').damage=510;
// Measured grip and muzzle locations on the cropped weapon artwork.
const weaponRig=[[0.2,0.5,0.36,0.5,1,0.5,0.2887],[0.19,0.7,0.4,0.54,0.98,0.25,0.753],[0.43,0.69,0.71,0.39,0.98,0.26,0.5817],[0.1,0.77,0.6,0.54,0.99,0.21,0.4118],[0.31,0.81,0.55,0.77,0.99,0.35,0.5081],[0.14,0.79,0.53,0.6,0.94,0.31,0.5485],[0.27,0.53,0.49,0.36,0.99,0.2,1.172],[0.29,0.79,0.66,0.56,0.99,0.33,0.5333],[0.3,0.79,0.58,0.61,0.99,0.36,0.4423],[0.16,0.77,0.42,0.47,0.99,0.22,0.7314],[0.31,0.79,0.7,0.57,0.99,0.3,0.4728],[0.33,0.76,0.7,0.48,0.99,0.21,0.3913],[0.1,0.78,0.59,0.72,0.98,0.42,0.6769],[0.18,0.7,0.58,0.74,0.95,0.43,0.7371],[0.13,0.79,0.37,0.5,0.99,0.31,0.5],[0.32,0.82,0.67,0.57,0.99,0.3,0.5],[0.19,0.78,0.48,0.81,0.98,0.32,0.8551],[0.28,0.66,0.58,0.68,0.99,0.36,0.6473],[0.34,0.69,0.68,0.53,0.99,0.29,0.3921],[0.24,0.84,0.49,0.76,0.99,0.35,0.7124],[0.26,0.71,0.6,0.52,0.99,0.3,1.1508],[0.32,0.74,0.65,0.5,0.99,0.32,0.4468],[0.2,0.65,0.53,0.7,0.99,0.31,0.8559],[0.19,0.76,0.51,0.63,0.99,0.36,0.6982]];
WEAPONS.forEach((w,i)=>{const [gx,gy,sx,sy,mx,my,aspect]=weaponRig[i];w.visual={gx,gy,sx,sy,mx,my,aspect};});
export const WEAPON_MAP=Object.fromEntries(WEAPONS.map(w=>[w.id,w]));
const unit=(id,name,cost,count,hp,speed,range,damage,rate,sprite,extra={})=>({id,name,cost,count,hp,speed,range,damage,rate,sprite,...extra});
export const UNITS=[
 unit('rifleman','Riflemen',1000,3,160,67,320,15,.7,-1,{weapon:'sg200',w:32,h:53}),
 unit('assault','Assault soldiers',5000,3,310,73,365,24,.24,-1,{weapon:'catcher',w:34,h:55}),
 unit('bazooka','Bazooka operators',7500,3,280,57,440,120,1.6,-1,{weapon:'nayberg',splash:65,w:34,h:55}),
 unit('cavalry','Soviet cavalry',10000,3,460,115,290,43,.45,0,{w:92,h:86}),
 unit('motorbike','Motorbike crews',15000,3,660,104,355,42,.2,1,{w:103,h:72}),
 unit('armored','Wheeled armor',20000,2,1100,69,410,115,.85,2,{splash:50,w:136,h:81}),
 unit('medium','Medium tanks',25000,2,1650,56,455,185,1.05,3,{splash:75,w:151,h:92}),
 unit('heavy','Heavy tanks',30000,2,2400,45,495,265,1.18,4,{splash:91,w:167,h:104}),
 unit('artillery','Assault guns',40000,2,2100,49,655,320,1.45,5,{splash:112,w:178,h:102}),
 unit('fighter','VTOL fighters',50000,2,1800,103,565,80,.18,6,{air:true,w:169,h:76}),
 unit('bomber','VTOL bombers',75000,2,3100,65,510,285,.8,7,{air:true,splash:120,w:198,h:93}),
];
// Reinforcements can hold a front under sustained turret fire. These values apply to both armies.
UNITS.forEach(u=>{u.hp=Math.round(u.hp*1.85);u.w=Math.round(u.w*1.18);u.h=Math.round(u.h*(u.sprite<0?1.4:1.18));if(u.sprite>=2)u.damage=Math.round(u.damage*1.4);if(['armored','medium','heavy'].includes(u.id))u.range+=90;});
export const BOSSES=[
 {id:'helicopter',name:'Armored Helicopter',sprite:8,hp:4760,w:235,h:96,speed:34,range:600,damage:82,rate:1.72,splash:91,air:true},
 {id:'sling',name:'Sling Raider',sprite:9,hp:6160,w:233,h:138,speed:28,range:490,damage:90,rate:.5,splash:60},
 {id:'doom',name:'Doomtraxx',sprite:10,hp:7340,w:258,h:151,speed:21,range:630,damage:160,rate:.85,splash:85},
 {id:'robot',name:'Machinegun Robot',sprite:11,hp:5300,w:180,h:175,speed:28,range:550,damage:34,rate:.12,air:true},
 {id:'crab',name:'Crabocolypse',sprite:12,hp:7400,w:258,h:152,speed:26,range:560,damage:145,rate:.65,splash:75,air:true},
 {id:'hell',name:'Hell Bearer',sprite:13,hp:9790,w:275,h:162,speed:33,range:540,damage:46,rate:.1,air:true},
 {id:'samurai',name:'Warlord Samurai',sprite:14,hp:16000,w:239,h:221,speed:19,range:650,damage:80,rate:.42,air:true},
];
BOSSES.forEach(b=>{b.hp=Math.round(b.hp*1.65);});
// Campaign pressure scales independently from the selected difficulty setting.
// Allied armor no longer inherits the full enemy vehicle damage bonus.
export const ALLIED_ARMOR_DAMAGE={armored:.72,medium:.68,heavy:.65,artillery:.75};
export const CAMPAIGN_THREAT=[
 {hp:1,damage:1,wave:1,bossHP:1.35,bossDamage:1.35},
 {hp:1.05,damage:1.08,wave:.98,bossHP:1.53,bossDamage:1.46},
 {hp:1.17,damage:1.20,wave:.91,bossHP:1.63,bossDamage:1.59},
 {hp:1.21,damage:1.28,wave:.84,bossHP:1.65,bossDamage:1.74},
 {hp:1.3,damage:1.4,wave:.77,bossHP:1.8,bossDamage:1.92},
];
export function fortificationStats(mission,tier,hq=false){
 const damage=[40,50,64,84][tier]*(1+mission*.19)*.9;
 const scale=[1,1.14,1.32,1.72][tier];
 const hp=hq?28500+mission*8800:Math.round((6200+mission*1650)*scale);
 // The late fronts already have more batteries to fight on each road.
 const enemyHp=hq?hp*.64:(4550+mission*470)*scale;
 return {damage:Math.round(hq?damage*1.42:damage),hp,enemyHp};
}
// A single signature boss defends each mission across its active roads.
const mission=(id,name,setting,lanes,money,loadout,bosses,color,brief)=>({id,name,setting,lanes,money,loadout,bosses,color,brief});
export const MISSIONS=[
 mission(0,'Mission 1','Grassland Front',1,20000,['barreti','sg200','poncho','nayberg','alx'],[0],'#b4a163','Crouch in trenches with S. Sandbags absorb bullets until they break. Shoot the amber bolt on each HQ and boss, then hit the exposed core. Dodge the helicopter’s marks and duck its low passes.'),
 mission(1,'Mission 2','Frozen Front',2,30000,['cult','stingfire','poncho','maisto','alx'],[1],'#a5c3d0','Brake on ice with S. Hard landings and explosions crack the platforms. Jump before they break, or drop an enemy through. Parry the bald master’s blue ball with V. Watch the Sling Raider’s tail and burrow marks.'),
 mission(2,'Mission 3','Military Complex',3,65000,['defender','catcher','pa4514','moonshadow','dragon'],[2],'#83a4a6','Shoot the blue generators to disable sentries, cut repairs and weaken the HQ on that front. Move when a red beam locks on. Break Doomtraxx’s shield drones and jump the ground wave.'),
 mission(3,'Mission 4','Volcanic Siege',3,75000,['desert','mk150','pa4514','marrugo','dragon'],[5],'#e18f57','Lava vents warn before erupting. Move clear of the glowing cracks as the ground gives way. Watch Hell Bearer’s jaw, roll through its fire and dodge the dive.'),
 mission(4,'Final Battle','The Last Stronghold',3,75000,['desert','avenger','double','dominator','dragon'],[6],'#c3a5c1','Choose your first target. The upper HQ supplies aircraft, the middle HQ supplies armor and the lower HQ directs artillery. Cut each supply line across all fronts, then face the Samurai again at the gate.'),
];
export const DIFFICULTY={
 recruit:{name:'Recruit',enemy:.55,income:1.35,damage:.35,hitGrace:.3,wave:1.5},
 regular:{name:'Regular',enemy:.65,income:1.32,damage:.46,hitGrace:.28,wave:1.38},
 veteran:{name:'Veteran',enemy:.74,income:1.18,damage:.6,hitGrace:.25,wave:1.16},
};
// Forts are dependable resupply points. Field rations make leaving cover
// for a meal a meaningful decision deeper into the campaign.
export function healthPercent(g,item){
 if(g.difficulty===DIFFICULTY.recruit||item.fieldRation!==true)return 40;
 return [38,34,30,26,22][g.mission.id];
}
export const LANE_HEIGHT=440;
export const DOUBLE_TAP_WINDOW=.28;
export const GRAVITY=1650;
export const INVENTORY_SIZE=6; // Five firearms, plus the retained knife utility slot.
// Ordered roles for each column. Other active fronts receive a smaller detachment.
export const ENEMY_FORMATIONS=[
 [[0,0],[4,0],[5,1],[2,0,0],[6,1],[3,3,0],[5,4],[6,2]],
 [[1,0],[4,4],[6,2],[3,1,0],[5,4],[7,2],[6,1],[7,4]],
 [[1,0],[4,2],[6,1],[5,2],[7,0],[4,6],[9,2],[8,4]],
 [[5,1],[4,2],[7,1],[6,5],[9,2],[8,4],[10,2],[7,6]],
 [[5,2],[4,6],[7,1],[9,2],[8,4],[7,6],[10,5],[8,7]],
];
export const VIEW={w:1024,h:768,top:112,bottom:648};
export const WORLD_WIDTH=5200;
export const FORT_LAYOUT={hqInset:96};
export const formatMoney=n=>'$'+Math.floor(n).toLocaleString('en-US');
export const ENEMIES=[
 {name:'Traitor',enemyRow:0,hp:310,speed:88,range:345,damage:30,rate:.3,weapon:'cult',w:35,h:62},
 {name:'Officer',enemyRow:1,hp:360,speed:70,range:430,damage:39,rate:.42,weapon:'desert',w:34,h:65},
 {name:'Swordsman',enemyRow:2,hp:420,speed:113,range:63,damage:77,rate:.62,melee:'lunge',w:40,h:66},
 {name:'Sword Master',enemyRow:2,hp:730,speed:122,range:73,damage:100,rate:.48,melee:'crosscut',w:44,h:73},
 {name:'Karato Master',enemyRow:3,hp:990,speed:119,range:65,damage:100,rate:.55,melee:'palm',w:47,h:81},
 {name:'Boxer',enemyRow:4,hp:710,speed:125,range:59,damage:76,rate:.37,melee:'flurry',w:42,h:72},
 {name:'Patrolman',enemyRow:5,hp:240,speed:79,range:390,damage:25,rate:.27,weapon:'sg200',w:34,h:59},
 {name:'Rifleman',enemyRow:5,hp:195,speed:68,range:345,damage:20,rate:.4,weapon:'stingfire',w:34,h:58},
 {name:'Shield trooper',rigRow:4,role:'shield',hp:470,speed:60,range:290,damage:26,rate:2.1,burstCount:4,windupTime:.45,weapon:'catcher',w:45,h:85},
 {name:'Grenadier',rigRow:5,role:'grenadier',hp:340,speed:63,range:455,damage:96,rate:3.1,burstCount:2,burstGap:.25,windupTime:.8,weapon:'moonshadow',attackKind:'grenade',splash:65,w:43,h:81},
 {name:'Field medic',rigRow:6,role:'medic',hp:310,speed:76,range:300,damage:19,rate:1.4,weapon:'cult',w:42,h:80},
 {name:'Flame trooper',rigRow:7,role:'flamer',hp:580,speed:69,range:235,damage:33,rate:2.7,burstCount:6,burstGap:.12,windupTime:.6,weapon:'dragon',attackKind:'flame',splash:31,w:46,h:88},
 {name:'Marksman',rigAtlas:'enemy-reinforcements',rigRow:0,role:'marksman',hp:330,speed:61,range:580,damage:110,rate:3.6,burstCount:1,windupTime:1.2,weapon:'mk150',attackKind:'sniper',w:43,h:85},
 {name:'Jetpack raider',rigAtlas:'enemy-reinforcements',rigRow:1,role:'raider',hp:410,speed:125,range:375,damage:22,rate:3.2,burstCount:4,burstGap:.14,windupTime:.55,weapon:'stingfire',air:true,airHeight:100,w:45,h:85},
 {name:'Sapper',rigAtlas:'enemy-reinforcements',rigRow:2,role:'sapper',hp:460,speed:66,range:360,damage:25,rate:2.4,burstCount:2,windupTime:.4,weapon:'cult',w:48,h:90},
];
ENEMIES.forEach(e=>{if(e.enemyRow!==undefined){e.w=Math.round(e.w*1.18);e.h=Math.round(e.h*1.22);}});

// Emplacements are encountered in this order on each front. The quiet recovery
// after each committed volley is the player's opening to advance.
export const TOWER_ATTACKS=[
 {name:'Cannon barbette',pattern:'burst',range:630,rate:2.5,burstCount:3,burstGap:.22,windupTime:.8,attackKind:'cannon',splash:72},
 {name:'Suppressor barbette',pattern:'sweep',range:660,rate:2.9,burstCount:6,burstGap:.18,windupTime:.85,attackKind:'rocket',projectileSprite:1,splash:85},
 {name:'Mortar barbette',pattern:'mortar',range:710,rate:3.4,burstCount:3,burstGap:.3,windupTime:1.1,attackKind:'grenade',splash:115},
 {name:'Siege barbette',pattern:'siege',range:730,rate:3.3,burstCount:6,burstGap:.27,windupTime:1,attackKind:'rocket',projectileSprite:2,splash:125},
];
