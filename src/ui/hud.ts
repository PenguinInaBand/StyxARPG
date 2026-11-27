import { RARITY, STATS, type Slot } from '../data/items';
import { BAR_SLOTS, SKILLS, SKILL_BY_ID, type BarSlot, type BranchId, type SkillId } from '../data/skills';
import { BRANCHES, NODE_BY_ID, PASSIVES, PASSIVE_BY_ID, TIER_POINTS, resetCost, type NodeId, type PassiveId } from '../data/tree';
import type { GameScene } from '../game/GameScene';
import { buyPrice, salvageValue, type Item, type SortMode } from '../game/items';
import { MAX_LEVEL, xpToNext } from '../game/player';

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
  bloodlust: '<path d="M12 2.5 C16 8.5 18.5 11.5 18.5 15 A6.5 6.5 0 0 1 5.5 15 C5.5 11.5 8 8.5 12 2.5Z" fill="#b2442a" stroke="#f0a58c" stroke-width="1.4"/><path d="M9 15.5 A3 3 0 0 0 12 18.5" fill="none" stroke="#ffd9cc" stroke-width="1.4" stroke-linecap="round"/>',
};

/** Small glyphs for passives, one per branch, plus the keystone star. Swap these for drawn art later. */
const BRANCH_GLYPH: Record<BranchId, string> = {
  Phalanx: '<path d="M12 3 L19 6 V12 C19 16.5 15.5 19.5 12 21 C8.5 19.5 5 16.5 5 12 V6Z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  Dory: '<path d="M12 2 L15.5 9 L13 10 V22 H11 V10 L8.5 9Z" fill="currentColor"/>',
  'Fury of Ares': '<path d="M12 2.5 C13 7 18 9 18 14.5 A6 6 0 0 1 6 14.5 C6 11.5 8 10 9 8 C9.5 10 10.5 11 11.5 11 C11 8 11.5 5 12 2.5Z" fill="currentColor"/>',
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
  private slots: { key: 'LMB' | BarSlot; el: HTMLElement; cd: HTMLElement; num: HTMLElement; wasCooling: boolean }[] = [];
  private treeWasPaused = false;
  private pointsHinted = false;
  private fadeTargets: HTMLElement[] = [];
  private toastTimer = 0;
  private lastBuffs = '';

  bind(scene: GameScene) {
    this.scene = scene;
    this.buildSkillBar();
    this.fadeTargets = ['.stat.hp', '#skills', '.stat.res', '.topleft', '.topright'].map((q) => document.querySelector(q) as HTMLElement);
    $('treeBtn').addEventListener('click', () => this.toggleTree());
    $('treeClose').addEventListener('click', () => this.toggleTree(false));
    $('treeReset').addEventListener('click', () => this.scene.resetTree());
    $('invBtn').addEventListener('click', () => this.toggleInventory());
    $('invClose').addEventListener('click', () => this.closePanels());
    $('respawn').addEventListener('click', () => { $('death').hidden = true; this.scene.respawn(); });
    $('helpBtn').addEventListener('click', () => { this.scene.started = false; $('intro').hidden = false; });
    $('pauseBtn').addEventListener('click', () => this.togglePause());
    $('resume').addEventListener('click', () => this.togglePause(false));
    for (const [id, rarity] of [['autoCommon', 'common'], ['autoBlessed', 'blessed']] as const) {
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
      if (ev.key === 'p' || ev.key === 'P') { if ($('tree').hidden) this.togglePause(); }
      else if (ev.key === 'k' || ev.key === 'K') { if ($('paused').hidden) this.toggleTree(); }
      else if (ev.key === 'Escape') {
        if (!$('tree').hidden) this.toggleTree(false);
        else if (!$('inventory').hidden) this.closePanels();
        else this.togglePause();
      }
    });
    window.addEventListener('blur', () => { if (this.scene.started) this.togglePause(true); });
    this.refreshInventory();
    this.refreshTree();
  }

  /** The skill bar: Thrust on left click, then whatever the player placed on right click and 1 to 4. */
  private buildSkillBar() {
    const bar = $('skills');
    bar.innerHTML = '';
    this.slots = [];
    const p = this.scene.player;
    for (const key of ['LMB', ...BAR_SLOTS] as const) {
      const id = key === 'LMB' ? 'thrust' : p.loadout[key];
      const s = id ? SKILL_BY_ID[id] : null;
      const el = document.createElement('div');
      el.className = `slot${s ? '' : ' empty'}`;
      el.innerHTML = (s ? `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[s.id]}</svg>` : '')
        + '<span class="cd"></span><span class="num"></span>'
        + (s?.cost ? `<span class="cost">${s.cost}</span>` : '') + `<span class="key">${key}</span>`;
      el.addEventListener('mouseenter', (ev) => this.showTooltip(id ? this.skillTooltip(id, key) : this.emptySlotTooltip(key), ev as MouseEvent));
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
    $('valorFill').style.width = `${p.valor}%`;
    $('lvl').textContent = `${p.level}`;
    $('xpFill').style.width = p.level >= MAX_LEVEL ? '100%' : `${(p.xp / xpToNext(p.level)) * 100}%`;
    $('obols').textContent = `${p.obols}`;
    $('draughts').textContent = `${p.draughts}`;
    const toll = $('toll');
    toll.hidden = !p.hasUnique('ferrymanObol');
    toll.textContent = p.empoweredThrust ? 'Toll paid: next Thrust is a wave' : `Toll coins ${p.tollCoins} / 3`;
    const buffs = [
      p.warcry > 0 ? `<span class="buff">War Cry · ${p.warcry.toFixed(1)}s</span>` : '',
      p.aspis > 0 ? `<span class="buff">Aspis raised · ${p.aspis.toFixed(1)}s</span>` : '',
      p.bloodlust > 0 ? `<span class="buff red">Bloodlust · ${p.bloodlust.toFixed(1)}s</span>` : '',
    ].join('');
    if (buffs !== this.lastBuffs) { $('buffs').innerHTML = buffs; this.lastBuffs = buffs; }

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
      const id = ui.key === 'LMB' ? 'thrust' : p.loadout[ui.key];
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
      ui.el.classList.toggle('nocost', s.cost > p.valor);
      if (ui.wasCooling && !cooling) {
        ui.el.classList.remove('ready');
        void ui.el.offsetWidth;
        ui.el.classList.add('ready');
      }
      ui.wasCooling = cooling;
    }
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
    const ui = this.slots.find((u) => (u.key === 'LMB' ? 'thrust' : p.loadout[u.key]) === id);
    if (!ui) return;
    ui.el.classList.remove('denied');
    void ui.el.offsetWidth;
    ui.el.classList.add('denied');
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
    const paused = force ?? !this.scene.paused;
    this.scene.setPaused(paused);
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

  toggleInventory() {
    if (!$('tree').hidden) this.toggleTree(false);
    const inv = $('inventory');
    inv.hidden = !inv.hidden;
    if (!inv.hidden) this.refreshInventory();
    this.hideTooltip();
  }

  closePanels() {
    $('inventory').hidden = true;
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
    $('buybackEmpty').hidden = this.scene.buyback.length > 0;
    $('buybackCount').textContent = this.scene.buyback.length ? `(${this.scene.buyback.length})` : '';
    $('shopObols').textContent = `${p.obols}`;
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

  private cell(item: Item | undefined, emptyLabel: string, showName = false, price?: number, verb = 'buy') {
    const cell = document.createElement('div');
    cell.className = 'cell';
    if (item) {
      cell.dataset.rarity = item.rarity;
      cell.innerHTML = `<img src="${import.meta.env.BASE_URL}assets/items/${item.type}.svg" alt="${item.name}">`
        + (showName ? `<span class="iname" style="color:${RARITY[item.rarity].color}">${item.name}</span>` : '');
      cell.addEventListener('mouseenter', (ev) => this.showTooltip(this.itemTooltip(item, price, verb), ev));
      cell.addEventListener('mousemove', (ev) => this.moveTooltip(ev));
      cell.addEventListener('mouseleave', () => this.hideTooltip());
    } else if (emptyLabel) {
      cell.classList.add('empty');
      cell.textContent = emptyLabel;
    }
    return cell;
  }

  private itemTooltip(item: Item, price?: number, verb = 'buy') {
    const p = this.scene.player;
    const r = RARITY[item.rarity];
    const lines = [
      ...Object.entries(item.implicit).map(([k, v]) => `<li class="implicit">${STATS[k as keyof typeof STATS].label(v as number)}</li>`),
      ...item.affixes.map((a) => `<li>${STATS[a.key].label(a.value)}</li>`),
    ];
    const equippedInSlot = item.slots.map((s) => p.equipped[s]).find((x) => x && x.uid !== item.uid);
    const isEquipped = Object.values(p.equipped).some((x) => x?.uid === item.uid);
    const hint = price !== undefined ? `Price ${price} obols · Double-click to ${verb}`
      : isEquipped ? 'Double-click to unequip' : 'Double-click to equip · Right-click to salvage';
    return `
      <div class="rarity-band" style="--rc:${r.color}">${r.label}</div>
      <div class="tname" style="color:${r.color}">${item.name}</div>
      <div class="ttype">${item.type} · Item level ${item.level}</div>
      <div class="div"></div>
      <ul>${lines.join('')}</ul>
      ${item.power ? `<div class="unique">${item.power}</div>` : ''}
      ${item.flavor ? `<div class="flavor">${item.flavor}</div>` : ''}
      ${!isEquipped && equippedInSlot ? `<div class="compare">Replaces ${equippedInSlot.name}</div>` : ''}
      <div class="hint">${hint}</div>`;
  }

  private skillTooltip(id: SkillId, key?: string, hint?: string) {
    const p = this.scene.player;
    const s = SKILL_BY_ID[id];
    const rank = p.rank(id);
    const meta = [s.cost ? `${s.cost} Valor` : null, s.cooldown >= 2 ? `${s.cooldown}s cooldown` : null, `${s.branch} · tier ${ROMAN[s.tier - 1]}`].filter(Boolean).join(' · ');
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
    return `<div class="tname">${d.name}</div><div class="ttype">${d.keystone ? 'Keystone' : 'Passive'} · ${d.branch} · tier ${ROMAN[d.tier - 1]}</div>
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
      $('inventory').hidden = true;
      this.treeWasPaused = this.scene.paused;
      this.scene.setPaused(true);
      this.refreshTree();
    } else if (!this.treeWasPaused) {
      this.scene.setPaused(false);
    }
    this.hideTooltip();
  }

  refreshTree() {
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
    reset.disabled = p.pointsSpent <= 0 || p.obols < cost;

    // Loadout row inside the tree, where learned skills are dropped.
    const row = $('treeBar');
    row.innerHTML = '';
    for (const key of ['LMB', ...BAR_SLOTS] as const) {
      const id = key === 'LMB' ? 'thrust' : p.loadout[key];
      const el = document.createElement('div');
      el.className = `tslot${id ? '' : ' empty'}${key === 'LMB' ? ' locked' : ''}`;
      el.innerHTML = (id ? `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>` : '') + `<span class="key">${key}</span>`;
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
      this.tip(el, () => id ? this.skillTooltip(id, key, key === 'LMB' ? 'Left click is always Thrust.' : 'Right-click to clear this slot.') : this.emptySlotTooltip(key));
      row.appendChild(el);
    }

    const grid = $('treeGrid');
    grid.innerHTML = '';
    grid.appendChild(document.createElement('div'));
    for (const b of BRANCHES) {
      const spent = Object.entries(p.ranks).filter(([k]) => NODE_BY_ID[k as NodeId]?.branch === b.id).reduce((a, [k, v]) => a + (v ?? 0) - (k === 'thrust' ? 1 : 0), 0)
        + Object.keys(p.upgrades).filter((k) => SKILL_BY_ID[k as SkillId].branch === b.id).length;
      const head = document.createElement('div');
      head.className = 'bhead';
      head.innerHTML = `<span class="bglyph"><svg viewBox="0 0 24 24">${BRANCH_GLYPH[b.id]}</svg></span><div><h3>${b.id}</h3><span>${b.focus} · ${spent} points</span></div>`;
      grid.appendChild(head);
    }
    for (let tier = 1; tier <= 4; tier++) {
      const open = p.tierOpen(tier);
      const label = document.createElement('div');
      label.className = `tier${open ? ' open' : ''}`;
      label.innerHTML = `<b>${ROMAN[tier - 1]}</b><span>${TIER_POINTS[tier - 1] ? `${TIER_POINTS[tier - 1]} pts` : 'Open'}</span>`;
      grid.appendChild(label);
      for (const b of BRANCHES) {
        const cell = document.createElement('div');
        cell.className = `tcell${open ? '' : ' locked'}`;
        const skill = SKILLS.find((s) => s.branch === b.id && s.tier === tier)!;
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
  }

  private tip(el: HTMLElement, html: () => string) {
    el.addEventListener('mouseenter', (ev) => this.showTooltip(html(), ev));
    el.addEventListener('mousemove', (ev) => this.moveTooltip(ev));
    el.addEventListener('mouseleave', () => this.hideTooltip());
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
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `node active${st.learned ? ' learned' : ''}${st.can ? ' can' : ''}${st.rank >= st.max ? ' max' : ''}`;
    el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg>${this.pips(st.rank, st.max)}`;
    el.setAttribute('aria-label', `${SKILL_BY_ID[id].name}, rank ${st.rank} of ${st.max}`);
    el.addEventListener('click', () => { this.scene.learnNode(id); this.hideTooltip(); });
    if (st.learned) {
      el.draggable = true;
      el.addEventListener('dragstart', (ev) => { ev.dataTransfer?.setData('text/skill', id); this.hideTooltip(); });
    }
    const hint = st.can ? `Click to ${st.learned ? 'add a rank' : 'learn'}.${st.learned ? ' Drag it onto the bar above to place it.' : ''}`
      : `${st.why}.${st.learned ? ' Drag it onto the bar above to place it.' : ''}`;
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
    const u = SKILL_BY_ID[id].upgrades[choice];
    this.tip(el, () => `<div class="tname">${u.name}</div><div class="ttype">Upgrade for ${SKILL_BY_ID[id].name}</div><div class="div"></div><p>${u.text}</p>
      <div class="hint">${chosen === choice ? 'Chosen' : chosen !== undefined ? 'You chose the other upgrade. Reset the tree to switch.' : why ? `${why}.` : 'Click to choose. You can only have one of the two.'}</div>`);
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
    this.tip(el, () => this.passiveTooltip(id, st.can ? `Click to ${st.learned ? 'add a rank' : 'learn'}.` : `${st.why}.`));
    return el;
  }

  private showTooltip(html: string, ev: MouseEvent) {
    const t = $('tooltip');
    t.innerHTML = html;
    const band = t.querySelector<HTMLElement>('.rarity-band');
    t.style.borderColor = band ? band.style.getPropertyValue('--rc') : '';
    t.hidden = false;
    this.moveTooltip(ev);
  }

  private moveTooltip(ev: MouseEvent) {
    const t = $('tooltip');
    const pad = 16;
    const w = t.offsetWidth, h = t.offsetHeight;
    let x = ev.clientX + pad, y = ev.clientY + pad;
    if (x + w > window.innerWidth - 8) x = ev.clientX - w - pad;
    if (y + h > window.innerHeight - 8) y = Math.max(8, window.innerHeight - h - 8);
    t.style.left = `${x}px`;
    t.style.top = `${y}px`;
  }

  private hideTooltip() { $('tooltip').hidden = true; }
}
