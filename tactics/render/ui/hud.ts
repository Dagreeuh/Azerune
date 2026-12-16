import { ABILITIES, REACTIONS, TIME_COST } from '../../data/abilities';
import { ENCOUNTERS } from '../../data/encounters';
import { STATUS_INFO } from '../../data/statuses';
import type { Battle } from '../../engine/battle';
import { DIFFICULTY } from '../../engine/battle';
import type { BattleEvent, Difficulty, Unit } from '../../engine/types';
import { PORTRAITS } from '../sprites';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const RES: Record<string, { name: string; color: string; pips: boolean }> = {
  rage: { name: 'Rage', color: '#e5484d', pips: true },
  mana: { name: 'Mana', color: '#3b82f6', pips: false },
  combo: { name: 'Points de combo', color: '#fbbf24', pips: true },
  concentration: { name: 'Concentration', color: '#67e8f9', pips: true },
};
const TIER: Record<string, string> = { R: `Rapide (${TIME_COST.R})`, N: `Normal (${TIME_COST.N})`, L: `Lourd (${TIME_COST.L})` };
const SPEC: Record<string, string> = { guerrier: 'Protection', pretre: 'Prévention', voleur: 'Assassin', mage: 'Givre' };
const ABILITY_TINT: Record<string, string> = { guerrier: '#3d5a9e', pretre: '#b08a2e', voleur: '#4b2a63', mage: '#2a4790' };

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
}

export class Hud {
  b!: Battle;
  selected: string | null = null;
  inspected: string | null = null;
  locked = false;
  auto = false;
  speed = 1;
  difficulty: Difficulty = 'normal';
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

