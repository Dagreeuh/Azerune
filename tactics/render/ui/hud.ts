import { ABILITIES, REACTIONS, TIME_COST } from '../../data/abilities';
import { AFFIXES, DUNGEON, TIME_PER_TURN, dungeonIlvl, keyScale, roomTurns } from '../../data/dungeon';
import { ENCOUNTERS } from '../../data/encounters';
import { RAID, RAID_REWARDS, RAID_SIZE } from '../../data/raid';
import { ARMOR_TYPE, PERKS, RARITY, SEC_NAME, SLOTS, SLOT_NAME, avgIlvl, gearTotals } from '../../data/items';
import { TALENTS, TALENT_BY_ID } from '../../data/talents';
import { TEMPLATES } from '../../data/units';
import { STATUS_INFO } from '../../data/statuses';
import type { Battle } from '../../engine/battle';
import { DIFFICULTY } from '../../engine/battle';
import type { BattleEvent, Difficulty, Item, SecStat, Unit } from '../../engine/types';
import { HERO_KINDS, MAX_FRIENDS, PARTY_SIZE, buyBot, dropFriend, friendCap, friendIds, friendKey, isRenfort, recruitFriend, maxRenforts, raidGroup, toggleRaid, type RaidRun, canBuyBot, chooseMain, heroItems, sell, sellPrice, toggleParty, type GoldResult, type KeyResult, type KeyRun, type Profile, chooseTalent, equip, equippedItems, isEquipped, resetProfile } from '../profile';
import { BOT_PRICE, BOT_UPKEEP } from '../../data/economy';
import { MODE_NAME, Meter, type MeterMode, sourceName } from '../meter';
import { PORTRAITS } from '../sprites';
import { CAMPAIGN, CHAPTERS, COMPANION_ROLE_NAME, ROLE_CLASSES, type CampaignFight, type CompanionRole } from '../../data/campaign';
import { LEVEL_TEXT, MAX_LEVEL, TALENT_LEVELS } from '../../data/levels';
import { campaignNext, heroicUnlocked, mythicUnlocked, raidUnlocked, skipCampaign, type CampaignResult } from '../profile';
import { ApiError, type HistoryPoint, type LeaderRow, type Online, type PlayerSheet } from '../online';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const RES: Record<string, { name: string; color: string; pips: boolean }> = {
  rage: { name: 'Rage', color: '#e5484d', pips: true },
  mana: { name: 'Mana', color: '#3b82f6', pips: false },
  combo: { name: 'Points de combo', color: '#fbbf24', pips: true },
  concentration: { name: 'Concentration', color: '#67e8f9', pips: true },
  traque: { name: 'Traque', color: '#f97316', pips: true },
  flux: { name: 'Flux', color: '#22d3ee', pips: true },
  seve: { name: 'Sève', color: '#84cc16', pips: true },
  zele: { name: 'Zèle', color: '#fcd34d', pips: true },
};
const TIER: Record<string, string> = { R: `Rapide (${TIME_COST.R})`, N: `Normal (${TIME_COST.N})`, L: `Lourd (${TIME_COST.L})` };
const SPEC: Record<string, string> = { guerrier: 'Protection', pretre: 'Prévention', voleur: 'Assassin', mage: 'Givre', chasseur: 'Survie', fauve: 'Compagnon', chaman: 'Marées', druide: 'Renouveau', paladin: 'Gardien' };
const ABILITY_TINT: Record<string, string> = { guerrier: '#3d5a9e', pretre: '#b08a2e', voleur: '#4b2a63', mage: '#2a4790', chasseur: '#3f6b2e', chaman: '#2f6f73', druide: '#4d6b24', paladin: '#8a6a1e' };
/** Couleur de classe des barres du compteur. */
const CLASS_COLOR: Record<string, string> = { guerrier: '#c0843a', pretre: '#e8e0c8', voleur: '#a78bfa', mage: '#38bdf8', chasseur: '#a3e635', chaman: '#2dd4bf', druide: '#f59e0b', paladin: '#f472b6' };
const fmt = (n: number) => n.toLocaleString('fr-FR');
const ROLE_NAME: Record<string, string> = { tank: 'Tank', healer: 'Soigneur', melee: 'Mêlée', ranged: 'Distance' };
const roleName = (k: string) => (k === 'chasseur' ? 'Hybride distance et mêlée' : ROLE_NAME[TEMPLATES[k].role] ?? '');
const goldTxt = (n: number) => `<b class="gold">${fmt(n)} Or</b>`;

export interface HudActions {
  selectAbility(id: string): void;
  toggleReaction(id: string): void;
  endTurn(): void;
  momentum(): void;
  autoHero(): void;
  toggleAuto(): void;
  toggleSpeed(): void;
  startEncounter(id: string): void;
  menu(): void;
  startKey(): void;
  startRoom(): void;
  abandonKey(): void;
  startRaid(): void;
  startRaidBoss(): void;
  startCampaign(id: string): void;
  leaveRaid(): void;
}

export class Hud {
  b!: Battle;
  selected: string | null = null;
  inspected: string | null = null;
  locked = false;
  auto = false;
  speed = 1;
  difficulty: Difficulty = 'normal';
  profile!: Profile;
  meter = new Meter();
  /** Clé Mythique+ en cours, ou null. */
  run: KeyRun | null = null;
  raid: RaidRun | null = null;
  online: Online | null = null;
  /** Écran où revient le bouton Retour des Champions. */
  private champBack = () => this.showMenu();
  private meterMode: MeterMode = 'degats';
  private meterDetail: string | null = null;
  private champKind = 'guerrier';
  private logLines: string[] = [];

  constructor(private act: HudActions) {
    document.addEventListener('mousemove', e => this.moveTip(e));
    document.addEventListener('mouseover', e => {
      const el = (e.target as HTMLElement).closest('[data-tip]') as HTMLElement | null;
      const tip = $('tooltip');
      if (el) { tip.innerHTML = el.dataset.tip!; tip.style.display = 'block'; }
      else tip.style.display = 'none';
    });
  }

  private moveTip(e: MouseEvent) {
    const tip = $('tooltip');
    if (tip.style.display !== 'block') return;
    const x = Math.min(window.innerWidth - tip.offsetWidth - 10, e.clientX + 16);
    const y = Math.min(window.innerHeight - tip.offsetHeight - 10, e.clientY + 16);
    tip.style.left = `${x}px`; tip.style.top = `${y}px`;
  }

  /** Nouveau combat ; keepMeter conserve le compteur (salles d'une même clé). */
  setup(b: Battle, keepMeter = false) {
    this.b = b;
    this.logLines = [];
    this.inspected = null;
    this.selected = null;
    if (!keepMeter) this.meter = new Meter();
    this.meterDetail = null;
    $('log').innerHTML = '';
    this.refresh();
  }

  // ───────────────────────── rendu ─────────────────────────
  refresh() {
    if (!this.b) return;
    this.renderTimeline();
    this.renderBoss();
    this.renderParty();
    this.renderInspect();
    this.renderActions();
    this.renderMeter();
    this.renderRun();
  }

  // ───────────────────────── Mythique+ : suivi de la clé ─────────────────────────
  /** Tours écoulés depuis le début de la clé, salle en cours comprise. */
  runTurns(): number {
    const r = this.run!;
    return r.turns + (this.b?.s.outcome === 'ongoing' ? roomTurns(this.b.s) : 0);
  }

  private affixChips(ids: string[]): string {
    return ids.map(id => `<span class="affix" data-tip="${esc(`<b>${AFFIXES[id].name}</b><br>${AFFIXES[id].desc}`)}">${esc(AFFIXES[id].name)}</span>`).join('');
  }

  private timerBar(turns: number): string {
    const lim = DUNGEON.limit;
    const cls = turns > lim ? 'late' : turns <= lim * 0.8 ? 'fast' : 'ok';
    return `<div class="key-bar ${cls}" data-tip="Moins de ${Math.floor(lim * 0.8)} tours : clé +2 · dans la limite : +1 · au-delà : −1">
      <div style="width:${Math.min(100, (turns / lim) * 100)}%"></div><i style="left:80%"></i><span>${turns.toFixed(1)} / ${lim} tours</span></div>`;
  }

  private renderRun() {
    const el = $('mplus');
    const lim = this.b?.s.turnLimit;
    if (!this.run && lim) {
      // campagne : limite de tours (temps de la frise)
      const t = this.b.s.time / TIME_PER_TURN;
      el.style.display = '';
      el.innerHTML = `<div class="key-title">Rituel en cours</div>
        <div class="key-bar ${t > lim ? 'late' : t <= lim * 0.6 ? 'fast' : 'ok'}" data-tip="Au-delà de ${lim} tours, le rituel s’achève : défaite.">
        <div style="width:${Math.min(100, (t / lim) * 100)}%"></div><span>${t.toFixed(1)} / ${lim} tours</span></div>`;
      return;
    }
    if (!this.run) { el.innerHTML = ''; el.style.display = 'none'; return; }
    const r = this.run;
    const downs = r.downs + (this.b?.s.outcome === 'ongoing' ? this.b.s.downs : 0);
    el.style.display = '';
    el.innerHTML = `<div class="key-title">${esc(DUNGEON.name)} <b>+${r.level}</b></div>
      <div class="key-room">Salle ${r.room + 1}/${DUNGEON.rooms.length} — ${esc(ENCOUNTERS[DUNGEON.rooms[r.room]].name)}</div>
      ${this.timerBar(this.runTurns())}
      <div class="key-info"><span data-tip="+${DUNGEON.deathPenalty} tours par héros à terre">À terre : ${downs}</span><span data-tip="+${DUNGEON.wipePenalty} tours par groupe vaincu">Échecs : ${r.wipes}</span></div>
      <div class="affixes">${this.affixChips(r.affixes)}</div>`;
  }

  // ───────────────────────── compteur de dégâts ─────────────────────────
  renderMeter() {
    const el = $('meter');
    const mode = this.meterMode;
    const tabs = (Object.keys(MODE_NAME) as MeterMode[]).map(m => `<button class="m-tab ${m === mode ? 'on' : ''}" data-mmode="${m}">${MODE_NAME[m]}</button>`).join('');
    const unit = (id: string) => this.b.unit(id);
    let body = '';
    const detail = this.meterDetail ? this.meter.data[mode][this.meterDetail] : undefined;
    if (detail) {
      const u = unit(detail.id);
      const lines = Object.entries(detail.by).sort((a, b) => b[1].total - a[1].total);
      const top = lines[0]?.[1].total ?? 1;
      const col = CLASS_COLOR[u?.kind ?? ''] ?? '#888';
      body = `<button class="m-back" data-mback="1">‹ ${esc(u?.name ?? detail.id)} — ${MODE_NAME[mode]} : ${fmt(detail.total)}</button>` + lines.map(([ab, l]) => {
        const tip = `<b>${esc(sourceName(ab))}</b><br>Total ${fmt(l.total)} (${Math.round((100 * l.total) / detail.total)} %)<br>${l.hits} fois · moyenne ${fmt(Math.round(l.total / l.hits))} · max ${fmt(l.max)}${mode !== 'soins' ? `<br>Critiques : ${l.crits} (${Math.round((100 * l.crits) / l.hits)} %)` : ''}`;
        return `<div class="m-row" data-tip="${esc(tip)}"><div class="m-bar" style="width:${(100 * l.total) / top}%;background:${col}"></div>
          <span class="m-name">${esc(sourceName(ab))}</span><span class="m-val">${fmt(l.total)} <small>${Math.round((100 * l.total) / detail.total)} %</small></span></div>`;
      }).join('');
    } else {
      const rows = this.meter.rows(mode);
      const sum = rows.reduce((a, r) => a + r.total, 0) || 1;
      const top = rows[0]?.total ?? 1;
      body = rows.length ? rows.map(r => {
        const u = unit(r.id);
        const pt = this.meter.perTurn(r.id, r.total);
        return `<div class="m-row click" data-mid="${r.id}" data-tip="${esc(`<b>${u?.name ?? r.id}</b> — ${MODE_NAME[mode]}<br>${fmt(r.total)} au total · ${fmt(pt)} par tour · ${Math.round((100 * r.total) / sum)} % du groupe<br><small>Clic : détail par capacité</small>`)}">
          <div class="m-bar" style="width:${(100 * r.total) / top}%;background:${CLASS_COLOR[u?.kind ?? ''] ?? '#888'}"></div>
          <span class="m-name">${u ? `<img src="${PORTRAITS[u.kind]}" alt="">` : ''}${esc(u?.name ?? r.id)}</span>
          <span class="m-val">${fmt(r.total)} <small>(${fmt(pt)}/t · ${Math.round((100 * r.total) / sum)} %)</small></span></div>`;
      }).join('') : '<div class="m-empty">Aucune donnée pour l’instant.</div>';
    }
    el.innerHTML = `<div class="m-head">${tabs}</div><div class="m-body">${body}</div>`;
    el.querySelectorAll<HTMLElement>('[data-mmode]').forEach(b => b.onclick = () => { this.meterMode = b.dataset.mmode as MeterMode; this.meterDetail = null; this.renderMeter(); });
    el.querySelectorAll<HTMLElement>('[data-mid]').forEach(b => b.onclick = () => { this.meterDetail = b.dataset.mid!; $('tooltip').style.display = 'none'; this.renderMeter(); });
    el.querySelectorAll<HTMLElement>('[data-mback]').forEach(b => b.onclick = () => { this.meterDetail = null; this.renderMeter(); });
  }

