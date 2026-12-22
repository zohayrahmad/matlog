/* Ported verbatim from Mat Log 2.0 (js/data.js, js/catalogue.js, js/development.js RUBRIC).
   Move IDs are permanent: saved ratings and history refer to them. */
/* =========================================================
   Mat Log: static data
   Curriculum, belts, tags and the blue-belt readiness model.
   Move ids are permanent: saved data refers to them.
   ========================================================= */

// Renamed categories, so saved custom moves can be mapped forward.
const CATEGORY_RENAMES = { 'Open Guard (no-gi)': 'Open guard' };

const CURRICULUM = [
  // FUNDAMENTALS
  { id: 'f1', cat: 'Fundamentals', name: 'Shrimp / hip escape' },
  { id: 'f2', cat: 'Fundamentals', name: 'Bridge & roll (upa)' },
  { id: 'f3', cat: 'Fundamentals', name: 'Technical stand-up' },
  { id: 'f4', cat: 'Fundamentals', name: 'Forward & backward break-falls' },
  { id: 'f5', cat: 'Fundamentals', name: 'Granby roll' },
  { id: 'f6', cat: 'Fundamentals', name: 'Frame & post (basics)' },

  // ESCAPES
  { id: 'e1', cat: 'Escapes', name: 'Mount escape (upa)' },
  { id: 'e2', cat: 'Escapes', name: 'Mount escape (elbow-knee)' },
  { id: 'e3', cat: 'Escapes', name: 'Side control escape (underhook to knees)' },
  { id: 'e4', cat: 'Escapes', name: 'Side control escape (frame & shrimp)' },
  { id: 'e5', cat: 'Escapes', name: 'Back escape (scoop & pin hand)' },
  { id: 'e6', cat: 'Escapes', name: 'Back escape (chair sit)' },
  { id: 'e7', cat: 'Escapes', name: 'Knee on belly escape' },
  { id: 'e8', cat: 'Escapes', name: 'North-south escape' },
  { id: 'e9', cat: 'Escapes', name: 'Headlock escape' },

  // SUBMISSION DEFENCE (added v3: "hard to submit" is a core blue-belt standard)
  { id: 'd1', cat: 'Submission defence', name: 'RNC defence (hand fight, chin & shoulder)' },
  { id: 'd2', cat: 'Submission defence', name: 'Armbar defence (stack / hitchhiker)' },
  { id: 'd3', cat: 'Submission defence', name: 'Triangle defence (posture & elbow in)' },
  { id: 'd4', cat: 'Submission defence', name: 'Guillotine defence' },
  { id: 'd5', cat: 'Submission defence', name: 'Kimura / Americana defence' },
  { id: 'd6', cat: 'Submission defence', name: 'Arm-triangle / darce defence' },

  // GUARD
  { id: 'g1', cat: 'Guard (closed/half/butterfly)', name: 'Closed guard posture-up & break' },
  { id: 'g2', cat: 'Guard (closed/half/butterfly)', name: 'Closed guard hip bump sweep' },
  { id: 'g3', cat: 'Guard (closed/half/butterfly)', name: 'Closed guard scissor sweep' },
  { id: 'g4', cat: 'Guard (closed/half/butterfly)', name: 'Closed guard pendulum sweep' },
  { id: 'g5', cat: 'Guard (closed/half/butterfly)', name: 'Closed guard arm bar' },
  { id: 'g6', cat: 'Guard (closed/half/butterfly)', name: 'Closed guard triangle' },
  { id: 'g7', cat: 'Guard (closed/half/butterfly)', name: 'Closed guard kimura' },
  { id: 'g8', cat: 'Guard (closed/half/butterfly)', name: 'Closed guard guillotine' },
  { id: 'g9', cat: 'Guard (closed/half/butterfly)', name: 'Half guard knee shield (frame & block)' },
  { id: 'g10', cat: 'Guard (closed/half/butterfly)', name: 'Half guard underhook recovery' },
  { id: 'g11', cat: 'Guard (closed/half/butterfly)', name: 'Half guard old-school sweep' },
  { id: 'g12', cat: 'Guard (closed/half/butterfly)', name: 'Half guard dogfight to back' },
  { id: 'g13', cat: 'Guard (closed/half/butterfly)', name: 'Butterfly guard hook sweep' },
  { id: 'g14', cat: 'Guard (closed/half/butterfly)', name: 'Butterfly to single leg X' },
  { id: 'g15', cat: 'Guard (closed/half/butterfly)', name: 'Butterfly to back take' },
  { id: 'g16', cat: 'Guard (closed/half/butterfly)', name: 'Guard retention: frames, hip escape & re-guard' },

  // OPEN GUARD
  { id: 'o1', cat: 'Open guard', name: 'Single leg X (SLX) entry' },
  { id: 'o2', cat: 'Open guard', name: 'Single leg X technical stand-up sweep' },
  { id: 'o3', cat: 'Open guard', name: 'X-guard from butterfly' },
  { id: 'o4', cat: 'Open guard', name: 'X-guard sweep' },
  { id: 'o5', cat: 'Open guard', name: 'De la Riva hook' },
  { id: 'o6', cat: 'Open guard', name: 'Reverse de la Riva' },
  { id: 'o7', cat: 'Open guard', name: '50/50 entries' },
  { id: 'o8', cat: 'Open guard', name: 'Z guard / quarter guard' },
  { id: 'o9', cat: 'Open guard', name: 'Sit-up guard / scissor recovery' },

  // PASSING
  { id: 'p1', cat: 'Passing', name: 'Knee cut pass' },
  { id: 'p2', cat: 'Passing', name: 'Toreando (bullfighter) pass' },
  { id: 'p3', cat: 'Passing', name: 'Stack pass' },
  { id: 'p4', cat: 'Passing', name: 'Long step / leg drag' },
  { id: 'p5', cat: 'Passing', name: 'Folding pass' },
  { id: 'p6', cat: 'Passing', name: 'Over-under pass' },
  { id: 'p7', cat: 'Passing', name: 'Smash pass from half' },
  { id: 'p8', cat: 'Passing', name: 'Body lock pass' },

  // TOP CONTROL & SUBS
  { id: 't1', cat: 'Top control & submissions', name: 'Mount maintenance (high mount)' },
  { id: 't2', cat: 'Top control & submissions', name: 'Mount arm bar' },
  { id: 't3', cat: 'Top control & submissions', name: 'Mount arm triangle / Ezekiel' },
  { id: 't4', cat: 'Top control & submissions', name: 'Side control: Americana' },
  { id: 't5', cat: 'Top control & submissions', name: 'Side control: kimura' },
  { id: 't6', cat: 'Top control & submissions', name: 'Side control: arm triangle' },
  { id: 't7', cat: 'Top control & submissions', name: 'North-south choke' },
  { id: 't8', cat: 'Top control & submissions', name: 'Knee on belly transitions' },

  // BACK CONTROL
  { id: 'b1', cat: 'Back control', name: 'Back take from turtle' },
  { id: 'b2', cat: 'Back control', name: 'Back take from mount' },
  { id: 'b3', cat: 'Back control', name: 'Back maintenance (seat belt + hooks)' },
  { id: 'b4', cat: 'Back control', name: 'Rear naked choke (RNC)' },
  { id: 'b5', cat: 'Back control', name: 'Body triangle' },
  { id: 'b6', cat: 'Back control', name: 'Strangle from body triangle' },

  // LEG LOCKS
  { id: 'l1', cat: 'Leg locks', name: 'Straight ankle lock (Achilles)' },
  { id: 'l2', cat: 'Leg locks', name: 'Ashi garami (basic)' },
  { id: 'l3', cat: 'Leg locks', name: 'Single leg X to ankle' },
  { id: 'l4', cat: 'Leg locks', name: 'Inside Sankaku / 411 / honey hole entry' },
  { id: 'l5', cat: 'Leg locks', name: 'Heel hook (inside / outside)' },
  { id: 'l6', cat: 'Leg locks', name: 'Toe hold' },
  { id: 'l7', cat: 'Leg locks', name: 'Knee bar' },
  { id: 'l8', cat: 'Leg locks', name: 'Leg lock defence: boot & hide' },

  // STANDUP & WRESTLING
  { id: 'st1', cat: 'Standup & wrestling', name: 'Stance & level changes' },
  { id: 'st2', cat: 'Standup & wrestling', name: 'Collar tie / hand fight' },
  { id: 'st3', cat: 'Standup & wrestling', name: 'Snap down to front headlock' },
  { id: 'st4', cat: 'Standup & wrestling', name: 'Front headlock to go-behind' },
  { id: 'st5', cat: 'Standup & wrestling', name: 'Single leg (high crotch)' },
  { id: 'st6', cat: 'Standup & wrestling', name: 'Single leg finishes (run the pipe, hi-c)' },
  { id: 'st7', cat: 'Standup & wrestling', name: 'Double leg' },
  { id: 'st8', cat: 'Standup & wrestling', name: 'Body lock takedown' },
  { id: 'st9', cat: 'Standup & wrestling', name: 'Inside trip' },
  { id: 'st10', cat: 'Standup & wrestling', name: 'Outside trip / kosoto' },
  { id: 'st11', cat: 'Standup & wrestling', name: 'Arm drag to back' },
  { id: 'st12', cat: 'Standup & wrestling', name: 'Sprawl & defend takedowns' },
  { id: 'st13', cat: 'Standup & wrestling', name: 'Pummel to underhook' },
  { id: 'st14', cat: 'Standup & wrestling', name: 'Guard pull (only if you must)' },

  // CONCEPTS
  { id: 'c1', cat: 'Concepts', name: 'Frames vs blocks' },
  { id: 'c2', cat: 'Concepts', name: 'Underhooks as currency' },
  { id: 'c3', cat: 'Concepts', name: 'Head position & posture' },
  { id: 'c4', cat: 'Concepts', name: 'Hip-to-hip connection (top)' },
  { id: 'c5', cat: 'Concepts', name: 'Threat-and-counter (chains)' },
  { id: 'c6', cat: 'Concepts', name: 'Escape priority: hips before shoulders' },
  { id: 'c7', cat: 'Concepts', name: 'Hand fighting on the ground' },
  { id: 'c8', cat: 'Concepts', name: 'Inside space control' },
  { id: 'c9', cat: 'Concepts', name: 'Stay heavy: weight before grip' },
  { id: 'c10', cat: 'Concepts', name: 'Win the inside angle (standup)' },
  { id: 'c11', cat: 'Concepts', name: 'Defence first, offence later' },
  { id: 'c12', cat: 'Concepts', name: 'Recover guard before sweep before submit' },
  { id: 'c13', cat: 'Concepts', name: 'Patience under pressure' },
  { id: 'c14', cat: 'Concepts', name: 'Breath control' },
  { id: 'c15', cat: 'Concepts', name: 'Drilling vs flow vs hard rolling' },
];

