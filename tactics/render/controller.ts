import { ABILITIES } from '../data/abilities';
import { DUNGEON, roomTurns } from '../data/dungeon';
import { ENCOUNTERS } from '../data/encounters';
import { RAID_BOSSES } from '../data/raid';
import { FIGHT_BY_ID, type CampaignFight, type Line } from '../data/campaign';
import { TEMPLATES } from '../data/units';
import { Battle } from '../engine/battle';
import { eq, unitAt } from '../engine/grid';
import type { BattleEvent, BattleState, Pos } from '../engine/types';
import { playHeroTurn } from '../sim/bot';
import type { BattleScene } from './BattleScene';
import { Online } from './online';
import { PARTY_SIZE, abandonKey, campaignParty, companionNeeded, settleCampaign, award, awardRaid, completeKey, friendIds, loadProfile, loadouts, raidGroup, raidLoadouts, setOnSave, settleCombat, settleRaidBoss } from './profile';
import { RAID_SIZE } from '../data/raid';
import { Hud } from './ui/hud';
import { dialogueOpen, playDialogue } from './ui/dialogue';

const REFRESH = new Set(['turnStart', 'damage', 'heal', 'resource', 'statusAdd', 'statusRemove', 'momentum', 'rupture', 'downed', 'revive', 'death', 'castStart', 'castResolve', 'castCancel', 'summon', 'reaction']);

type Mode = { kind: 'none' } | { kind: 'move' } | { kind: 'ability'; id: string };

/** Relie le moteur, la scène Phaser et l'interface HTML. */
export class Controller {
  b!: Battle;
  hud: Hud;
  mode: Mode = { kind: 'none' };
  busy = false;
  private hover: Pos | null = null;
  /** Combat de campagne en cours (et réplique de mi-combat déjà jouée). */
  private camp: { f: CampaignFight; half: boolean } | null = null;
  readonly online = new Online();

  constructor(private scene: BattleScene) {
    this.hud = new Hud({
      selectAbility: id => this.selectAbility(id),
      toggleReaction: id => this.toggleReaction(id),
      endTurn: () => this.endTurn(),
      momentum: () => this.run(() => this.b.useMomentum()),
      autoHero: () => this.autoHero(),
      toggleAuto: () => { this.hud.auto = !this.hud.auto; this.hud.refresh(); if (this.hud.auto) this.autoHero(); },
      toggleSpeed: () => { this.hud.speed = this.hud.speed === 1 ? 2 : this.hud.speed === 2 ? 3 : 1; this.scene.spd = this.hud.speed; this.hud.refresh(); },
      startEncounter: id => this.start(id),
      menu: () => this.hud.showMenu(),
      startKey: () => this.startKey(),
      startRoom: () => this.startRoom(),
      abandonKey: () => { this.reportOuting(this.hud.profile.party); abandonKey(this.hud.profile); this.hud.run = null; this.hud.refresh(); this.hud.showMenu(); },
      startRaid: () => this.startRaid(),
      startRaidBoss: () => this.startRaidBoss(),
      startCampaign: id => this.startCampaign(id),
      leaveRaid: () => { const r = this.hud.raid; this.hud.raid = null; if (r && r.boss > 0) this.hud.showRaidEnd(r, false); else this.hud.showMenu(); },
    });
    this.hud.profile = loadProfile();
    this.hud.online = this.online;
    setOnSave(p => this.online.schedule(p));
    void this.online.init(this.hud.profile).then(p => {
      this.hud.profile = p;
      if (!this.b) this.hud.showMenu();
    });
    scene.onHover = p => this.onHover(p);
    scene.onClick = (p, right) => this.onClick(p, right);
    window.addEventListener('keydown', e => this.onKey(e));
  }

  /** Fin d'une sortie avec des champions d'amis : ils reçoivent leur Or. */
  private reportOuting(group: string[]) {
    void this.online.outing(friendIds(this.hud.profile, group));
  }

  private seed() { return (Date.now() % 1_000_000) + 1; }

  start(id: string) {
    if (this.hud.profile.party.length !== PARTY_SIZE) { this.hud.showMenu(); return; }
    this.hud.run = null;
    this.hud.raid = null;
    this.camp = null;
    this.launch(Battle.create(ENCOUNTERS[id], this.seed(), this.hud.difficulty, loadouts(this.hud.profile), undefined, this.hud.profile.party));
  }

