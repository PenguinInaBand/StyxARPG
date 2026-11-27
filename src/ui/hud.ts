import { RARITY, STATS, type Slot } from '../data/items';
import { SKILLS, type SkillId } from '../data/skills';
import type { GameScene } from '../game/GameScene';
import { buyPrice, salvageValue, type Item, type SortMode } from '../game/items';
import { MAX_LEVEL, xpToNext } from '../game/player';

const ICONS: Record<SkillId, string> = {
  thrust: '<path d="M12 1.5 L15 8 L13 9 L13 22.5 L11 22.5 L11 9 L9 8Z" fill="#f0dcae"/>',
  sweep: '<path d="M3 16 Q12 2 21 16" fill="none" stroke="#f0dcae" stroke-width="2.2" stroke-linecap="round"/><path d="M19 11 L21.5 16.5 L16 15" fill="none" stroke="#f0dcae" stroke-width="2" stroke-linejoin="round"/>',
  bash: '<circle cx="12" cy="12" r="9.5" fill="none" stroke="#f0dcae" stroke-width="1.8"/><path d="M8.5 15.5 L12 6.5 L15.5 15.5" fill="none" stroke="#e07a55" stroke-width="2" stroke-linejoin="round"/>',
  charge: '<path d="M3 12 H17 M12 6 L18 12 L12 18" fill="none" stroke="#f0dcae" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 7 H8 M3 17 H8" stroke="#d6a24e" stroke-width="1.6" stroke-linecap="round"/>',
  warcry: '<path d="M4 9 L10 9 L16 4 L16 20 L10 15 L4 15Z" fill="#f0d189"/><path d="M19 8 Q22 12 19 16" fill="none" stroke="#f0d189" stroke-width="1.8" stroke-linecap="round"/>',
  javelin: '<path d="M4 20 L16 8 M8 20 L20 8 M4 16 L16 4" stroke="#f0dcae" stroke-width="1.8" stroke-linecap="round"/><path d="M16 4 L18 2 M16 8 L20 6 M20 8 L22 6" stroke="#d6a24e" stroke-width="2.4" stroke-linecap="round"/>',
};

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
  private slots = new Map<SkillId, { el: HTMLElement; cd: HTMLElement; num: HTMLElement; wasCooling: boolean }>();
  private toastTimer = 0;
  private lastBuffs = '';

  bind(scene: GameScene) {
    this.scene = scene;
    const bar = $('skills');
    bar.innerHTML = '';
    for (const s of SKILLS) {
      const el = document.createElement('div');
      el.className = 'slot';
      el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[s.id]}</svg><span class="cd"></span><span class="num"></span>`
        + (s.cost ? `<span class="cost">${s.cost}</span>` : '') + `<span class="key">${s.slot}</span>`;
      el.addEventListener('mouseenter', (ev) => this.showTooltip(this.skillTooltip(s.id), ev as MouseEvent));
      el.addEventListener('mousemove', (ev) => this.moveTooltip(ev as MouseEvent));
      el.addEventListener('mouseleave', () => this.hideTooltip());
      bar.appendChild(el);
      this.slots.set(s.id, { el, cd: el.querySelector('.cd') as HTMLElement, num: el.querySelector('.num') as HTMLElement, wasCooling: false });
    }
    $('invBtn').addEventListener('click', () => this.toggleInventory());
    $('invClose').addEventListener('click', () => this.closePanels());
    $('respawn').addEventListener('click', () => { $('death').hidden = true; this.scene.respawn(); });
    $('helpBtn').addEventListener('click', () => { this.scene.started = false; $('intro').hidden = false; });
    $('pauseBtn').addEventListener('click', () => this.togglePause());
    $('resume').addEventListener('click', () => this.togglePause(false));
    $('tabBag').addEventListener('click', () => this.showTab('bag'));
    $('tabShop').addEventListener('click', () => this.showTab('shop'));
    $('restock').addEventListener('click', () => this.scene.paidRestock());
    document.querySelectorAll<HTMLButtonElement>('[data-sort]').forEach((b) =>
      b.addEventListener('click', () => this.scene.sortBag(b.dataset.sort as SortMode)));
    // Pause and Escape are handled here rather than in the game, so they still work while the game is paused.
    window.addEventListener('keydown', (ev) => {
      if (!this.scene.started || !$('death').hidden) return;
      if (ev.key === 'p' || ev.key === 'P') this.togglePause();
      else if (ev.key === 'Escape') {
        if (!$('inventory').hidden) this.closePanels();
        else this.togglePause();
      }
    });
    window.addEventListener('blur', () => { if (this.scene.started) this.togglePause(true); });
    this.refreshInventory();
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
    const buffs = p.warcry > 0 ? `<span class="buff">War Cry · ${p.warcry.toFixed(1)}s</span>` : '';
    if (buffs !== this.lastBuffs) { $('buffs').innerHTML = buffs; this.lastBuffs = buffs; }

    for (const s of SKILLS) {
      const ui = this.slots.get(s.id)!;
      const cd = p.cooldowns[s.id];
      const total = s.id === 'thrust' || s.id === 'sweep' || s.id === 'javelin' ? s.cooldown / (1 + st.attackSpeed) : s.cooldown * (1 - st.cdr);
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

  flashSkill(id: SkillId) {
    const ui = this.slots.get(id);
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

  private skillTooltip(id: SkillId) {
    const s = SKILLS.find((x) => x.id === id)!;
    const meta = [s.cost ? `${s.cost} Valor` : null, s.cooldown >= 2 ? `${s.cooldown}s cooldown` : null, `${s.branch} branch`].filter(Boolean).join(' · ');
    return `<div class="tname">${s.name}</div><div class="ttype">${meta}</div><div class="div"></div><p>${s.description}</p><div class="hint">Key: ${s.slot}</div>`;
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
