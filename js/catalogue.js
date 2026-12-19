/* Directed possibilities, not guaranteed outcomes. Keys survive display-name changes.
   A source is always the athlete's perspective. All destinations on a row are alternatives. */
const POSITIONS = {
 standing:'Standing', clinch:'Upper-body clinch', shot:'Defending a shot', front:'Front headlock · top', trapped:'Front headlock · bottom',
 rear:'Rear body lock · standing', single:'Single leg secured', scramble:'Scramble',
 'cg-bottom':'Closed guard · bottom', 'half-bottom':'Half guard · bottom', 'open-bottom':'Open guard · bottom',
 butterfly:'Butterfly guard · bottom', seated:'Seated guard · bottom', threatened:'Guard being passed', flattened:'Flattened half guard · bottom',
 dogfight:'Dogfight · underhook', slx:'Single leg X · bottom', xguard:'X guard · bottom', dlr:'De la Riva · bottom', rdlr:'Reverse De la Riva · bottom',
 passing:'Open guard · top', closed:'Closed guard · top', 'half-top':'Half guard · top', butterflyTop:'Butterfly guard · top',
 'mount-top':'Mount · top', 'side-top':'Side control · top', 'back-top':'Back control · attacking', north:'North–south · top', knee:'Knee on belly · top',
 turtle:'Turtle · top', crucifix:'Crucifix · attacking', gift:'Gift wrap · top', kimura:'Kimura grip · top',
 'mount-bottom':'Mount · bottom', 'side-bottom':'Side control · bottom', 'back-bottom':'Back control · defending',
 turtleBottom:'Turtle · bottom', kneeBottom:'Knee on belly · bottom', northBottom:'North–south · bottom', scarf:'Scarf hold · bottom',
 legs:'Leg entanglement · attacking', saddle:'Saddle · attacking', fifty:'50/50', legThreat:'Leg entanglement · defending',
 neck:'Back choke threat', arm:'Armbar threat', triangle:'Triangle threat', shoulder:'Shoulder lock threat', headArm:'Head and arm threat',
 finish:'Submission · finish'
};
const GROUPS = {
 'Standing':['standing','clinch','shot','single','rear','front','scramble'],
 'Guard':['butterfly','cg-bottom','open-bottom','half-bottom','seated','dogfight','threatened','flattened','slx','xguard','dlr','rdlr'],
 'Passing':['passing','closed','half-top','butterflyTop'],
 'Control':['side-top','mount-top','back-top','north','knee','turtle','crucifix','gift','kimura'],
 'Escapes':['mount-bottom','side-bottom','back-bottom','trapped','turtleBottom','kneeBottom','northBottom','scarf','neck','arm','triangle','shoulder','headArm','legThreat'],
 'Finishes':['legs','saddle','fifty','finish']
};
function positionGroup(pos) { return Object.keys(GROUPS).find(k=>GROUPS[k].includes(pos)); }

