/* =========================================================
   Voice / quick text → session fields.
   "75 minute class, 4 rounds of 5. Got caught in two ankle locks,
    hit a triangle. Guard retention was good, standup was poor.
    Lost to a purple belt, beat a newer guy. Knee's a bit sore."
   ========================================================= */
import { inferTags, TAG_RULES, bodyParts, bodySide } from './areas.js';
import { normalizeSub, subLabel } from './stats.js';
import { COMMON_SUBS } from './catalogue.js';

const SUB_ORDER = ['armtri', 'darce', 'rnc', 'heelhook', 'kneebar', 'ankle', 'armbar', 'triangle', 'guillotine', 'kimura', 'americana'];
/** Every submission named in a clause ("a triangle and a kimura"), longest names first. */
function subsIn(clause) {
  let rest = clause;
  const out = [];
  for (const id of SUB_ORDER) {
    const re = new RegExp(COMMON_SUBS.find(c => c.id === id).re.source, 'gi');
    const m = rest.match(re);
    if (m) { out.push(id); rest = rest.replace(re, ' '); }
  }
  return out;
}
import { CURRICULUM } from './catalogue.js';

const NUM = { one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, once: 1, twice: 2, thrice: 3, couple: 2 };
const numRe = '(\\d+|' + Object.keys(NUM).join('|') + ')';
const toN = v => Number(v) || NUM[v] || 0;

const MOVE_WORDS = [
  [/knee (cut|slice)/, 'p1'], [/toreando|bull ?fighter/, 'p2'], [/leg drag|long step/, 'p4'], [/body ?lock pass/, 'p8'], [/smash pass/, 'p7'],
  [/single leg x|\bslx\b/, 'o1'], [/x[- ]guard/, 'o3'], [/50[- /]?50/, 'o7'], [/de la riva|\bdlr\b/, 'o5'], [/z[- ]guard|quarter guard/, 'o8'],
  [/butterfly sweep|hook sweep/, 'g13'], [/hip bump/, 'g2'], [/scissor sweep/, 'g3'], [/pendulum|flower sweep/, 'g4'], [/knee shield/, 'g9'],
  [/heel ?hook/, 'l5'], [/straight ankle|ankle lock/, 'l1'], [/ashi/, 'l2'], [/toe ?hold/, 'l6'], [/knee ?bar/, 'l7'], [/411|honey ?hole|saddle|inside sankaku/, 'l4'],
  [/rear naked|\brnc\b/, 'b4'], [/body triangle/, 'b5'], [/back take|take the back/, 'b1'], [/seat ?belt/, 'b3'], [/truck/, 'b1'],
  [/arm ?drag/, 'st11'], [/single leg(?! x)/, 'st5'], [/double leg/, 'st7'], [/snap ?down|front headlock/, 'st3'], [/sprawl/, 'st12'],
  [/elbow[- ]knee/, 'e2'], [/\bupa\b|bridge and roll|trap and roll/, 'e1'], [/technical stand ?up/, 'f3'], [/granby/, 'f5'],
  [/guillotine/, 'g8'], [/triangle(?! def)/, 'g6'], [/americana/, 't4'], [/kimura/, 't5'], [/arm triangle/, 't6'], [/north[- ]south choke/, 't7'],
];
const knownMove = id => CURRICULUM.some(m => m.id === id);

const POSITIVE = /\b(good|great|solid|strong|went well|clicked|worked(?! on)|felt good|better|nailed|sharp|improved)\b/;
const NEGATIVE = /\b(struggl\w*|stuck|couldn'?t|could not|can'?t|kept getting|got passed|weak|poor|bad|need(s)? (to|work)|trouble|problem|sloppy|lost)\b/;

function splitClauses(text) {
  return text.toLowerCase().replace(/[’]/g, "'")
    .split(/[.;!?\n]|,(?!\d)|\bbut\b|\bthen\b|\band also\b|\balthough\b/)
    .map(c => c.trim()).filter(Boolean);
}