const CATEGORIES = [
  'Fundamentals',
  'Escapes',
  'Submission defence',
  'Guard (closed/half/butterfly)',
  'Open guard',
  'Passing',
  'Top control & submissions',
  'Back control',
  'Leg locks',
  'Standup & wrestling',
  'Concepts',
];

const CATEGORY_SHORT = {
  'Fundamentals': 'Fundamentals',
  'Escapes': 'Escapes',
  'Submission defence': 'Defence',
  'Guard (closed/half/butterfly)': 'Guard',
  'Open guard': 'Open guard',
  'Passing': 'Passing',
  'Top control & submissions': 'Top & subs',
  'Back control': 'Back',
  'Leg locks': 'Leg locks',
  'Standup & wrestling': 'Standup',
  'Concepts': 'Concepts',
};

const STATE_LABELS = ['Unknown', 'Learning', 'Drilling', 'In rolls', 'Reliable'];
const STATE_HINTS = [
  'Not assessed yet',
  'Seen it, still developing',
  'Can execute in practice',
  'Used successfully in live rounds',
  'Repeatable across partners',
];

const BELTS = [
  { id: 'white',  name: 'White',  color: '#f2efe8' },
  { id: 'blue',   name: 'Blue',   color: '#2f6fe0' },
  { id: 'purple', name: 'Purple', color: '#7b4fd6' },
  { id: 'brown',  name: 'Brown',  color: '#7a4b2a' },
  { id: 'black',  name: 'Black',  color: '#141414' },
];

