// Pond trust, old friends and trophies: what a catch means after the first one. Pure rules, no DOM.

const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
const rankOf = (r) => Math.max(0, RARITIES.indexOf(r));

/** Each level keeps the perks before it. `mods` multiply the usual cast modifiers. */
export const TRUST_LEVELS = [
  { at: 0, name: 'Stranger', perk: 'Let Goops go to earn the pond’s trust.', mods: {} },
  { at: 15, name: 'Visitor', perk: 'Goops you let go may come back to see you.', mods: {} },
  { at: 50, name: 'Neighbour', perk: 'Bites come 5% sooner.', mods: { bite: 0.95 } },
  { at: 120, name: 'Friend', perk: 'Goops pull 4% more gently.', mods: { force: 0.96 } },
  { at: 250, name: 'Keeper', perk: 'Old friends visit twice as often.', mods: { friends: 2 } },
  { at: 450, name: 'Guardian', perk: 'Shinies turn up 25% more often.', mods: { shiny: 1.25 } },
  { at: 800, name: 'Heart of the Pond', perk: 'Fireflies gather where you walk, and Legendaries are 15% bolder.', mods: { legend: 1.15 } },
];
export const FRIENDS_MAX = 12;
export const FRIEND_ODDS = 0.09;
export const PLAQUES = 3;
export const PLAQUE_BONUS = 0.02;

export function trustLevel(points = 0) {
  let lv = 0; while (lv + 1 < TRUST_LEVELS.length && points >= TRUST_LEVELS[lv + 1].at) lv += 1;
  const here = TRUST_LEVELS[lv], next = TRUST_LEVELS[lv + 1] || null;
  return { lv, ...here, next, progress: next ? (points - here.at) / (next.at - here.at) : 1 };
}

/** All perks up to a level, multiplied together. */
export function trustMods(points = 0) {
  const m = { bite: 1, force: 1, shiny: 1, legend: 1, friends: 1 };
  for (const l of TRUST_LEVELS.slice(0, trustLevel(points).lv + 1)) for (const [k, v] of Object.entries(l.mods)) m[k] *= v;
  return m;
}

/** Trust for letting a catch go: rarer, better-handled and shiny Goops mean more, and old friends most of all. */
export function trustFor({ rarity, grade, shiny, friend }) {
  const base = [1, 2, 4, 8, 15][rankOf(rarity)] * (grade === 'Flawless' ? 1.5 : grade === 'Prized' ? 1.25 : 1);
  return Math.max(1, Math.round(base * (shiny ? 2 : 1) * (friend ? 2 : 1)));
}

/** Keeping a catch for Old Wiggs' counter pays half again. */
export const keepBonus = (reward) => Math.max(2, Math.round(reward * 0.5));

/** Is this worth a plaque? Uncommon or better, and remarkable in some way. */
export const worthMounting = ({ rarity, grade, shiny, record }) => rankOf(rarity) >= 1 && !!(shiny || record || grade === 'Prized' || grade === 'Flawless');

/** How grand a trophy is, for deciding which plaque gives way. */
export const plaqueScore = (p) => rankOf(p.rarity) * 100 + (p.shiny ? 150 : 0) + ({ Flawless: 40, Prized: 20 }[p.grade] || 0) + Math.min(39, p.size / 4);

/** A friend grows while it is away: 6 to 12% each time, up to a fifth over its kind's usual best. */
export function grownSize(size, max, rng = Math.random) {
  return Math.max(size + 1, Math.min(Math.round(max * 1.2), Math.round(size * (1.06 + rng() * 0.06))));
}

/** Which friend, if any, answers this cast. `pool` is the ids that could bite here right now. */
export function friendFor(friends, pool, casts, mods, rng) {
  const near = friends.filter((f) => pool.has(f.goop) && casts - f.cast >= 3);
  if (!near.length || rng() >= FRIEND_ODDS * mods.friends) return null;
  return near[Math.floor(rng() * near.length) % near.length];
}