function countIn(c) {
  const m = c.match(/\b(\d+)\s*(x|times)\b|\b(twice|thrice|once)\b|\b(two|three|four|five)\s+(times|ankle|heel|arm|kneebars?|triangles?|armbars?|chokes?|rncs?|d'?arces?|guillotines?|kimuras?)/);
  if (!m) return 1;
  return Number(m[1]) || NUM[m[3]] || NUM[m[4]] || 1;
}

export function parseSessionText(text) {
  const raw = ' ' + (text || '').toLowerCase().replace(/[’]/g, "'") + ' ';
  const patch = {};
  const found = [];

  // "4 rounds of 5" and "5 minute rounds" first, so they aren't read as the class length
  let t = raw;
  const both = raw.match(new RegExp(`${numRe}\\s+(?:live )?(?:rounds|rolls) of ${numRe}(?:[- ]?min(?:ute)?s?)?`));
  const lenOnly = raw.match(new RegExp(`${numRe}[- ]?min(?:ute)?s?\\s+(?:rounds|rolls)`));
  if (both) {
    patch.spars = toN(both[1]);
    patch.roundMinutes = toN(both[2]);
    t = raw.replace(both[0], ' ');
  } else if (lenOnly) {
    patch.roundMinutes = toN(lenOnly[1]);
    t = raw.replace(lenOnly[0], ' rounds ');
  }
  if (patch.roundMinutes > 0 && patch.roundMinutes <= 15) found.push(`${patch.roundMinutes}-min rounds`); else delete patch.roundMinutes;

  if (/hour and a half|one and a half hours?|1\.5 ?h(ou)?rs?/.test(t)) patch.minutes = 90;
  else if (/\btwo hours?\b|\b2 ?h(ou)?rs?\b/.test(t)) patch.minutes = 120;
  else {
    const m = t.match(/(\d{2,3})[- ]?(?:min|mins|minute|minutes)\b/);
    if (m) patch.minutes = Number(m[1]);
    else if (/\b(an|one|1) ?hours?\b|\bhour[- ](long|class|session)\b|^\s*hour\b/.test(t)) patch.minutes = 60;
  }
  if (patch.minutes) found.push(`${patch.minutes} min`);

  const r = patch.spars != null ? null : t.match(new RegExp(`${numRe}\\s+(?:live )?(?:rounds|rolls|spars)`)) || t.match(/\brounds?:?\s*(\d+)/);
  if (r) patch.spars = toN(r[1]);
  else if (patch.spars == null && /\bno (rolls|rounds|sparring|rolling)\b|didn'?t roll/.test(t)) patch.spars = 0;
  if (patch.spars != null) found.push(patch.spars ? `${patch.spars} rounds` : 'no rolls');

  if (/open mat/.test(t)) patch.type = 'open';
  else if (/\bprivate\b/.test(t)) patch.type = 'private';
  else if (/\b(comp|competition|tournament)\b/.test(t)) patch.type = 'comp';
  else if (/\bwrestling\b.*\bclass\b|\bwrestling session\b/.test(t)) patch.type = 'wrestling';
  else if (/\bclass\b/.test(t)) patch.type = 'class';
  if (patch.type) found.push(patch.type === 'open' ? 'open mat' : patch.type);

  if (/smash|crushed|destroyed|cooked|bodied|rough|brutal|got wrecked|tough/.test(t)) patch.rollFeel = 'tough';
  else if (/dominat|ran (it|through)|controlled|great rolls|felt strong|smashed (people|everyone|them)|strong rolls/.test(t)) patch.rollFeel = 'strong';
  else if (/\beven\b|competitive|back and forth|traded|mixed|survived|held my own/.test(t)) patch.rollFeel = 'mixed';
  if (/smashed (people|everyone|them)/.test(t)) patch.rollFeel = 'strong';
  if (patch.rollFeel) found.push(`rolls felt ${patch.rollFeel}`);

  if (/exhausted|knackered|gassed|no energy|drained|tired|sluggish|out of breath/.test(t)) patch.mood = 2;
  else if (/lots of energy|energetic|felt fresh|full of energy|felt sharp/.test(t)) patch.mood = 4;

  const workOn = new Set(), worked = new Set(), moves = new Set();
  const tapsIn = {}, tapsOut = {}, rolls = {};
  let covered = '';
  for (const c of splitClauses(t)) {
    const tags = inferTags(c);
    const subs = subsIn(c);
    const subMention = subs.length > 0;
    const gotCaught = /got (caught|tapped|subbed|submitted|heel ?hooked|choked|armbarred)|caught (by|in|with)|caught me|tapped me|submitted me|tapped (to|from|out to)|got me|subbed me|tapped by/.test(c) && !/\bi (caught|tapped|got)\b/.test(c);
    const iCaught = /\bi (caught|tapped|hit|got|finished|submitted|landed|subbed)\b|\b(caught|tapped|finished|submitted|subbed) (him|her|them|someone|a guy|people|my partner|a few)|\blanded\b|\bhit (a|an|my|the|two|three)\b|\bfinished (a|an|with|two)\b/.test(c);
    if (subMention && (gotCaught || iCaught)) {
      const map = gotCaught ? tapsIn : tapsOut;
      for (const sub of subs) map[sub] = (map[sub] || 0) + (subs.length === 1 ? countIn(c) : 1);
    }
    // rounds by level
    const lvl = /\b(purple|brown|black|blue belt|higher belt|better|experienced|coach|instructor|bigger)\b/.test(c) ? 'higher'
      : /\b(newer|new guy|new person|beginner|newbie|first timer|first class)\b/.test(c) ? 'newer'
      : /\b(similar|same level|white belt|peer)\b/.test(c) ? 'peer' : null;
    if (lvl) {
      const res = /\b(beat|won|tapped|submitted|dominated|smashed|controlled|caught)\b/.test(c) && !gotCaught ? 'win'
        : /\b(lost|got (beat|smashed|tapped|caught|submitted)|tapped me|caught me|submitted me)\b/.test(c) || gotCaught ? 'loss'
        : /\b(even|held|survived|traded|drew)\b/.test(c) ? 'even' : null;
      if (res) {
        const n = (c.match(new RegExp(`${numRe}\\s+(rounds?|times|of them)`)) || [])[1];
        rolls[lvl] = rolls[lvl] || {};
        rolls[lvl][res] = (rolls[lvl][res] || 0) + (n ? toN(n) : 1);
      }
    }
    if (tags.length && !subMention) {
      if (POSITIVE.test(c) && !NEGATIVE.test(c)) tags.forEach(x => worked.add(x));
      else if (NEGATIVE.test(c)) tags.forEach(x => workOn.add(x));
    } else if (tags.length && NEGATIVE.test(c) && !gotCaught && !iCaught) tags.forEach(x => workOn.add(x));
    if (/\b(taught|covered|drilled|learned|learnt|worked on|class was|we did|focus was|technique was|went over)\b/.test(c)) {
      for (const [re, id] of MOVE_WORDS) if (re.test(c) && knownMove(id)) moves.add(id);
      if (!covered) covered = c.replace(/^.*?\b(taught|covered|drilled|learned|learnt|worked on|class was|we did|focus was|technique was|went over)\b\s*/, '').replace(/^(on|was|about|some)\s+/, '');
    }
  }
  if (workOn.size) { patch.workOn = [...workOn]; found.push(`struggled: ${patch.workOn.length}`); }
  if (worked.size) { patch.worked = [...worked]; found.push(`went well: ${patch.worked.length}`); }
  if (Object.keys(tapsIn).length) { patch.tapsIn = tapsIn; found.push(`caught by ${Object.entries(tapsIn).map(([k, n]) => subLabel(k) + (n > 1 ? ' ×' + n : '')).join(', ')}`); }
  if (Object.keys(tapsOut).length) { patch.tapsOut = tapsOut; found.push(`you landed ${Object.entries(tapsOut).map(([k, n]) => subLabel(k) + (n > 1 ? ' ×' + n : '')).join(', ')}`); }
  if (Object.keys(rolls).length) { patch.rolls = rolls; found.push('rounds by level'); }
  if (moves.size) { patch.moves = [...moves]; found.push(`${moves.size} move${moves.size > 1 ? 's' : ''}`); }
  if (covered) patch.covered = covered.charAt(0).toUpperCase() + covered.slice(1, 80);

  const injuryClause = splitClauses(t).find(c => bodyParts(c).length && /hurt|sore|tweak|pain|injur|niggle|popped|banged|aching|strain|twinge/.test(c));
  if (injuryClause) {
    const parts = bodyParts(injuryClause);
    const side = bodySide(injuryClause);
    patch.injury = `${side ? side[0].toUpperCase() + side.slice(1) + ' ' : ''}${parts[0].toLowerCase()}${/sore/.test(injuryClause) ? ' sore' : /tweak/.test(injuryClause) ? ' tweaked' : ''}`.replace(/^./, x => x.toUpperCase());
    found.push(`injury: ${patch.injury.toLowerCase()}`);
  }
  return { patch, found };
}

export const _rules = TAG_RULES;