/* ---------- Session log vocab ---------- */
const SESSION_TYPES = [
  { id: 'class',   label: 'Class' },
  { id: 'open',    label: 'Open mat' },
  { id: 'positional', label: 'Positional practice' },
  { id: 'wrestling', label: 'Wrestling for BJJ' },
  { id: 'comp', label: 'Competition' },
  { id: 'custom', label: 'Custom practice' },
];

// How the live rounds went, overall. One tap instead of counting taps.
const FEEL = [
  null,
  { v: 1, label: 'Smashed',  hint: 'Mostly defending, got caught' },
  { v: 2, label: 'Survived', hint: 'Held on, few chances' },
  { v: 3, label: 'Even',     hint: 'Traded positions' },
  { v: 4, label: 'Ran it',   hint: 'Controlled most rounds' },
];

// "What to work on" tags. Replace the old free-text "stuck" + "fix" pair.
const WORK_TAGS = [
  { id: 'standup',         label: 'Standup / takedowns' },
  { id: 'guard-retention', label: 'Guard retention' },
  { id: 'passing',         label: 'Guard passing' },
  { id: 'sweeps',          label: 'Sweeps' },
  { id: 'closed-guard',    label: 'Closed guard game' },
  { id: 'half-guard',      label: 'Half guard' },
  { id: 'open-guard',      label: 'Open guard' },
  { id: 'mount-bottom',    label: 'Bottom mount' },
  { id: 'side-bottom',     label: 'Bottom side / N-S' },
  { id: 'back-defence',    label: 'Back defence' },
  { id: 'sub-defence',     label: 'Sub defence' },
  { id: 'top-control',     label: 'Top pressure' },
  { id: 'finishing',       label: 'Finishing subs' },
  { id: 'leg-locks',       label: 'Leg locks' },
  { id: 'cardio',          label: 'Cardio / pacing' },
  { id: 'composure',       label: 'Staying calm' },
];

