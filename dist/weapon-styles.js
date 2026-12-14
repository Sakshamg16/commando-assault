// The armory copy, drop highlights, shooting animation and sound design
// all refer to the same identities. Kick is in radians, push in body heights.
function style(label,hint,color,kick,push,recovery,pitch,tail){
 return {label,hint,color,kick,push,recovery,pitch,tail};
}
export const STYLES={
 knife:style('Parry','Face a blue orb and slash to reflect it.','#fff6d6',.28,.018,.24,610,.09),
 barreti:style('Last word','The last shot of each clip hits twice as hard.','#ffeab0',.14,.049,.18,270,.15),
 sg200:style('Short burst','Open each burst with three tight shots.','#ffce66',.059,.038,.105,218,.10),
 poncho:style('Scatter','Six pellets in a narrow cone.','#ff9c45',.27,.105,.34,133,.27),
 nayberg:style('Demolition','Single blast with extra damage to forts.','#ffad4e',.23,.106,.37,123,.33),
 alx:style('Arc','Instant lightning links two targets in line.','#82dcff',.18,.081,.27,820,.22),
 cult:style('Triple beat','Every third shot goes through two enemies.','#efdc82',.094,.037,.123,239,.114),
 stingfire:style('Sting','Every fourth shot pops in a small blast.','#ff8d5c',.069,.043,.12,250,.086),
 maisto:style('Shock','A wide blast briefly stuns troops.','#ffa071',.29,.122,.43,94,.48),
 defender:style('Cover fire','Hits slow infantry at close range.','#d3ffdf',.105,.048,.14,211,.128),
 catcher:style('Snare','The first hit pins a moving soldier briefly.','#a8eff0',.077,.054,.125,194,.11),
 pa4514:style('Crowd control','A wide spread staggers close infantry.','#ffbb72',.21,.089,.27,155,.23),
 moonshadow:style('Fan','Five arcing blasts clear a crowd.','#d3ed87',.23,.083,.31,186,.28),
 dragon:style('Fireball','Blazes through up to five foes.','#ff743c',.37,.145,.51,78,.59),
 desert:style('Heavy round','A heavy shot punches through two enemies.','#ffc58e',.226,.087,.256,172,.19),
 mk150:style('Brace','Crouching steadies sustained fire.','#e4f99c',.086,.061,.128,168,.12),
 marrugo:style('Seekers','Two guided shots curve toward enemies.','#79f2db',.195,.088,.29,202,.23),
 avenger:style('Spool','Hold fire to spin up to full speed.','#ffba50',.054,.046,.088,157,.083),
 double:style('One-two','The second blast concentrates the spread.','#ff885e',.35,.132,.46,112,.37),
 dominator:style('Trident','Three blasts spread across the road.','#ffd269',.31,.124,.39,106,.41),
 lester:style('Overdrive','Hold fire for piercing, red-hot rounds.','#ff9855',.109,.075,.129,146,.15),
 precision:style('Focus','Crouch to charge a long piercing shot.','#76f9ff',.092,.065,.165,313,.19),
 driller:style('Aftershock','Sustain contact for a shockwave. Fire in the air for lift.','#c4f075',.032,.02,.084,67,.083),
 terminator:style('Blackout','Every ninth shot launches an EMP that stalls machines.','#da9bff',.103,.071,.14,128,.136)
};
export const RARE=['lester','precision','driller','terminator'];
export const isRare=id=>RARE.includes(id);
export const POWER_COLOR='#dba5ff';

// Normalised sprite patches that can move independently of the painted body.
export const PANELS={
 sg200:[.562,.497,.109,.503],cult:[.254,.66,.2,.34],
 stingfire:[.456,.555,.198,.445],catcher:[.412,.55,.162,.45],
 mk150:[.468,.604,.172,.396],lester:[.39,.57,.206,.32],
 precision:[.305,.602,.175,.398]
};