  /** Récapitulatif du compteur pour l'écran de fin. */
  private meterSummary(): string {
    const heroes = this.b.s.units.filter(u => u.team === 'hero' && !u.pet);
    const cell = (m: MeterMode, id: string) => {
      const t = this.meter.data[m][id]?.total ?? 0;
      const best = Math.max(0, ...heroes.map(h => this.meter.data[m][h.id]?.total ?? 0));
      return `<td class="${t && t === best && m !== 'subis' ? 'best' : ''}">${fmt(t)}<small> ${fmt(this.meter.perTurn(id, t))}/t</small></td>`;
    };
    return `<table class="m-sum"><tr><th></th>${(Object.keys(MODE_NAME) as MeterMode[]).map(m => `<th>${MODE_NAME[m]}</th>`).join('')}</tr>
      ${heroes.map(h => `<tr><td class="m-hero" style="color:${CLASS_COLOR[h.kind]}"><img src="${PORTRAITS[h.kind]}" alt="">${esc(h.name)}</td>${cell('degats', h.id)}${cell('soins', h.id)}${cell('subis', h.id)}</tr>`).join('')}</table>`;
  }

  private portrait(u: Unit, cls = '') {
    return `<div class="portrait ${u.team} ${cls}" data-tip="${esc(this.unitTip(u))}"><img src="${PORTRAITS[u.kind]}" alt=""></div>`;
  }

  private unitTip(u: Unit) {
    const intent = u.intent ? `<br><span class="tip-intent">Intention : ${esc(u.intent.label)}${u.intent.targetId ? ' → ' + esc(this.b.unit(u.intent.targetId)?.name ?? '') : ''}</span>` : '';
    return `<b>${esc(u.name)}</b> · ${u.hp}/${u.maxHp} PV${intent}`;
  }

  private renderTimeline() {
    const items = this.b.forecast(11);
    $('timeline').innerHTML = items.map((it, i) => {
      const u = this.b.unit(it.unitId)!;
      return `<div class="tl-item ${i === 0 ? 'now' : ''}">${this.portrait(u, u.state === 'downed' ? 'downed' : '')}${i === 0 ? '<span class="tl-now">EN COURS</span>' : ''}</div>`;
    }).join('<div class="tl-sep">›</div>');
  }

  private renderBoss() {
    const boss = this.b.s.units.find(u => u.boss && u.state === 'alive');
    const el = $('boss');
    if (!boss) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    const r = boss.rupture!;
    const cast = boss.cast ? `<span class="boss-cast">⚠ ${esc(ABILITIES[boss.cast.abilityId].name)} — ${boss.cast.turnsLeft} tour(s)</span>` : '';
    el.innerHTML = `
      <div class="boss-name">${esc(boss.name)} ${boss.statuses.some(s => s.id === 'enrage') ? '<span class="rage">RAGE</span>' : ''} ${cast}${this.b.s.revivesLeft !== undefined ? `<span class="revives" data-tip="Relèvements restants pour ce boss (Relever et Renaissance du Druide)">Relèvements : ${this.b.s.revivesLeft}</span>` : ''}</div>
      <div class="bar hp" data-tip="Points de vie"><div style="width:${(100 * boss.hp) / boss.maxHp}%"></div><span>${boss.hp} / ${boss.maxHp}</span></div>
      <div class="bar rupture" data-tip="<b>Rupture</b><br>Les contrôles (interruption +40, Ralenti +20) remplissent la jauge.<br>Pleine : la Gardienne devient <b>Vulnérable</b> et son incantation est annulée. C’est le seul moyen d’annuler l’<b>Éruption</b>."><div style="width:${(100 * r.cur) / r.max}%"></div><span>Rupture ${r.cur}/${r.max}</span></div>`;
  }

  private resourceHtml(u: Unit) {
    if (!u.resource) return '';
    const r = RES[u.resource.kind];
    if (r.pips) {
      return `<div class="pips" data-tip="<b>${r.name}</b> ${u.resource.cur}/${u.resource.max}">${Array.from({ length: u.resource.max }, (_, i) => `<i style="${i < u.resource!.cur ? `background:${r.color}` : ''}"></i>`).join('')}</div>`;
    }
    return `<div class="bar res" data-tip="<b>${r.name}</b>"><div style="width:${(100 * u.resource.cur) / u.resource.max}%;background:${r.color}"></div><span>${u.resource.cur}/${u.resource.max}</span></div>`;
  }

  private statusChips(u: Unit) {
    return u.statuses.map(st => {
      const info = STATUS_INFO[st.id];
      const n = st.stacks && st.stacks > 1 ? ` ×${st.stacks}` : '';
      const val = st.id === 'protege' ? ` ${st.value}` : '';
      const turns = st.turns < 50 ? ` · ${st.turns} t.` : '';
      return `<span class="chip" style="--c:${info.color}" data-tip="<b>${info.name}</b>${n}${val}<br>${info.desc}">${info.name}${n}${val}<small>${turns}</small></span>`;
    }).join('');
  }

  private renderParty() {
    const cur = this.b.current();
    const heroes = this.b.s.units.filter(u => u.team === 'hero' && !u.totem);
    $('party').innerHTML = heroes.map(u => {
      const sh = u.statuses.find(s => s.id === 'protege')?.value ?? 0;
      const state = u.state === 'downed' ? `<span class="downed-tag">À TERRE (${u.downedTurns})</span>`
        : u.state === 'dead' ? `<span class="downed-tag">${u.pet ? `RETOUR DANS ${u.aiState.respawn ?? 0}` : 'K.O.'}</span>` : '';
      const armed = u.armed ? `<div class="armed">⟳ ${esc(REACTIONS[u.armed].name)}</div>` : '';
      return `<div class="hero-card ${cur?.id === u.id ? 'active' : ''} ${u.state} ${u.pet ? 'pet' : ''}">
        ${this.portrait(u)}
        <div class="hero-info">
          <div class="hero-name">${esc(u.name)} <small>${SPEC[u.kind] ?? ''}${this.heroTag(u)}</small> ${state}</div>
          <div class="bar hp"><div style="width:${(100 * u.hp) / u.maxHp}%"></div>${sh ? `<div class="shield" style="width:${Math.min(100, (100 * sh) / u.maxHp)}%"></div>` : ''}<span>${u.hp}/${u.maxHp}${sh ? ` ◆${sh}` : ''}</span></div>
          ${this.resourceHtml(u)}
          <div class="chips">${this.statusChips(u)}</div>
          ${armed}
        </div></div>`;
    }).join('') + `
      <div class="momentum" data-tip="<b>Élan d’équipe</b><br>Se remplit avec les bons coups : combos, interruptions, flancs, Rupture.<br>Plein : une <b>action supplémentaire</b> pour le héros actif.">
        <div class="momentum-label">ÉLAN ${this.b.s.momentum}/100</div>
        <div class="bar elan"><div style="width:${this.b.s.momentum}%"></div></div>
      </div>`;
  }

  private renderInspect() {
    const u = this.b.unit(this.inspected) ?? this.b.current();
    const el = $('inspect');
    if (!u) { el.innerHTML = ''; return; }
    const lines: string[] = [];
    if (u.team === 'enemy') {
      if (u.cast) lines.push(`<div class="warn">Incante <b>${esc(ABILITIES[u.cast.abilityId].name)}</b> — ${u.cast.turnsLeft} tour(s)<br><small>${esc(ABILITIES[u.cast.abilityId].desc)}</small></div>`);
      else if (u.intent) {
        const t = this.b.unit(u.intent.targetId);
        lines.push(`<div class="${u.intent.heavy ? 'warn' : 'intent'}">Intention : <b>${esc(u.intent.label)}</b>${t ? ` → ${esc(t.name)}` : ''}<br><small>${esc(ABILITIES[u.intent.abilityId].desc)}</small></div>`);
      }
    }
    el.innerHTML = `
      <div class="insp-head">${this.portrait(u)}<div><div class="insp-name">${esc(u.name)}</div><div class="insp-sub">${u.team === 'hero' ? 'Héros' : u.boss ? 'Boss' : 'Ennemi'} · ${u.hp}/${u.maxHp} PV</div></div></div>
      <div class="stats"><span data-tip="Puissance">⚔ ${u.power}</span><span data-tip="Armure (réduction des dégâts)">⛨ ${Math.round(u.armor * 100)}%</span><span data-tip="Déplacement">➜ ${this.b.effectiveMove(u)}</span>${u.team === 'hero' ? `<span data-tip="Critique">✦ ${u.crit}</span><span data-tip="Hâte">⌚ ${u.haste}</span><span data-tip="Maîtrise">❖ ${u.mastery}</span>` : ''}</div>
      ${lines.join('')}
      ${u.team === 'hero' && (u.talents.length || u.perks.length) ? `<div class="insp-tal">${u.talents.map(t => `<span data-tip="${esc(`<b>${TALENT_BY_ID[t].name}</b><br>${TALENT_BY_ID[t].desc}`)}">${esc(TALENT_BY_ID[t].name)}</span>`).join('')}${u.perks.map(p => `<span class="leg" data-tip="${esc(`<b>${PERKS[p].name}</b><br>${PERKS[p].desc}`)}">${esc(PERKS[p].name)}</span>`).join('')}</div>` : ''}
      <div class="chips">${this.statusChips(u)}</div>`;
  }