// Library moves that address each tag (drill suggestions).
const TAG_MOVES = {
  'standup':         ['st1', 'st2', 'st5', 'st7', 'st12', 'st11'],
  'guard-retention': ['g16', 'f1', 'g9', 'o9', 'c1'],
  'sweeps':          ['g13', 'g11', 'g2', 'g3'],
  'passing':         ['p1', 'p2', 'p4', 'p8', 'p7'],
  'closed-guard':    ['g1', 'g2', 'g3', 'g5', 'g6', 'g7'],
  'half-guard':      ['g9', 'g10', 'g11', 'g12'],
  'open-guard':      ['o9', 'g13', 'o1', 'o5'],
  'mount-bottom':    ['e1', 'e2', 'f2'],
  'side-bottom':     ['e4', 'e3', 'e8', 'f6'],
  'back-defence':    ['e5', 'e6', 'd1'],
  'sub-defence':     ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'],
  'top-control':     ['t1', 'b3', 'c4', 'c9'],
  'finishing':       ['b4', 't2', 't3', 'g6', 'g5'],
  'leg-locks':       ['l8', 'l2', 'l1'],
  'cardio':          ['c14', 'c15'],
  'composure':       ['c13', 'c14', 'c11'],
};

// Quick-tally submission chips used in the log and to normalise free text.
const COMMON_SUBS = [
  { id: 'rnc',        label: 'RNC',          re: /\b(rnc|rear[\s-]*naked)/i,          defence: 'd1' },
  { id: 'armbar',     label: 'Armbar',       re: /arm\s*-?bar/i,                      defence: 'd2' },
  { id: 'triangle',   label: 'Triangle',     re: /triangle(?!.*arm)/i,                defence: 'd3' },
  { id: 'guillotine', label: 'Guillotine',   re: /guill?ot|guilly/i,                  defence: 'd4' },
  { id: 'kimura',     label: 'Kimura',       re: /kimura/i,                           defence: 'd5' },
  { id: 'americana',  label: 'Americana',    re: /americana/i,                        defence: 'd5' },
  { id: 'armtri',     label: 'Arm triangle', re: /arm[\s-]*tri|head\s*and\s*arm/i,    defence: 'd6' },
  { id: 'darce',      label: "D'arce",       re: /d.?arce|brabo/i,                    defence: 'd6' },
  { id: 'ankle',      label: 'Ankle lock',   re: /ankle|achilles/i,                   defence: 'l8' },
  { id: 'heelhook',   label: 'Heel hook',    re: /heel\s*hook/i,                      defence: 'l8' },
  { id: 'kneebar',    label: 'Kneebar',      re: /knee\s*bar/i,                       defence: 'l8' },
  { id: 'other',      label: 'Other',        re: /.^/,                                defence: null },
];