  /** Combat de campagne : compagnon à choisir d'abord s'il en arrive un, puis dialogue d'ouverture. */
  startCampaign(id: string) {
    const p = this.hud.profile;
    const f = FIGHT_BY_ID[id];
    const role = companionNeeded(p, f);
    if (role) { this.hud.showCompanion(f, role); return; }
    const party = campaignParty(p, f);
    if (party.length < f.size) { this.hud.showMenu(); return; }
    this.hud.run = null;
    this.hud.raid = null;
    this.camp = { f, half: false };
    this.launch(Battle.create(f.encounter, this.seed(), 'normal', loadouts(p), undefined, party), false, f.intro);
  }

  /** Contexte des répliques : pseudo du compte (ou classe), champion, dernier compagnon arrivé. */
  private talk(lines: Line[]): Promise<void> {
    const p = this.hud.profile;
    const main = p.main!;
    const group = this.camp ? campaignParty(p, this.camp.f) : [main];
    const companion = group.length > 1 ? group[group.length - 1] : null;
    return playDialogue(lines, { pseudo: this.online.session?.pseudo ?? TEMPLATES[main].name, main, companion });
  }

  /** Fin d'un combat de campagne : récompenses de la première victoire, dialogue de clôture, bilan. */
  private async afterCampaign(won: boolean) {
    const f = this.camp!.f;
    const res = settleCampaign(this.hud.profile, f, won);
    this.hud.refresh();
    await new Promise(r => setTimeout(r, 700));
    if (won) await this.talk(f.outro);
    this.hud.showCampaignEnd(f, won, res);
  }

  /** Lance la clé Mythique+ en poche : 3 salles à la suite. */
  startKey() {
    if (this.hud.profile.party.length !== PARTY_SIZE) { this.hud.showMenu(); return; }
    this.camp = null;
    const k = this.hud.profile.key;
    this.hud.raid = null;
    this.hud.run = { level: k.level, affixes: [...k.affixes], room: 0, turns: 0, downs: 0, wipes: 0 };
    this.startRoom();
  }

  /** Salle en cours de la clé (nouveau combat : PV et ressources à neuf). */
  startRoom() {
    const r = this.hud.run!;
    this.launch(Battle.create(ENCOUNTERS[DUNGEON.rooms[r.room]], this.seed(), 'normal', loadouts(this.hud.profile), { level: r.level, affixes: r.affixes }, this.hud.profile.party), r.room > 0 || r.wipes > 0);
  }

  /** Raid à 6 : les 3 boss à la suite, chaque boss avec PV et ressources à neuf. */
  startRaid() {
    if (raidGroup(this.hud.profile).length !== RAID_SIZE) { this.hud.showMenu(); return; }
    this.hud.run = null;
    this.camp = null;
    this.hud.raid = { boss: 0, wipes: 0, downs: 0, loot: [], gains: 0, upkeep: 0 };
    this.startRaidBoss();
  }

  startRaidBoss() {
    const r = this.hud.raid!;
    const p = this.hud.profile;
    this.launch(Battle.create(RAID_BOSSES[r.boss], this.seed(), 'normal', raidLoadouts(p), undefined, raidGroup(p)), r.boss > 0 || r.wipes > 0);
  }

  /** Fin d'un boss du raid : butin et Or, puis boss suivant, nouvel essai ou fin du raid. */
  private afterRaidBoss(won: boolean) {
    const r = this.hud.raid!;
    const p = this.hud.profile;
    r.downs += this.b.s.downs;
    this.reportOuting(raidGroup(p));
    const gold = settleRaidBoss(p, r.boss, won);
    r.gains += gold.gains;
    r.upkeep += gold.upkeep;
    let show: () => void;
    if (!won) { r.wipes++; show = () => this.hud.showRaidWipe(gold); }
    else {
      const loot = awardRaid(p, r.boss);
      r.loot.push(...loot);
      const index = r.boss;
      r.boss++;
      if (r.boss >= RAID_BOSSES.length) { this.hud.raid = null; show = () => this.hud.showRaidEnd(r, true); }
      else show = () => this.hud.showRaidBossClear(index, loot, gold);
    }
    this.hud.refresh();
    setTimeout(show, 700);
  }