  private renderActions() {
    const u = this.b.current();
    const mine = !!u && u.team === 'hero' && this.b.s.outcome === 'ongoing';
    const ab = $('abilities');
    const re = $('reactions');
    if (!mine || !u) {
      ab.innerHTML = `<div class="waiting">${this.b.s.outcome === 'ongoing' ? 'Tour ennemi…' : ''}</div>`;
      re.innerHTML = '';
    } else {
      ab.innerHTML = u.abilities.map((id, i) => {
        const d = this.b.ab(u, id);
        const chk = this.b.canUse(u, id);
        const cd = u.cooldowns[id] ?? 0;
        const cost = d.cost ? `<span class="cost">${d.cost}</span>` : id === 'execution' ? '<span class="cost">PC</span>' : '';
        const tip = `<b>${esc(d.name)}</b> <span class="tier">${TIER[d.tier]}</span><br>${esc(d.desc)}${this.modNotes(u, id)}<br><small>Portée ${d.range}${d.cost ? ` · Coût ${d.cost} ${RES[u.resource!.kind].name}` : ''}${d.cd ? ` · Recharge ${d.cd}` : ''}${d.cast ? ` · Incantation ${d.cast} tour` : ''}</small>${chk.ok ? '' : `<br><span class="warn-t">${esc(chk.reason ?? '')}</span>`}`;
        return `<button class="ability ${this.selected === id ? 'sel' : ''} ${chk.ok && !this.locked ? '' : 'off'}" style="--t:${ABILITY_TINT[u.kind]}" data-ab="${id}" data-tip="${esc(tip)}">
          <span class="key">${i + 1}</span><span class="tierb t${d.tier}">${d.tier}</span>${cost}
          <span class="ab-name">${esc(d.name)}</span>${cd > 0 ? `<span class="cd">${cd}</span>` : ''}</button>`;
      }).join('');
      re.innerHTML = `<div class="re-label">Réaction armée</div>` + u.reactions.map((id, i) => {
        const r = REACTIONS[id];
        const cd = u.cooldowns[id] ?? 0;
        const rc = this.b.reactionCost(u, r);
        const off = cd > 0 || (rc && (u.resource?.cur ?? 0) < rc) || u.statuses.some(s => s.id === 'gele') || (id === 'renaissance' && !!u.aiState.renaissance);
        return `<button class="reaction ${u.armed === id ? 'armed' : ''} ${off || this.locked ? 'off' : ''}" data-re="${id}" data-tip="${esc(`<b>${r.name}</b><br>${r.desc}${this.modNotes(u, id)}<br><small>Se déclenche automatiquement pendant le tour adverse. Une seule réaction par tour.</small>`)}">
          <span class="key">${i === 0 ? 'Q' : 'E'}</span>${esc(r.name)}${cd > 0 ? ` <span class="cd">${cd}</span>` : ''}</button>`;
      }).join('');
    }
    const can = mine && !this.locked;
    $('controls').innerHTML = `
      <button class="ctl ${can && this.b.s.momentum >= 100 && !u!.momentumUsed ? 'elan-ready' : 'off'}" data-ctl="momentum" data-tip="Dépense l’Élan : +1 action">Élan</button>
      <button class="ctl ${can ? '' : 'off'}" data-ctl="auto" data-tip="Le pilote automatique joue ce héros (A)">Auto (A)</button>
      <button class="ctl end ${can ? '' : 'off'}" data-ctl="end" data-tip="Termine le tour (Espace)">Fin du tour ␣</button>
      <div class="ctl-row">
        <button class="ctl small ${this.auto ? 'on' : ''}" data-ctl="fullauto" data-tip="Les héros jouent tout seuls">Combat auto</button>
        <button class="ctl small" data-ctl="speed" data-tip="Vitesse des animations">×${this.speed}</button>
        <button class="ctl small" data-ctl="menu">Menu</button>
      </div>`;
    ab.querySelectorAll<HTMLElement>('[data-ab]').forEach(el => el.onclick = () => this.act.selectAbility(el.dataset.ab!));
    re.querySelectorAll<HTMLElement>('[data-re]').forEach(el => el.onclick = () => this.act.toggleReaction(el.dataset.re!));
    $('controls').querySelectorAll<HTMLElement>('[data-ctl]').forEach(el => el.onclick = () => {
      const c = el.dataset.ctl;
      if (c === 'momentum') this.act.momentum();
      else if (c === 'auto') this.act.autoHero();
      else if (c === 'end') this.act.endTurn();
      else if (c === 'fullauto') this.act.toggleAuto();
      else if (c === 'speed') this.act.toggleSpeed();
      else if (c === 'menu') this.act.menu();
    });
  }

  /** Description d'un talent : le gain, puis le prix sur sa propre ligne. */
  private talentDesc(desc: string): string {
    const [gain, price] = desc.split(' Prix : ');
    return `<small>${esc(gain)}</small>${price ? `<small class="tal-price">Prix : ${esc(price)}</small>` : ''}`;
  }

  /** Talents et objets légendaires qui modifient une capacité. */
  private modNotes(u: Unit, id: string): string {
    const lines = [
      ...u.talents.map(t => TALENT_BY_ID[t]).filter(t => t?.ability === id).map(t => `<span class="tip-talent">Talent — ${esc(t.name)} : ${esc(t.desc)}</span>`),
      ...u.perks.map(p => PERKS[p]).filter(p => p?.ability === id).map(p => `<span class="tip-leg">${esc(p.name)} : ${esc(p.desc)}</span>`),
    ];
    return lines.length ? '<br>' + lines.join('<br>') : '';
  }

  toast(text: string) {
    const t = $('toast');
    t.textContent = text;
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
  }

  // ───────────────────────── journal ─────────────────────────
  log(events: BattleEvent[]) {
    const n = (id?: string | null) => (id ? this.b.unit(id)?.name ?? id : '');
    for (const e of events) {
      let line: string | null = null;
      switch (e.t) {
        case 'ability': line = `<b>${n(e.unitId)}</b> : ${ABILITIES[e.abilityId].name}${e.targetId && e.targetId !== e.unitId ? ` → ${n(e.targetId)}` : ''}`; break;
        case 'damage': line = e.amount > 0 && e.crit ? `<span class="l-crit">Critique ! ${n(e.targetId)} −${e.amount}</span>` : null; break;
        case 'castStart': line = `<span class="l-warn">${n(e.unitId)} incante ${ABILITIES[e.abilityId].name}</span>`; break;
        case 'reaction': line = e.reactionId === 'garde' ? null : `<span class="l-re">⟳ ${n(e.unitId)} : ${REACTIONS[e.reactionId]?.name}</span>`; break;
        case 'interrupt': line = `<span class="l-re">${n(e.targetId)} est interrompu !</span>`; break;
        case 'combo': line = `<span class="l-combo">${e.label}</span>`; break;
        case 'ruptureBreak': line = `<span class="l-combo">RUPTURE ! ${n(e.unitId)} est Vulnérable</span>`; break;
        case 'sanction': line = `${n(e.unitId)} sanctionne ${n(e.targetId)} (zone de contrôle)`; break;
        case 'downed': line = `<span class="l-warn">${n(e.unitId)} est à terre !</span>`; break;
        case 'revive': line = `${n(e.unitId)} est relevé`; break;
        case 'death': line = `<span class="l-death">${n(e.unitId)} ${this.b.unit(e.unitId)?.totem ? 'est détruit' : this.b.unit(e.unitId)?.team === 'hero' ? 'est K.O.' : 'est vaincu'}</span>`; break;
        case 'summon': line = `<span class="l-warn">${n(e.unitId)} surgit des flammes !</span>`; break;
        case 'enrage': line = `<span class="l-warn">${n(e.unitId)} entre en RAGE</span>`; break;
        case 'log': line = `<span class="l-warn">${esc(e.text)}</span>`; break;
        case 'zoneAdd': line = e.zone.kind === 'alerte' ? '<span class="l-warn">Les braseros s’allument : une ligne de feu va jaillir.</span>' : null; break;
      }
      if (line) this.logLines.push(line);
    }
    this.logLines = this.logLines.slice(-80);
    const el = $('log');
    el.innerHTML = this.logLines.map(l => `<div>${l}</div>`).join('');
    el.scrollTop = el.scrollHeight;
  }

  // ───────────────────────── écrans ─────────────────────────
  showMenu() {
    if ((this.run || this.raid) && this.b?.s.outcome === 'ongoing') { this.showPause(); return; }
    if (!this.profile.main) { this.showChampionSelect(); return; }
    const p = this.profile;
    // En campagne, les compagnons arrivent avec l'histoire ; campagne passée : bots offerts à choisir tout de suite
    if (p.freeBots > 0 && p.campaign.skipped) { this.showRecruit(); return; }
    this.champBack = () => this.showMenu();
    const o = $('overlay');
    o.className = 'show';
    const k = this.profile.key;
    const free = heroicUnlocked(p);
    if (!free) this.difficulty = 'normal';
    const ready = this.profile.party.length === PARTY_SIZE && free;
    const inCampaign = !p.campaign.skipped && !!campaignNext(p) && CHAPTERS[(campaignNext(p)?.chapter ?? 1) - 1].ready;
    const lockNote = (what: string, ch: number) => `<div class="lock-note">🔒 ${what} : terminez le chapitre ${ch} de la campagne${CHAPTERS[ch - 1].ready ? '' : ' (à venir)'} ou passez-la.</div>`;
    o.innerHTML = `<div class="menu">
      <h1>Prototype tactique</h1><div class="sub">Culte du feu — trois combats et un donjon Mythique+ · ${goldTxt(this.profile.gold)}</div>
      ${this.accountBar()}
      ${inCampaign ? this.campaignCard() : ''}
      ${free ? '' : lockNote('Combats libres et mode Héroïque', 1)}
      <div class="diff ${free ? '' : 'locked'}">Difficulté :
        <button class="diff-btn ${this.difficulty === 'normal' ? 'on' : ''}" data-diff="normal" data-tip="Ennemis −10 % de PV et de dégâts. Pour découvrir le jeu.">Normal</button>
        <button class="diff-btn ${this.difficulty === 'heroique' ? 'on' : ''}" data-diff="heroique" data-tip="Ennemis +14 % de PV et de dégâts. Pour les groupes rodés.">Héroïque</button>
      </div>
      <div class="party-pick"><span>Groupe (${this.profile.party.length}/${PARTY_SIZE}) :</span>${[this.profile.main!, ...this.profile.bots].map(k => {
        const on = this.profile.party.includes(k);
        const main = k === this.profile.main;
        const tip = main ? `<b>${TEMPLATES[k].name}</b> — votre champion<br>Toujours dans le groupe.`
          : `<b>${TEMPLATES[k].name}</b> — bot<br>Entretien : ${BOT_UPKEEP.combat} Or par combat, ${BOT_UPKEEP.key} par clé.<br>${on ? 'Clic : retirer du groupe' : 'Clic : ajouter au groupe'}`;
        return `<button class="pp ${on ? 'on' : ''} ${main ? 'main' : ''}" data-party="${k}" data-tip="${esc(tip)}"><img src="${PORTRAITS[k]}" alt="">${esc(TEMPLATES[k].name)}<small>${main ? 'Champion' : 'Bot'}</small></button>`;
      }).join('')}${this.friendChips(this.profile.party, 'party')}${p.freeBots > 0 ? '' : `<button class="pp recruit" data-recruit="1" data-tip="Acheter un bot d’une autre classe (${BOT_PRICE} Or)">＋ Recruter</button>`}${this.profile.party.length === PARTY_SIZE || !free ? '' : '<em>Il faut 4 héros : recrutez un bot.</em>'}</div>
      <div class="cards ${ready ? '' : 'locked'}">${Object.values(ENCOUNTERS).map(e => `<button class="card" data-enc="${e.id}"><b>${esc(e.name)}</b><span>${esc(e.subtitle)}</span></button>`).join('')}</div>
      ${mythicUnlocked(p) ? '' : lockNote('Mythique+', 2)}
      <div class="key-card ${ready && mythicUnlocked(p) ? '' : 'locked'}">
        <div class="key-card-head"><b>Mythique+ — ${esc(DUNGEON.name)} <span class="key-lvl">+${k.level}</span></b>
          <span>3 salles à la suite · limite ${DUNGEON.limit} tours · ennemis : base Normal +${Math.round((keyScale(k.level) - 1) * 100)} %${k.best ? ` · record +${k.best}` : ''}</span></div>
        <div class="affixes">${this.affixChips(k.affixes)}</div>
        <div class="key-card-foot"><span>Butin : 2 objets niv. ${dungeonIlvl(k.level)}, +1 dans les temps</span><button class="key-go" data-key="1">Lancer la clé</button></div>
      </div>
      ${raidUnlocked(p) ? '' : lockNote('Raid', 3)}
      ${this.raidCard()}
      ${inCampaign ? '' : this.campaignCard()}
      <button class="champ-link" data-champ="1">
        <span class="champ-link-title">Champions — talents et équipement</span>
        <span class="champ-link-heroes">${[this.profile.main!, ...this.profile.bots].map(k => `<span><img src="${PORTRAITS[k]}" alt="">niv. ${avgIlvl(heroItems(this.profile, k))}</span>`).join('')}</span>
      </button>
      <div class="rules">
        <h3>Comment jouer</h3>
        <ul>
          <li><b>Frise</b> (en haut) : l’ordre des tours. Les actions <b>Rapides</b> vous font rejouer plus tôt, les <b>Lourdes</b> plus tard.</li>
          <li>À votre tour : <b>un déplacement</b> (cases bleues, clic) et <b>une action</b> (touches 1–7), dans l’ordre que vous voulez.</li>
          <li><b>Armez une réaction</b> (Q / E) avant de finir : elle se déclenche seule pendant le tour adverse (interruption, interposition…).</li>
          <li>Les ennemis <b>affichent leurs intentions</b>. Les cases rouges annoncent une attaque : bougez, interrompez ou protégez.</li>
          <li><b>Combos</b> : Exposé → critique, Ralenti ×2 → Gelé → Éclat de glace, Saignement → Exécution, flanc (allié à l’opposé) → critique.</li>
          <li>Le <b>Chasseur</b> gagne de la Traque en alternant tir et corps à corps ; son <b>Fauve</b> agit juste après lui (touche 7 : lui ordonner de garder un allié).</li>
          <li>Le <b>Druide</b> pose des Régénérations : allées au bout, elles <b>fleurissent</b> (+1 Sève) et le Bourgeon saute sur l’allié blessé d’à côté.</li>
          <li>Le Guerrier contrôle sa <b>zone</b> : un ennemi à son contact qui frappe ailleurs ou s’éloigne est sanctionné.</li>
          <li>Clic droit / Échap : annuler · Espace : fin du tour · A : pilote automatique.</li>
        </ul>
      </div></div>`;
    o.querySelectorAll<HTMLElement>('[data-enc]').forEach(el => el.onclick = () => ready && this.act.startEncounter(el.dataset.enc!));
    o.querySelectorAll<HTMLElement>('[data-party]').forEach(el => el.onclick = () => { toggleParty(this.profile, el.dataset.party!); $('tooltip').style.display = 'none'; this.showMenu(); });
    o.querySelectorAll<HTMLElement>('[data-diff]').forEach(el => el.onclick = () => { this.difficulty = el.dataset.diff as Difficulty; this.showMenu(); });
    o.querySelector<HTMLElement>('[data-champ]')!.onclick = () => this.showChampions(this.profile.main!);
    o.querySelector<HTMLElement>('[data-recruit]')?.addEventListener('click', () => this.showRecruit());
    o.querySelector<HTMLElement>('[data-key]')!.onclick = () => ready && mythicUnlocked(p) && this.act.startKey();
    o.querySelectorAll<HTMLElement>('[data-raidpick]').forEach(el => el.onclick = () => { toggleRaid(this.profile, el.dataset.raidpick!); $('tooltip').style.display = 'none'; this.showMenu(); });
    o.querySelector<HTMLElement>('[data-raid]')!.onclick = () => raidUnlocked(p) && raidGroup(this.profile).length === RAID_SIZE && this.act.startRaid();
    o.querySelectorAll<HTMLElement>('[data-camp]').forEach(el => el.onclick = () => { $('tooltip').style.display = 'none'; this.act.startCampaign(el.dataset.camp!); });
    o.querySelector<HTMLElement>('[data-skipcamp]')?.addEventListener('click', () => {
      if (!confirm('Passer la campagne ? Votre champion passe au niveau 10 avec tout son kit et tous les modes sont débloqués. La campagne reste jouable pour l’histoire.')) return;
      skipCampaign(p);
      this.showMenu();
    });
    this.bindAccount(o);
  }

