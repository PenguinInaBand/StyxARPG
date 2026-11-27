export type SkillId = 'thrust' | 'sweep' | 'bash' | 'charge' | 'warcry' | 'javelin';
export type SkillSlot = 'LMB' | 'RMB' | '1' | '2' | '3' | '4';

export interface SkillDef {
  id: SkillId;
  name: string;
  slot: SkillSlot;
  branch: 'Phalanx' | 'Dory' | 'Fury of Ares';
  /** Seconds. Thrust's cooldown is its attack time and scales with attack speed. */
  cooldown: number;
  /** Valor spent. */
  cost: number;
  /** Damage as a multiple of weapon damage. */
  mult: number;
  range: number;
  /** Width of the hit cone in degrees. */
  arc: number;
  description: string;
}

export const SKILLS: SkillDef[] = [
  { id: 'thrust', name: 'Thrust', slot: 'LMB', branch: 'Dory', cooldown: 0.55, cost: 0, mult: 1, range: 92, arc: 40,
    description: 'Stab forward with your spear. Each hit builds 8 Valor.' },
  { id: 'sweep', name: 'Sweeping Strike', slot: 'RMB', branch: 'Dory', cooldown: 0.7, cost: 25, mult: 1.4, range: 110, arc: 160,
    description: 'Swing your spear in a wide arc, hitting everything in front of you and knocking it back.' },
  { id: 'bash', name: 'Shield Bash', slot: '1', branch: 'Phalanx', cooldown: 5, cost: 0, mult: 1.5, range: 80, arc: 70,
    description: 'Slam your shield forward and stun enemies for 1.5 seconds. Stunned Bone Hoplites lose their guard.' },
  { id: 'charge', name: 'Phalanx Charge', slot: '2', branch: 'Phalanx', cooldown: 7, cost: 0, mult: 1.1, range: 270, arc: 0,
    description: 'Charge toward the cursor, damaging and throwing aside everything in your path.' },
  { id: 'warcry', name: 'War Cry', slot: '3', branch: 'Fury of Ares', cooldown: 18, cost: 0, mult: 0, range: 0, arc: 0,
    description: 'Gain 30 Valor and deal 30% more damage for 6 seconds.' },
  { id: 'javelin', name: 'Javelin Volley', slot: '4', branch: 'Dory', cooldown: 0.9, cost: 35, mult: 1.2, range: 700, arc: 24,
    description: 'Hurl three javelins that pierce through every enemy they pass.' },
];

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s])) as Record<SkillId, SkillDef>;