  private async launch(b: Battle, keepMeter = false, intro: Line[] = []) {
    this.hud.hideOverlay();
    this.b = b;
    this.scene.build(this.b);
    this.hud.setup(this.b, keepMeter);
    this.mode = { kind: 'none' };
    if (intro.length) { this.busy = true; await this.talk(intro); this.busy = false; }
    const before = structuredClone(this.b.s);
    void this.play(this.b.start(), before);
  }

  /** Anime les événements à partir de l'état d'avant l'action, sans montrer le résultat en avance. */
  private async play(ev: BattleEvent[], before: BattleState) {
    this.busy = true;
    this.hud.locked = true;
    this.scene.clearHighlights();
    const vb = new Battle(before);
    this.scene.b = vb;
    this.hud.b = vb;
    this.scene.sync();
    this.hud.refresh();
    await this.scene.play(ev, this.b.s, e => {
      this.hud.meter.push(e, id => this.b.unit(id));
      this.hud.log([e]);
      if (REFRESH.has(e.t)) this.hud.refresh();
    });
    this.scene.b = this.b;
    this.hud.b = this.b;
    this.scene.sync();
    // Campagne : répliques quand le boss passe sous la moitié de ses PV
    const c = this.camp;
    const boss = this.b.s.units.find(u => u.boss && u.team === 'enemy');
    if (c?.f.bossHalf && !c.half && boss && boss.hp > 0 && boss.hp <= boss.maxHp / 2 && this.b.s.outcome === 'ongoing') {
      c.half = true;
      await this.talk(c.f.bossHalf);
    }
    this.busy = false;
    this.hud.locked = false;
    this.after();
  }

  private run(fn: () => BattleEvent[]) {
    if (this.busy || !this.b?.isHeroTurn()) return;
    const before = structuredClone(this.b.s);
    void this.play(fn(), before);
  }

  private after() {
    this.hud.selected = null;
    this.hud.refresh();
    if (this.b.s.outcome !== 'ongoing') {
      this.scene.clearHighlights();
      const won = this.b.s.outcome === 'victory';
      if (this.hud.run) { this.afterRoom(won); return; }
      if (this.hud.raid) { this.afterRaidBoss(won); return; }
      if (this.camp) { void this.afterCampaign(won); return; }
      const loot = won ? award(this.hud.profile, this.b.s.encounterId, this.b.s.difficulty) : [];
      const gold = settleCombat(this.hud.profile, this.b.s.encounterId, this.b.s.difficulty, won);
      this.reportOuting(this.hud.profile.party);
      setTimeout(() => this.hud.showEnd(won ? 'victory' : 'defeat', loot, gold), 700);
      return;
    }
    if (!this.b.isHeroTurn()) return;
    if (this.hud.auto) { setTimeout(() => this.autoHero(), 250 / this.scene.spd); return; }
    const u = this.b.current()!;
    this.mode = u.moved ? { kind: 'none' } : { kind: 'move' };
    this.highlight();
  }

  /** Fin d'une salle de la clé : cumul du temps, puis salle suivante, échec ou fin de clé. */
  private afterRoom(won: boolean) {
    const r = this.hud.run!;
    r.turns += roomTurns(this.b.s);
    r.downs += this.b.s.downs;
    let show: () => void;
    if (!won) { r.wipes++; r.turns += DUNGEON.wipePenalty; show = () => this.hud.showWipe(); }
    else if (r.room < DUNGEON.rooms.length - 1) { r.room++; show = () => this.hud.showRoomClear(); }
    else {
      this.reportOuting(this.hud.profile.party);
      const res = completeKey(this.hud.profile, r.turns, DUNGEON.limit);
      this.hud.run = null;
      show = () => this.hud.showKeyEnd(r, res);
    }
    this.hud.refresh();
    setTimeout(show, 700);
  }

  private highlight() {
    this.scene.clearHighlights();
    const u = this.b.current();
    if (!u || !this.b.isHeroTurn() || this.busy) return;
    if (this.mode.kind === 'move') {
      this.scene.setMoveCells([...this.b.moveTargets(u).values()].map(r => r.pos).filter(p => !eq(p, u.pos)));
    } else if (this.mode.kind === 'ability') {
      const d = ABILITIES[this.mode.id];
      const ally = ['ally', 'allyOrSelf', 'downedAlly'].includes(d.target);
      this.scene.setTargetCells(this.b.validTargets(u, this.mode.id), ally);
    }
    this.previewAt(this.hover);
  }