// * Core. ? Check requires explicit confirmation. Fields after | are name, aliases, cue.
const TECH_ROWS = `
f1* threatened open-bottom ?recover||hip escape|Make space with a frame before moving your hips.
f2 mount-bottom closed ?mount||bridge and roll
f3* seated standing -||technical get up|Keep a hand free to frame as you stand.
f4* standing open-bottom -||ukemi|Practise on mats with your coach.
f5 turtleBottom open-bottom -
f6* threatened threatened frames|||Keep your elbows connected to your ribs.
e1* mount-bottom closed mount||trap and roll|Trap the near post before bridging.
e2* mount-bottom half-bottom,open-bottom mount||knee elbow escape|Find the space between their knee and your hip.
e3* side-bottom turtleBottom,dogfight side|||Turn onto your side to find the underhook.
e4* side-bottom open-bottom,half-bottom side|||Build frames at the hip and shoulder first.
e5* back-bottom half-bottom,open-bottom back|||Protect your neck before moving your shoulders to the mat.
e6 back-bottom half-bottom back
e7* kneeBottom open-bottom -|||Frame on the knee and recover space for your hips.
e8 northBottom open-bottom,turtleBottom -
e9 scarf side-top,open-bottom -
d1* neck back-bottom neck||rear naked choke defence|Control the choking hand first.
d2* arm passing ?arms|||Protect the elbow line. Tap early if control is lost.
d3* triangle closed neck|||Protect posture before the lock closes.
d4* trapped scramble,side-top neck|||Address the choking grip before advancing.
d5* shoulder side-bottom ?arms|||Keep the elbow close before the grip is set.
d6 headArm side-bottom ?neck
g1* closed passing engage||closed guard break|Establish posture before opening the legs.
g2* cg-bottom mount-top sweep||sit up sweep|Take away the post on the side of the sweep.
g3* cg-bottom mount-top sweep|||Break posture and shift their weight before sweeping.
g4 cg-bottom mount-top sweep||flower sweep
g5* cg-bottom finish alternative||guard armbar|Separate the elbow from their ribs.
g6* cg-bottom finish alternative||guard triangle|Isolate one arm before adjusting your angle.
g7 cg-bottom finish alternative
g8 cg-bottom finish alternative
g9* half-bottom half-bottom frames||z shield|Use the knee and forearm together to protect space.
g10* half-bottom dogfight -||underhook to dogfight|Get onto your side and keep your head close.
g11 half-bottom half-top sweep
g12 dogfight back-top -
g13* butterfly half-top,side-top,mount-top sweep||butterfly sweep,hook sweep,sumi gaeshi from guard|Load weight onto the hook and remove the far post.
g14 butterfly slx -
g15 butterfly back-top -
g16* threatened open-bottom recover||reguard|Turn towards the passer and reconnect knee to elbow.
o1 open-bottom slx -
o2 slx passing sweep
o3 butterfly xguard -
o4 xguard passing sweep
o5 open-bottom dlr -||dlr
o6 open-bottom rdlr -||rdlr
o7 open-bottom fifty -
o8 half-bottom half-bottom ?frames
o9* threatened seated recover|||Face the passer before sitting up.
p1* half-top,passing side-top ?half||knee slice,knee slide,knee cut|Control the upper body before clearing the trailing foot.
p2* passing side-top open||bullfighter pass|Redirect the knees and secure the hips.
p3 passing side-top open||double under pass
p4 passing side-top ?open
p5 passing side-top open
p6 passing side-top open
p7* half-top side-top half||half guard smash pass|Settle the upper body before freeing your knee.
p8* butterflyTop side-top,half-top ?open|||Keep the hips connected as you clear the hooks.
t1* mount-top mount-top pin|||Use your hands to post as their hips turn.
t2* mount-top finish topFinish||mounted armbar|Control the shoulder before moving your leg.
t3* mount-top finish ?topFinish||kata gatame,head and arm choke,mounted arm triangle|For the arm triangle, isolate the arm above the shoulder.
t4 side-top finish topFinish
t5 side-top finish topFinish
t6 side-top finish topFinish
t7 north finish topFinish
t8* side-top knee advance|||Control the far shoulder as you change your base.
b1* turtle back-top advance|||Secure the seat belt before adding hooks.
b2* mount-top back-top advance|||Follow the turn without losing chest contact.
b3* back-top back-top backRide||seatbelt control|Keep chest connected to their upper back.
b4* back-top finish topFinish||rear naked choke,mata leao|Maintain back control while clearing the defending hands.
b5 back-top back-top backRide
b6 back-top finish topFinish
l1 legs finish -
l2* open-bottom legs -||ashi entry|Identify the knee line before working with a partner.
l3 slx legs -
l4 open-bottom saddle -
l5 saddle finish -
l6 fifty finish -
l7 half-top finish -
l8* legThreat legThreat ?legs|||Recognise the trapped knee and agree a stopping point with your coach.
st1* standing standing -|||Keep your base under you as you lower your level.
st2* standing clinch entry||collar tie|Win inside hand position before closing distance.
st3* standing,clinch front entry||snapdown|Make them step before pulling down.
st4* front turtle,back-top -||go behind|Clear their near elbow before circling.
st5* standing,clinch half-top,passing,side-top ?takedown||single leg takedown,high crotch|Close distance before changing level.
st6* single half-top,passing takedown||run the pipe|Keep the leg connected before turning the corner.
st7* standing half-top,side-top takedown||double leg takedown|Change level and finish around the corner.
st8* clinch half-top,side-top takedown|||Close the space at the hips.
st9 clinch half-top takedown||ouchi gari
st10 clinch side-top,half-top takedown
st11* standing rear entry||standing arm drag|Move past the elbow to reach the far hip.
st12* shot front,standing shot||sprawl|Send the hips back before squaring up.
st13* standing clinch entry||pummelling|Recover inside elbow position.
st14 standing open-bottom -
w01* standing single entry|Penetration step to a single|single leg entry|Close the gap before reaching for the leg.
w02* clinch rear entry|Duck under|duckunder|Clear the elbow and move your feet past the shoulder.
w03 standing clinch entry|Russian two-on-one|russian tie
w04 standing side-top,half-top takedown|Ankle pick
w05 standing passing takedown|Low single
w06 standing passing takedown|Sweep single
w07 rear turtle,half-top takedown|Rear body lock mat return
w08 clinch side-top takedown|Lateral drop
w09 clinch passing takedown|Foot sweep|de ashi barai
w10 standing clinch entry|Wrist post to inside tie
w11 single side-top takedown|Switch to double leg
w12* shot standing shot|Whizzer and square up|overhook defence|Recover your base while facing the attacker.
w13 shot standing shot|Crossface to clear the shot
w15 shot standing shot|Limp leg recovery
w16 clinch standing -|Inside tie disengagement
w18* front finish -|High elbow guillotine|marcelotine|Secure the head before changing your angle.
w19 front finish -|Anaconda choke
w20 front finish -|D’Arce choke|darce,brabo choke
w21 front finish -|Arm-in guillotine
w22 front front -|Chin strap and near elbow ride
r01* trapped turtleBottom,scramble -|Front headlock sit-out|peek out|Clear the controlling elbow before turning the corner.
r02 turtleBottom standing -|Tripod stand-up from turtle
r03 turtleBottom half-bottom -|Turtle sit-through to half guard
r04 turtleBottom side-top -|Peterson roll
r05 scramble standing -|Hip heist to base
r06 scramble turtle -|Spin behind in a scramble
r07* flattened half-bottom inside|Frame and rebuild knee shield|half guard recovery|Frame at the shoulder to turn onto your side.
r08* threatened open-bottom recover|Near-side leg pummel|inside leg recovery|Keep your knee between your hip and their chest.
r09 threatened open-bottom recover|High leg guard retention
r10* threatened butterfly inside|Seated recovery to butterfly||Reinsert the hooks before sitting tall.
r11 flattened butterfly inside|Half butterfly hook recovery
r12 half-bottom seated -|Shin clamp to seated guard
r13* open-bottom open-bottom frames|Feet on hips distance control||Keep your knees between your partner and your chest.
r14 side-bottom open-bottom side|Ghost escape to guard
r15 mount-bottom butterfly mount|Kipping escape
r16 back-bottom open-bottom back|Back escape by clearing the bottom hook
r17* legThreat open-bottom ?legs|Knee line recovery to open guard||Recognise danger early. Stop before any rotation or pressure.
r18 arm arm ?arms|Defensive figure-four grip
r19 triangle closed neck|Triangle knee wedge escape
r20 neck back-bottom neck|Two-on-one choke hand peel
r21 scarf open-bottom -|Scarf hold hip frame and leg insertion
s01* butterfly butterfly balance|Butterfly hook elevation|butterfly kuzushi|Draw their weight over your hips.
s02* seated half-top,passing wrestle|Seated single-leg wrestle-up||Keep the leg close as you build your base.
s03* dogfight half-top,side-top wrestle|Dogfight knee tap|knee tap|Block the far knee as you drive across.
s04* open-bottom passing sweep|Tripod sweep||Control the ankle and block the opposite post.
s05 open-bottom passing sweep|Sickle sweep
s06 half-bottom half-top sweep|Plan B roll-under sweep
s07 half-bottom half-top sweep|Knee lever sweep|john wayne sweep
s09 seated seated balance|Ankle pull off-balance
s10 cg-bottom cg-bottom balance|Closed guard posture break
s11 seated slx -|Shin-to-shin elevation
s12 seated back-top -|Seated arm drag to back
s13 dlr back-top -|Berimbolo
s14 rdlr xguard -|Kiss of the dragon to X guard
s15 slx passing sweep|Single leg X outside tilt
s17 cg-bottom back-top -|Two-on-one across to back
s18 butterfly half-top wrestle|Butterfly underhook wrestle-up
s19 butterfly butterfly balance|Shoulder crunch off-balance
s20 cg-bottom finish alternative|Closed guard omoplata
p09* passing passing engage|Shin pin entry to headquarters|hq entry|Control one shin before stepping between the legs.
p10* side-top mount-top advance|Knee slide to mount|mount transition|Control the near hip as the knee crosses.
p11 passing side-top open|X pass
p12 passing side-top open|Leg weave pass
p13 passing north open|North–south pass around the legs
p14 passing side-top open|Float pass
p16 half-top side-top half|Tripod half guard pass
p17 half-top mount-top half|Three-quarter mount pass
p18 half-top side-top half|Reverse half guard pass
p19 butterflyTop half-top engage|Butterfly hook staple
p20 closed passing engage|Kneeling closed guard opening
p21 passing half-top engage|Shin cut to force half guard
a01* side-top side-top pin|Crossface and underhook pin||Settle chest contact before changing grips.
a02* mount-top gift isolate|Gift wrap from mount||Separate the elbow from the ribs before trapping the wrist.
a03* side-top kimura isolate|Kimura grip isolation||Keep the elbow controlled while connecting your hands.
a04 gift back-top advance|Gift wrap chair sit
a05 kimura back-top advance|Kimura trap back take
a06 kimura finish topFinish|Kimura grip to straight arm lock
a07 side-top north advance|Circle to north–south
a08 north knee advance|North–south to knee ride
a09 knee mount-top advance|Knee ride windshield wiper to mount
a10 knee finish topFinish|Far-side spinning armbar
a11 turtle crucifix advance|Crucifix entry from turtle
a12 crucifix finish topFinish|One-arm crucifix choke
a13 turtle turtle pin|Spiral ride
a14 turtle turtle pin|Claw ride
a15 back-top back-top backRide|Straight jacket arm trap
a16 back-top finish topFinish|Short choke from the back
a17 mount-top finish topFinish|Mounted triangle
a20 north finish topFinish|North–south kimura
a21 mount-top finish topFinish|Mounted guillotine
`;
const TECH = new Map();
for (const row of TECH_ROWS.trim().split('\n')) {
  const [keys,name,aliases='',cue='']=row.split('|');
  const [raw,from,to,check]=keys.split(' ');
  const id=raw.replace('*','');
  const existing=CURRICULUM.find(m=>m.id===id);
  const cat=({w:'Standup & wrestling',r:'Escapes',s:'Open guard',p:'Passing',a:'Top control & submissions'})[id[0]];
  const move=existing || {id,name,cat};
  if (!existing) {
    if (['legThreat','neck','arm','triangle'].includes(from)) move.cat='Submission defence';
    if (['half-bottom','cg-bottom','butterfly','dogfight','flattened'].includes(from)) move.cat='Guard (closed/half/butterfly)';
    if (['threatened','open-bottom'].includes(from)) move.cat='Open guard';
    if (['back-top','crucifix'].includes(from)) move.cat='Back control';
    if (id==='p10') move.cat='Top control & submissions';
  }
  Object.assign(move,{core:raw.endsWith('*'),from:from.split(','),to:to.split(','),
    aliases:aliases?aliases.split(','):[],cue,check:check==='-'?null:check.replace('?',''),ambiguous:check.startsWith('?')});
  if (!existing) CURRICULUM.push(move);
  if (id!=='f2') TECH.set(id,move); // f2 is the fundamental movement behind e1
}