/* ---------- Game plan: blue belts need a go-to from every key position ---------- */
const GAMEPLAN_POSITIONS = [
  { id: 'standing',     label: 'Standing',            role: 'Get it down or pull safely',   cats: ['Standup & wrestling'] },
  { id: 'cg-bottom',    label: 'Closed guard',        role: 'Sweep or submit from bottom', cats: ['Guard (closed/half/butterfly)'] },
  { id: 'half-bottom',  label: 'Half guard (bottom)', role: 'Recover, sweep or take back', cats: ['Guard (closed/half/butterfly)'] },
  { id: 'open-bottom',  label: 'Open guard',          role: 'Retain and off-balance',      cats: ['Open guard', 'Guard (closed/half/butterfly)', 'Leg locks'] },
  { id: 'passing',      label: 'Passing',             role: 'Get past the legs',           cats: ['Passing'] },
  { id: 'mount-top',    label: 'Mount (top)',         role: 'Hold and finish',             cats: ['Top control & submissions', 'Back control'] },
  { id: 'side-top',     label: 'Side control (top)',  role: 'Pin, transition, finish',     cats: ['Top control & submissions'] },
  { id: 'back-top',     label: 'Back (attacking)',    role: 'Keep it and choke',           cats: ['Back control'] },
  { id: 'mount-bottom', label: 'Mount (bottom)',      role: 'Escape',                      cats: ['Escapes', 'Fundamentals'], escape: true },
  { id: 'side-bottom',  label: 'Side control (bottom)', role: 'Escape or re-guard',        cats: ['Escapes', 'Fundamentals'], escape: true },
  { id: 'back-bottom',  label: 'Back (defending)',    role: 'Defend the choke, escape',    cats: ['Escapes', 'Submission defence'], escape: true },
  { id: 'legs',         label: 'Leg entanglements',   role: 'Defend or attack',            cats: ['Leg locks'] },
];

/* =========================================================
   BLUE BELT READINESS MODEL
   Built from widely shared standards rather than one affiliation:
   - Time: Gold BJJ survey (n=1,948) puts white->blue at ~2.3 years;
     most coaches say 1-3 years at 2-3 sessions/week; 150-300 mat hours.
   - Skill: "hard to submit, hard to pin, hard to pass" (common academy
     standard); Saulo Ribeiro's white=survival, blue=escapes ordering;
     Danaher: takedowns, passes and sweeps that work, control and escape,
     standard submissions on neck/arms/legs and their defences.
   - Live: instructors promote on what they see in rolls.
   - Attendance: consistent attendance is the most cited non-technical factor.
   ========================================================= */
