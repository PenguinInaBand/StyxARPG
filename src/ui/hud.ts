import { RARITY, STATS, type Slot, type StatKey } from '../data/items';
import { BAR_SLOTS, SLOT_KEY, SKILLS, SKILL_BY_ID, type BarSlot, type BranchId, type SkillId } from '../data/skills';
import { BRANCHES, NODE_BY_ID, PASSIVES, PASSIVE_BY_ID, TIER_LEVELS, refundCost, resetCost, type NodeId, type PassiveId } from '../data/tree';
import type { GameScene } from '../game/GameScene';
import { ARCHETYPE_BY_ID, ASCEND_LEVEL, CAPSTONE_LEVEL, archetypesFor, switchCost, type ArchetypeDef } from '../data/ascensions';
import { bossHud } from '../game/boss';
import { buyPrice, canReroll, itemStats, rerollCost, salvageValue, statRange, type Item, type SortMode } from '../game/items';
import { MAX_LEVEL, TOLL_MAX, xpToNext } from '../game/player';

const ICONS: Record<SkillId, string> = {
  thrust: '<path d="M12 1.5 L15 8 L13 9 L13 22.5 L11 22.5 L11 9 L9 8Z" fill="#f0dcae"/>',
  sweep: '<path d="M3 16 Q12 2 21 16" fill="none" stroke="#f0dcae" stroke-width="2.2" stroke-linecap="round"/><path d="M19 11 L21.5 16.5 L16 15" fill="none" stroke="#f0dcae" stroke-width="2" stroke-linejoin="round"/>',
  bash: '<circle cx="12" cy="12" r="9.5" fill="none" stroke="#f0dcae" stroke-width="1.8"/><path d="M8.5 15.5 L12 6.5 L15.5 15.5" fill="none" stroke="#e07a55" stroke-width="2" stroke-linejoin="round"/>',
  charge: '<path d="M3 12 H17 M12 6 L18 12 L12 18" fill="none" stroke="#f0dcae" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 7 H8 M3 17 H8" stroke="#d6a24e" stroke-width="1.6" stroke-linecap="round"/>',
  javelin: '<path d="M4 20 L16 8 M8 20 L20 8 M4 16 L16 4" stroke="#f0dcae" stroke-width="1.8" stroke-linecap="round"/><path d="M16 4 L18 2 M16 8 L20 6 M20 8 L22 6" stroke="#d6a24e" stroke-width="2.4" stroke-linecap="round"/>',
  skewer: '<path d="M1.5 12 H18" stroke="#f0dcae" stroke-width="2" stroke-linecap="round"/><path d="M18 8.5 L23 12 L18 15.5Z" fill="#f0dcae"/><circle cx="7" cy="12" r="3.2" fill="none" stroke="#e07a55" stroke-width="1.6"/><circle cx="13" cy="12" r="3.2" fill="none" stroke="#e07a55" stroke-width="1.6"/>',
  aspis: '<circle cx="12" cy="13" r="8.5" fill="none" stroke="#f0dcae" stroke-width="1.8"/><circle cx="12" cy="13" r="3" fill="#d6a24e"/><path d="M6 4.5 Q12 0.5 18 4.5" fill="none" stroke="#f0d189" stroke-width="1.8" stroke-linecap="round"/>',
  wall: '<circle cx="5" cy="13" r="4" fill="none" stroke="#f0dcae" stroke-width="1.6"/><circle cx="12" cy="13" r="4" fill="none" stroke="#f0dcae" stroke-width="1.6"/><circle cx="19" cy="13" r="4" fill="none" stroke="#f0dcae" stroke-width="1.6"/><path d="M2 20.5 H22" stroke="#d6a24e" stroke-width="2" stroke-linecap="round"/>',
  warcry: '<path d="M4 9 L10 9 L16 4 L16 20 L10 15 L4 15Z" fill="#f0d189"/><path d="M19 8 Q22 12 19 16" fill="none" stroke="#f0d189" stroke-width="1.8" stroke-linecap="round"/>',
  whirl: '<path d="M12 12 m0 -3 a3 3 0 1 1 -3 3 a6 6 0 0 1 6 -6 a9 9 0 0 1 6 9 a9 9 0 0 1 -9 7.5" fill="none" stroke="#f0dcae" stroke-width="1.9" stroke-linecap="round"/><path d="M5 18 L12 19.5 L9 15" fill="none" stroke="#d6a24e" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>',
  leap: '<path d="M3 19 Q9 1 18 15" fill="none" stroke="#f0dcae" stroke-width="1.9" stroke-dasharray="3 2.2" stroke-linecap="round"/><path d="M13 20 L18 15 L23 20" fill="none" stroke="#e07a55" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 22 H24" stroke="#d6a24e" stroke-width="1.6"/>',
  sunbolt: '<circle cx="12" cy="12" r="5" fill="#ffd27a"/><g stroke="#ffd27a" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5 V5 M12 19 V21.5 M2.5 12 H5 M19 12 H21.5 M5.3 5.3 L7 7 M17 17 L18.7 18.7 M5.3 18.7 L7 17 M17 7 L18.7 5.3"/></g>',
  lance: '<path d="M2 21 L19 4" stroke="#fff1c2" stroke-width="3" stroke-linecap="round"/><path d="M2 21 L19 4" stroke="#ffb347" stroke-width="6" stroke-linecap="round" opacity=".35"/><circle cx="19.5" cy="4" r="2.6" fill="#fffbe8"/>',
  corona: '<circle cx="12" cy="12" r="4" fill="#fff1c2"/><circle cx="12" cy="12" r="8.5" fill="none" stroke="#ffb347" stroke-width="2.2" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="10.8" fill="none" stroke="#ffd27a" stroke-width="1" opacity=".6"/>',
  chariot: '<circle cx="8" cy="16" r="5" fill="none" stroke="#ffd27a" stroke-width="1.8"/><path d="M8 11 V21 M3 16 H13" stroke="#ffd27a" stroke-width="1.2"/><path d="M11 12 L16 6 Q20 4 22 7 L18 10 L15 13" fill="#ffb347"/><path d="M1 9 H6 M2 5 H7" stroke="#fff1c2" stroke-width="1.6" stroke-linecap="round"/>',
  spark: '<path d="M7 3 L5 10 L9 10 L6 17" fill="none" stroke="#bfe3ff" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 6 L14.5 11 L17.5 11 L15 16" fill="none" stroke="#e6f3ff" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="19" cy="19" r="2" fill="#bfe3ff"/>',
  chain: '<path d="M3 4 L8 10 L5 12 L11 19" fill="none" stroke="#e6f3ff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M11 19 L15 12 L13 11 L21 5" fill="none" stroke="#bfe3ff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="11" cy="19" r="2.2" fill="#bfe3ff"/><circle cx="21" cy="5" r="2.2" fill="#bfe3ff"/>',
  thunderhead: '<path d="M5 13 A4 4 0 0 1 7 5.5 A5 5 0 0 1 16.5 5 A4 4 0 0 1 19 13Z" fill="#7d8aa8"/><path d="M12 13 L9.5 18 L12.5 18 L10.5 22.5" fill="none" stroke="#e6f3ff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>',
  aegisStorm: '<path d="M12 2.5 L20 6 V12 C20 17 16.5 20 12 21.5 C7.5 20 4 17 4 12 V6Z" fill="none" stroke="#bfe3ff" stroke-width="1.8"/><path d="M13 7 L10 12.5 L13 12.5 L11 17" fill="none" stroke="#e6f3ff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>',
  foretell: '<path d="M2 12 Q12 3 22 12 Q12 21 2 12Z" fill="none" stroke="#d9d4ff" stroke-width="1.8"/><circle cx="12" cy="12" r="3.4" fill="#d9d4ff"/><circle cx="12" cy="12" r="1.3" fill="#1b1410"/>',
  thread: '<path d="M3 18 Q8 4 12 12 T21 6" fill="none" stroke="#d9d4ff" stroke-width="1.8" stroke-linecap="round"/><circle cx="3" cy="18" r="2.2" fill="#e07a55"/><circle cx="12" cy="12" r="2.2" fill="#e07a55"/><circle cx="21" cy="6" r="2.2" fill="#e07a55"/>',
  slowtime: '<circle cx="12" cy="12" r="9" fill="none" stroke="#d9d4ff" stroke-width="1.8"/><path d="M12 6.5 V12 L15.5 14" fill="none" stroke="#d9d4ff" stroke-width="1.8" stroke-linecap="round"/><path d="M12 1.5 V3.5" stroke="#d9d4ff" stroke-width="1.6"/>',
  moirai: '<path d="M5 3 L19 21 M19 3 L5 21" stroke="#e6e2ff" stroke-width="1.8" stroke-linecap="round"/><circle cx="6" cy="20" r="2.6" fill="none" stroke="#d9d4ff" stroke-width="1.5"/><circle cx="18" cy="20" r="2.6" fill="none" stroke="#d9d4ff" stroke-width="1.5"/><path d="M2 8 Q12 14 22 8" fill="none" stroke="#e07a55" stroke-width="1.2" stroke-dasharray="2 1.6"/>',
  raiseShade: '<path d="M7 21 V11 A5 5 0 0 1 17 11 V21 L14.5 19 L12 21 L9.5 19Z" fill="#e6efe9" opacity=".85"/><circle cx="10" cy="11" r="1.3" fill="#1b1410"/><circle cx="14" cy="11" r="1.3" fill="#1b1410"/><path d="M12 1.5 V5 M10 3 H14" stroke="#9fd9c6" stroke-width="1.6" stroke-linecap="round"/>',
  shadeHoplite: '<circle cx="12" cy="13" r="8" fill="none" stroke="#e6efe9" stroke-width="1.8"/><path d="M8 13 Q12 5 16 13 V18 H8Z" fill="#9fd9c6" opacity=".7"/><path d="M12 2 V6" stroke="#e6efe9" stroke-width="2" stroke-linecap="round"/>',
  boundFury: '<path d="M12 6 L4 3 L7 10 L2 12 L8 14 L6 20 L12 16 L18 20 L16 14 L22 12 L17 10 L20 3Z" fill="#c0392b" opacity=".85"/><circle cx="12" cy="11" r="2.4" fill="#e6efe9"/>',
  procession: '<g fill="#e6efe9" opacity=".85"><path d="M3 21 V15 A2.5 2.5 0 0 1 8 15 V21Z"/><path d="M9.5 18 V12 A2.5 2.5 0 0 1 14.5 12 V18Z"/><path d="M16 15 V9 A2.5 2.5 0 0 1 21 9 V15Z"/></g><path d="M3 6 H15 M12 3 L15 6 L12 9" fill="none" stroke="#9fd9c6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  styxTouch: '<path d="M12 2.5 C16 8.5 18.5 11.5 18.5 15 A6.5 6.5 0 0 1 5.5 15 C5.5 11.5 8 8.5 12 2.5Z" fill="#1d3d37" stroke="#9fd9c6" stroke-width="1.6"/><path d="M9 15.5 A3 3 0 0 0 12 18.5" fill="none" stroke="#e6efe9" stroke-width="1.4" stroke-linecap="round"/>',
  mire: '<ellipse cx="12" cy="15" rx="10" ry="5" fill="#1d3d37" stroke="#9fd9c6" stroke-width="1.6"/><path d="M7 14 Q9 12 11 14 T15 14" fill="none" stroke="#e6efe9" stroke-width="1.2"/><circle cx="16" cy="7" r="1.8" fill="#9fd9c6"/><circle cx="9" cy="5" r="1.2" fill="#9fd9c6"/>',
  blackCurrent: '<path d="M2 16 Q12 0 22 16 Q12 7 2 16Z" fill="#9fd9c6"/><path d="M4 21 Q12 12 20 21" fill="none" stroke="#e6efe9" stroke-width="1.6" stroke-linecap="round"/>',
  oath: '<circle cx="12" cy="12" r="9" fill="none" stroke="#9fd9c6" stroke-width="1.8"/><path d="M7 12 H17 M12 7 V17" stroke="#e6efe9" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="#e6efe9" stroke-width="1.4"/>',
  wither: '<path d="M12 21 V10" stroke="#a99282" stroke-width="1.8" stroke-linecap="round"/><path d="M12 12 Q6 10 5 4 Q11 5 12 12Z M12 14 Q18 12 19 6 Q13 7 12 14Z" fill="#8a7d6a"/><path d="M4 21 H20" stroke="#b2442a" stroke-width="1.6" stroke-linecap="round"/>',
  greyBloom: '<g fill="#f4efe2" stroke="#8a8070" stroke-width=".6"><circle cx="12" cy="6" r="3"/><circle cx="7" cy="10" r="3"/><circle cx="17" cy="10" r="3"/><circle cx="9" cy="15" r="3"/><circle cx="15" cy="15" r="3"/></g><circle cx="12" cy="11" r="2.2" fill="#9fd9c6"/>',
  harvest: '<path d="M5 21 L14 4" stroke="#a99282" stroke-width="2" stroke-linecap="round"/><path d="M14 4 Q22 6 21 14 Q18 8 12 8Z" fill="#e6efe9"/><circle cx="6" cy="9" r="1.6" fill="#9fd9c6"/><circle cx="18" cy="19" r="1.6" fill="#9fd9c6"/>',
  fieldAsphodel: '<path d="M2 20 H22" stroke="#8a8070" stroke-width="1.6"/><g fill="#f4efe2"><circle cx="5" cy="15" r="2.2"/><circle cx="12" cy="11" r="2.6"/><circle cx="19" cy="15" r="2.2"/><circle cx="8.5" cy="7" r="1.8"/><circle cx="16" cy="6" r="1.8"/></g><path d="M5 20 V16 M12 20 V12 M19 20 V16" stroke="#9fd9c6" stroke-width="1.2"/>',
  looseArrow: '<path d="M4 20 L19 5" stroke="#d8e2ec" stroke-width="1.8" stroke-linecap="round"/><path d="M19 5 L14.5 6 L18 9.5Z" fill="#d8e2ec"/><path d="M4 20 L3 16 M4 20 L8 21 M6 18 L5 14.5 M6 18 L9.5 19" stroke="#8b9bc2" stroke-width="1.5" stroke-linecap="round"/>',
  volley: '<g stroke="#d8e2ec" stroke-width="1.6" stroke-linecap="round"><path d="M6 2 V13"/><path d="M12 4 V15"/><path d="M18 2 V13"/></g><g fill="#d8e2ec"><path d="M4 12 H8 L6 15.5Z"/><path d="M10 14 H14 L12 17.5Z"/><path d="M16 12 H20 L18 15.5Z"/></g><ellipse cx="12" cy="20" rx="9" ry="2.4" fill="none" stroke="#8b9bc2" stroke-width="1.4"/>',
  heartseeker: '<path d="M2 12 H19" stroke="#f4e3c0" stroke-width="2.4" stroke-linecap="round"/><path d="M19 8 L23.5 12 L19 16Z" fill="#f4e3c0"/><path d="M11 9 C9 6 5.5 7.5 6.5 10.5 C7.5 13 11 15 11 15 C11 15 14.5 13 15.5 10.5 C16.5 7.5 13 6 11 9Z" fill="#b2442a" opacity=".9"/>',
  silverMoon: '<path d="M15 3 A9 9 0 1 0 21 17 A7 7 0 1 1 15 3Z" fill="#d8e2ec"/><circle cx="18" cy="6" r="1.2" fill="#d8e2ec"/><circle cx="21" cy="10" r=".9" fill="#d8e2ec"/>',
  markQuarry: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="#d8e2ec" stroke-width="1.6"/><path d="M12 1.5 V6 M12 18 V22.5 M1.5 12 H6 M18 12 H22.5" stroke="#d8e2ec" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="12" r="2.4" fill="#b2442a"/>',
  snare: '<circle cx="12" cy="13" r="8" fill="none" stroke="#c89344" stroke-width="2"/><g stroke="#f0d189" stroke-width="1.5" stroke-linecap="round"><path d="M12 5 V9 M12 17 V21 M4 13 H8 M16 13 H20 M6.3 7.3 L9 10 M17.7 7.3 L15 10 M6.3 18.7 L9 16 M17.7 18.7 L15 16"/></g>',
  thornbriar: '<path d="M3 20 Q8 12 12 14 T21 6" fill="none" stroke="#8a7d6a" stroke-width="1.8" stroke-linecap="round"/><g fill="#d8e2ec"><path d="M6.5 15.5 L4 13 L7.8 14Z"/><path d="M10 13.5 L9.5 10 L11.8 13Z"/><path d="M14.5 12.5 L17 13.5 L14.8 10.8Z"/><path d="M18 8.5 L17.5 5 L19.6 8Z"/></g>',
  hounds: '<path d="M3 15 Q4 9 10 9 L13 6 L14 9 L17 8 L21 11 L18 13 Q16 18 10 18 Q6 18 3 15Z" fill="#2a2438" stroke="#9fd9c6" stroke-width="1.3"/><circle cx="17" cy="10.5" r="1" fill="#9fd9c6"/>',
  vault: '<path d="M18 20 Q14 2 5 9" fill="none" stroke="#d8e2ec" stroke-width="1.8" stroke-dasharray="3 2" stroke-linecap="round"/><path d="M8 5 L4.5 9.5 L10 10.5" fill="none" stroke="#d8e2ec" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 22 H22" stroke="#8b9bc2" stroke-width="1.6"/>',
  shadowCloak: '<path d="M12 2.5 C7 6 5 11 6 21 L12 18 L18 21 C19 11 17 6 12 2.5Z" fill="#2a2438" stroke="#8b9bc2" stroke-width="1.5"/><circle cx="10" cy="10" r="1.1" fill="#d8e2ec"/><circle cx="14" cy="10" r="1.1" fill="#d8e2ec"/>',
  arrowWheel: '<g stroke="#d8e2ec" stroke-width="1.6" stroke-linecap="round"><path d="M12 12 L12 2.5 M12 12 L21.5 12 M12 12 L12 21.5 M12 12 L2.5 12 M12 12 L18.7 5.3 M12 12 L18.7 18.7 M12 12 L5.3 18.7 M12 12 L5.3 5.3"/></g><circle cx="12" cy="12" r="3" fill="#8b9bc2"/>',
  nightHunt: '<path d="M14 2.5 A9.5 9.5 0 1 0 21.5 15 A7.5 7.5 0 1 1 14 2.5Z" fill="#2a2438" stroke="#8b9bc2" stroke-width="1.3"/><path d="M5 19 L19 5" stroke="#d8e2ec" stroke-width="2" stroke-linecap="round"/><path d="M8 20 L20 8" stroke="#d8e2ec" stroke-width="1.1" stroke-linecap="round" opacity=".6"/>',
  shieldRim: '<path d="M4 15 A9 9 0 0 1 20 15" fill="none" stroke="#f0dcae" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17" r="3" fill="#d6a24e"/><path d="M3 9 L6 11 M21 9 L18 11 M12 4 V7" stroke="#f0d189" stroke-width="1.6" stroke-linecap="round"/>',
  cleave: '<path d="M4 20 L14 10" stroke="#a99282" stroke-width="2" stroke-linecap="round"/><path d="M12 4 Q21 3 21 12 Q17 9 12 11Z" fill="#f0dcae"/><path d="M3 9 Q7 4 12 3" fill="none" stroke="#e07a55" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2 2"/>',
  poleVault: '<path d="M4 21 L13 6" stroke="#f0dcae" stroke-width="1.8" stroke-linecap="round"/><path d="M13 6 Q17 1 21 9" fill="none" stroke="#d6a24e" stroke-width="1.8" stroke-dasharray="2.5 2" stroke-linecap="round"/><path d="M18 9 L21 9 L21 6" fill="none" stroke="#d6a24e" stroke-width="1.6"/><path d="M2 21 H8" stroke="#a99282" stroke-width="1.6"/>',
  staticArc: '<path d="M3 18 L8 12 L6 10 L12 5" fill="none" stroke="#e6f3ff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 5 L15 11 L13 12 L20 17" fill="none" stroke="#bfe3ff" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="12" cy="5" r="1.8" fill="#bfe3ff"/><circle cx="20" cy="17" r="1.6" fill="#bfe3ff"/>',
  fateNeedle: '<path d="M4 20 L19 5" stroke="#e6e2ff" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="6.5" cy="17.5" rx="1.2" ry="2.4" transform="rotate(45 6.5 17.5)" fill="none" stroke="#d9d4ff" stroke-width="1.2"/><path d="M6 18 Q12 22 20 16" fill="none" stroke="#e07a55" stroke-width="1.2"/><circle cx="19" cy="5" r="2.6" fill="none" stroke="#d9d4ff" stroke-width="1.2"/>',
  sunstep: '<circle cx="17" cy="8" r="4" fill="#ffd27a"/><circle cx="6" cy="17" r="2.5" fill="none" stroke="#ffd27a" stroke-width="1.4" stroke-dasharray="2 1.5"/><path d="M8 15 L13.5 10.5" stroke="#fff1c2" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="2.5 2"/><path d="M17 1.5 V3 M23 8 H21.5 M21.5 3.5 L20.3 4.7" stroke="#ffd27a" stroke-width="1.5" stroke-linecap="round"/>',
  soulLash: '<path d="M4 20 L10 10" stroke="#a99282" stroke-width="2" stroke-linecap="round"/><path d="M10 10 Q14 2 20 6 Q16 7 15 11 Q19 12 21 17" fill="none" stroke="#9fd9c6" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="10" r="1.8" fill="#e6efe9"/>',
  siphon: '<circle cx="16" cy="8" r="4" fill="#e6efe9" opacity=".85"/><path d="M13 11 Q8 13 6 19" fill="none" stroke="#e07a55" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="2.5 2"/><path d="M3.5 17 L6 20 L8.5 17" fill="none" stroke="#e07a55" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  riverGlide: '<path d="M2 15 Q6 11 10 15 T18 15 T23 13" fill="none" stroke="#9fd9c6" stroke-width="2" stroke-linecap="round"/><path d="M2 20 Q6 16 10 20 T18 20" fill="none" stroke="#1d3d37" stroke-width="2" stroke-linecap="round"/><path d="M14 5 L20 9 L14 12" fill="none" stroke="#e6efe9" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 9 H18" stroke="#e6efe9" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2.5 2"/>',
  barbedShot: '<path d="M4 20 L19 5" stroke="#c89344" stroke-width="1.8" stroke-linecap="round"/><path d="M19 5 L14.5 6 L18 9.5Z" fill="#f0d189"/><path d="M12 12 L10 9 M14 10 L12 7 M10 14 L8 11" stroke="#f0d189" stroke-width="1.3" stroke-linecap="round"/><circle cx="17" cy="17" r="1.4" fill="#b2442a"/><circle cx="20" cy="20" r="1" fill="#b2442a"/>',
  moonKnives: '<g fill="#d8e2ec"><path d="M12 2 L13.5 11 L12 13 L10.5 11Z"/><path d="M4 5 L8.5 12.5 L8 15 L6.5 12.5Z"/><path d="M20 5 L17.5 12.5 L16 15 L15.5 12.5Z"/></g><path d="M12 13 V19 M8 15 L6 20 M16 15 L18 20" stroke="#8b9bc2" stroke-width="1.6" stroke-linecap="round"/>',
  aimedShot: '<circle cx="12" cy="12" r="8" fill="none" stroke="#f4e3c0" stroke-width="1.4"/><circle cx="12" cy="12" r="1.6" fill="#e07a55"/><path d="M2 12 H7 M17 12 H22 M12 2 V7 M12 17 V22" stroke="#f4e3c0" stroke-width="1.6" stroke-linecap="round"/>',
  achillesCharge: '<path d="M3 21 L17 7" stroke="#d6a24e" stroke-width="2" stroke-linecap="round"/><path d="M17 7 L21 3 L19.5 9Z" fill="#f4e3c0"/><path d="M4 12 H10 M6 16 H11 M3 8 H8" stroke="#ff8a6a" stroke-width="1.5" stroke-linecap="round"/>',
  formPhalanx: '<g fill="#2b3a5a" stroke="#bfd4ff" stroke-width="1.3"><circle cx="5.5" cy="14" r="4"/><circle cx="12" cy="14" r="4"/><circle cx="18.5" cy="14" r="4"/></g><path d="M5.5 2 V9 M12 2 V9 M18.5 2 V9" stroke="#e6eeff" stroke-width="1.4" stroke-linecap="round"/>',
  pythonCoil: '<path d="M12 12 m0 0 a2 2 0 1 1 2 2 a4 4 0 1 1 -4 -4 a6 6 0 1 1 6 6 a8 8 0 0 1 -8 -8" fill="none" stroke="#9fd36a" stroke-width="2" stroke-linecap="round"/><circle cx="4" cy="12" r="1.8" fill="#ff9a4a"/>',
  oakDodona: '<path d="M11 22 V14 M13 22 V14" stroke="#7a5230" stroke-width="2"/><g fill="#6d8a4a"><circle cx="12" cy="9" r="5"/><circle cx="7" cy="11" r="3.5"/><circle cx="17" cy="11" r="3.5"/></g><path d="M14 1 L10.5 7 H13 L11 12" fill="none" stroke="#e6f3ff" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>',
  gentleDeath: '<path d="M6 22 L15 4" stroke="#a99282" stroke-width="2" stroke-linecap="round"/><path d="M15 4 Q22 4 22 11 Q19 7 13 8" fill="#d8d2c4" stroke="#f4efe2" stroke-width="1"/>',
  crossroads: '<path d="M12 22 V12 M12 12 L5 5 M12 12 L19 5" stroke="#7a5230" stroke-width="2" stroke-linecap="round"/><g fill="#ff9a4a"><circle cx="5" cy="4.5" r="2.2"/><circle cx="19" cy="4.5" r="2.2"/><circle cx="12" cy="11" r="2.2"/></g><g fill="#fff0b0"><circle cx="5" cy="4.5" r=".9"/><circle cx="19" cy="4.5" r=".9"/><circle cx="12" cy="11" r=".9"/></g>',
  penthesileaCharge: '<path d="M3 21 L20 4" stroke="#c89344" stroke-width="1.8" stroke-linecap="round"/><path d="M20 4 L15.5 5 L19 8.5Z" fill="#f0d189"/><path d="M5 4 Q14 8 18 19" fill="none" stroke="#8b9bc2" stroke-width="1.8" stroke-linecap="round"/><path d="M5 4 L18 19" stroke="#d8e2ec" stroke-width=".8"/>',
  moonfall: '<path d="M15 2 A7 7 0 1 0 21 11 A5.5 5.5 0 1 1 15 2Z" fill="#e6eeff"/><path d="M8 13 V21" stroke="#e6eeff" stroke-width="3" stroke-linecap="round" opacity=".6"/><ellipse cx="8" cy="21" rx="5" ry="1.6" fill="none" stroke="#e6eeff" stroke-width="1.2"/>',
  bloodlust: '<path d="M12 2.5 C16 8.5 18.5 11.5 18.5 15 A6.5 6.5 0 0 1 5.5 15 C5.5 11.5 8 8.5 12 2.5Z" fill="#b2442a" stroke="#f0a58c" stroke-width="1.4"/><path d="M9 15.5 A3 3 0 0 0 12 18.5" fill="none" stroke="#ffd9cc" stroke-width="1.4" stroke-linecap="round"/>',
};