  // ───────────────────────── campagne ─────────────────────────
  /** Carte de la campagne : chapitres, combats (✓ gagné, ▶ suivant, 🔒 verrouillé), niveau du champion. */
  private campaignCard(): string {
    const p = this.profile;
    const next = campaignNext(p);
    const chapters = CHAPTERS.map(ch => {
      const fights = CAMPAIGN.filter(f => f.chapter === ch.n);
      const rows = !ch.ready ? '<div class="camp-soon">À venir</div>' : fights.map(f => {
        const done = p.campaign.done.includes(f.id);
        const isNext = next?.id === f.id;
        const open = done || isNext;
        const tip = `<b>${f.n}. ${esc(f.title)}</b><br>${esc(f.lesson)}<br>${f.size} héros${f.levelUp ? ' · niveau +1' : ''}${done ? '<br>Déjà gagné : rejouable pour l’histoire, sans récompense.' : ''}`;
        return `<button class="camp-fight ${done ? 'done' : ''} ${isNext ? 'next' : ''}" ${open ? `data-camp="${f.id}"` : 'disabled'} data-tip="${esc(tip)}"><i>${done ? '✓' : isNext ? '▶' : '🔒'}</i>${f.n}. ${esc(f.title)}</button>`;
      }).join('');
      return `<div class="camp-ch ${ch.ready ? '' : 'soon'}"><div class="camp-ch-head"><b>Chapitre ${ch.n} — ${esc(ch.title)}</b><span>niveaux ${ch.levels} · débloque ${esc(ch.unlock)}</span></div><div class="camp-fights">${rows}</div></div>`;
    }).join('');
    const go = next && CHAPTERS[next.chapter - 1].ready;
    return `<div class="key-card camp-card">
      <div class="key-card-head"><b>Campagne <span class="key-lvl">Niveau ${p.level} / ${MAX_LEVEL}</span></b>
        <span>${p.campaign.skipped ? 'Campagne passée : tout est débloqué. Les combats restent jouables pour l’histoire.' : 'Le chemin vers l’endgame : chaque victoire fait avancer l’histoire et votre champion gagne des niveaux qui débloquent son kit.'}</span></div>
      ${chapters}
      <div class="key-card-foot">${p.campaign.skipped ? '<span></span>' : '<button class="acc-btn ghost" data-skipcamp="1">Passer la campagne</button>'}${go ? `<button class="key-go" data-camp="${next!.id}">${p.campaign.done.length ? 'Continuer' : 'Commencer'} : ${esc(next!.title)}</button>` : ''}</div>
    </div>`;
  }

  /** Un compagnon rejoint le groupe : le joueur choisit sa classe parmi celles du rôle. */
  showCompanion(f: CampaignFight, role: CompanionRole) {
    const p = this.profile;
    const o = $('overlay');
    o.className = 'show';
    o.innerHTML = `<div class="menu champ">
      <h1>Un compagnon vous rejoint</h1>
      <div class="sub">Ysolde vous adjoint ${COMPANION_ROLE_NAME[role]} pour « ${esc(f.title)} ». Choisissez sa classe : il rejoint votre roster comme bot offert, et vous accompagnera ensuite partout.</div>
      <div class="class-grid">${ROLE_CLASSES[role].filter(k => k !== p.main && !p.bots.includes(k)).map(k => `<button class="class-pick" data-pick="${k}">
        <img src="${PORTRAITS[k]}" alt=""><b>${esc(TEMPLATES[k].name)}</b><span>${SPEC[k]} · ${roleName(k)}</span><small>Offert</small></button>`).join('')}</div>
      <div class="cards"><button class="card" data-back="1"><b>Retour</b></button></div>
    </div>`;
    o.querySelectorAll<HTMLElement>('[data-pick]').forEach(el => el.onclick = () => { if (buyBot(p, el.dataset.pick!)) this.act.startCampaign(f.id); });
    o.querySelector<HTMLElement>('[data-back]')!.onclick = () => this.showMenu();
  }

  /** Bilan d'un combat de campagne : niveau gagné, déblocages, butin. */
  showCampaignEnd(f: CampaignFight, won: boolean, res: CampaignResult) {
    this.champBack = () => this.showMenu();
    const p = this.profile;
    const next = campaignNext(p);
    const nextOk = won && next && CHAPTERS[next.chapter - 1].ready;
    const ups = Array.from({ length: res.levelTo - res.levelFrom }, (_, i) => res.levelFrom + i + 1)
      .map(l => `<div class="level-up"><b>Niveau ${l}</b> — ${esc(LEVEL_TEXT[l])}</div>`).join('');
    const chapter = res.chapterDone ? `<div class="level-up chapter"><b>Chapitre ${res.chapterDone} terminé</b> — débloqué : ${esc(CHAPTERS[res.chapterDone - 1].unlock)}${res.chapterDone === 1 ? ' et les combats libres' : ''}.</div>` : '';
    const o = $('overlay');
    o.className = 'show';
    o.innerHTML = `<div class="menu end ${won ? 'victory' : 'defeat'}">
      <h1>${won ? 'Victoire' : 'Défaite'}</h1>
      <div class="sub">Chapitre ${f.chapter} · combat ${f.n} — ${esc(f.title)}. ${won ? (res.first ? `Remporté en ${this.b.s.turn} tours.` : 'Déjà gagné : pas de récompense cette fois.') : 'Le groupe est tombé. Adaptez votre stratégie et réessayez.'}</div>
      ${ups}${chapter}
      ${this.goldLine(res.gold)}
      ${this.meterSummary()}
      ${res.loot.length ? `<h3 class="loot-title">Butin</h3><div class="loot">${res.loot.map(it => this.itemCard(it, ` · pour ${esc(TEMPLATES[it.cls].name)}`)).join('')}</div>` : ''}
      <div class="cards">${nextOk ? `<button class="card" data-camp="${next!.id}"><b>Combat suivant</b><span>${esc(next!.title)}</span></button>` : ''}
        <button class="card" data-retry="1"><b>${won ? 'Rejouer' : 'Réessayer'}</b></button>
        ${res.loot.length || ups ? '<button class="card" data-champ="1"><b>Champions</b><span>Talents et butin</span></button>' : ''}
        <button class="card" data-menu="1"><b>Menu</b></button></div></div>`;
    o.querySelector<HTMLElement>('[data-camp]')?.addEventListener('click', () => this.act.startCampaign(next!.id));
    o.querySelector<HTMLElement>('[data-retry]')!.onclick = () => this.act.startCampaign(f.id);
    o.querySelector<HTMLElement>('[data-champ]')?.addEventListener('click', () => this.showChampions(p.main!));
    o.querySelector<HTMLElement>('[data-menu]')!.onclick = () => this.act.menu();
  }

  /** Carte du raid : groupe de 6 (champion, bots, renforts −20 %), récompenses. */
  private raidCard(): string {
    const p = this.profile;
    const g = raidGroup(p);
    const ready = g.length === RAID_SIZE;
    const renforts = g.filter(k => isRenfort(p, k)).length;
    const chips = [p.main!, ...p.bots, ...HERO_KINDS.filter(k => isRenfort(p, k)), ...Object.keys(p.friendCopies)].map(k => {
      if (p.friendCopies[k]) return this.friendChips(g, 'raidpick', [k]);
      const on = g.includes(k);
      const main = k === p.main;
      const ren = isRenfort(p, k);
      const blocked = !on && (g.length >= RAID_SIZE || (ren && renforts >= maxRenforts(p)));
      const tag = main ? 'Champion' : ren ? 'Renfort −20 %' : 'Bot';
      const tip = main ? `<b>${TEMPLATES[k].name}</b> — votre champion`
        : ren ? `<b>${TEMPLATES[k].name}</b> — renfort temporaire<br>Gratuit, statistiques −20 %. Possible tant que vous avez moins de 5 bots (${maxRenforts(p)} place${maxRenforts(p) > 1 ? 's' : ''}).`
        : `<b>${TEMPLATES[k].name}</b> — bot<br>Entretien : ${BOT_UPKEEP.raidBoss} Or par boss tenté.`;
      return `<button class="pp ${on ? 'on' : ''} ${main ? 'main' : ''} ${ren ? 'renfort' : ''} ${blocked ? 'off' : ''}" data-raidpick="${k}" data-tip="${esc(tip)}"><img src="${PORTRAITS[k]}" alt="">${esc(TEMPLATES[k].name)}<small>${tag}</small></button>`;
    }).join('');
    const last = RAID_REWARDS[RAID_REWARDS.length - 1];
    return `<div class="key-card raid-card ${ready && raidUnlocked(p) ? '' : 'locked'}">
        <div class="key-card-head"><b>Raid — ${esc(RAID.name)} <span class="key-lvl">6 héros</span></b>
          <span>${RAID.bosses.map(e => esc(e.name)).join(' · ')} — à la suite, Normal. Un échec fait recommencer le boss en cours.</span></div>
        <div class="party-pick"><span>Groupe (${g.length}/${RAID_SIZE}) :</span>${chips}${ready ? '' : '<em>Il faut 6 héros.</em>'}</div>
        <div class="key-card-foot"><span>Butin : 1 objet niv. ${RAID_REWARDS[0].ilvl} et ${RAID_REWARDS[0].gold} Or par boss ; dernier boss : ${last.count} objets niv. ${last.ilvl}, ${last.gold} Or, légendaire possible</span><button class="key-go" data-raid="1">Lancer le raid</button></div>
      </div>`;
  }

