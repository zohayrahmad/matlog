/* =========================================================
   Training areas: the single taxonomy behind coaching, camps,
   study and the session brief. IDs match the struggle/worked
   tags already saved in sessions (workOn / worked).
   ========================================================= */

const yt = q => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
const study = (title, query, by) => ({ title, by, url: yt(query) });

export const AREAS = [
  {
    id: 'leg-locks', label: 'Leg locks', camp: 'Leg lock defence', group: 'Legs', kind: 'defence',
    subs: ['ankle', 'heelhook', 'kneebar'], noun: 'Leg locks', position: 'legs-bottom', rubric: 1,
    moves: ['l8', 'l2', 'l1', 'l5'],
    drill: { name: 'Boot & hide escapes', dose: '2 min each side, partner at 50%', secs: 240 },
    cues: [
      'Ankle lock: boot the foot (toes to shin) and push their hips away',
      'Clear the knee line before you try to stand',
      'Heel hook: hide the heel. Never spin blindly to escape',
      'Don\'t stand on a leg that is still trapped between theirs',
      'Tap early. Knees don\'t grow back.',
    ],
    study: [
      study('Straight ankle lock defence', 'Lachlan Giles straight ankle lock defense', 'Lachlan Giles'),
      study('Boot & hide: escaping ashi garami', 'boot and hide leg lock escape ashi garami', 'Various'),
      study('Heel hook defence fundamentals', 'heel hook defense fundamentals no gi', 'Various'),
      study('Leg lock defence system', 'Craig Jones leg lock defense', 'Craig Jones'),
    ],
  },
  {
    id: 'guard-retention', label: 'Guard retention', camp: 'Guard retention', group: 'Guard', kind: 'defence',
    position: 'guard-bottom', rubric: 3, moves: ['g16', 'f1', 'g9', 'o9', 'f6'],
    drill: { name: 'Guard retention flow', dose: 'Partner walks around your legs, 3 × 1 min', secs: 180 },
    cues: [
      'Frame before you move: forearm on the hip, shin on the hip',
      'Keep your knees inside their elbows',
      'Turn to your side early. Never wait to be flattened',
      'Re-guard with the inside knee, not the outside leg',
    ],
    study: [
      study('Guard retention fundamentals', 'Lachlan Giles guard retention fundamentals', 'Lachlan Giles'),
      study('Defensive frames that hold', 'Priit Mihkelson guard retention frames', 'Priit Mihkelson'),
      study('Guard retention for white belts', 'Chewjitsu guard retention white belt', 'Chewjitsu'),
    ],
  },
  {
    id: 'standup', label: 'Standup & takedowns', camp: 'Takedowns', group: 'Standing', kind: 'offence',
    position: 'standing', rubric: 2, moves: ['st1', 'st2', 'st5', 'st7', 'st12', 'st11'],
    drill: { name: 'Hand fight to shot', dose: '3 × 1 min: win a tie, change level, shoot', secs: 180 },
    cues: [
      'Win the hand fight first: two-on-one or underhook',
      'Change level before you shoot, not during',
      'Shoot from close range, head tight to their body',
      'Snap the head when they reach',
    ],
    study: [
      study('Single leg for jiu-jitsu', 'single leg takedown for BJJ no gi', 'Various'),
      study('Snap down to front headlock', 'snap down front headlock no gi Knight Jiu-Jitsu', 'Knight Jiu-Jitsu'),
      study('Hand fighting basics', 'hand fighting wrestling for jiu jitsu', 'Various'),
    ],
  },
  {
    id: 'passing', label: 'Guard passing', camp: 'Guard passing', group: 'Top', kind: 'offence',
    position: 'passing', rubric: 5, moves: ['p1', 'p2', 'p4', 'p8', 'p7'],
    drill: { name: 'Pass-and-pin', dose: 'Partner resists 50%, 3 × 1 min', secs: 180 },
    cues: [
      'Pin a hip before you pass',
      'Kill the knee line: body lock or knee cut',
      'Pass in one direction, then switch',
      'Chest to chest before you settle',
    ],
    study: [
      study('Body lock pass', 'body lock pass no gi details', 'Various'),
      study('Knee cut details', 'knee cut pass no gi details', 'Various'),
      study('Passing concepts', 'Gordon Ryan guard passing concepts', 'Gordon Ryan'),
    ],
  },
  {
    id: 'sweeps', label: 'Sweeps', camp: 'Sweeps', group: 'Guard', kind: 'offence',
    position: 'half-bottom', rubric: 4, moves: ['g13', 'g11', 'g2', 'g3'],
    drill: { name: 'Off-balance to sweep', dose: '5 reps each side from butterfly', secs: 150 },
    cues: [
      'Off-balance first: pull them onto your hips',
      'Get the underhook on the sweep side',
      'Sweep into their weight, not against it',
      'Wrestle up when they stand tall',
    ],
    study: [
      study('Butterfly sweep details', 'butterfly sweep details no gi', 'Various'),
      study('Wrestle-ups from seated guard', 'wrestle up from seated guard no gi', 'Various'),
      study('Half guard sweeps', 'Lachlan Giles half guard sweeps', 'Lachlan Giles'),
    ],
  },
  {
    id: 'closed-guard', label: 'Closed guard', camp: 'Closed guard attacks', group: 'Guard', kind: 'offence',
    position: 'guard-bottom', rubric: 7, moves: ['g1', 'g2', 'g3', 'g5', 'g6', 'g7'],
    drill: { name: 'Closed guard chain', dose: 'Hip bump → kimura → guillotine, 5 reps', secs: 150 },
    cues: ['Break posture first, then attack', 'Angle off before every attack', 'Chain: hip bump, kimura, guillotine'],
    study: [
      study('Closed guard attacks', 'closed guard attacks no gi', 'Various'),
      study('Hip bump, kimura, guillotine chain', 'hip bump sweep kimura guillotine chain', 'Various'),
    ],
  },
  {
    id: 'half-guard', label: 'Half guard', camp: 'Half guard', group: 'Guard', kind: 'offence',
    position: 'half-bottom', rubric: 4, moves: ['g9', 'g10', 'g11', 'g12'],
    drill: { name: 'Knee shield to dogfight', dose: '5 reps each side', secs: 150 },
    cues: ['Knee shield up, then the underhook', 'Get to your side, never flat', 'Dogfight: head on their chest and drive up'],
    study: [
      study('Knee shield half guard', 'knee shield half guard no gi', 'Various'),
      study('Dogfight from half guard', 'dogfight half guard sweep', 'Various'),
    ],
  },
  {
    id: 'open-guard', label: 'Open guard', camp: 'Open guard', group: 'Guard', kind: 'offence',
    position: 'guard-bottom', rubric: 3, moves: ['o9', 'g13', 'o1', 'o5', 'o8'],
    drill: { name: 'Seated guard footwork', dose: 'Shin-to-shin entries, 3 × 1 min', secs: 180 },
    cues: ['Feet on the hips, keep the distance', 'Shin to shin, then off-balance', 'When they pass the feet, turn or invert'],
    study: [
      study('Open guard fundamentals', 'open guard fundamentals no gi', 'Various'),
      study('Shin-to-shin and single leg X', 'shin to shin guard single leg x entries', 'Various'),
    ],
  },
  {
    id: 'mount-bottom', label: 'Mount escapes', camp: 'Mount escapes', group: 'Escapes', kind: 'defence',
    position: 'mount-bottom', rubric: 0, moves: ['e1', 'e2', 'f2'],
    drill: { name: 'Trap-and-roll + elbow-knee', dose: '5 reps each side', secs: 150 },
    cues: ['Elbows tight. Never push their chest', 'Trap an arm and a foot before you bridge', 'Elbow-knee: make the space, then shrimp'],
    study: [
      study('Mount escapes', 'mount escape elbow knee details', 'Various'),
      study('Mount defence system', 'Priit Mihkelson mount defense', 'Priit Mihkelson'),
    ],
  },
  {
    id: 'side-bottom', label: 'Side control escapes', camp: 'Side control escapes', group: 'Escapes', kind: 'defence',
    position: 'side-bottom', rubric: 0, moves: ['e4', 'e3', 'e8', 'f6'],
    drill: { name: 'Frame, shrimp, re-guard', dose: '5 reps each side', secs: 150 },
    cues: ['Frames at the hip and neck before anything else', 'Underhook and come up to your knees', 'Shrimp to make space, then insert the knee'],
    study: [
      study('Side control escapes', 'side control escape frames underhook', 'Various'),
      study('Escapes for white belts', 'Chewjitsu side control escape', 'Chewjitsu'),
    ],
  },
  {
    id: 'back-defence', label: 'Back defence', camp: 'Back defence', group: 'Escapes', kind: 'defence',
    subs: ['rnc'], position: 'back-bottom', rubric: 0, moves: ['e5', 'e6', 'd1'],
    drill: { name: 'Hand-fight and turn', dose: 'Partner hunts the choke, 3 × 1 min', secs: 180 },
    cues: ['Chin down, two hands on the choking arm. Win the hands first', 'Get your shoulders to the mat before you turn', 'Clear the bottom hook, then turn in to face them'],
    study: [
      study('Back escapes', 'Lachlan Giles back escape', 'Lachlan Giles'),
      study('Rear naked choke defence', 'rear naked choke defense hand fighting', 'Various'),
      study('Back escape system', 'John Danaher back escapes', 'John Danaher'),
    ],
  },
  {
    id: 'choke-defence', label: 'Choke defence', camp: 'Choke defence', group: 'Escapes', kind: 'defence', tagless: true,
    subs: ['darce', 'armtri', 'guillotine', 'triangle'], noun: 'Head-and-arm chokes', position: null, rubric: 1,
    moves: ['d6', 'd4', 'd3'],
    drill: { name: 'Choke recognition', dose: 'Partner sets darce/arm-triangle grips slowly; clear the elbow at first touch', secs: 180 },
    cues: ['Elbow tight to your ribs when they reach over your head', 'Head and arm: turn into them, never lie flat', 'Triangle: posture up and get the trapped arm across', 'Tap early, tap often'],
    study: [
      study('Arm triangle & darce defence', 'arm triangle darce defense escape no gi', 'Various'),
      study('Front headlock defence', 'front headlock defense darce guillotine', 'Various'),
      study('Triangle defence', 'triangle choke defense posture', 'Various'),
    ],
  },
  {
    id: 'arm-defence', label: 'Arm lock defence', camp: 'Arm lock defence', group: 'Escapes', kind: 'defence', tagless: true,
    subs: ['armbar', 'kimura', 'americana'], noun: 'Arm locks', position: null, rubric: 1,
    moves: ['d2', 'd5'],
    drill: { name: 'Armbar escape reps', dose: 'Stack and hitchhiker, 5 each side', secs: 150 },
    cues: ['Hide your elbows. Never post a straight arm', 'Connect your hands before they break the grip', 'Armbar: stack them, or point your thumb down and rotate out (hitchhiker)', 'Tap early, tap often'],
    study: [
      study('Armbar escapes', 'armbar escape stack hitchhiker details', 'Various'),
      study('Kimura defence', 'kimura defense escape no gi', 'Various'),
    ],
  },
  {
    id: 'sub-defence', label: 'Submission defence', camp: 'Submission defence', group: 'Escapes', kind: 'defence', umbrella: ['choke-defence', 'arm-defence'],
    subs: ['other'], position: null, rubric: 1,
    moves: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'],
    drill: { name: 'Early recognition', dose: 'Partner sets up subs slowly, you defend at the first grip', secs: 180 },
    cues: ['Recognise the grip before the lock', 'Hide the elbows, protect the neck', 'Tap early, tap often'],
    study: [
      study('Submission defence fundamentals', 'submission defense fundamentals no gi white belt', 'Various'),
    ],
  },
  {
    id: 'top-control', label: 'Top pressure', camp: 'Top pressure', group: 'Top', kind: 'offence',
    position: 'side-top', rubric: 6, moves: ['t1', 'b3', 'c4', 'c9', 't8'],
    drill: { name: 'Hold the pin', dose: 'Partner escapes at 70%, 3 × 1 min each pin', secs: 180 },
    cues: ['Hips heavy, knees wide', 'Head and arm control before you advance', 'Advance one step at a time'],
    study: [
      study('Side control pressure', 'side control pressure no gi details', 'Various'),
      study('Mount control', 'mount control details jiu jitsu', 'Various'),
    ],
  },
  {
    id: 'finishing', label: 'Finishing subs', camp: 'Finishing', group: 'Top', kind: 'offence',
    position: 'back-top', rubric: 7, moves: ['b4', 't2', 't3', 'g6', 'g5'],
    drill: { name: 'Finish from control', dose: '5 clean finishes each side from mount or back', secs: 180 },
    cues: ['Control first, then submit', 'Isolate the arm before you go', 'Make it a two-option threat: armbar and triangle', 'Finish with your hips, not your arms'],
    study: [
      study('Rear naked choke finishing', 'rear naked choke finishing details', 'Various'),
      study('Armbar finishing mechanics', 'armbar finishing mechanics', 'Various'),
      study('Submission chains from mount', 'submission chains from mount no gi', 'Various'),
    ],
  },
  {
    id: 'cardio', label: 'Cardio & pacing', camp: 'Pacing', group: 'Engine', kind: 'engine',
    position: null, rubric: null, moves: ['c14', 'c15'],
    drill: { name: 'Breathing ladder', dose: 'Box breathing 4-4-4-4, 2 min', secs: 120 },
    cues: ['Breathe out on every effort', 'Work at 70% in the first two rounds', 'Rest in a safe position, not a bad one'],
    study: [
      study('Breathing while rolling', 'breathing during sparring jiu jitsu', 'Various'),
      study('Roll relaxed', 'Chewjitsu roll relaxed', 'Chewjitsu'),
    ],
  },
  {
    id: 'composure', label: 'Staying calm', camp: 'Composure', group: 'Engine', kind: 'engine',
    position: null, rubric: null, moves: ['c13', 'c14', 'c11'],
    drill: { name: 'Bad-position starts', dose: 'Start 3 rounds in your worst position', secs: 180 },
    cues: ['Bad spot: breathe, frame, then move', 'Solve one problem at a time', 'Ask for the position you hate'],
    study: [study('Staying calm under pressure', 'how to stay calm bad positions bjj', 'Various')],
  },
];