const READINESS = {
  hoursTarget: 225,          // midpoint of the common 150-300h range
  roundsTarget: 500,         // ~150 classes x 3-4 rounds
  consistencyWeeks: 12,
  consistencyPerWeek: 2,     // "consistent" = 2+ sessions/week
  stateScore: [null, 0.25, 0.5, 0.8, 1], // legacy weights only, never applied to Unknown
  domainReadyAt: 0.7,        // average of "drilling"..."in rolls" across the core
  pillars: {
    time:        { weight: 0.35, label: 'Mat time' },
    skill:       { weight: 0.40, label: 'Technical skill' },
    live:        { weight: 0.15, label: 'Live performance' },
    consistency: { weight: 0.10, label: 'Consistency' },
  },
  domains: [
    { id: 'escapes',  label: 'Escapes & survival', weight: 0.22, why: 'Hard to pin: escape mount, side, back',
      moves: ['f1', 'f2', 'f6', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8'] },
    { id: 'defence',  label: 'Submission defence', weight: 0.14, why: 'Hard to submit: RNC, armbar, triangle, guillotine',
      moves: ['d1', 'd2', 'd3', 'd4', 'd5', 'l8'] },
    { id: 'guard',    label: 'Guard', weight: 0.20, why: 'Hard to pass; a sweep and 2-3 attacks from closed guard',
      moves: ['g1', 'g2', 'g3', 'g5', 'g6', 'g7', 'g9', 'g10', 'g13', 'g16', 'o9'] },
    { id: 'passing',  label: 'Passing', weight: 0.14, why: 'A couple of passes that work',
      moves: ['p1', 'p2', 'p4', 'p7', 'p8'] },
    { id: 'top',      label: 'Control & finishes', weight: 0.18, why: 'Hold mount/side/back and finish standard subs',
      moves: ['t1', 't2', 't3', 't4', 't5', 'b1', 'b3', 'b4', 'l1', 'l2'] },
    { id: 'standup',  label: 'Standup', weight: 0.12, why: 'A takedown that works, or a safe guard pull',
      moves: ['st1', 'st2', 'st5', 'st7', 'st12', 'st14'] },
  ],
  // Common rule of thumb: each white-belt stripe ~ 20% of the way to blue.
  stages: [
    { min: 0,  label: 'New white belt',      stripes: 0 },
    { min: 20, label: 'Developing white belt', stripes: 1 },
    { min: 40, label: 'Mid white belt',      stripes: 2 },
    { min: 60, label: 'Experienced white belt', stripes: 3 },
    { min: 80, label: 'Senior white belt',   stripes: 4 },
    { min: 90, label: 'Blue belt range',     stripes: 4 },
  ],
  sources: [
    { label: 'Gold BJJ survey of 1,948 practitioners (via Kioto BJJ)', url: 'https://kiotobjj.com/blog/how-long-blue-belt-bjj/' },
    { label: 'IBJJF graduation system (via Gymdesk)', url: 'https://gymdesk.com/blog/ibjjf-belt-requirements' },
    { label: 'BJJ Fanatics: how long to blue belt', url: 'https://bjjfanatics.com/blogs/news/how-long-does-it-take-to-get-a-blue-belt-in-bjj' },
    { label: 'BJJ Fanatics: blue belt requirements', url: 'https://bjjfanatics.com/blogs/news/blue-belt-bjj-requirements' },
    { label: 'Saulo Ribeiro, Jiu-Jitsu University (belt-by-belt focus)', url: 'https://www.artemisbjj.com/saulo2/' },
    { label: 'Grappling Insider: John Danaher on belt promotion', url: 'https://grapplinginsider.com/john-danaher-gives-his-thoughts-on-belt-promotion/' },
    { label: 'Elite Sports: white to blue (live rolling expectations)', url: 'https://www.elitesports.com/blogs/news/the-ultimate-guide-to-rank-up-your-bjj-belt-white-to-blue' },
    { label: 'BJJ Fanatics: stripes', url: 'https://bjjfanatics.com/blogs/news/bjj-stripes' },
  ],
};

const MILESTONES = [
  { id: 'h25',  kind: 'hours',    n: 25,  label: '25 mat hours' },
  { id: 'h50',  kind: 'hours',    n: 50,  label: '50 mat hours' },
  { id: 'h100', kind: 'hours',    n: 100, label: '100 mat hours' },
  { id: 'h150', kind: 'hours',    n: 150, label: '150 mat hours' },
  { id: 'h225', kind: 'hours',    n: 225, label: '225 mat hours' },
  { id: 's25',  kind: 'sessions', n: 25,  label: '25 sessions' },
  { id: 's50',  kind: 'sessions', n: 50,  label: '50 sessions' },
  { id: 's100', kind: 'sessions', n: 100, label: '100 sessions' },
  { id: 's150', kind: 'sessions', n: 150, label: '150 sessions' },
  { id: 'r250', kind: 'rounds',   n: 250, label: '250 rounds' },
  { id: 'r500', kind: 'rounds',   n: 500, label: '500 rounds' },
  { id: 'w4',   kind: 'streak',   n: 4,   label: '4-week streak' },
  { id: 'w8',   kind: 'streak',   n: 8,   label: '8-week streak' },
  { id: 'w12',  kind: 'streak',   n: 12,  label: '12-week streak' },
];

/* =========================================================
   WHO YOU ROLLED WITH (optional)
   Instructors judge white belts on exactly this: survive higher belts,
   be competitive with peers, control newer people safely.
   ========================================================= */
const ROLL_LEVELS = [
  { id: 'higher', label: 'Higher / more experienced', short: 'Higher' },
  { id: 'peer',   label: 'Similar level',             short: 'Peer' },
  { id: 'newer',  label: 'Newer than me',             short: 'Newer' },
];
const ROLL_RESULTS = [
  { id: 'loss', label: 'They won' },
  { id: 'even', label: 'Even' },
  { id: 'win',  label: 'I won' },
];
// What a blue-belt-ready white belt typically looks like against each level:
// share of rounds won (even counts half; vs higher, surviving to even counts fully).
const ROLL_BENCHMARKS = { higher: 0.35, peer: 0.5, newer: 0.75 };

/* =========================================================
   POSITIONAL ROUNDS
   Start a round in a set position and record how it ended.
   Gives real escape / retention / passing rates.
   ========================================================= */
const POSITIONAL = [
  { id: 'mount-bottom', label: 'Bottom mount',      win: 'Escaped',   domain: 'escapes', benchmark: 0.4 },
  { id: 'side-bottom',  label: 'Bottom side',       win: 'Escaped',   domain: 'escapes', benchmark: 0.4 },
  { id: 'back-bottom',  label: 'Back defence',      win: 'Escaped',   domain: 'escapes', benchmark: 0.35 },
  { id: 'guard-bottom', label: 'Guard (retaining)', win: 'Retained',  domain: 'guard',   benchmark: 0.5 },
  { id: 'half-bottom',  label: 'Bottom half guard', win: 'Swept/recovered', domain: 'guard', benchmark: 0.45 },
  { id: 'passing',      label: 'Passing',           win: 'Passed',    domain: 'passing', benchmark: 0.45 },
  { id: 'mount-top',    label: 'Top mount',         win: 'Held/finished', domain: 'top', benchmark: 0.55 },
  { id: 'side-top',     label: 'Top side',          win: 'Held/finished', domain: 'top', benchmark: 0.55 },
  { id: 'back-top',     label: 'Back (attacking)',  win: 'Finished/held', domain: 'top', benchmark: 0.5 },
  { id: 'standing',     label: 'Standing',          win: 'Took down',     domain: 'standup', benchmark: 0.45 },
];

/* =========================================================
   DRILL QUEUE
   Solo drills for rest days; partner drills come from your weak spots.
   ========================================================= */
const SOLO_DRILLS = [
  { id: 'sd-shrimp',   name: 'Shrimp lines',                      dose: '2 × 60s',             secs: 120, moves: ['f1'],        tags: ['side-bottom', 'guard-retention', 'mount-bottom'] },
  { id: 'sd-bridge',   name: 'Bridge & turn (upa)',               dose: '20 reps',             secs: 60,  moves: ['f2'],        tags: ['mount-bottom'] },
  { id: 'sd-techstand',name: 'Technical stand-up',                dose: '10 each side',        secs: 90,  moves: ['f3'],        tags: ['standup', 'guard-retention'] },
  { id: 'sd-granby',   name: 'Granby rolls',                      dose: '2 × 30s',             secs: 60,  moves: ['f5'],        tags: ['guard-retention', 'back-defence'] },
  { id: 'sd-sprawl',   name: 'Shot & sprawl',                     dose: '3 × 30s',             secs: 90,  moves: ['st1', 'st12'], tags: ['standup'] },
  { id: 'sd-level',    name: 'Level change & penetration step',   dose: '3 × 10',              secs: 90,  moves: ['st1', 'st7'], tags: ['standup'] },
  { id: 'sd-hipswitch',name: 'Sit-out & hip switch',              dose: '2 × 45s',             secs: 90,  moves: [],            tags: ['back-defence', 'standup'] },
  { id: 'sd-legpummel',name: 'Leg pummelling (on your back)',     dose: '2 × 45s',             secs: 90,  moves: ['g16', 'o9'], tags: ['guard-retention', 'open-guard'] },
  { id: 'sd-breakfall',name: 'Break-falls',                       dose: '10 each way',         secs: 60,  moves: ['f4'],        tags: ['standup'] },
  { id: 'sd-breath',   name: 'Box breathing (4-4-4-4)',           dose: '2 min',               secs: 120, moves: ['c14'],       tags: ['composure', 'cardio'] },
];

/* =========================================================
   COMPETITION MODE
   Prep phases by weeks out. Generic, widely used peaking structure.
   ========================================================= */
const COMP_PHASES = [
  { minDays: 42, label: 'Build the A-game', tasks: [
    'Pick one route from standing, guard and top. Write them in your game plan',
    'Positional rounds from your worst position twice a week',
    'Train 3× a week if you can recover from it',
  ] },
  { minDays: 21, label: 'Sharpen', tasks: [
    'Hard rounds starting from standing, 5-6 min like a match',
    'Drill your A-game chain until it is automatic',
    'Check your weight against the division limit',
  ] },
  { minDays: 8, label: 'Simulate', tasks: [
    'Match-pace rounds with a fresh partner each round',
    'Rehearse your first 30 seconds: grip, takedown or guard pull',
    'Learn the ruleset: points, banned leg locks, time',
  ] },
  { minDays: 2, label: 'Taper', tasks: [
    'Cut volume, keep intensity short and sharp',
    'Sleep 8h+, hydrate, no new techniques',
    'Pack: ID, mouthguard, rashguard, spats, snacks',
  ] },
  { minDays: 0, label: 'Comp day', tasks: [
    'Warm up properly 20 min before your division',
    'One plan per position. Breathe between matches',
    'Log every match straight after, win or lose',
  ] },
];
const MATCH_METHODS = [
  { id: 'sub',      label: 'Submission' },
  { id: 'points',   label: 'Points' },
  { id: 'decision', label: 'Decision' },
  { id: 'other',    label: 'Other' },
];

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

const RUBRIC = {
  version:'1.0', date:'2026-12-19',
  areas:[
    ['Escapes and survival','Escapes',18,[
      ['mount','Escape mount'],['side','Escape side control'],['back','Escape back control']]],
    ['Submission defence','Defence',12,[
      ['neck','Defend neck threats'],['arms','Recognise and defend arm attacks'],['legs','Recognise lower-body threats and respond safely']]],
    ['Standing and wrestling','Wrestling',15,[
      ['entry','Establish an entry'],['takedown','Complete a controlled takedown'],['shot','Defend a shot and recover position']]],
    ['Guard retention','Retention',10,[
      ['frames','Maintain frames and inside position'],['recover','Recover guard during a pass'],['inside','Regain usable guard from a compromised position']]],
    ['Sweeps and wrestle-ups','Sweeps',12,[
      ['balance','Off-balance from guard'],['sweep','Come on top from a preferred guard'],['wrestle','Show a second route including a wrestle-up']]],
    ['Passing','Passing',12,[
      ['engage','Open or engage guard safely'],['open','Pass open guard'],['half','Clear half guard']]],
    ['Control and transitions','Control',11,[
      ['pin','Stabilise a pin'],['advance','Advance between controls'],['backRide','Maintain back control']]],
    ['Submission offence','Attacks',10,[
      ['isolate','Create isolation from control'],['topFinish','Finish a controlled attack from top or back'],['alternative','Demonstrate another attack from a different position']]]
  ].map(([name,short,weight,checks],area)=>({name,short,weight,area,checks:checks.map(([key,label])=>({key,label,area,weight:weight/3}))}))
};
const CHECKS=RUBRIC.areas.flatMap(a=>a.checks);
const byCheck=key=>CHECKS.find(c=>c.key===key);


export {
  BELTS,
  CATEGORIES,
  CATEGORY_RENAMES,
  CATEGORY_SHORT,
  CHECKS,
  COMMON_SUBS,
  COMP_PHASES,
  CURRICULUM,
  FEEL,
  GAMEPLAN_POSITIONS,
  GROUPS,
  MATCH_METHODS,
  MILESTONES,
  POSITIONAL,
  POSITIONS,
  READINESS,
  ROLL_BENCHMARKS,
  ROLL_LEVELS,
  ROLL_RESULTS,
  RUBRIC,
  SESSION_TYPES,
  SOLO_DRILLS,
  STATE_HINTS,
  STATE_LABELS,
  TAG_MOVES,
  TECH,
  TECH_ROWS,
  WORK_TAGS,
  byCheck,
  positionGroup,
};