  // ───────────────────────── champion principal et bots ─────────────────────────
  /** Choix (ou changement) du champion principal. */
  showChampionSelect() {
    const p = this.profile;
    const o = $('overlay');
    o.className = 'show';
    const change = !!p.main;
    o.innerHTML = `<div class="menu champ">
      <h1>${change ? 'Changer de champion' : 'Votre champion'}</h1>
      <div class="sub">${change
        ? 'Le nouveau champion repart avec l’équipement de départ : les objets de l’ancienne et de la nouvelle classe sont perdus. L’Or, les bots et le record Mythique+ sont conservés. Si la classe choisie était un bot, votre ancien champion prend sa place.'
        : 'Choisissez la classe que vous ferez progresser : le butin lui est réservé. Les autres places du groupe sont tenues par des bots.'}</div>
      ${change ? '' : this.accountBar()}
      <div class="class-grid">${HERO_KINDS.map(k => `<button class="class-pick ${k === p.main ? 'on' : ''}" data-main="${k}" ${k === p.main ? 'disabled' : ''}>
        <img src="${PORTRAITS[k]}" alt=""><b>${esc(TEMPLATES[k].name)}</b><span>${SPEC[k]} · ${roleName(k)}</span>
        ${p.bots.includes(k) ? '<small>Bot de votre roster</small>' : k === p.main ? '<small>Champion actuel</small>' : ''}</button>`).join('')}</div>
      ${change ? '<div class="cards"><button class="card" data-back="1"><b>Retour</b></button></div>' : ''}
    </div>`;
    o.querySelectorAll<HTMLElement>('[data-main]').forEach(el => el.onclick = () => {
      const k = el.dataset.main!;
      if (change && !confirm(`Prendre le ${TEMPLATES[k].name} comme champion ? L’équipement repart du niveau de départ.`)) return;
      chooseMain(p, k);
      this.champKind = k;
      this.showMenu();
    });
    o.querySelector<HTMLElement>('[data-back]')?.addEventListener('click', () => this.showChampions(p.main!));
    this.bindAccount(o);
  }

  /** Recrutement : bots offerts au départ, puis achat avec l'Or. */
  showRecruit() {
    const p = this.profile;
    const o = $('overlay');
    o.className = 'show';
    const free = p.freeBots > 0;
    o.innerHTML = `<div class="menu champ">
      <h1>Recrutement</h1>
      <div class="sub">${free
        ? `Choisissez encore <b>${p.freeBots} bot${p.freeBots > 1 ? 's' : ''} offert${p.freeBots > 1 ? 's' : ''}</b> pour compléter votre groupe.`
        : `Un bot coûte ${BOT_PRICE} Or, puis ${BOT_UPKEEP.combat} Or par combat et ${BOT_UPKEEP.key} par clé. Vous avez ${goldTxt(p.gold)}.`}
        Ses statistiques suivent le niveau d’objet de votre champion (−10 %) ; vous choisissez ses talents.</div>
      <div class="class-grid">${HERO_KINDS.filter(k => k !== p.main).map(k => {
        const owned = p.bots.includes(k);
        const can = canBuyBot(p, k);
        return `<button class="class-pick ${owned ? 'on' : ''}" data-buy="${k}" ${owned || !can ? 'disabled' : ''}>
          <img src="${PORTRAITS[k]}" alt=""><b>${esc(TEMPLATES[k].name)}</b><span>${SPEC[k]} · ${roleName(k)}</span>
          <small>${owned ? 'Dans votre roster' : free ? 'Offert' : `${BOT_PRICE} Or`}</small></button>`;
      }).join('')}</div>
      ${free ? '' : '<div class="cards"><button class="card" data-back="1"><b>Retour</b></button></div>'}
    </div>`;
    o.querySelectorAll<HTMLElement>('[data-buy]').forEach(el => el.onclick = () => {
      if (!buyBot(p, el.dataset.buy!)) return;
      $('tooltip').style.display = 'none';
      if (free && p.freeBots === 0) this.showMenu(); else this.showRecruit();
    });
    o.querySelector<HTMLElement>('[data-back]')?.addEventListener('click', () => this.showMenu());
  }

  private goldLine(g: GoldResult): string {
    return `<div class="gold-line">+${fmt(g.gains)} Or${g.upkeep ? ` · entretien des bots −${fmt(g.upkeep)}` : ''} → ${goldTxt(g.gold)}</div>`;
  }

  // ───────────────────────── Mythique+ : écrans ─────────────────────────
  private showPause() {
    const o = $('overlay');
    o.className = 'show';
    if (this.raid) {
      o.innerHTML = `<div class="menu">
        <h1>Pause</h1><div class="sub">${esc(RAID.name)} en cours — boss ${this.raid.boss + 1} / ${RAID.bosses.length}.</div>
        <div class="cards"><button class="card" data-resume="1"><b>Reprendre</b></button>
        <button class="card" data-leave="1"><b>Quitter le raid</b><span>Le butin déjà gagné est conservé.</span></button></div></div>`;
      o.querySelector<HTMLElement>('[data-resume]')!.onclick = () => this.hideOverlay();
      o.querySelector<HTMLElement>('[data-leave]')!.onclick = () => this.act.leaveRaid();
      return;
    }
    o.innerHTML = `<div class="menu">
      <h1>Pause</h1><div class="sub">${esc(DUNGEON.name)} +${this.run!.level} en cours — ${this.runTurns().toFixed(1)} / ${DUNGEON.limit} tours.</div>
      <div class="cards"><button class="card" data-resume="1"><b>Reprendre</b></button>
      <button class="card" data-abandon="1"><b>Abandonner la clé</b><span>La clé perd un niveau.</span></button></div></div>`;
    o.querySelector<HTMLElement>('[data-resume]')!.onclick = () => this.hideOverlay();
    o.querySelector<HTMLElement>('[data-abandon]')!.onclick = () => this.act.abandonKey();
  }

  /** Entre deux salles : PV et ressources remis à neuf, talents et équipement modifiables. */
  showRoomClear() {
    const r = this.run!;
    this.champBack = () => this.showRoomClear();
    const o = $('overlay');
    o.className = 'show';
    o.innerHTML = `<div class="menu end victory">
      <h1>Salle terminée</h1>
      <div class="sub">${esc(ENCOUNTERS[DUNGEON.rooms[r.room - 1]].name)} nettoyé. Le groupe reprend son souffle : PV et ressources remis à neuf.</div>
      ${this.timerBar(r.turns)}
      ${this.meterSummary()}
      <div class="cards"><button class="card" data-next="1"><b>Salle suivante</b><span>${esc(ENCOUNTERS[DUNGEON.rooms[r.room]].name)}</span></button>
      <button class="card" data-champ="1"><b>Champions</b><span>Talents et équipement</span></button>
      <button class="card" data-abandon="1"><b>Abandonner</b><span>Clé −1</span></button></div></div>`;
    o.querySelector<HTMLElement>('[data-next]')!.onclick = () => this.act.startRoom();
    o.querySelector<HTMLElement>('[data-champ]')!.onclick = () => this.showChampions();
    o.querySelector<HTMLElement>('[data-abandon]')!.onclick = () => this.act.abandonKey();
  }

  /** Le groupe est tombé : on recommence la salle, avec la pénalité de temps. */
  showWipe() {
    const r = this.run!;
    this.champBack = () => this.showWipe();
    const o = $('overlay');
    o.className = 'show';
    o.innerHTML = `<div class="menu end defeat">
      <h1>Groupe vaincu</h1>
      <div class="sub">+${DUNGEON.wipePenalty} tours de pénalité. Le chrono continue : recommencez la salle ou abandonnez la clé.</div>
      ${this.timerBar(r.turns)}
      ${this.meterSummary()}
      <div class="cards"><button class="card" data-retry="1"><b>Recommencer la salle</b><span>${esc(ENCOUNTERS[DUNGEON.rooms[r.room]].name)}</span></button>
      <button class="card" data-champ="1"><b>Champions</b><span>Talents et équipement</span></button>
      <button class="card" data-abandon="1"><b>Abandonner</b><span>Clé −1</span></button></div></div>`;
    o.querySelector<HTMLElement>('[data-retry]')!.onclick = () => this.act.startRoom();
    o.querySelector<HTMLElement>('[data-champ]')!.onclick = () => this.showChampions();
    o.querySelector<HTMLElement>('[data-abandon]')!.onclick = () => this.act.abandonKey();
  }

  /** Clé terminée : temps, évolution de la clé, butin. */
  showKeyEnd(r: KeyRun, res: KeyResult) {
    this.champBack = () => this.showMenu();
    const o = $('overlay');
    o.className = 'show';
    const change = res.to === res.from ? 'Clé inchangée' : res.delta > 0 ? `Clé améliorée de ${res.delta} niveau${res.delta > 1 ? 'x' : ''}` : 'Clé dégradée d’un niveau';
    o.innerHTML = `<div class="menu end ${res.inTime ? 'victory' : 'defeat'}">
      <h1>${res.inTime ? 'Dans les temps !' : 'Hors délai'}</h1>
      <div class="sub">${esc(DUNGEON.name)} +${r.level} terminé en ${r.turns.toFixed(1)} tours (limite ${DUNGEON.limit}) · ${r.downs} à terre · ${r.wipes} échec${r.wipes > 1 ? 's' : ''}.<br>
        ${change} : <b class="key-lvl">+${res.from}</b> → <b class="key-lvl">+${res.to}</b>, nouveaux affixes : ${this.profile.key.affixes.map(a => AFFIXES[a].name).join(', ')}.</div>
      ${this.timerBar(r.turns)}
      ${this.goldLine(res.gold)}
      ${this.meterSummary()}
      <h3 class="loot-title">Butin</h3><div class="loot">${res.loot.map(it => this.itemCard(it, ` · pour ${esc(TEMPLATES[it.cls].name)}`)).join('')}</div>
      <div class="cards"><button class="card" data-key="1"><b>Lancer la clé +${res.to}</b></button><button class="card" data-champ="1"><b>Champions</b><span>Équiper le butin</span></button><button class="card" data-menu="1"><b>Menu</b></button></div></div>`;
    o.querySelector<HTMLElement>('[data-key]')!.onclick = () => this.act.startKey();
    o.querySelector<HTMLElement>('[data-champ]')!.onclick = () => this.showChampions(res.loot[0]?.cls);
    o.querySelector<HTMLElement>('[data-menu]')!.onclick = () => this.act.menu();
  }