  private previewAt(p: Pos | null) {
    this.scene.setAreaCells([]);
    this.scene.setPreview([]);
    const u = this.b.current();
    if (!p || !u || this.mode.kind !== 'ability' || !this.b.isValidTarget(u, this.mode.id, p)) return;
    this.scene.setAreaCells(this.b.affectedCells(u, this.mode.id, p));
    this.scene.setPreview(this.b.preview(u, this.mode.id, p));
  }

  private onHover(p: Pos | null) {
    if (!this.b) return;
    this.hover = p;
    this.scene.setHover(p);
    const unit = p ? unitAt(this.b.s, p) ?? this.b.s.units.find(u => u.state === 'downed' && eq(u.pos, p)) : undefined;
    this.scene.setHoverUnit(unit?.id ?? null);
    if ((unit?.id ?? null) !== this.hud.inspected) { this.hud.inspected = unit?.id ?? null; this.hud.refresh(); }
    if (!this.busy) this.previewAt(p);
  }

  private onClick(p: Pos, right: boolean) {
    if (!this.b || this.busy || !this.b.isHeroTurn()) return;
    const u = this.b.current()!;
    if (right) { this.cancel(); return; }
    if (this.mode.kind === 'ability') {
      if (this.b.isValidTarget(u, this.mode.id, p)) { const id = this.mode.id; this.mode = { kind: 'none' }; this.run(() => this.b.useAbility(id, p)); }
      else this.cancel();
      return;
    }
    if (this.mode.kind === 'move' && this.b.moveTargets(u).has(p.y * this.b.s.width + p.x) && !eq(p, u.pos)) {
      this.run(() => this.b.move(p));
    }
  }

  private cancel() {
    if (this.busy || !this.b?.isHeroTurn()) return;
    const u = this.b.current()!;
    this.hud.selected = null;
    this.mode = u.moved ? { kind: 'none' } : { kind: 'move' };
    this.hud.refresh();
    this.highlight();
  }

  selectAbility(id: string) {
    if (this.busy || !this.b?.isHeroTurn()) return;
    const u = this.b.current()!;
    const chk = this.b.canUse(u, id);
    if (!chk.ok) { this.hud.toast(chk.reason ?? 'Impossible'); return; }
    if (this.mode.kind === 'ability' && this.mode.id === id) { this.cancel(); return; }
    const d = ABILITIES[id];
    if (d.target === 'self') { this.run(() => this.b.useAbility(id, u.pos)); return; }
    if (d.target === 'downedAlly' && this.b.s.revivesLeft === 0) { this.hud.toast('Plus aucun relèvement pour ce boss'); return; }
    if (!this.b.validTargets(u, id).length) { this.hud.toast('Aucune cible à portée'); return; }
    this.mode = { kind: 'ability', id };
    this.hud.selected = id;
    this.hud.refresh();
    this.highlight();
  }

  toggleReaction(id: string) {
    if (this.busy || !this.b?.isHeroTurn()) return;
    const u = this.b.current()!;
    if (!this.b.armReaction(u.armed === id ? null : id)) { this.hud.toast('Réaction indisponible'); return; }
    this.hud.refresh();
    this.scene.sync();
  }

  endTurn() { this.run(() => { this.scene.clearHighlights(); return this.b.endTurn(); }); }

  autoHero() { this.run(() => playHeroTurn(this.b)); }

  private onKey(e: KeyboardEvent) {
    if (!this.b || dialogueOpen() || document.getElementById('overlay')!.classList.contains('show')) return;
    const u = this.b.current();
    if (e.key === 'Escape') this.cancel();
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); this.endTurn(); }
    else if (e.key === 'a' || e.key === 'A') this.autoHero();
    else if (u && /^[1-7]$/.test(e.key)) this.selectAbility(u.abilities[Number(e.key) - 1]);
    else if (u && (e.key === 'q' || e.key === 'Q') && u.reactions[0]) this.toggleReaction(u.reactions[0]);
    else if (u && (e.key === 'e' || e.key === 'E') && u.reactions[1]) this.toggleReaction(u.reactions[1]);
  }
}