export const AREA = Object.fromEntries(AREAS.map(a => [a.id, a]));
export const areaLabel = id => AREA[id]?.label || id;
/** Areas you can tag in a debrief (the sub-defence families are derived from taps). */
export const TAGGABLE = AREAS.filter(a => !a.tagless);

export const SUB_PLURAL = { rnc: 'Rear naked chokes', armbar: 'Armbars', triangle: 'Triangles', guillotine: 'Guillotines', kimura: 'Kimuras',
  americana: 'Americanas', armtri: 'Arm triangles', darce: 'D\'arces', ankle: 'Ankle locks', heelhook: 'Heel hooks', kneebar: 'Kneebars', other: 'Submissions' };

/* Positional starts: where a round begins, and what counts as a win there. */
export const POSITIONS = [
  { id: 'mount-bottom', label: 'Bottom mount', start: 'under mount', win: 'Escaped', area: 'mount-bottom' },
  { id: 'side-bottom', label: 'Bottom side', start: 'under side control', win: 'Escaped', area: 'side-bottom' },
  { id: 'back-bottom', label: 'Back defence', start: 'with your back taken', win: 'Escaped', area: 'back-defence' },
  { id: 'legs-bottom', label: 'Ashi, defending', start: 'in ashi garami, defending', win: 'Escaped', area: 'leg-locks' },
  { id: 'guard-bottom', label: 'Guard, retaining', start: 'in open guard, retaining', win: 'Retained', area: 'guard-retention' },
  { id: 'half-bottom', label: 'Bottom half', start: 'on the bottom of half guard', win: 'Swept', area: 'sweeps' },
  { id: 'passing', label: 'Passing', start: 'passing open guard', win: 'Passed', area: 'passing' },
  { id: 'side-top', label: 'Top side', start: 'on top in side control', win: 'Held', area: 'top-control' },
  { id: 'mount-top', label: 'Top mount', start: 'mounted', win: 'Held', area: 'top-control' },
  { id: 'back-top', label: 'Back, attacking', start: 'on their back', win: 'Finished', area: 'finishing' },
  { id: 'standing', label: 'Standing', start: 'standing', win: 'Took down', area: 'standup' },
];
export const POSITION = Object.fromEntries(POSITIONS.map(p => [p.id, p]));