/** Small glyphs for passives, one per branch, plus the keystone star. Swap these for drawn art later. */
const BRANCH_GLYPH: Record<BranchId, string> = {
  Phalanx: '<path d="M12 3 L19 6 V12 C19 16.5 15.5 19.5 12 21 C8.5 19.5 5 16.5 5 12 V6Z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  Dory: '<path d="M12 2 L15.5 9 L13 10 V22 H11 V10 L8.5 9Z" fill="currentColor"/>',
  'Fury of Ares': '<path d="M12 2.5 C13 7 18 9 18 14.5 A6 6 0 0 1 6 14.5 C6 11.5 8 10 9 8 C9.5 10 10.5 11 11.5 11 C11 8 11.5 5 12 2.5Z" fill="currentColor"/>',
  Sunfire: '<circle cx="12" cy="12" r="5" fill="currentColor"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5 V5 M12 19 V21.5 M2.5 12 H5 M19 12 H21.5 M5.3 5.3 L7 7 M17 17 L18.7 18.7 M5.3 18.7 L7 17 M17 7 L18.7 5.3"/></g>',
  Storm: '<path d="M14 2 L6 13 L11 13 L9 22 L18 10 L13 10Z" fill="currentColor"/>',
  Fate: '<path d="M2 12 Q12 3 22 12 Q12 21 2 12Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.4" fill="currentColor"/>',
  Shades: '<path d="M6 22 V11 A6 6 0 0 1 18 11 V22 L15 19.5 L12 22 L9 19.5Z" fill="currentColor"/>',
  Styx: '<path d="M2 9 Q7 5 12 9 T22 9 M2 15 Q7 11 12 15 T22 15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  Asphodel: '<g fill="currentColor"><circle cx="12" cy="6" r="3"/><circle cx="7" cy="10" r="3"/><circle cx="17" cy="10" r="3"/><circle cx="9" cy="15" r="3"/><circle cx="15" cy="15" r="3"/></g>',
  Bow: '<path d="M7 2.5 Q19 12 7 21.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7 2.5 V21.5" stroke="currentColor" stroke-width="1"/><path d="M4 12 H21 M18 9.5 L21 12 L18 14.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  Snares: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 4 V8.5 M12 15.5 V20 M4 12 H8.5 M15.5 12 H20"/></g>',
  Night: '<path d="M15 2.5 A9.5 9.5 0 1 0 21.5 16 A7.5 7.5 0 1 1 15 2.5Z" fill="currentColor"/>',
  Myrmidon: '<path d="M4 20 L18 6 M18 6 L21 3 L20 8Z M14 4 L20 10" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 9 H9 M5 13 H10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  Strategos: '<path d="M4 4 C8 2 16 2 20 4 V9 H4Z" fill="currentColor"/><path d="M12 2 V0.5 M7 9 V17 Q12 21 17 17 V9" fill="none" stroke="currentColor" stroke-width="2"/>',
  'Pythia of Delphi': '<path d="M6 20 Q4 14 10 13 Q16 12 14 7 Q12 3 7 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="7" cy="5" r="2.2" fill="currentColor"/><path d="M3 21 H21" stroke="currentColor" stroke-width="1.8"/>',
  'Voice of Dodona': '<path d="M11 22 V14 M13 22 V14" stroke="currentColor" stroke-width="2"/><g fill="currentColor"><circle cx="12" cy="9" r="5.5"/><circle cx="6.5" cy="11.5" r="3.8"/><circle cx="17.5" cy="11.5" r="3.8"/></g>',
  'Reaper of Thanatos': '<path d="M6 22 L15 4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M15 4 Q22 4 22 12 Q19 7 12 8Z" fill="currentColor"/>',
  'Torchbearer of Hecate': '<path d="M12 22 V12 M12 12 L5 5 M12 12 L19 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><g fill="currentColor"><circle cx="5" cy="4" r="2.6"/><circle cx="19" cy="4" r="2.6"/><circle cx="12" cy="10" r="2.6"/></g>',
  Amazon: '<path d="M12 3 V21 M12 3 L8 8 Q4 6 4 3 Q8 2 12 3 Q16 2 20 3 Q20 6 16 8Z" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  'Moon-Sworn of Selene': '<path d="M14 2.5 A8.5 8.5 0 1 0 21.5 13 A6.5 6.5 0 1 1 14 2.5Z" fill="currentColor"/><circle cx="18" cy="5" r="1.3" fill="currentColor"/><circle cx="21" cy="9" r=".9" fill="currentColor"/>',
};
const KEYSTONE_GLYPH = '<path d="M12 2.5 L14.6 9 L21.5 9.3 L16.1 13.6 L18 20.5 L12 16.6 L6 20.5 L7.9 13.6 L2.5 9.3 L9.4 9Z" fill="currentColor"/>';
const ROMAN = ['I', 'II', 'III', 'IV'];