  // ───────────────────────── raid : écrans ─────────────────────────
  private raidSteps(r: RaidRun, done: boolean): string {
    return `<div class="raid-steps">${RAID.bosses.map((e, i) => `<span class="${i < r.boss || done ? 'done' : i === r.boss ? 'cur' : ''}">${i + 1}. ${esc(e.name)}</span>`).join('')}</div>`;
  }

  /** Boss vaincu : butin, Or, puis boss suivant (PV et ressources à neuf). */
  showRaidBossClear(index: number, loot: Item[], gold: GoldResult) {
    const r = this.raid!;
    this.champBack = () => this.showRaidBossClear(index, loot, gold);
    const o = $('overlay');
    o.className = 'show';
    o.innerHTML = `<div class="menu end victory">
      <h1>${esc(RAID.bosses[index].name)} vaincu${index === 1 ? 'e' : ''}</h1>
      <div class="sub">Le groupe reprend son souffle : PV et ressources remis à neuf.</div>
      ${this.raidSteps(r, false)}
      ${this.goldLine(gold)}
      ${this.meterSummary()}
      <h3 class="loot-title">Butin</h3><div class="loot">${loot.map(it => this.itemCard(it, ` · pour ${esc(TEMPLATES[it.cls].name)}`)).join('')}</div>
      <div class="cards"><button class="card" data-next="1"><b>Boss suivant</b><span>${esc(RAID.bosses[r.boss].name)}</span></button>
      <button class="card" data-champ="1"><b>Champions</b><span>Équiper le butin</span></button>
      <button class="card" data-leave="1"><b>Quitter le raid</b></button></div></div>`;
    o.querySelector<HTMLElement>('[data-next]')!.onclick = () => this.act.startRaidBoss();
    o.querySelector<HTMLElement>('[data-champ]')!.onclick = () => this.showChampions(loot[0]?.cls);
    o.querySelector<HTMLElement>('[data-leave]')!.onclick = () => this.act.leaveRaid();
  }

  /** Le groupe est tombé : le boss en cours recommence (aucune autre pénalité que l'entretien). */
  showRaidWipe(gold: GoldResult) {
    const r = this.raid!;
    this.champBack = () => this.showRaidWipe(gold);
    const o = $('overlay');
    o.className = 'show';
    o.innerHTML = `<div class="menu end defeat">
      <h1>Groupe vaincu</h1>
      <div class="sub">${esc(RAID.bosses[r.boss].name)} vous a eus. Changez de placement, de talents ou de groupe, puis retentez.</div>
      ${this.raidSteps(r, false)}
      ${this.goldLine(gold)}
      ${this.meterSummary()}
      <div class="cards"><button class="card" data-retry="1"><b>Retenter le boss</b><span>${esc(RAID.bosses[r.boss].name)}</span></button>
      <button class="card" data-champ="1"><b>Champions</b><span>Talents et équipement</span></button>
      <button class="card" data-leave="1"><b>Quitter le raid</b></button></div></div>`;
    o.querySelector<HTMLElement>('[data-retry]')!.onclick = () => this.act.startRaidBoss();
    o.querySelector<HTMLElement>('[data-champ]')!.onclick = () => this.showChampions();
    o.querySelector<HTMLElement>('[data-leave]')!.onclick = () => this.act.leaveRaid();
  }

  /** Fin du raid (terminé ou quitté) : bilan et butin cumulés. */
  showRaidEnd(r: RaidRun, complete: boolean) {
    this.champBack = () => this.showMenu();
    const o = $('overlay');
    o.className = 'show';
    const g: GoldResult = { gains: r.gains, upkeep: r.upkeep, gold: this.profile.gold };
    o.innerHTML = `<div class="menu end ${complete ? 'victory' : 'defeat'}">
      <h1>${complete ? 'Raid terminé !' : 'Raid quitté'}</h1>
      <div class="sub">${esc(RAID.name)} : ${complete ? RAID.bosses.length : r.boss} boss vaincu${r.boss > 1 || complete ? 's' : ''} · ${r.downs} à terre · ${r.wipes} échec${r.wipes > 1 ? 's' : ''}.</div>
      ${this.raidSteps(r, complete)}
      ${this.goldLine(g)}
      ${complete ? this.meterSummary() : ''}
      ${r.loot.length ? `<h3 class="loot-title">Butin du raid</h3><div class="loot">${r.loot.map(it => this.itemCard(it, ` · pour ${esc(TEMPLATES[it.cls].name)}`)).join('')}</div>` : ''}
      <div class="cards"><button class="card" data-champ="1"><b>Champions</b><span>Équiper le butin</span></button><button class="card" data-menu="1"><b>Menu</b></button></div></div>`;
    o.querySelector<HTMLElement>('[data-champ]')!.onclick = () => this.showChampions(r.loot[0]?.cls);
    o.querySelector<HTMLElement>('[data-menu]')!.onclick = () => this.act.menu();
  }

  // ───────────────────────── champions : talents et équipement ─────────────────────────
  private heroStats(kind: string, items: Item[], f = 1) {
    const t = TEMPLATES[kind];
    const g = gearTotals(items);
    const r = (v: number) => Math.round(v * f);
    return { hp: r(t.hp + g.hp), power: r(t.power + g.power), armor: Math.max(t.armor, g.armor), crit: r(g.crit), haste: r(g.haste), mastery: r(g.mastery), versa: r(g.versa) };
  }

  private itemLines(it: Item): string {
    const l: string[] = [];
    if (it.power) l.push(`+${it.power} Puissance`);
    if (it.hp) l.push(`+${it.hp} PV`);
    if (it.armor) l.push(`Armure ${ARMOR_TYPE[it.cls].name} (${Math.round(it.armor * 100)} %)`);
    for (const [k, v] of Object.entries(it.stats)) if (v) l.push(`+${v} ${SEC_NAME[k as SecStat]}`);
    return l.join(' · ');
  }

  itemCard(it: Item, extra = ''): string {
    const r = RARITY[it.rarity];
    const perk = it.perk ? `<div class="it-perk ${PERKS[it.perk].legendary ? 'leg' : ''}">${esc(PERKS[it.perk].name)} : ${esc(PERKS[it.perk].desc)}</div>` : '';
    return `<div class="item" style="--r:${r.color}">
      <div class="it-name">${esc(it.name)}</div>
      <div class="it-sub">${SLOT_NAME[it.slot]} · niv. ${it.ilvl} · ${r.name}${extra}</div>
      <div class="it-stats">${this.itemLines(it)}</div>${perk}</div>`;
  }

  private compare(it: Item): string {
    const cur = equippedItems(this.profile, it.cls).find(i => i.slot === it.slot);
    const a = gearTotals(cur ? [cur] : []);
    const b = gearTotals([it]);
    const names: Record<string, string> = { power: 'Puissance', hp: 'PV', crit: 'Critique', haste: 'Hâte', mastery: 'Maîtrise', versa: 'Polyvalence' };
    const diff = Object.keys(names).map(k => [k, b[k as keyof typeof b] - a[k as keyof typeof a]] as const).filter(([, d]) => d !== 0)
      .map(([k, d]) => `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d} ${names[k]}</span>`);
    return `<b>Comparé à :</b> ${esc(cur?.name ?? 'rien')}<br>${diff.join(' · ') || 'Identique'}`;
  }

  showChampions(kind = this.champKind) {
    const p = this.profile;
    if (kind !== p.main && !p.bots.includes(kind)) kind = p.main!;
    this.champKind = kind;
    const isMain = kind === p.main;
    const o = $('overlay');
    o.className = 'show';
    const eq = heroItems(p, kind);
    const st = this.heroStats(kind, eq, isMain ? 1 : 0.9);
    const stat = (label: string, v: string | number, tip: string) => `<div class="st" data-tip="${esc(tip)}"><span>${label}</span><b>${v}</b></div>`;
    const bag = isMain ? p.items.filter(i => i.cls === kind && !isEquipped(p, i)).sort((a, b) => b.ilvl - a.ilvl) : [];
    const others = isMain ? p.items.filter(i => i.cls !== kind) : [];
    const sellBtn = (it: Item) => `<button class="btn-x" data-sell="${it.uid}" data-tip="Vendre : +${sellPrice(it)} Or">${sellPrice(it)} Or</button>`;
    const talents = TALENTS[kind].map((rank, ri) => `<div class="tal-rank ${p.level < TALENT_LEVELS[ri] ? 'tal-locked' : ''}"><div class="tal-label">Rang ${ri + 1} — ${['Ressource', 'Contrôle ou protection', 'Cible unique ou groupe'][ri]}${p.level < TALENT_LEVELS[ri] ? ` <em>🔒 Niveau ${TALENT_LEVELS[ri]}</em>` : ''}</div>${rank.map(t => {
      const on = p.talents[kind][ri] === t.id;
      return `<button class="tal ${on ? 'on' : ''}" data-tal="${ri}:${t.id}"><b>${esc(t.name)}</b>${this.talentDesc(t.desc)}<em>Modifie : ${esc(ABILITIES[t.ability]?.name ?? REACTIONS[t.ability]?.name ?? '')}</em></button>`;
    }).join('')}</div>`).join('');
    o.innerHTML = `<div class="menu champ">
      <h1>Champions</h1>
      <div class="sub">${p.level < MAX_LEVEL ? `Niveau ${p.level} / ${MAX_LEVEL} : la campagne débloque le reste du kit. ` : ''}Talents modifiables à volonté hors combat. Le butin des victoires, réservé à votre champion, arrive dans le sac. ${goldTxt(p.gold)}</div>
      <div class="champ-tabs">${[p.main!, ...p.bots].map(k => `<button class="champ-tab ${k === kind ? 'on' : ''}" data-kind="${k}"><img src="${PORTRAITS[k]}" alt=""><span>${esc(TEMPLATES[k].name)}<small>${k === p.main ? 'Champion' : 'Bot'} · niv. ${avgIlvl(heroItems(p, k))}</small></span></button>`).join('')}</div>
      <div class="champ-body">
        <div class="champ-col">
          <h3>Statistiques</h3>
          <div class="stats-grid">
            ${stat('PV', st.hp, 'Points de vie (Endurance)')}
            ${stat('Puissance', st.power, 'Augmente tous vos dégâts, soins et boucliers')}
            ${stat('Armure', `${Math.round(st.armor * 100)} %`, 'Réduit les dégâts subis')}
            ${stat('Critique', st.crit, 'Puissance des critiques et petite chance de critique hors conditions')}
            ${stat('Hâte', st.haste, 'Réduit le coût en temps des actions (rendements décroissants)')}
            ${stat('Maîtrise', st.mastery, 'Amplifie la mécanique signature de la spé')}
            ${stat('Polyvalence', st.versa, 'Augmente dégâts et soins, réduit les dégâts subis')}
          </div>
          <h3>Équipement</h3>
          ${isMain ? SLOTS.map(sl => { const it = eq.find(i => i.slot === sl); return it ? this.itemCard(it) : `<div class="item empty">${SLOT_NAME[sl]} : vide</div>`; }).join('')
    : `<div class="item empty">Bot : équipement standard calé sur votre champion (niv. ${avgIlvl(eq)}), statistiques −10 %. Rien à gérer.</div>`}
        </div>
        <div class="champ-col"><h3>Talents</h3>${talents}</div>
        ${isMain ? `<div class="champ-col"><h3>Sac (${bag.length})</h3>
          <div class="bag">${bag.length ? bag.map(it => `<div class="bag-row" data-tip="${esc(this.compare(it))}">${this.itemCard(it)}<div class="bag-btns"><button class="btn-eq" data-eq="${it.uid}">Équiper</button>${sellBtn(it)}</div></div>`).join('') : '<div class="empty-bag">Remportez des combats pour obtenir du butin.</div>'}</div>
          ${others.length ? `<h3>Autres classes (${others.length}) — à vendre</h3><div class="bag">${others.map(it => `<div class="bag-row">${this.itemCard(it, ` · ${esc(TEMPLATES[it.cls].name)}`)}<div class="bag-btns">${sellBtn(it)}</div></div>`).join('')}</div>` : ''}
        </div>` : ''}
      </div>
      <div class="cards"><button class="card" data-back="1"><b>Retour</b></button><button class="card small-card" data-switch="1"><span>Changer de champion</span></button><button class="card small-card" data-reset="1"><span>Réinitialiser le profil</span></button></div>
    </div>`;
    o.querySelectorAll<HTMLElement>('[data-kind]').forEach(el => el.onclick = () => this.showChampions(el.dataset.kind!));
    o.querySelectorAll<HTMLElement>('[data-tal]').forEach(el => el.onclick = () => {
      const [ri, id] = el.dataset.tal!.split(':');
      chooseTalent(p, kind, Number(ri), id);
      this.showChampions(kind);
    });
    o.querySelectorAll<HTMLElement>('[data-eq]').forEach(el => el.onclick = () => { equip(p, el.dataset.eq!); $('tooltip').style.display = 'none'; this.showChampions(kind); });
    o.querySelectorAll<HTMLElement>('[data-sell]').forEach(el => el.onclick = () => { sell(p, el.dataset.sell!); $('tooltip').style.display = 'none'; this.showChampions(kind); });
    o.querySelector<HTMLElement>('[data-switch]')!.onclick = () => (this.run ? this.toast('Impossible pendant une clé') : this.raid ? this.toast('Impossible pendant un raid') : this.showChampionSelect());
    o.querySelector<HTMLElement>('[data-back]')!.onclick = () => this.champBack();
    o.querySelector<HTMLElement>('[data-reset]')!.onclick = () => {
      if (confirm('Réinitialiser le profil (champion, bots, Or, talents, équipement et sac) ?')) { this.profile = resetProfile(); this.run = null; this.raid = null; this.showMenu(); }
    };
  }