/* Submission → the skill that would have stopped it. */
export const SUB_AREA = {
  rnc: 'back-defence', armbar: 'arm-defence', triangle: 'choke-defence', guillotine: 'choke-defence',
  kimura: 'arm-defence', americana: 'arm-defence', armtri: 'choke-defence', darce: 'choke-defence',
  ankle: 'leg-locks', heelhook: 'leg-locks', kneebar: 'leg-locks', other: 'sub-defence',
};

/* Free-text tag inference shared by the voice parser and legacy notes. */
export const TAG_RULES = [
  ['standup', /stand ?up|takedown|wrestl|arm ?drag|foot ?swe|arm fighting|single leg|double leg|hand ?fight/i],
  ['guard-retention', /got passed|retention|protecting my guard|guard.*passed|keep(ing)? (my )?guard/i],
  ['passing', /passing|to pass\b|pass(ing)? (the )?guard|toreando|knee cut/i],
  ['sweeps', /sweep/i],
  ['back-defence', /back (taken|takes|defen)|back control|my back/i],
  ['mount-bottom', /(bottom|under).{0,12}(mount|mound)|mount pressure|mount escape/i],
  ['side-bottom', /side control|north south|bottom side/i],
  ['half-guard', /half guard|\bhg\b/i],
  ['closed-guard', /\bcg\b|closed guard/i],
  ['open-guard', /\bog\b|open guard|seated guard|butterfly/i],
  ['finishing', /finish/i],
  ['sub-defence', /arm ?bars?|guill?y|guillotine|subs from|kimura|triangle|darce|arm triangle/i],
  ['top-control', /(or|from|in) top mount|top pressure|holding (mount|side)|top control/i],
  ['leg-locks', /heel ?hook|leg ?lock|ankle ?lock|ashi|kneebar/i],
  ['cardio', /cardio|gassed|out of breath|tired|fatigue|breathing/i],
  ['composure', /panic|calm|composure|frantic|rushed/i],
];
export const inferTags = text => TAG_RULES.filter(([, re]) => re.test(text || '')).map(([id]) => id);

/* Body parts for the injury watch. */
export const BODY = ['Knee', 'Ankle', 'Hip', 'Back', 'Ribs', 'Neck', 'Shoulder', 'Elbow', 'Wrist', 'Fingers', 'Toes', 'Arm'];
const BODY_RE = [
  ['Knee', /knee/i], ['Ankle', /ankle/i], ['Hip', /\bhip/i], ['Back', /\b(lower |upper )?back\b(?! of)/i],
  ['Ribs', /\brib/i], ['Neck', /neck/i], ['Shoulder', /shoulder/i], ['Elbow', /elbow/i], ['Wrist', /wrist/i],
  ['Fingers', /finger|thumb/i], ['Toes', /\btoe/i], ['Arm', /\barm\b/i],
];
export function bodyParts(text) {
  const found = BODY_RE.filter(([, re]) => re.test(text || '')).map(([p]) => p);
  // "back of knee" is the knee, not the back
  return found.includes('Knee') ? found.filter(p => p !== 'Back') : found;
}
export function bodySide(text) {
  if (/\bleft\b/i.test(text || '')) return 'left';
  if (/\bright\b/i.test(text || '')) return 'right';
  return null;
}