const SLOT_LABELS: [Slot, string][] = [
  ['helmet', 'Helmet'], ['amulet', 'Amulet'],
  ['breastplate', 'Breastplate'], ['bracers', 'Bracers'],
  ['mainHand', 'Main hand'], ['offHand', 'Off hand'],
  ['greaves', 'Greaves'], ['sandals', 'Sandals'],
  ['ring1', 'Ring'], ['ring2', 'Ring'],
];

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export class Hud {
  private scene!: GameScene;
  /** The item picked in the merchant's reroll box, by uid, and the stat row just rerolled. */
  private rerollPick: number | null = null;
  private rerollFresh = -1;
  private slots: { key: 'LMB' | BarSlot; el: HTMLElement; cd: HTMLElement; num: HTMLElement; wasCooling: boolean }[] = [];
  private treeWasPaused = false;
  private invWasPaused = false;
  private pointsHinted = false;
  private resourceSet = false;
  private fadeTargets: HTMLElement[] = [];
  private toastTimer = 0;
  private lastBuffs = '';
  /** The last mouse position a tooltip was placed at, to place it again when Shift changes its size. */
  private lastMouse: MouseEvent | null = null;

  bind(scene: GameScene) {
    this.scene = scene;
    this.buildSkillBar();
    this.fadeTargets = ['.stat.hp', '#skills', '.stat.res', '.topleft', '.topright', '#bossbar'].map((q) => document.querySelector(q) as HTMLElement);
    $('treeBtn').addEventListener('click', () => this.toggleTree());
    $('treeClose').addEventListener('click', () => this.toggleTree(false));
    $('treeReset').addEventListener('click', () => this.scene.resetTree());
    $('invBtn').addEventListener('click', () => this.toggleInventory());
    $('invClose').addEventListener('click', () => this.closePanels());
    $('respawn').addEventListener('click', () => { $('death').hidden = true; this.scene.respawn(); });
    $('helpBtn').addEventListener('click', () => { this.scene.started = false; $('intro').hidden = false; });
    $('pauseBtn').addEventListener('click', () => this.togglePause());
    $('resume').addEventListener('click', () => this.togglePause(false));
    for (const [id, rarity] of [['autoCommon', 'common'], ['autoBlessed', 'blessed'], ['autoHeroic', 'heroic']] as const) {
      const box = $(id) as HTMLInputElement;
      box.checked = this.scene.autoSalvage[rarity];
      box.addEventListener('change', () => this.scene.setAutoSalvage(rarity, box.checked));
    }
    $('tabBag').addEventListener('click', () => this.showTab('bag'));
    $('tabShop').addEventListener('click', () => this.showTab('shop'));
    $('restock').addEventListener('click', () => this.scene.paidRestock());
    document.querySelectorAll<HTMLButtonElement>('[data-sort]').forEach((b) =>
      b.addEventListener('click', () => this.scene.sortBag(b.dataset.sort as SortMode)));
    // Pause and Escape are handled here rather than in the game, so they still work while the game is paused.
    window.addEventListener('keydown', (ev) => {
      if (!this.scene.started || !$('death').hidden) return;
      if (ev.key === 'p' || ev.key === 'P') { if ($('tree').hidden && $('inventory').hidden) this.togglePause(); }
      else if (ev.key === 'k' || ev.key === 'K') { if ($('paused').hidden) this.toggleTree(); }
      else if (ev.key === 'Escape') {
        if (!$('tree').hidden) this.toggleTree(false);
        else if (!$('inventory').hidden) this.closePanels();
        else this.togglePause();
      }
    });
    // Holding Shift shows each item stat's roll range in the tooltips and the reroll box.
    const showRanges = (on: boolean) => {
      if (document.body.classList.contains('show-ranges') === on) return;
      document.body.classList.toggle('show-ranges', on);
      if (this.lastMouse && !$('tooltip').hidden) this.moveTooltip(this.lastMouse);
    };
    window.addEventListener('keydown', (ev) => { if (ev.key === 'Shift') showRanges(true); });
    window.addEventListener('keyup', (ev) => { if (ev.key === 'Shift') showRanges(false); });
    window.addEventListener('blur', () => showRanges(false));
    window.addEventListener('blur', () => { if (this.scene.started) this.togglePause(true); });
    this.refreshInventory();
    this.refreshTree();
  }

  /** The skill bar: the basic attack on left click, then whatever the player placed on right click and Q, E, R, F. */
  private buildSkillBar() {
    const bar = $('skills');
    bar.innerHTML = '';
    this.slots = [];
    const p = this.scene.player;
    for (const key of ['LMB', ...BAR_SLOTS] as const) {
      const id = key === 'LMB' ? p.basic : p.loadout[key];
      const s = id ? SKILL_BY_ID[id] : null;
      const el = document.createElement('div');
      el.className = `slot${s ? '' : ' empty'}`;
      el.innerHTML = (s ? `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[s.id]}</svg>` : '')
        + '<span class="cd"></span><span class="num"></span>'
        + (s?.cost ? `<span class="cost">${this.scene.skillCost(s.id)}</span>` : '') + `<span class="key">${SLOT_KEY[key]}</span>`;
      el.addEventListener('mouseenter', (ev) => this.showTooltip(id ? this.skillTooltip(id, SLOT_KEY[key]) : this.emptySlotTooltip(SLOT_KEY[key]), ev as MouseEvent));
      el.addEventListener('mousemove', (ev) => this.moveTooltip(ev as MouseEvent));
      el.addEventListener('mouseleave', () => this.hideTooltip());
      bar.appendChild(el);
      this.slots.push({ key, el, cd: el.querySelector('.cd') as HTMLElement, num: el.querySelector('.num') as HTMLElement, wasCooling: false });
    }
  }

  update() {
    const p = this.scene.player;
    const st = p.stats;
    $('hpText').textContent = `${Math.ceil(Math.max(0, p.health))} / ${st.maxHealth}`;
    $('hpFill').style.width = `${(Math.max(0, p.health) / st.maxHealth) * 100}%`;
    $('valorText').textContent = `${Math.floor(p.valor)} / 100`;
    if (!this.resourceSet) {
      this.resourceSet = true;
      $('valorLabel').textContent = p.info.resource;
      $('valorFill').style.background = p.info.resourceColor;
    }
    $('valorFill').style.width = `${p.valor}%`;
    $('lvl').textContent = `${p.level}`;
    $('xpFill').style.width = p.level >= MAX_LEVEL ? '100%' : `${(p.xp / xpToNext(p.level)) * 100}%`;
    this.syncObols();
    $('draughts').textContent = `${p.draughts}`;
    const toll = $('toll');
    toll.hidden = !p.hasUnique('ferrymanObol');
    toll.textContent = p.empoweredThrust ? `Toll paid: your next ${SKILL_BY_ID[p.basic].name} parts the Styx` : `Toll coins ${p.tollCoins} / ${TOLL_MAX} · +${p.tollCoins * 6}% damage`;
    const buffs = [
      p.warcry > 0 ? `<span class="buff">War Cry · ${p.warcry.toFixed(1)}s</span>` : '',
      p.aspis > 0 ? `<span class="buff">Aspis raised · ${p.aspis.toFixed(1)}s</span>` : '',
      p.bloodlust > 0 ? `<span class="buff red">Bloodlust · ${p.bloodlust.toFixed(1)}s</span>` : '',
      p.corona > 0 ? `<span class="buff">Corona · ${p.corona.toFixed(1)}s</span>` : '',
      p.aegisHp > 0 ? `<span class="buff blue">Aegis · ${Math.ceil(p.aegisHp)}</span>` : '',
      this.scene.allies.length ? `<span class="buff teal">Summons · ${this.scene.allies.length}</span>` : '',
      p.drainWard > 0 ? `<span class="buff">Asphodel ward · ${Math.ceil(p.drainWard)}</span>` : '',
      p.veil > 0 ? `<span class="buff night">Cloak of Night · ${p.veil.toFixed(1)}s</span>` : '',
      p.moon > 0 ? `<span class="buff night">Silver Moon · ${p.moon.toFixed(1)}s</span>` : '',
      p.lightFeet > 0 ? `<span class="buff">Light Feet · ${p.lightFeet.toFixed(1)}s</span>` : '',
      this.scene.hounds.length ? `<span class="buff teal">Hounds · ${this.scene.hounds.length}</span>` : '',
      this.scene.traps.length ? `<span class="buff">Snares · ${this.scene.traps.length}</span>` : '',
    ].join('');
    if (buffs !== this.lastBuffs) { $('buffs').innerHTML = buffs; this.lastBuffs = buffs; }

    this.updateBossBar();
    this.fadeOverEnemies();
    const free = p.pointsFree;
    if (!this.pointsHinted && free > 0) {
      this.pointsHinted = true;
      this.toast(`You have ${free} skill point${free > 1 ? 's' : ''} to spend. Press K to open the skill tree.`);
    }
    const badge = $('treePoints');
    badge.hidden = free <= 0;
    badge.textContent = `${free}`;
    for (const ui of this.slots) {
      const id = ui.key === 'LMB' ? p.basic : p.loadout[ui.key];
      if (!id) continue;
      const s = SKILL_BY_ID[id];
      const cd = p.cooldowns[s.id];
      const total = this.scene.cooldownTotal(s.id);
      const frac = cd > 0 ? Math.min(1, cd / total) : 0;
      // Short attack timers only get the sweep; real cooldowns also grey out the icon and count down.
      const cooling = cd > 0 && total >= 1.5;
      ui.cd.style.background = frac > 0 ? `conic-gradient(rgba(8,5,3,.82) 0 ${frac * 100}%, transparent ${frac * 100}%)` : 'none';
      ui.num.textContent = cooling ? (cd < 3 ? cd.toFixed(1) : `${Math.ceil(cd)}`) : '';
      ui.el.classList.toggle('cooling', cooling);
      ui.el.classList.toggle('nocost', this.scene.skillCost(s.id) > p.valor);
      if (ui.wasCooling && !cooling) {
        ui.el.classList.remove('ready');
        void ui.el.offsetWidth;
        ui.el.classList.add('ready');
      }
      ui.wasCooling = cooling;
    }
  }

  private bossShown = false;

  /** Charon's bar at the top of the screen, while the fight is on. */
  private updateBossBar() {
    const b = bossHud(this.scene);
    const bar = $('bossbar');
    if (!b) { if (this.bossShown) { bar.hidden = true; this.bossShown = false; } return; }
    if (!this.bossShown) { bar.hidden = false; this.bossShown = true; $('bossName').textContent = b.name; }
    $('bossPhase').textContent = b.phase;
    $('bossFill').style.width = `${b.frac * 100}%`;
    $('bossLag').style.width = `${b.lag * 100}%`;
    bar.classList.toggle('immune', b.immune);
  }

  /** Fades a piece of the HUD while an enemy is behind it, so nothing can hide under the bars. */
  private fadeOverEnemies() {
    const pts = this.scene.enemyScreenPoints();
    for (const el of this.fadeTargets) {
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const pad = 6;
      const hit = pts.some((pt) => pt.x + pt.r > r.left - pad && pt.x - pt.r < r.right + pad && pt.y + pt.r > r.top - pad && pt.y - pt.r < r.bottom + pad);
      el.classList.toggle('faded', hit);
    }
  }

  flashSkill(id: SkillId) {
    const p = this.scene.player;
    const ui = this.slots.find((u) => (u.key === 'LMB' ? p.basic : p.loadout[u.key]) === id);
    if (!ui) return;
    ui.el.classList.remove('denied');
    void ui.el.offsetWidth;
    ui.el.classList.add('denied');
  }

  /**
   * Every obols counter on screen (the HUD purse and the merchant's) shows the player's purse through this one call.
   * The per-frame HUD update stops while the game is paused, and the inventory pauses it, so anything that spends or
   * earns obols with a panel open must refresh the panel, which calls this.
   */
  syncObols() {
    const v = `${this.scene.player.obols}`;
    document.querySelectorAll<HTMLElement>('[data-obols]').forEach((el) => { if (el.textContent !== v) el.textContent = v; });
  }

  toast(msg: string, color?: string) {
    const t = $('toast');
    t.textContent = msg;
    t.style.color = color ?? '';
    t.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => t.classList.remove('show'), 2200);
  }

  showDeath(lost: number) {
    $('deathText').textContent = lost > 0 ? `Charon took ${lost} obols as his fee.` : 'Even Charon found nothing to take.';
    $('death').hidden = false;
  }

  togglePause(force?: boolean) {
    const paused = force ?? $('paused').hidden;
    // Resuming from the pause menu leaves the game paused if the inventory or skill tree is still open.
    this.scene.setPaused(paused || !$('inventory').hidden || !$('tree').hidden);
    $('paused').hidden = !paused;
    this.hideTooltip();
  }

  private showTab(tab: 'bag' | 'shop') {
    $('bagView').hidden = tab !== 'bag';
    $('shopView').hidden = tab !== 'shop';
    $('tabBag').setAttribute('aria-selected', String(tab === 'bag'));
    $('tabShop').setAttribute('aria-selected', String(tab === 'shop'));
    this.hideTooltip();
  }

  /** The inventory pauses combat while it is open, like the skill tree. */
  toggleInventory() {
    if (!$('tree').hidden) this.toggleTree(false);
    const inv = $('inventory');
    if (inv.hidden) {
      inv.hidden = false;
      this.invWasPaused = this.scene.paused;
      this.scene.setPaused(true);
      this.refreshInventory();
      this.hideTooltip();
    } else this.closePanels();
  }

  closePanels() {
    const inv = $('inventory');
    if (!inv.hidden) {
      inv.hidden = true;
      if (!this.invWasPaused && $('paused').hidden) this.scene.setPaused(false);
    }
    this.hideTooltip();
  }

  refreshInventory() {
    if (!this.scene) return;
    const p = this.scene.player;
    const eq = $('equipped');
    eq.innerHTML = '';
    for (const [slot, label] of SLOT_LABELS) {
      const item = p.equipped[slot];
      const cell = this.cell(item, label, true);
      if (item) {
        cell.title = '';
        cell.addEventListener('dblclick', () => { this.scene.unequip(slot); this.hideTooltip(); });
      }
      eq.appendChild(cell);
    }
    const bag = $('bag');
    bag.innerHTML = '';
    p.bag.forEach((item, i) => {
      const cell = this.cell(item ?? undefined, '');
      if (item) {
        cell.addEventListener('dblclick', () => { this.scene.equipFromBag(i); this.hideTooltip(); });
        cell.addEventListener('contextmenu', (ev) => { ev.preventDefault(); this.scene.salvage(i); this.hideTooltip(); });
      }
      bag.appendChild(cell);
    });
    const shop = $('shop');
    shop.innerHTML = '';
    this.scene.shopStock.forEach((item, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'ware';
      const cell = this.cell(item ?? undefined, '', false, item ? buyPrice(item) : undefined);
      if (item) {
        const price = buyPrice(item);
        cell.addEventListener('dblclick', () => { this.scene.buy(i); this.hideTooltip(); });
        wrap.append(cell, Object.assign(document.createElement('span'), {
          className: `price${price > p.obols ? ' short' : ''}`, textContent: `${price}`,
        }));
      } else {
        cell.classList.add('sold');
        cell.textContent = 'Sold';
        wrap.append(cell);
      }
      shop.appendChild(wrap);
    });
    const back = $('buyback');
    back.innerHTML = '';
    this.scene.buyback.forEach((item, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'ware';
      const price = salvageValue(item);
      const cell = this.cell(item, '', false, price, 'buy back');
      cell.addEventListener('dblclick', () => { this.scene.buyBack(i); this.hideTooltip(); });
      wrap.append(cell, Object.assign(document.createElement('span'), {
        className: `price${price > p.obols ? ' short' : ''}`, textContent: `${price}`,
      }));
      back.appendChild(wrap);
    });
    this.refreshReroll();
    $('buybackEmpty').hidden = this.scene.buyback.length > 0;
    $('buybackCount').textContent = this.scene.buyback.length ? `(${this.scene.buyback.length})` : '';
    this.syncObols();
    const restock = $('restock') as HTMLButtonElement;
    const freeN = this.scene.freeRestocks;
    if (freeN > 0) {
      restock.textContent = `Restock · free${freeN > 1 ? ` (${freeN})` : ''}`;
      restock.disabled = false;
      restock.classList.add('free');
    } else {
      const cost = this.scene.restockCost();
      restock.textContent = `Restock now · ${cost} obols`;
      restock.disabled = p.obols < cost;
      restock.classList.remove('free');
    }
    const st = p.stats;
    const rows: [string, string][] = [
      ['Weapon damage', `${Math.round(st.weaponDamage)}`],
      ['Health', `${st.maxHealth}`],
      ['Armour', `${Math.round(st.armor)} (−${Math.round((1 - 100 / (100 + st.armor)) * 100)}% damage)`],
      ['Critical chance', `${Math.round(st.crit * 100)}%`],
      ['Critical damage', `+${Math.round(st.critDmg * 100)}%`],
      ['Attack speed', `+${Math.round(st.attackSpeed * 100)}%`],
      ['Block chance', `${Math.round(st.block * 100)}%`],
      ['Movement speed', `${Math.round(st.moveSpeed)}`],
      ['Valor per hit', `${Math.round(st.valorPerHit)}`],
      ['Cooldowns', `−${Math.round(st.cdr * 100)}%`],
    ];
    $('statList').innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  }

  /** The merchant's reroll box: every rerollable item worn or carried, and the stats of the one picked. */
  private refreshReroll() {
    const p = this.scene.player;
    const items = [...SLOT_LABELS.map(([slot]) => p.equipped[slot]), ...p.bag].filter((i): i is Item => !!i && canReroll(i));
    if (this.rerollPick !== null && !items.some((i) => i.uid === this.rerollPick)) this.rerollPick = null;
    const grid = $('rerollItems');
    grid.innerHTML = '';
    for (const item of items) {
      const cell = this.cell(item, '');
      cell.classList.toggle('picked', item.uid === this.rerollPick);
      cell.addEventListener('click', () => { this.rerollPick = item.uid; this.rerollFresh = -1; this.refreshReroll(); });
      grid.appendChild(cell);
    }
    const box = $('rerollStats');
    const item = items.find((i) => i.uid === this.rerollPick);
    if (!items.length) { box.innerHTML = '<p class="hint">You have nothing whose stats can be rerolled.</p>'; return; }
    if (!item) { box.innerHTML = '<p class="hint">Click an item above.</p>'; return; }
    const cost = rerollCost(item);
    const worn = Object.values(p.equipped).some((x) => x?.uid === item.uid);
    box.innerHTML = `<div class="rr-name" style="color:${RARITY[item.rarity].color}">${item.name}</div>`
      + `<div class="hint">${worn ? 'Equipped' : 'In your bag'} · item level ${item.level}${item.rerolls ? ` · rerolled ${item.rerolls}×` : ''}</div>`
      + Object.entries(item.implicit).map(([k, v]) => `<div class="rr-row implicit"><span>${STATS[k as StatKey].label(v as number)}</span><span>base</span></div>`).join('');
    item.affixes.forEach((a, i) => {
      const row = document.createElement('div');
      row.className = `rr-row${i === this.rerollFresh ? ' fresh' : ''}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = `Reroll · ${cost} obols`;
      btn.disabled = p.obols < cost;
      btn.classList.toggle('short', p.obols < cost);
      btn.addEventListener('click', () => {
        this.rerollFresh = i;
        if (!this.scene.rerollStat(item.uid, i)) this.rerollFresh = -1;
      });
      const [lo, hi] = statRange(a.key, item.level);
      const fmt = (v: number) => (STATS[a.key].percent ? `${Math.round(v * 100)}%` : `${Math.round(v)}`);
      const label = document.createElement('span');
      label.innerHTML = `${STATS[a.key].label(a.value)}<span class="range">${fmt(lo)}–${fmt(hi)}</span>`;
      row.append(label, btn);
      box.appendChild(row);
    });
  }

  private cell(item: Item | undefined, emptyLabel: string, showName = false, price?: number, verb = 'buy') {
    const cell = document.createElement('div');
    cell.className = 'cell';
    if (item) {
      cell.dataset.rarity = item.rarity;
      cell.innerHTML = `<img src="${import.meta.env.BASE_URL}assets/items/${item.type}.svg" alt="${item.name}">`
        + (showName ? `<span class="iname" style="color:${RARITY[item.rarity].color}">${item.name}</span>` : '');
      cell.addEventListener('mouseenter', (ev) => this.showItemTooltip(item, ev, price, verb));
      cell.addEventListener('mousemove', (ev) => this.moveTooltip(ev));
      cell.addEventListener('mouseleave', () => this.hideTooltip());
    } else if (emptyLabel) {
      cell.classList.add('empty');
      cell.textContent = emptyLabel;
    }
    return cell;
  }

  /**
   * An item's stat lines. Each carries its roll range, shown only while Shift is held (see the show-ranges class):
   * random stats show the lowest and highest roll at the item's level, base stats and a unique's stats are fixed.
   */
  private statLines(item: Item) {
    const range = (text: string) => `<span class="range">${text}</span>`;
    const fmt = (k: StatKey, v: number) => (STATS[k].percent ? `${Math.round(v * 100)}%` : `${Math.round(v)}`);
    return [
      ...Object.entries(item.implicit).map(([k, v]) => `<li class="implicit">${STATS[k as StatKey].label(v as number)}${range('base')}</li>`),
      ...item.affixes.map((a) => {
        if (item.rarity === 'unique') return `<li>${STATS[a.key].label(a.value)}${range('fixed')}</li>`;
        const [lo, hi] = statRange(a.key, item.level);
        return `<li>${STATS[a.key].label(a.value)}${range(`${fmt(a.key, lo)}–${fmt(a.key, hi)}`)}</li>`;
      }),
    ];
  }

  private itemTooltip(item: Item, price?: number, verb = 'buy') {
    const p = this.scene.player;
    const r = RARITY[item.rarity];
    const lines = this.statLines(item);
    const isEquipped = Object.values(p.equipped).some((x) => x?.uid === item.uid);
    const shift = item.affixes.length && item.rarity !== 'unique' ? ' · Hold Shift for roll ranges' : '';
    const hint = (price !== undefined ? `Price ${price} obols · Double-click to ${verb}`
      : isEquipped ? 'Double-click to unequip' : 'Double-click to equip · Right-click to salvage') + shift;
    return `
      <div class="rarity-band" style="--rc:${r.color}">${r.label}</div>
      <div class="tname" style="color:${r.color}">${item.name}</div>
      <div class="ttype">${item.type} · Item level ${item.level}</div>
      <div class="div"></div>
      <ul>${lines.join('')}</ul>
      ${item.power ? `<div class="unique">${item.power}</div>` : ''}
      ${item.flavor ? `<div class="flavor">${item.flavor}</div>` : ''}
      ${isEquipped ? '' : this.comparison(item)}
      <div class="hint">${hint}</div>`;
  }

  /** The slot an item would go into if equipped now, the same choice equipFromBag makes. */
  private compareSlot(item: Item): Slot {
    const p = this.scene.player;
    if (item.slots.length > 1) return item.slots.find((s) => !p.equipped[s]) ?? item.slots[0];
    return item.slots[0];
  }

  /** Display name for a slot. The two ring slots are told apart as left and right. */
  private slotName(slot: Slot) {
    if (slot === 'ring1') return 'Left ring';
    if (slot === 'ring2') return 'Right ring';
    return SLOT_LABELS.find(([s]) => s === slot)?.[1] ?? slot;
  }

  /** How equipping the item would change each stat. Rings are compared against both ring slots. */
  private comparison(item: Item) {
    const target = this.compareSlot(item);
    const both = item.slots.length > 1;
    return item.slots.map((slot) => this.compareTo(item, slot, both, both && slot === target)).join('');
  }

  /** One comparison block: the item against whatever is in `slot` now. */
  private compareTo(item: Item, slot: Slot, named: boolean, replaced: boolean) {
    const cur = this.scene.player.equipped[slot];
    const slotName = this.slotName(slot);
    const a = itemStats(item), b = cur ? itemStats(cur) : {};
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])] as StatKey[];
    const rows: string[] = [];
    for (const k of keys) {
      const d = (a[k] ?? 0) - (b[k] ?? 0);
      const shown = STATS[k].percent ? Math.round(d * 100) : Math.round(d);
      if (shown === 0) continue;
      let text = STATS[k].label(Math.abs(d));
      if (d < 0) text = text.replace(/^[+−]/, (c) => (c === '+' ? '−' : '+'));
      rows.push(`<li class="${d > 0 ? 'up' : 'down'}">${text}</li>`);
    }
    if (cur?.power && cur.unique !== item.unique) rows.push(`<li class="down">Loses the power of ${cur.name}</li>`);
    if (item.power && cur?.unique !== item.unique) rows.push(`<li class="up">Gains this item's power</li>`);
    const where = named ? `${slotName}: ` : '';
    const head = cur
      ? `${where}Compared to your <b style="color:${RARITY[cur.rarity].color}">${cur.name}</b>`
      : `Your ${slotName.toLowerCase()} slot is empty`;
    const tag = replaced ? ' <span class="cmp-tag">equips here</span>' : '';
    const body = rows.length ? `<ul class="delta">${rows.join('')}</ul>` : '<div class="same">No change in stats</div>';
    return `<div class="compare"><div class="cmp-head">${head}${tag}</div>${body}</div>`;
  }

  /** An item's tooltip, with the equipped item(s) it would replace shown beside it. Rings show both equipped rings. */
  private showItemTooltip(item: Item, ev: MouseEvent, price?: number, verb = 'buy') {
    const p = this.scene.player;
    const isEquipped = Object.values(p.equipped).some((x) => x?.uid === item.uid);
    let side: string | undefined;
    if (!isEquipped) {
      const both = item.slots.length > 1;
      const cards = (both ? item.slots : [this.compareSlot(item)])
        .map((slot) => { const cur = p.equipped[slot]; return cur ? this.equippedCard(cur, both ? this.slotName(slot) : undefined) : ''; })
        .filter(Boolean);
      if (cards.length) side = cards.join('<div class="eq-split"></div>');
    }
    this.showTooltip(this.itemTooltip(item, price, verb), ev, side);
  }

  private equippedCard(item: Item, slotName?: string) {
    const r = RARITY[item.rarity];
    const lines = this.statLines(item);
    return `
      <div class="eq-band">Equipped${slotName ? ` · ${slotName}` : ''}</div>
      <div class="rarity-band" style="--rc:${r.color}">${r.label}</div>
      <div class="tname" style="color:${r.color}">${item.name}</div>
      <div class="ttype">${item.type} · Item level ${item.level}</div>
      <div class="div"></div>
      <ul>${lines.join('')}</ul>
      ${item.power ? `<div class="unique">${item.power}</div>` : ''}`;
  }

  private skillTooltip(id: SkillId, key?: string, hint?: string) {
    const p = this.scene.player;
    const s = SKILL_BY_ID[id];
    const rank = p.rank(id);
    const place = s.basic ? `${s.branch} · basic attack · free` : s.asc ? `${s.branch} · ascension` : `${s.branch} · tier ${ROMAN[s.tier - 1]}`;
    const meta = [s.mobility ? 'Mobility' : null, s.cost ? `${this.scene.skillCost(s.id)} ${p.info.resource}` : null, s.cooldown >= 2 ? `${this.scene.cooldownTotal(s.id).toFixed(1).replace(/\.0$/, '')}s cooldown` : null, place].filter(Boolean).join(' · ');
    const chosen = p.upgrade(id);
    const ups = s.upgrades.map((u, i) => {
      const cls = chosen === undefined ? '' : chosen === i ? ' class="on"' : ' class="off"';
      return `<li${cls}><b>${u.name}:</b> ${u.text}</li>`;
    }).join('');
    const next = rank > 0 && rank < s.maxRank ? `<p class="next">Next rank: ${s.text(rank + 1)}</p>` : '';
    return `<div class="tname">${s.name}</div><div class="ttype">${meta}</div><div class="rankline">Rank ${rank} / ${s.maxRank}</div>
      <div class="div"></div><p>${s.text(Math.max(1, rank))}</p>${next}
      <div class="ttype">Upgrade${chosen === undefined ? ' · choose one at rank 2' : ''}</div><ul class="ups">${ups}</ul>
      ${hint ? `<div class="hint">${hint}</div>` : key ? `<div class="hint">Key: ${key}</div>` : ''}`;
  }

  private emptySlotTooltip(key: string) {
    return `<div class="tname">Empty slot</div><div class="ttype">Key: ${key}</div><div class="div"></div><p>Open the skill tree with K and drag a learned skill here.</p>`;
  }

  private passiveTooltip(id: PassiveId, hint?: string) {
    const p = this.scene.player;
    const d = PASSIVE_BY_ID[id];
    const rank = p.rank(id);
    const next = rank > 0 && rank < d.maxRank ? `<p class="next">Next rank: ${d.text(rank + 1)}</p>` : '';
    return `<div class="tname">${d.name}</div><div class="ttype">${d.asc ? `${d.keystone ? 'Capstone' : 'Passive'} · ${d.branch} · ascension` : `${d.keystone ? 'Keystone' : 'Passive'} · ${d.branch} · tier ${ROMAN[d.tier - 1]}`}</div>
      <div class="rankline">Rank ${rank} / ${d.maxRank}</div><div class="div"></div><p>${d.text(Math.max(1, rank))}</p>${next}
      ${hint ? `<div class="hint">${hint}</div>` : ''}`;
  }

  // ---------------------------------------------------------------- skill tree

  toggleTree(force?: boolean) {
    if (!this.scene?.started) return;
    const tree = $('tree');
    const open = force ?? tree.hidden;
    if (open === !tree.hidden) return;
    tree.hidden = !open;
    if (open) {
      this.closePanels();
      this.treeWasPaused = this.scene.paused;
      this.scene.setPaused(true);
      this.refreshTree();
    } else if (!this.treeWasPaused && $('paused').hidden) {
      this.scene.setPaused(false);
    }
    this.hideTooltip();
  }

  refreshTree() {
    if (this.scene?.player) this.syncObols();
    if (!this.scene) return;
    this.buildSkillBar();
    if ($('tree').hidden) return;
    const p = this.scene.player;
    $('treePoints').hidden = p.pointsFree <= 0;
    $('treePoints').textContent = `${p.pointsFree}`;
    $('treeFree').textContent = `${p.pointsFree}`;
    $('treeSpent').textContent = `${p.pointsSpent}`;
    const cost = resetCost(p.level);
    const reset = $('treeReset') as HTMLButtonElement;
    reset.textContent = cost ? `Reset tree · ${cost} obols` : 'Reset tree · free';
    reset.disabled = p.pointsSpent + p.ascPointsSpent <= 0 || p.obols < cost;

    // Loadout row inside the tree, where learned skills are dropped.
    const row = $('treeBar');
    row.innerHTML = '';
    for (const key of ['LMB', ...BAR_SLOTS] as const) {
      const id = key === 'LMB' ? p.basic : p.loadout[key];
      const el = document.createElement('div');
      el.className = `tslot${id ? '' : ' empty'}${key === 'LMB' ? ' locked' : ''}`;
      el.innerHTML = (id ? `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>` : '') + `<span class="key">${SLOT_KEY[key]}</span>`;
      if (key !== 'LMB') {
        el.addEventListener('dragover', (ev) => { ev.preventDefault(); el.classList.add('over'); });
        el.addEventListener('dragleave', () => el.classList.remove('over'));
        el.addEventListener('drop', (ev) => {
          ev.preventDefault();
          const dropped = ev.dataTransfer?.getData('text/skill') as SkillId | undefined;
          if (dropped && SKILL_BY_ID[dropped]) this.scene.assignSlot(key, dropped);
        });
        el.addEventListener('contextmenu', (ev) => { ev.preventDefault(); this.scene.assignSlot(key, null); this.hideTooltip(); });
      }
      this.tip(el, () => id ? this.skillTooltip(id, SLOT_KEY[key], key === 'LMB' ? 'Left click is your basic attack. Pick another in the Basic row below.' : 'Right-click to clear this slot.') : this.emptySlotTooltip(SLOT_KEY[key]));
      row.appendChild(el);
    }

    const grid = $('treeGrid');
    grid.innerHTML = '';
    grid.appendChild(document.createElement('div'));
    const branches = BRANCHES.filter((b) => b.cls === p.cls);
    for (const b of branches) {
      const spent = Object.entries(p.ranks).filter(([k]) => NODE_BY_ID[k as NodeId]?.branch === b.id).reduce((a, [k, v]) => a + (v ?? 0) - (k === p.basic ? 1 : 0), 0)
        + Object.keys(p.upgrades).filter((k) => SKILL_BY_ID[k as SkillId].branch === b.id).length;
      const head = document.createElement('div');
      head.className = 'bhead';
      head.innerHTML = `<span class="bglyph"><svg viewBox="0 0 24 24">${BRANCH_GLYPH[b.id]}</svg></span><div><h3>${b.id}</h3><span>${b.focus} · ${spent} points</span></div>`;
      grid.appendChild(head);
    }
    // Basic attacks first: one per branch, and the hero has exactly one picked.
    const basicLabel = document.createElement('div');
    basicLabel.className = 'tier open basicrow';
    basicLabel.innerHTML = '<b>&#x2726;</b><span>Basic</span>';
    grid.appendChild(basicLabel);
    for (const b of branches) {
      const skill = SKILLS.find((x) => x.branch === b.id && x.tier === 0 && x.basic)!;
      const picked = skill.id === p.basic;
      const cell = document.createElement('div');
      cell.className = `tcell basic${picked ? ' picked' : ''}`;
      const left = document.createElement('div');
      left.className = 'acol';
      left.appendChild(this.activeNode(skill.id));
      const chips = document.createElement('div');
      chips.className = 'chips';
      skill.upgrades.forEach((u, i) => chips.appendChild(this.upgradeChip(skill.id, i as 0 | 1, u.name)));
      left.appendChild(chips);
      const right = document.createElement('div');
      right.className = 'pcol';
      right.innerHTML = `<span class="bname">${skill.name}</span><span class="btag">${picked ? 'On left click' : 'Click to pick'}</span>`;
      cell.append(left, right);
      grid.appendChild(cell);
    }
    for (let tier = 1; tier <= 4; tier++) {
      const open = p.tierOpen(tier);
      const label = document.createElement('div');
      label.className = `tier${open ? ' open' : ''}`;
      label.innerHTML = `<b>${ROMAN[tier - 1]}</b><span>${open ? 'Open' : `Level ${TIER_LEVELS[tier]}`}</span>`;
      label.title = open ? `Tier ${ROMAN[tier - 1]} is open` : `Opens at level ${TIER_LEVELS[tier]}`;
      grid.appendChild(label);
      for (const b of branches) {
        const cell = document.createElement('div');
        cell.className = `tcell${open ? '' : ' locked'}`;
        const skill = SKILLS.find((x) => x.branch === b.id && x.tier === tier)!;
        const left = document.createElement('div');
        left.className = 'acol';
        left.appendChild(this.activeNode(skill.id));
        const chips = document.createElement('div');
        chips.className = 'chips';
        skill.upgrades.forEach((u, i) => chips.appendChild(this.upgradeChip(skill.id, i as 0 | 1, u.name)));
        left.appendChild(chips);
        const right = document.createElement('div');
        right.className = 'pcol';
        for (const pd of PASSIVES.filter((x) => x.branch === b.id && x.tier === tier)) right.appendChild(this.passiveNode(pd.id));
        cell.append(left, right);
        grid.appendChild(cell);
      }
    }
    this.renderAscension();
  }

  /** The archetype chooser under the tree, and the chosen archetype's branch. */
  private renderAscension() {
    const p = this.scene.player;
    const box = $('treeAsc');
    box.innerHTML = '';
    const pair = archetypesFor(p.cls);
    const chosen = p.ascension ? ARCHETYPE_BY_ID[p.ascension] : null;
    const head = document.createElement('div');
    head.className = 'aschead';
    head.innerHTML = chosen
      ? `<h3>Ascension · ${chosen.name}</h3><span><b>${p.ascPointsFree}</b> Ascension point${p.ascPointsFree === 1 ? '' : 's'} to spend · ${p.ascPointsSpent} spent · 1 more each level to ${MAX_LEVEL} · capstone at level ${CAPSTONE_LEVEL}</span>`
      : p.canAscend()
        ? `<h3>Ascension</h3><span>Choose one archetype. It opens its own branch, with 1 Ascension point a level from ${ASCEND_LEVEL}.</span>`
        : `<h3>Ascension</h3><span>Opens at level ${ASCEND_LEVEL}. You'll choose one of these two archetypes.</span>`;
    box.appendChild(head);

    const card = (a: ArchetypeDef, mode: 'choose' | 'locked' | 'chosen' | 'switch') => {
      const el = document.createElement('div');
      el.className = `asccard${mode === 'locked' ? ' locked' : ''}${mode === 'chosen' ? ' chosen' : ''}`;
      const sig = SKILL_BY_ID[a.signature];
      el.innerHTML = `<span class="bglyph"><svg viewBox="0 0 24 24">${BRANCH_GLYPH[a.name]}</svg></span>`
        + `<div><h4>${a.name}<small>${a.patron}</small></h4>`
        + (mode === 'switch' ? '' : `<p>${a.blurb}</p><p><b>${a.gift.name}</b> (free): ${a.gift.text}</p><p><b>${sig.name}</b>: ${sig.text(1)}</p>`)
        + '</div>';
      if (mode === 'choose' || mode === 'switch') {
        const cost = mode === 'switch' ? switchCost(p.level) : 0;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = cost ? `Switch to ${a.name} · ${cost} obols` : `Ascend as ${a.name}`;
        btn.disabled = p.obols < cost;
        btn.title = cost ? 'Switching gives back every Ascension point spent in your current archetype.' : 'Your first choice is free. Switching later costs obols.';
        btn.addEventListener('click', () => { this.scene.ascend(a.id); this.hideTooltip(); });
        el.appendChild(btn);
      }
      return el;
    };

    if (!chosen) {
      const row = document.createElement('div');
      row.className = 'ascpair';
      for (const a of pair) row.appendChild(card(a, p.canAscend() ? 'choose' : 'locked'));
      box.appendChild(row);
      return;
    }

    box.appendChild(card(chosen, 'chosen'));
    const branch = document.createElement('div');
    branch.className = 'ascbranch';
    const left = document.createElement('div');
    left.className = 'acol';
    left.appendChild(this.activeNode(chosen.signature));
    const chips = document.createElement('div');
    chips.className = 'chips';
    SKILL_BY_ID[chosen.signature].upgrades.forEach((u, i) => chips.appendChild(this.upgradeChip(chosen.signature, i as 0 | 1, u.name)));
    left.appendChild(chips);
    branch.appendChild(left);
    for (const ids of [chosen.passives.slice(0, 2), chosen.passives.slice(2)]) {
      const col = document.createElement('div');
      col.className = 'pcol';
      for (const id of ids) col.appendChild(this.passiveNode(id));
      branch.appendChild(col);
    }
    const cap = document.createElement('div');
    cap.className = `pcol${p.level < CAPSTONE_LEVEL ? ' locked' : ''}`;
    cap.innerHTML = `<span class="lbl">Capstone · level ${CAPSTONE_LEVEL}</span>`;
    cap.appendChild(this.passiveNode(chosen.capstone));
    branch.appendChild(cap);
    box.appendChild(branch);

    const other = pair.find((a) => a.id !== chosen.id);
    if (other) {
      const sw = document.createElement('div');
      sw.className = 'ascswitch';
      sw.appendChild(card(other, 'switch'));
      box.appendChild(sw);
    }
  }

  private tip(el: HTMLElement, html: () => string) {
    el.addEventListener('mouseenter', (ev) => this.showTooltip(html(), ev));
    el.addEventListener('mousemove', (ev) => this.moveTooltip(ev));
    el.addEventListener('mouseleave', () => this.hideTooltip());
  }

  /** The tooltip line about right-clicking to take a point back, or '' when there's nothing to take back. */
  private refundHint(id: NodeId) {
    const p = this.scene.player;
    if (p.rank(id) <= 0) return '';
    const why = p.refundBlockReason(id);
    if (why) return ` ${why}.`;
    const cost = refundCost(p.level);
    return ` Right-click to take back a point${cost ? ` (${cost} obols)` : ' (free until level 6)'}.`;
  }

  /** Right-click on a tree node takes a rank back. */
  private onRefund(el: HTMLElement, refund: () => void) {
    el.addEventListener('contextmenu', (ev) => { ev.preventDefault(); refund(); this.hideTooltip(); });
  }

  private nodeState(id: NodeId) {
    const p = this.scene.player;
    const rank = p.rank(id);
    const why = p.blockReason(id);
    return { rank, max: NODE_BY_ID[id].maxRank, can: !why, why, learned: rank > 0, tierOpen: p.tierOpen(NODE_BY_ID[id].tier) };
  }

  private pips(rank: number, max: number) {
    return `<span class="pips">${Array.from({ length: max }, (_, i) => `<i${i < rank ? ' class="on"' : ''}></i>`).join('')}</span>`;
  }

  private activeNode(id: SkillId) {
    const st = this.nodeState(id);
    const def = SKILL_BY_ID[id];
    const p = this.scene.player;
    const el = document.createElement('button');
    el.type = 'button';
    const pickable = def.basic && id !== p.basic;
    el.className = `node active${st.learned ? ' learned' : ''}${st.can || pickable ? ' can' : ''}${st.rank >= st.max ? ' max' : ''}${def.basic ? ' basic' : ''}${def.mobility ? ' mobility' : ''}`;
    el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>${this.pips(st.rank, st.max)}`;
    el.setAttribute('aria-label', `${SKILL_BY_ID[id].name}, rank ${st.rank} of ${st.max}`);
    el.addEventListener('click', () => { this.scene.learnNode(id); this.hideTooltip(); });
    if (!pickable) this.onRefund(el, () => this.scene.refundNode(id));
    if (st.learned && !def.basic) {
      el.draggable = true;
      el.addEventListener('dragstart', (ev) => { ev.dataTransfer?.setData('text/skill', id); this.hideTooltip(); });
    }
    let hint: string;
    if (pickable) {
      const back = p.rank(p.basic) - 1 + (p.upgrade(p.basic) !== undefined ? 1 : 0);
      hint = `Click to make this your basic attack instead of ${SKILL_BY_ID[p.basic].name}. Switching is free${back ? `, and the ${back} point${back > 1 ? 's' : ''} in ${SKILL_BY_ID[p.basic].name} come back` : ''}.`;
    } else if (def.basic) {
      hint = `Your basic attack, on left click. It costs nothing to use. ${st.can ? 'Click to add a rank.' : `${st.why}.`}`;
    } else {
      hint = st.can ? `Click to ${st.learned ? 'add a rank' : 'learn'}.${st.learned ? ' Drag it onto the bar above to place it.' : ''}`
        : `${st.why}.${st.learned ? ' Drag it onto the bar above to place it.' : ''}`;
    }
    if (!pickable) hint += this.refundHint(id);
    this.tip(el, () => this.skillTooltip(id, undefined, hint));
    return el;
  }

  private upgradeChip(id: SkillId, choice: 0 | 1, name: string) {
    const p = this.scene.player;
    const chosen = p.upgrade(id);
    const why = p.upgradeBlockReason(id);
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `chip${chosen === choice ? ' on' : chosen !== undefined ? ' off' : !why ? ' can' : ''}`;
    el.textContent = name;
    el.addEventListener('click', () => { this.scene.chooseUpgrade(id, choice); this.hideTooltip(); });
    if (chosen === choice) this.onRefund(el, () => this.scene.refundUpgrade(id));
    const u = SKILL_BY_ID[id].upgrades[choice];
    const cost = refundCost(p.level);
    const back = `Right-click it to take it back${cost ? ` (${cost} obols)` : ' (free until level 6)'}`;
    this.tip(el, () => `<div class="tname">${u.name}</div><div class="ttype">Upgrade for ${SKILL_BY_ID[id].name}</div><div class="div"></div><p>${u.text}</p>
      <div class="hint">${chosen === choice ? `Chosen. ${back}.` : chosen !== undefined ? `You chose the other upgrade. ${back}, then pick this one.` : why ? `${why}.` : 'Click to choose. You can only have one of the two.'}</div>`);
    return el;
  }

  private passiveNode(id: PassiveId) {
    const st = this.nodeState(id);
    const d = PASSIVE_BY_ID[id];
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `node ${d.keystone ? 'keystone' : 'passive'}${st.learned ? ' learned' : ''}${st.can ? ' can' : ''}${st.rank >= st.max ? ' max' : ''}`;
    el.innerHTML = `<span class="gem"><svg viewBox="0 0 24 24" aria-hidden="true">${d.keystone ? KEYSTONE_GLYPH : BRANCH_GLYPH[d.branch]}</svg></span>`
      + (d.keystone ? '' : this.pips(st.rank, st.max)) + `<span class="nname">${d.name}</span>`;
    el.setAttribute('aria-label', `${d.name}, rank ${st.rank} of ${st.max}`);
    el.addEventListener('click', () => { this.scene.learnNode(id); this.hideTooltip(); });
    this.onRefund(el, () => this.scene.refundNode(id));
    this.tip(el, () => this.passiveTooltip(id, (st.can ? `Click to ${st.learned ? 'add a rank' : 'learn'}.` : `${st.why}.`) + this.refundHint(id)));
    return el;
  }

  private showTooltip(html: string, ev: MouseEvent, sideHtml?: string) {
    const t = $('tooltip');
    t.innerHTML = html;
    const band = t.querySelector<HTMLElement>('.rarity-band');
    t.style.borderColor = band ? band.style.getPropertyValue('--rc') : '';
    t.hidden = false;
    const side = $('tooltipSide');
    side.hidden = !sideHtml;
    if (sideHtml) {
      side.innerHTML = sideHtml;
      const b = side.querySelector<HTMLElement>('.rarity-band');
      side.style.borderColor = b ? b.style.getPropertyValue('--rc') : '';
    }
    this.moveTooltip(ev);
  }

  private moveTooltip(ev: MouseEvent) {
    this.lastMouse = ev;
    const t = $('tooltip');
    const pad = 16;
    const w = t.offsetWidth, h = t.offsetHeight;
    const side = $('tooltipSide');
    const sw = side.hidden ? 0 : side.offsetWidth + 10;
    let y = ev.clientY + pad;
    if (y + h > window.innerHeight - 8) y = Math.max(8, window.innerHeight - h - 8);
    // Right of the cursor with the equipped card beyond it, or flipped to the left when that doesn't fit.
    let x = ev.clientX + pad, sideX = x + w + 10;
    if (x + w + sw > window.innerWidth - 8) {
      x = ev.clientX - w - pad;
      sideX = x - sw;
      if (sideX < 8) sideX = x + w + 10;
    }
    t.style.left = `${Math.max(8, x)}px`;
    t.style.top = `${y}px`;
    if (!side.hidden) {
      side.style.left = `${sideX}px`;
      side.style.top = `${Math.max(8, Math.min(y, window.innerHeight - side.offsetHeight - 8))}px`;
    }
  }

  private hideTooltip() { $('tooltip').hidden = true; $('tooltipSide').hidden = true; }
}