  showEnd(outcome: 'victory' | 'defeat', loot: Item[] = [], gold?: GoldResult) {
    this.champBack = () => this.showMenu();
    const o = $('overlay');
    o.className = 'show';
    const id = this.b.s.encounterId;
    o.innerHTML = `<div class="menu end ${outcome}">
      <h1>${outcome === 'victory' ? 'Victoire' : 'Défaite'}</h1>
      <div class="sub">${outcome === 'victory' ? `Combat remporté en ${this.b.s.turn} tours` : 'Votre groupe est tombé. Adaptez votre stratégie'} — difficulté ${DIFFICULTY[this.b.s.difficulty].name}.</div>
      ${gold ? this.goldLine(gold) : ''}
      ${this.meterSummary()}
      ${loot.length ? `<h3 class="loot-title">Butin</h3><div class="loot">${loot.map(it => this.itemCard(it, ` · pour ${esc(TEMPLATES[it.cls].name)}`)).join('')}</div>` : ''}
      <div class="cards"><button class="card" data-enc="${id}"><b>Rejouer</b></button>${loot.length ? '<button class="card" data-champ="1"><b>Champions</b><span>Équiper le butin</span></button>' : ''}<button class="card" data-menu="1"><b>Menu</b></button></div></div>`;
    o.querySelector<HTMLElement>('[data-enc]')!.onclick = () => this.act.startEncounter(id);
    const ch = o.querySelector<HTMLElement>('[data-champ]');
    if (ch) ch.onclick = () => this.showChampions(loot[0]?.cls);
    o.querySelector<HTMLElement>('[data-menu]')!.onclick = () => this.act.menu();
  }

  // ───────────────────────── en ligne : compte, amis, fiches, classement ─────────────────────────
  /** Étiquette d'un héros dans le panneau : bot, ami ou renfort. */
  private heroTag(u: Unit): string {
    const p = this.profile;
    if (u.pet || !p?.main || u.team !== 'hero' || u.id === p.main) return '';
    if (p.friendCopies[u.id]) return ' · ami';
    return this.raid && isRenfort(p, u.id) ? ' · renfort' : ' · bot';
  }

  /** Puces des champions d'amis recrutés (groupe de donjon ou de raid). */
  private friendChips(group: string[], attr: 'party' | 'raidpick', keys = Object.keys(this.profile.friendCopies)): string {
    const p = this.profile;
    const used = friendIds(p, group).length;
    return keys.map(k => {
      const c = p.friendCopies[k];
      const on = group.includes(k);
      const size = attr === 'party' ? PARTY_SIZE : RAID_SIZE;
      const full = !on && (used >= MAX_FRIENDS || group.length >= size);
      const ilvl = avgIlvl(c.items);
      const cap = friendCap(p);
      const tip = `<b>${esc(c.pseudo)}</b> — ${TEMPLATES[c.cls].name}, champion d'ami<br>Copie figée du ${new Date(c.copiedAt).toLocaleDateString('fr-FR')} · niv. ${ilvl}${ilvl > cap ? ` (plafonné à ${cap})` : ''}<br>Entretien comme un bot ; ${esc(c.pseudo)} reçoit 5 Or par sortie.<br>${full ? (used >= MAX_FRIENDS ? `${MAX_FRIENDS} amis au plus par sortie` : 'Groupe complet') : on ? 'Clic : retirer du groupe' : 'Clic : ajouter au groupe'}`;
      return `<button class="pp friend ${on ? 'on' : ''} ${full ? 'off' : ''}" data-${attr}="${k}" data-tip="${esc(tip)}"><img src="${PORTRAITS[c.cls]}" alt="">${esc(c.pseudo)}<small>Ami · ${esc(TEMPLATES[c.cls].name)}</small></button>`;
    }).join('');
  }

  private accountBar(): string {
    const on = this.online;
    if (!on?.available) return '';
    const note = on.notice ? `<div class="notice">${esc(on.notice)}</div>` : '';
    on.notice = null;
    if (!on.session) return `<div class="account"><button class="acc-btn" data-login="1">Se connecter / créer un compte</button><span>pour retrouver vos amis, leur fiche et le classement</span></div>${note}`;
    return `<div class="account"><span>Connecté : <b>${esc(on.session.pseudo)}</b></span>
      <button class="acc-btn" data-friends="1">Amis</button><button class="acc-btn" data-board="1">Classement</button><button class="acc-btn" data-me="1">Ma fiche</button><button class="acc-btn ghost" data-logout="1">Déconnexion</button></div>${note}`;
  }

  private bindAccount(o: HTMLElement) {
    o.querySelector<HTMLElement>('[data-login]')?.addEventListener('click', () => this.showLogin());
    o.querySelector<HTMLElement>('[data-friends]')?.addEventListener('click', () => void this.showFriends());
    o.querySelector<HTMLElement>('[data-board]')?.addEventListener('click', () => void this.showLeaderboard());
    o.querySelector<HTMLElement>('[data-me]')?.addEventListener('click', () => void this.showPlayer(this.online!.session!.id));
    o.querySelector<HTMLElement>('[data-logout]')?.addEventListener('click', () => void this.online!.logout().then(() => this.showMenu()));
  }

  private onlineScreen(title: string, body: string) {
    const o = $('overlay');
    o.className = 'show';
    o.innerHTML = `<div class="menu online"><h1>${title}</h1>${body}<div class="cards"><button class="card" data-back="1"><b>Retour</b></button></div></div>`;
    o.querySelector<HTMLElement>('[data-back]')!.onclick = () => this.showMenu();
    return o;
  }

  private failed(e: unknown, retry: () => void) {
    const msg = e instanceof ApiError ? e.message : 'Erreur inattendue';
    const o = this.onlineScreen('Hors ligne', `<div class="sub">${esc(msg)}.</div><div class="cards"><button class="card" data-retry="1"><b>Réessayer</b></button></div>`);
    o.querySelector<HTMLElement>('[data-retry]')!.onclick = retry;
  }