  setup(b: Battle) {
    this.b = b;
    this.logLines = [];
    this.inspected = null;
    this.selected = null;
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
      <div class="boss-name">${esc(boss.name)} ${boss.statuses.some(s => s.id === 'enrage') ? '<span class="rage">RAGE</span>' : ''} ${cast}</div>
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
    const heroes = this.b.s.units.filter(u => u.team === 'hero');
    $('party').innerHTML = heroes.map(u => {
      const sh = u.statuses.find(s => s.id === 'protege')?.value ?? 0;
      const state = u.state === 'downed' ? `<span class="downed-tag">À TERRE (${u.downedTurns})</span>` : u.state === 'dead' ? '<span class="downed-tag">K.O.</span>' : '';
      const armed = u.armed ? `<div class="armed">⟳ ${esc(REACTIONS[u.armed].name)}</div>` : '';
      return `<div class="hero-card ${cur?.id === u.id ? 'active' : ''} ${u.state}">
        ${this.portrait(u)}
        <div class="hero-info">
          <div class="hero-name">${esc(u.name)} <small>${SPEC[u.kind] ?? ''}</small> ${state}</div>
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
        const d = ABILITIES[id];
        const chk = this.b.canUse(u, id);
        const cd = u.cooldowns[id] ?? 0;
        const cost = d.cost ? `<span class="cost">${d.cost}</span>` : id === 'execution' ? '<span class="cost">PC</span>' : '';
        const tip = `<b>${esc(d.name)}</b> <span class="tier">${TIER[d.tier]}</span><br>${esc(d.desc)}<br><small>Portée ${d.range}${d.cost ? ` · Coût ${d.cost} ${RES[u.resource!.kind].name}` : ''}${d.cd ? ` · Recharge ${d.cd}` : ''}${d.cast ? ` · Incantation ${d.cast} tour` : ''}</small>${chk.ok ? '' : `<br><span class="warn-t">${esc(chk.reason ?? '')}</span>`}`;
        return `<button class="ability ${this.selected === id ? 'sel' : ''} ${chk.ok && !this.locked ? '' : 'off'}" style="--t:${ABILITY_TINT[u.kind]}" data-ab="${id}" data-tip="${esc(tip)}">
          <span class="key">${i + 1}</span><span class="tierb t${d.tier}">${d.tier}</span>${cost}
          <span class="ab-name">${esc(d.name)}</span>${cd > 0 ? `<span class="cd">${cd}</span>` : ''}</button>`;
      }).join('');
      re.innerHTML = `<div class="re-label">Réaction armée</div>` + u.reactions.map((id, i) => {
        const r = REACTIONS[id];
        const cd = u.cooldowns[id] ?? 0;
        const off = cd > 0 || (r.cost && (u.resource?.cur ?? 0) < r.cost) || u.statuses.some(s => s.id === 'gele');
        return `<button class="reaction ${u.armed === id ? 'armed' : ''} ${off || this.locked ? 'off' : ''}" data-re="${id}" data-tip="${esc(`<b>${r.name}</b><br>${r.desc}<br><small>Se déclenche automatiquement pendant le tour adverse. Une seule réaction par tour.</small>`)}">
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
        case 'death': line = `<span class="l-death">${n(e.unitId)} ${this.b.unit(e.unitId)?.team === 'hero' ? 'est K.O.' : 'est vaincu'}</span>`; break;
        case 'summon': line = `<span class="l-warn">${n(e.unitId)} surgit des flammes !</span>`; break;
        case 'enrage': line = `<span class="l-warn">${n(e.unitId)} entre en RAGE</span>`; break;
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
    const o = $('overlay');
    o.className = 'show';
    o.innerHTML = `<div class="menu">
      <h1>Prototype tactique</h1><div class="sub">Culte du feu — deux combats pour tester les mécaniques</div>
      <div class="diff">Difficulté :
        <button class="diff-btn ${this.difficulty === 'normal' ? 'on' : ''}" data-diff="normal" data-tip="Ennemis −20 % de PV et de dégâts. Pour découvrir le jeu.">Normal</button>
        <button class="diff-btn ${this.difficulty === 'heroique' ? 'on' : ''}" data-diff="heroique" data-tip="Ennemis à pleine puissance. Pour les groupes rodés.">Héroïque</button>
      </div>
      <div class="cards">${Object.values(ENCOUNTERS).map(e => `<button class="card" data-enc="${e.id}"><b>${esc(e.name)}</b><span>${esc(e.subtitle)}</span></button>`).join('')}</div>
      <div class="rules">
        <h3>Comment jouer</h3>
        <ul>
          <li><b>Frise</b> (en haut) : l’ordre des tours. Les actions <b>Rapides</b> vous font rejouer plus tôt, les <b>Lourdes</b> plus tard.</li>
          <li>À votre tour : <b>un déplacement</b> (cases bleues, clic) et <b>une action</b> (touches 1–6), dans l’ordre que vous voulez.</li>
          <li><b>Armez une réaction</b> (Q / E) avant de finir : elle se déclenche seule pendant le tour adverse (interruption, interposition…).</li>
          <li>Les ennemis <b>affichent leurs intentions</b>. Les cases rouges annoncent une attaque : bougez, interrompez ou protégez.</li>
          <li><b>Combos</b> : Exposé → critique, Ralenti ×2 → Gelé → Éclat de glace, Saignement → Exécution, flanc (allié à l’opposé) → critique.</li>
          <li>Le Guerrier contrôle sa <b>zone</b> : un ennemi à son contact qui frappe ailleurs ou s’éloigne est sanctionné.</li>
          <li>Clic droit / Échap : annuler · Espace : fin du tour · A : pilote automatique.</li>
        </ul>
      </div></div>`;
    o.querySelectorAll<HTMLElement>('[data-enc]').forEach(el => el.onclick = () => this.act.startEncounter(el.dataset.enc!));
    o.querySelectorAll<HTMLElement>('[data-diff]').forEach(el => el.onclick = () => { this.difficulty = el.dataset.diff as Difficulty; this.showMenu(); });
  }

  showEnd(outcome: 'victory' | 'defeat') {
    const o = $('overlay');
    o.className = 'show';
    const id = this.b.s.encounterId;
    o.innerHTML = `<div class="menu end ${outcome}">
      <h1>${outcome === 'victory' ? 'Victoire' : 'Défaite'}</h1>
      <div class="sub">${outcome === 'victory' ? `Combat remporté en ${this.b.s.turn} tours` : 'Votre groupe est tombé. Adaptez votre stratégie'} — difficulté ${DIFFICULTY[this.b.s.difficulty].name}.</div>
      <div class="cards"><button class="card" data-enc="${id}"><b>Rejouer</b></button><button class="card" data-menu="1"><b>Menu</b></button></div></div>`;
    o.querySelector<HTMLElement>('[data-enc]')!.onclick = () => this.act.startEncounter(id);
    o.querySelector<HTMLElement>('[data-menu]')!.onclick = () => this.act.menu();
  }

  hideOverlay() { $('overlay').className = ''; $('overlay').innerHTML = ''; }
}