  showLogin(error = '') {
    const o = this.onlineScreen('Compte', `
      <div class="sub">Un compte garde votre profil sur le serveur (jouable depuis un autre PC) et vous relie à vos amis.<br>
      En créant un compte, le profil de ce navigateur devient celui du compte.</div>
      <form class="login" autocomplete="on">
        <label>Pseudo <input name="pseudo" maxlength="16" autocomplete="username" required></label>
        <label>Mot de passe <input name="password" type="password" minlength="8" maxlength="128" autocomplete="current-password" required></label>
        <div class="login-err">${esc(error)}</div>
        <div class="login-btns"><button type="submit" class="key-go" data-mode="login">Se connecter</button><button type="submit" class="key-go" data-mode="register">Créer le compte</button></div>
      </form>`);
    const form = o.querySelector<HTMLFormElement>('form')!;
    let mode = 'login';
    form.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode!; });
    form.onsubmit = async e => {
      e.preventDefault();
      const pseudo = (form.elements.namedItem('pseudo') as HTMLInputElement).value.trim();
      const password = (form.elements.namedItem('password') as HTMLInputElement).value;
      try {
        this.profile = mode === 'register' ? await this.online!.register(pseudo, password, this.profile) : await this.online!.login(pseudo, password, this.profile);
        this.showMenu();
      } catch (err) {
        this.showLogin(err instanceof ApiError ? err.message : 'Erreur inattendue');
      }
    };
    (form.elements.namedItem('pseudo') as HTMLInputElement).focus();
  }

  async showFriends(msg = '') {
    const on = this.online!;
    let data;
    try { data = await on.friends(); } catch (e) { this.failed(e, () => void this.showFriends()); return; }
    const p = this.profile;
    const row = (f: { id: number; pseudo: string; cls: string | null; ilvl: number | null }) => {
      const copy = p.friendCopies[friendKey(f.id)];
      return `<div class="friend-row">
        ${f.cls ? `<img src="${PORTRAITS[f.cls]}" alt="">` : '<span class="no-champ">?</span>'}
        <div class="fr-name"><b>${esc(f.pseudo)}</b><span>${f.cls ? `${TEMPLATES[f.cls].name} · niv. ${f.ilvl ?? '?'}` : 'Pas encore de champion'}${copy ? ` · recruté le ${new Date(copy.copiedAt).toLocaleDateString('fr-FR')}` : ''}</span></div>
        <button class="acc-btn" data-sheet="${f.id}">Fiche</button>
        <button class="acc-btn ghost" data-unfriend="${f.id}" data-who="${esc(f.pseudo)}">Retirer</button></div>`;
    };
    const o = this.onlineScreen('Amis', `
      <form class="add-friend"><input name="pseudo" maxlength="16" placeholder="Pseudo de votre ami" required><button class="key-go" type="submit">Inviter</button></form>
      ${msg ? `<div class="notice">${esc(msg)}</div>` : ''}
      ${data.incoming.length ? `<h3>Invitations reçues</h3>${data.incoming.map(f => `<div class="friend-row"><div class="fr-name"><b>${esc(f.pseudo)}</b><span>vous invite</span></div><button class="acc-btn" data-accept="${f.id}">Accepter</button><button class="acc-btn ghost" data-unfriend="${f.id}">Refuser</button></div>`).join('')}` : ''}
      <h3>Vos amis (${data.friends.length})</h3>
      ${data.friends.length ? data.friends.map(row).join('') : '<div class="empty-bag">Invitez un ami par son pseudo. Il apparaîtra ici quand il aura accepté.</div>'}
      ${data.outgoing.length ? `<h3>Invitations envoyées</h3>${data.outgoing.map(f => `<div class="friend-row"><div class="fr-name"><b>${esc(f.pseudo)}</b><span>en attente</span></div><button class="acc-btn ghost" data-unfriend="${f.id}">Annuler</button></div>`).join('')}` : ''}`);
    const form = o.querySelector<HTMLFormElement>('.add-friend')!;
    form.onsubmit = async e => {
      e.preventDefault();
      const pseudo = (form.elements.namedItem('pseudo') as HTMLInputElement).value.trim();
      try {
        const r = await on.addFriend(pseudo);
        void this.showFriends(r.status === 'amis' ? `${r.pseudo} et vous êtes maintenant amis.` : `Invitation envoyée à ${r.pseudo}.`);
      } catch (err) { void this.showFriends(err instanceof ApiError ? err.message : 'Erreur inattendue'); }
    };
    o.querySelectorAll<HTMLElement>('[data-accept]').forEach(el => el.onclick = () => void on.accept(Number(el.dataset.accept)).then(() => this.showFriends(), () => this.showFriends('Erreur')));
    o.querySelectorAll<HTMLElement>('[data-sheet]').forEach(el => el.onclick = () => void this.showPlayer(Number(el.dataset.sheet)));
    o.querySelectorAll<HTMLElement>('[data-unfriend]').forEach(el => el.onclick = () => {
      if (el.dataset.who && !confirm(`Retirer ${el.dataset.who} de vos amis ? Sa copie recrutée sera oubliée.`)) return;
      const id = Number(el.dataset.unfriend);
      void on.remove(id).then(() => { dropFriend(p, id); void this.showFriends(); }, () => this.showFriends('Erreur'));
    });
  }

  /** Fiche d'un joueur (soi ou un ami) : champion, statistiques, courbe de progression, recrutement. */
  async showPlayer(id: number) {
    const on = this.online!;
    let s: PlayerSheet, mine: PlayerSheet | null = null;
    try {
      s = await on.player(id);
      if (id !== on.session!.id) mine = await on.player(on.session!.id);
    } catch (e) { this.failed(e, () => void this.showPlayer(id)); return; }
    const p = this.profile;
    const self = id === on.session!.id;
    const c = s.champion;
    const copy = p.friendCopies[friendKey(id)];
    const cap = friendCap(p);
    const ilvl = c ? avgIlvl(c.items) : 0;
    const talents = c ? c.talents.map(t => TALENT_BY_ID[t]).filter(Boolean).map(t => `<span class="tal-chip" data-tip="${esc(t.desc)}">${esc(t.name)}</span>`).join('') : '';
    const stats = s.stats ?? { ilvl: 0, bestKey: 0, raid: 0 };
    const recruit = self || !c ? '' : `<div class="recruit-box">
        ${copy ? `Copie recrutée le ${new Date(copy.copiedAt).toLocaleDateString('fr-FR')} (niv. ${avgIlvl(copy.items)}).` : 'Recrutez une copie figée de ce champion : vous la contrôlez en combat.'}
        ${ilvl > cap ? `<br>Chez vous, son équipement sera plafonné au niveau ${cap} (le vôtre +5).` : ''}
        <div class="login-btns"><button class="key-go" data-recruit="1">${copy ? 'Mettre à jour la copie' : 'Recruter'}</button>${copy ? '<button class="acc-btn ghost" data-drop="1">Oublier la copie</button>' : ''}</div></div>`;
    const o = this.onlineScreen(esc(s.pseudo), `
      <div class="sheet">
        <div class="sheet-col">
          ${c ? `<div class="sheet-head"><img src="${PORTRAITS[c.cls]}" alt=""><div><b>${esc(TEMPLATES[c.cls].name)}</b> ${esc(SPEC[c.cls] ?? '')}<br><span>niv. d'objet ${ilvl}</span></div></div>` : '<div class="empty-bag">Pas encore de champion publié.</div>'}
          <div class="sheet-stats"><span>Meilleur Mythique+ <b>${stats.bestKey ? `+${stats.bestKey}` : '—'}</b></span><span>Boss du raid <b>${stats.raid} / ${RAID.bosses.length}</b></span><span>Recruté <b>${s.recruited} fois</b></span></div>
          ${talents ? `<h3>Talents</h3><div class="tal-chips">${talents}</div>` : ''}
          ${recruit}
        </div>
        <div class="sheet-col">
          <h3>Progression du niveau d'objet</h3>
          ${this.ilvlChart(s.pseudo, s.history, mine ? on.session!.pseudo : null, mine?.history ?? [])}
        </div>
        ${c ? `<div class="sheet-col wide"><h3>Équipement</h3><div class="loot">${c.items.map(it => this.itemCard(it)).join('')}</div></div>` : ''}
      </div>`);
    o.querySelector<HTMLElement>('[data-recruit]')?.addEventListener('click', () => {
      recruitFriend(p, { userId: id, pseudo: s.pseudo, cls: c!.cls, talents: c!.talents, items: c!.items });
      this.toast(copy ? 'Copie mise à jour' : `${s.pseudo} rejoint vos champions disponibles`);
      void this.showPlayer(id);
    });
    o.querySelector<HTMLElement>('[data-drop]')?.addEventListener('click', () => { dropFriend(p, id); void this.showPlayer(id); });
    this.bindChart(o);
  }

  /** Courbe SVG du niveau d'objet par jour (le joueur, et soi en comparaison), avec survol et tableau. */
  private ilvlChart(name: string, pts: HistoryPoint[], meName: string | null, mePts: HistoryPoint[]): string {
    if (!pts.length) return '<div class="empty-bag">Pas encore de progression enregistrée.</div>';
    const W = 420, H = 150, L = 34, R = 64, T = 10, B = 22;
    const days = [...new Set([...pts, ...mePts].map(p => p.day))].sort();
    const all = [...pts, ...mePts].map(p => p.ilvl);
    const lo = Math.floor((Math.min(...all) - 2) / 5) * 5, hi = Math.ceil((Math.max(...all) + 2) / 5) * 5;
    const x = (d: string) => L + (days.length === 1 ? (W - L - R) / 2 : (days.indexOf(d) * (W - L - R)) / (days.length - 1));
    const y = (v: number) => T + ((hi - v) * (H - T - B)) / Math.max(1, hi - lo);
    const series = [{ name, pts, col: '#e76624' }, ...(meName ? [{ name: `${meName} (vous)`, pts: mePts, col: '#338ced' }] : [])].filter(s => s.pts.length);
    const grid = [lo, Math.round((lo + hi) / 2), hi].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="ch-grid"/><text x="${L - 6}" y="${y(v) + 4}" class="ch-axis" text-anchor="end">${v}</text>`).join('');
    const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    // étiquettes de fin écartées quand les deux courbes finissent au même niveau
    const ends = series.map(s => { const l = s.pts[s.pts.length - 1]; return { s, x: x(l.day), y: y(l.ilvl), ly: y(l.ilvl) + 4 }; });
    [...ends].sort((a, b) => a.ly - b.ly).forEach((e, i, arr) => { if (i && e.ly - arr[i - 1].ly < 12) e.ly = arr[i - 1].ly + 12; });
    const lines = ends.map(({ s, x: ex, y: ey, ly }) => {
      const path = s.pts.map(p => `${x(p.day).toFixed(1)},${y(p.ilvl).toFixed(1)}`).join(' ');
      return `<polyline points="${path}" fill="none" stroke="${s.col}" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="${ex}" cy="${ey}" r="4" fill="${s.col}" stroke="#1d1526" stroke-width="2"/>
        <text x="${ex + 8}" y="${ly}" class="ch-label">${esc(s.name.split(' ')[0])}</text>`;
    }).join('');
    const data = esc(JSON.stringify({ days, L, R, W, series: series.map(s => ({ name: s.name, col: s.col, v: Object.fromEntries(s.pts.map(p => [p.day, p.ilvl])) })) }));
    const legend = series.length > 1 ? `<div class="ch-legend">${series.map(s => `<span><i style="background:${s.col}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
    const table = `<details class="ch-table"><summary>Voir les valeurs</summary><table><tr><th>Jour</th>${series.map(s => `<th>${esc(s.name)}</th>`).join('')}</tr>${days.map(d => `<tr><td>${fmtDay(d)}</td>${series.map(s => `<td>${s.pts.find(p => p.day === d)?.ilvl ?? '—'}</td>`).join('')}</tr>`).join('')}</table></details>`;
    return `${legend}<div class="chart" data-chart="${data}">
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Niveau d'objet par jour">${grid}
        <text x="${L}" y="${H - 6}" class="ch-axis">${fmtDay(days[0])}</text><text x="${W - R}" y="${H - 6}" class="ch-axis" text-anchor="end">${fmtDay(days[days.length - 1])}</text>
        ${lines}<line class="ch-cross" x1="0" x2="0" y1="${T}" y2="${H - B}" style="display:none"/></svg>
      <div class="ch-tip" style="display:none"></div></div>${table}`;
  }

  /** Survol de la courbe : ligne verticale et valeurs du jour le plus proche. */
  private bindChart(o: HTMLElement) {
    const el = o.querySelector<HTMLElement>('.chart');
    if (!el) return;
    const d = JSON.parse(el.dataset.chart!) as { days: string[]; L: number; R: number; W: number; series: { name: string; col: string; v: Record<string, number> }[] };
    const svg = el.querySelector('svg')!, cross = el.querySelector<SVGLineElement>('.ch-cross')!, tip = el.querySelector<HTMLElement>('.ch-tip')!;
    svg.addEventListener('mousemove', e => {
      const r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * d.W;
      const n = d.days.length;
      const i = n === 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round(((px - d.L) / (d.W - d.L - d.R)) * (n - 1))));
      const day = d.days[i];
      const cx = n === 1 ? d.L + (d.W - d.L - d.R) / 2 : d.L + (i * (d.W - d.L - d.R)) / (n - 1);
      cross.setAttribute('x1', String(cx)); cross.setAttribute('x2', String(cx)); cross.style.display = '';
      tip.innerHTML = `<b>${new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</b>${d.series.map(s => `<div><i style="background:${s.col}"></i>${esc(s.name)} : ${s.v[day] ?? '—'}</div>`).join('')}`;
      tip.style.display = 'block';
      tip.style.left = `${Math.min(r.width - 150, (cx / d.W) * r.width + 10)}px`;
    });
    svg.addEventListener('mouseleave', () => { cross.style.display = 'none'; tip.style.display = 'none'; });
  }

  /** Classement : soi et ses amis, colonnes triables. */
  async showLeaderboard(sort: keyof LeaderRow = 'ilvl') {
    let rows: LeaderRow[];
    try { rows = (await this.online!.leaderboard()).rows; } catch (e) { this.failed(e, () => void this.showLeaderboard(sort)); return; }
    const cols: [keyof LeaderRow, string][] = [['ilvl', 'Niv. d\u2019objet'], ['bestKey', 'Mythique+'], ['raid', 'Boss du raid'], ['recruited', 'Recruté']];
    rows.sort((a, b) => (b[sort] as number) - (a[sort] as number) || a.pseudo.localeCompare(b.pseudo));
    const me = this.online!.session!.id;
    const o = this.onlineScreen('Classement', `
      <div class="sub">Vous et vos amis. Clic sur une colonne pour trier, sur un nom pour sa fiche.</div>
      <table class="board"><tr><th>#</th><th>Joueur</th>${cols.map(([k, n]) => `<th class="sortable ${k === sort ? 'on' : ''}" data-sort="${k}">${n}${k === sort ? ' ▼' : ''}</th>`).join('')}</tr>
      ${rows.map((r, i) => `<tr class="${r.id === me ? 'me' : ''}"><td>${i + 1}</td><td><button class="link" data-sheet="${r.id}">${r.cls ? `<img src="${PORTRAITS[r.cls]}" alt="">` : ''}${esc(r.pseudo)}</button></td>
        <td>${r.ilvl || '—'}</td><td>${r.bestKey ? `+${r.bestKey}` : '—'}</td><td>${r.raid} / ${RAID.bosses.length}</td><td>${r.recruited}</td></tr>`).join('')}</table>`);
    o.querySelectorAll<HTMLElement>('[data-sort]').forEach(el => el.onclick = () => void this.showLeaderboard(el.dataset.sort as keyof LeaderRow));
    o.querySelectorAll<HTMLElement>('[data-sheet]').forEach(el => el.onclick = () => void this.showPlayer(Number(el.dataset.sheet)));
  }

  hideOverlay() { $('overlay').className = ''; $('overlay').innerHTML = ''; }
}
