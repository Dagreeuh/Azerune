import Phaser from 'phaser';
import { ABILITIES, REACTIONS } from '../data/abilities';
import { STATUS_INFO } from '../data/statuses';
import type { Battle } from '../engine/battle';
import { areaCells } from '../engine/grid';
import type { BattleEvent, BattleState, Pos, PreviewEntry, Unit } from '../engine/types';
import { applyEvent } from './viewState';
import { PX, generateTextures } from './sprites';

export const T = 16 * PX;          // taille d'une case à l'écran
export const VIEW = 672;
const FONT = '"Pixelify Sans", monospace';

interface UnitView {
  c: Phaser.GameObjects.Container;
  spr: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  ring: Phaser.GameObjects.Ellipse;
  hp: Phaser.GameObjects.Rectangle;
  hpBg: Phaser.GameObjects.Rectangle;
  shieldBar: Phaser.GameObjects.Rectangle;
  pips: Phaser.GameObjects.Graphics;
  intent: Phaser.GameObjects.Image;
  intentBg: Phaser.GameObjects.Rectangle;
  barW: number;
  topY: number;
  gone: boolean;
}

const FX: Record<string, { kind: 'melee' | 'bolt' | 'beam' | 'self' | 'none'; color: number }> = {
  heurt: { kind: 'melee', color: 0x9ad0ff }, brise: { kind: 'melee', color: 0xff5d5d }, defi: { kind: 'beam', color: 0xffb347 },
  rempart: { kind: 'self', color: 0x9ad0ff }, bond: { kind: 'none', color: 0x9ad0ff },
  egide: { kind: 'beam', color: 0xffe680 }, sentence: { kind: 'bolt', color: 0xfff2b3 }, grace: { kind: 'beam', color: 0xfff2b3 },
  fletrissure: { kind: 'bolt', color: 0xa78bfa }, sanctuaire: { kind: 'self', color: 0xffe680 },
  frappe: { kind: 'melee', color: 0xffffff }, entaille: { kind: 'melee', color: 0xff3b5c }, execution: { kind: 'melee', color: 0xffd23f },
  ruse: { kind: 'melee', color: 0xb388ff }, glissement: { kind: 'none', color: 0x7a5c94 },
  trait: { kind: 'bolt', color: 0x8fd3ff }, onde: { kind: 'self', color: 0xbff4ff }, eclat: { kind: 'bolt', color: 0xe8fbff },
  tempete: { kind: 'self', color: 0x8fd3ff }, transfert: { kind: 'none', color: 0x8fd3ff }, relever: { kind: 'beam', color: 0xfff2b3 },
  tirVise: { kind: 'bolt', color: 0xd9b27c }, taillade: { kind: 'melee', color: 0xff5d5d }, harpon: { kind: 'bolt', color: 0xcfd6de },
  piegeGlace: { kind: 'beam', color: 0x8fd3ff }, assautSauvage: { kind: 'melee', color: 0xffa23a }, morsure: { kind: 'melee', color: 0xe8e0c8 },
  ordreGarde: { kind: 'beam', color: 0xa3e635 },
  marteauBeni: { kind: 'melee', color: 0xffe680 }, bouclierLance: { kind: 'bolt', color: 0xfcd34d }, solSacre: { kind: 'self', color: 0xffd166 },
  sermentGarde: { kind: 'self', color: 0xfff3a8 }, rayonnement: { kind: 'self', color: 0xfff3a8 }, changerAura: { kind: 'self', color: 0xf472b6 },
  vagueSoins: { kind: 'beam', color: 0x5df08a }, totemSoin: { kind: 'beam', color: 0x5df08a }, totemEntrave: { kind: 'beam', color: 0x8fd3ff },
  bourgeon: { kind: 'beam', color: 0x86efac }, seveVive: { kind: 'beam', color: 0xbef264 }, ronces: { kind: 'beam', color: 0x65a30d },
  eclosion: { kind: 'beam', color: 0xfde047 }, bosquet: { kind: 'beam', color: 0x86efac },
  horion: { kind: 'bolt', color: 0xc4b5fd }, chaineSoins: { kind: 'beam', color: 0x67e8f9 }, reflux: { kind: 'beam', color: 0x67e8f9 },
  coup: { kind: 'melee', color: 0xffffff }, coupLourd: { kind: 'melee', color: 0xff3b3b }, dague: { kind: 'melee', color: 0xff3b3b },
  frappeBoss: { kind: 'melee', color: 0xff6a1f }, traitCendre: { kind: 'bolt', color: 0xff8a2a }, voile: { kind: 'beam', color: 0xffb347 },
  soinSombre: { kind: 'self', color: 0x5df08a }, bouleDeFeu: { kind: 'self', color: 0xff7b1c }, balayage: { kind: 'self', color: 0xff3b3b },
  embrasement: { kind: 'self', color: 0xff7b1c }, eruption: { kind: 'self', color: 0xff3b3b },
  frappeGeolier: { kind: 'melee', color: 0xff6a1f }, marteau: { kind: 'melee', color: 0xffb347 }, frappeAvatar: { kind: 'melee', color: 0xff3b3b },
  chaineBrulante: { kind: 'self', color: 0xff7b1c }, marqueIsolement: { kind: 'beam', color: 0xef4444 }, escarbilles: { kind: 'self', color: 0xff8a2a },
  pouls: { kind: 'self', color: 0xff6a1f }, effondrement: { kind: 'self', color: 0xff3b3b },
};

const AURA_EVENTS = new Set(['move', 'teleport', 'statusAdd', 'statusRemove', 'downed', 'revive']);

const INTENT_ICON: Record<string, string> = {
  coup: 'sword', dague: 'sword', frappeBoss: 'sword', traitCendre: 'fire', coupLourd: 'heavy', balayage: 'heavy',
  bouleDeFeu: 'fire', embrasement: 'fire', eruption: 'eruption', soinSombre: 'heal', voile: 'shield',
  frappeGeolier: 'sword', marteau: 'sword', frappeAvatar: 'sword', chaineBrulante: 'fire', marqueIsolement: 'heavy', escarbilles: 'fire',
  pouls: 'eruption', effondrement: 'eruption',
};

/** Rencontres de boss : sol de cendres, salle plus sombre. */
const ASH = new Set(['gardienne', 'geolier', 'forgeronne', 'avatar', 'c1-gardienne', 'c2-geolier', 'c2-pont']);

export class BattleScene extends Phaser.Scene {
  b!: Battle;
  ox = 0; oy = 0;
  spd = 1;
  views = new Map<string, UnitView>();
  hoverUnitId: string | null = null;
  onHover: (p: Pos | null) => void = () => {};
  onClick: (p: Pos, right: boolean) => void = () => {};
  onReady: () => void = () => {};

  private world!: Phaser.GameObjects.Container;
  private moveG!: Phaser.GameObjects.Graphics;
  private targetG!: Phaser.GameObjects.Graphics;
  private areaG!: Phaser.GameObjects.Graphics;
  private teleG!: Phaser.GameObjects.Graphics;
  private lineG!: Phaser.GameObjects.Graphics;
  private hoverG!: Phaser.GameObjects.Graphics;
  private zoneG!: Phaser.GameObjects.Graphics;
  private auraG!: Phaser.GameObjects.Graphics;
  private dark!: Phaser.GameObjects.RenderTexture;
  private glowStamp!: Phaser.GameObjects.Image;
  private marker!: Phaser.GameObjects.Container;
  private markerTri!: Phaser.GameObjects.Triangle;
  private teleTexts: Phaser.GameObjects.Text[] = [];
  private previewTexts: Phaser.GameObjects.Text[] = [];
  private lamps: { x: number; y: number; r: number; color: number; glow?: Phaser.GameObjects.Image; phase: number }[] = [];
  private zoneFx = new Map<string, Phaser.GameObjects.GameObject[]>();
  private built: Phaser.GameObjects.GameObject[] = [];

  constructor() { super('battle'); }

  create() {
    generateTextures(this);
    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onHover(this.cellAt(p.x, p.y)));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const c = this.cellAt(p.x, p.y);
      if (c) this.onClick(c, p.rightButtonDown());
      else if (p.rightButtonDown()) this.onClick({ x: -1, y: -1 }, true);
    });
    this.onReady();
  }

  cellAt(x: number, y: number): Pos | null {
    if (!this.b) return null;
    const cx = Math.floor((x - this.ox) / T), cy = Math.floor((y - this.oy) / T);
    return cx >= 0 && cy >= 0 && cx < this.b.s.width && cy < this.b.s.height ? { x: cx, y: cy } : null;
  }
  cx(p: Pos) { return this.ox + p.x * T + T / 2; }
  cy(p: Pos) { return this.oy + p.y * T + T / 2; }
  feetY(p: Pos) { return this.oy + p.y * T + T - 6; }

  // ───────────────────────── construction ─────────────────────────
  build(b: Battle) {
    for (const o of this.built) o.destroy();
    this.built = [];
    for (const v of this.views.values()) v.c.destroy();
    this.views.clear();
    for (const fx of this.zoneFx.values()) fx.forEach(o => o.destroy());
    this.zoneFx.clear();
    this.lamps = [];
    this.tweens.killAll();
    this.b = b;
    const s = b.s;
    const boss = ASH.has(s.encounterId);
    this.ox = Math.round((VIEW - s.width * T) / 2);
    this.oy = Math.round((VIEW - s.height * T) / 2) + 18;
    const keep = <G extends Phaser.GameObjects.GameObject>(o: G) => { this.built.push(o); return o; };

    // mur du fond et sol
    for (let x = -1; x <= s.width; x++) keep(this.add.image(this.ox + x * T, this.oy - 24 * PX, 'wall').setOrigin(0, 0).setDepth(1));
    keep(this.add.rectangle(this.ox - T, this.oy + s.height * T, (s.width + 2) * T, 8, 0x0b0710).setOrigin(0, 0).setDepth(1));
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) {
      const v = (x * 7 + y * 13 + ((x * y) % 5)) % 4;
      keep(this.add.image(this.ox + x * T, this.oy + y * T, `${boss ? 'ash' : 'floor'}-${v}`).setOrigin(0, 0).setDepth(1));
    }
    for (let x = -1; x <= s.width; x += s.width + 1) for (let y = 0; y < s.height; y++) {
      keep(this.add.image(this.ox + x * T, this.oy + y * T, 'wall').setOrigin(0, 0).setDepth(1).setCrop(0, 0, T, T).setTint(0x8a7f99));
    }

    this.zoneG = keep(this.add.graphics().setDepth(3));
    this.auraG = keep(this.add.graphics().setDepth(3));
    this.moveG = keep(this.add.graphics().setDepth(4));
    this.targetG = keep(this.add.graphics().setDepth(4));
    this.areaG = keep(this.add.graphics().setDepth(5));
    this.teleG = keep(this.add.graphics().setDepth(5));
    this.hoverG = keep(this.add.graphics().setDepth(6));
    this.lineG = keep(this.add.graphics().setDepth(800));
    keep(this.tweens.add({ targets: this.teleG, alpha: { from: 1, to: 0.45 }, duration: 520, yoyo: true, repeat: -1 }) as unknown as Phaser.GameObjects.GameObject);

    // obstacles
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) {
      if (!s.blocked[y * s.width + x]) continue;
      const isBrazier = s.braziers.some(p => p.x === x && p.y === y);
      const img = keep(this.add.image(this.ox + x * T + T / 2, this.oy + y * T + T, isBrazier ? 'brazier' : 'pillar').setOrigin(0.5, 1).setDepth(10 + y * 10 + 6));
      void img;
      if (isBrazier) {
        const fx = this.ox + x * T + T / 2, fy = this.oy + y * T + T - 13 * PX;
        keep(this.add.particles(fx, fy, 'px2', {
          x: { min: -10, max: 10 }, speedY: { min: -70, max: -30 }, speedX: { min: -8, max: 8 }, lifespan: { min: 300, max: 700 },
          scale: { start: 1.6, end: 0 }, tint: [0xffe86b, 0xff9a2e, 0xff5a1f], frequency: 25, blendMode: 'ADD',
        }).setDepth(10 + y * 10 + 7));
        this.addLight(fx, fy, 3.2, 0xff8a2a);
      }
    }
    // braises flottantes
    keep(this.add.particles(0, 0, 'px', {
      x: { min: this.ox, max: this.ox + s.width * T }, y: { min: this.oy + s.height * T, max: this.oy + s.height * T + 10 },
      speedY: { min: -26, max: -10 }, speedX: { min: -6, max: 6 }, lifespan: 7000, alpha: { start: 0.9, end: 0 },
      scale: { start: boss ? 1.4 : 1, end: 0.4 }, tint: [0xff8a2a, 0xffd23f], frequency: boss ? 70 : 160, blendMode: 'ADD',
    }).setDepth(850));

    // obscurité éclairée par les sources de lumière
    this.dark = keep(this.add.renderTexture(0, 0, VIEW, VIEW).setOrigin(0, 0).setDepth(7));
    this.glowStamp = this.make.image({ key: 'glow', add: false });
    const vign = keep(this.add.graphics().setDepth(890));
    for (let i = 0; i < 18; i++) {
      vign.lineStyle(6, 0x05030a, 0.09 * (1 - i / 18));
      vign.strokeRect(i * 6, i * 6, VIEW - i * 12, VIEW - i * 12);
    }

    this.markerTri = this.add.triangle(0, 0, 0, 0, 14, 0, 7, 10, 0xffe680);
    this.marker = keep(this.add.container(0, 0, [this.markerTri]).setDepth(900).setVisible(false));
    this.tweens.add({ targets: this.markerTri, y: 6, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    void this.world;
    this.sync();
  }

  addLight(x: number, y: number, r: number, color: number) {
    const glow = this.add.image(x, y, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(color).setAlpha(0.32).setScale(r * 0.9).setDepth(880);
    this.built.push(glow);
    this.lamps.push({ x, y, r, color, glow, phase: Math.random() * 10 });
  }

  update(time: number) {
    if (!this.dark) return;
    const s = this.b?.s;
    this.dark.clear();
    this.dark.fill(0x070410, ASH.has(s?.encounterId ?? '') ? 0.5 : 0.42);
    const stamp = (x: number, y: number, r: number, a = 1) => {
      this.glowStamp.setPosition(x, y).setScale(r).setAlpha(a);
      this.dark.erase(this.glowStamp);
    };
    for (const l of this.lamps) {
      const f = 1 + Math.sin(time / 90 + l.phase) * 0.04 + Math.sin(time / 37 + l.phase) * 0.03;
      stamp(l.x, l.y, l.r * f);
      l.glow?.setScale(l.r * 0.9 * f).setAlpha(0.28 + 0.06 * Math.sin(time / 70 + l.phase));
    }
    if (s) {
      for (const u of s.units) if (u.state !== 'dead') stamp(this.cx(u.pos), this.cy(u.pos), u.team === 'hero' ? 1.5 : 1.1, 0.8);
      for (const z of s.zones) if (z.kind === 'fire') for (const c of z.cells) stamp(this.cx(c), this.cy(c), 1.2, 0.9);
    }
  }

  // ───────────────────────── unités ─────────────────────────
  private makeView(u: Unit): UnitView {
    const big = !!u.boss;
    const c = this.add.container(this.cx(u.pos), this.feetY(u.pos));
    const shadow = this.add.ellipse(0, 0, big ? 64 : 36, big ? 16 : 10, 0x000000, 0.45);
    const ring = this.add.ellipse(0, 0, big ? 70 : 40, big ? 20 : 13).setStrokeStyle(2, u.team === 'hero' ? 0x5fb4ff : 0xff4d4d, 0.9);
    const spr = this.add.image(0, 2, `unit-${u.kind}`).setOrigin(0.5, 1);
    const topY = -spr.height - 6;
    const barW = big ? 60 : 34;
    const hpBg = this.add.rectangle(-barW / 2 - 1, topY - 1, barW + 2, 7, 0x0b0710).setOrigin(0, 0);
    const hp = this.add.rectangle(-barW / 2, topY, barW, 5, u.team === 'hero' ? 0x4ade80 : 0xef4444).setOrigin(0, 0);
    const shieldBar = this.add.rectangle(-barW / 2, topY, 0, 2, 0xffe680).setOrigin(0, 0);
    const pips = this.add.graphics();
    const intentBg = this.add.rectangle(barW / 2 + 9, topY - 6, 20, 20, 0x140c1c, 0.85).setStrokeStyle(1, 0xffffff, 0.6).setVisible(false);
    const intent = this.add.image(barW / 2 + 9, topY - 6, 'icon-sword').setVisible(false);
    c.add([shadow, ring, spr, hpBg, hp, shieldBar, pips, intentBg, intent]);
    const v: UnitView = { c, spr, shadow, ring, hp, hpBg, shieldBar, pips, intent, intentBg, barW, topY, gone: false };
    this.tweens.add({ targets: spr, scaleY: { from: 1, to: 1.035 }, scaleX: { from: 1, to: 0.985 }, duration: 900 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 500 });
    this.views.set(u.id, v);
    return v;
  }

  private view(id: string): UnitView | undefined { return this.views.get(id); }

  private syncUnit(u: Unit) {
    let v = this.view(u.id);
    if (!v) v = this.makeView(u);
    if (u.state === 'dead') {
      if (!v.gone) { v.gone = true; v.c.setVisible(false); }
      return;
    }
    v.c.setVisible(true).setAlpha(1);
    v.c.setPosition(this.cx(u.pos), this.feetY(u.pos)).setDepth(10 + u.pos.y * 10 + 5);
    v.hp.width = v.barW * Math.max(0, u.hp / u.maxHp);
    const sh = u.statuses.find(st => st.id === 'protege')?.value ?? 0;
    v.shieldBar.width = Math.min(v.barW, v.barW * (sh / u.maxHp));
    v.spr.setAngle(u.state === 'downed' ? 90 : 0).setY(u.state === 'downed' ? -4 : 2);
    // le grand sprite du boss devient translucide s'il masque une unité derrière lui
    v.spr.setAlpha(u.boss && this.b.s.units.some(o => o.state !== 'dead' && o.id !== u.id && o.pos.y === u.pos.y - 1 && Math.abs(o.pos.x - u.pos.x) <= 1) ? 0.55 : 1);
    v.spr.clearTint();
    if (u.state === 'downed') v.spr.setTint(0x777777);
    else if (u.statuses.some(st => st.id === 'gele')) v.spr.setTint(0xbff4ff);
    else if (u.statuses.some(st => st.id === 'ralenti')) v.spr.setTint(0xc4e4ff);
    else if (u.statuses.some(st => st.id === 'vulnerable')) v.spr.setTint(0xff9cf5);
    else if (u.statuses.some(st => st.id === 'enrage')) v.spr.setTint(0xffb0a0);
    v.pips.clear();
    u.statuses.forEach((st, i) => {
      const col = Phaser.Display.Color.HexStringToColor(STATUS_INFO[st.id].color).color;
      v!.pips.fillStyle(0x0b0710, 1).fillRect(-v!.barW / 2 + i * 8 - 1, v!.topY + 7, 8, 8);
      v!.pips.fillStyle(col, 1).fillRect(-v!.barW / 2 + i * 8, v!.topY + 8, 6, 6);
    });
    if (u.armed) {
      v.pips.lineStyle(2, 0x7dd3fc, 1).strokeCircle(-v.barW / 2 - 8, v.topY + 3, 4);
    }
    const intent = u.team === 'enemy' ? u.intent : null;
    if (intent) {
      const key = `icon-${INTENT_ICON[intent.abilityId] ?? 'sword'}`;
      v.intent.setTexture(key).setVisible(true);
      v.intentBg.setVisible(true).setFillStyle(intent.heavy ? 0x5a0d16 : 0x140c1c, 0.9).setStrokeStyle(1, intent.heavy ? 0xff4d4d : 0xffffff, 0.7);
    } else { v.intent.setVisible(false); v.intentBg.setVisible(false); }
  }

  sync() {
    if (!this.b) return;
    const s = this.b.s;
    for (const u of s.units) this.syncUnit(u);
    this.drawTelegraphs();
    this.drawZones();
    this.drawAuras();
    this.drawIntentLines();
    const cur = this.b.current();
    if (cur && cur.state === 'alive' && s.outcome === 'ongoing') {
      const v = this.view(cur.id)!;
      this.marker.setVisible(true).setPosition(this.cx(cur.pos), this.feetY(cur.pos) + v.topY - 18);
      this.markerTri.setFillStyle(cur.team === 'hero' ? 0xffe680 : 0xff6b6b);
    } else this.marker.setVisible(false);
  }

  private drawTelegraphs() {
    this.teleG.clear();
    this.teleTexts.forEach(t => t.destroy());
    this.teleTexts = [];
    for (const u of this.b.alive()) {
      if (!u.cast) continue;
      const d = ABILITIES[u.cast.abilityId];
      let cells = u.cast.cells;
      const tgt = this.b.unit(u.cast.targetId);
      if (d.homing && tgt && tgt.state === 'alive') cells = areaCells(this.b.s, d.area, tgt.pos, tgt.pos);
      const hero = u.team === 'hero';
      const room = d.area === 'room';
      const col = hero ? 0x5fb4ff : room ? 0xff2a6a : d.id === 'chaineBrulante' ? 0xffa21f : 0xff3b3b;
      for (const c of cells) {
        this.teleG.fillStyle(col, room ? 0.16 : 0.3).fillRect(this.ox + c.x * T + 2, this.oy + c.y * T + 2, T - 4, T - 4);
        this.teleG.lineStyle(2, col, 0.9).strokeRect(this.ox + c.x * T + 3, this.oy + c.y * T + 3, T - 6, T - 6);
      }
      const anchor = room ? u.pos : d.homing && tgt ? tgt.pos : cells[Math.floor(cells.length / 2)] ?? u.pos;
      const label = room ? `${d.name.toUpperCase()} ${u.cast.turnsLeft}` : d.id === 'chaineBrulante' ? `PARTAGEZ ${u.cast.turnsLeft}` : String(u.cast.turnsLeft);
      const txt = this.add.text(this.cx(anchor), this.cy(anchor) + (room ? 34 : d.id === 'chaineBrulante' ? -30 : 0), label, {
        fontFamily: FONT, fontSize: room || d.id === 'chaineBrulante' ? '20px' : '22px', color: hero ? '#bfe3ff' : '#ffdddd', stroke: '#000', strokeThickness: 4,
      }).setOrigin(0.5).setDepth(870);
      this.teleTexts.push(txt);
    }
  }

  /** Aura du Paladin : contour du carré couvert (or : rempart, rose : ardeur). */
  private drawAuras() {
    this.auraG.clear();
    for (const u of this.b.s.units) {
      if (u.kind !== 'paladin' || u.state !== 'alive') continue;
      const r = this.b.auraRange(u);
      const col = u.aiState.ardeur ? 0xf472b6 : 0xfcd34d;
      const x0 = Math.max(0, u.pos.x - r), y0 = Math.max(0, u.pos.y - r);
      const x1 = Math.min(this.b.s.width - 1, u.pos.x + r), y1 = Math.min(this.b.s.height - 1, u.pos.y + r);
      const x = this.ox + x0 * T, y = this.oy + y0 * T, w = (x1 - x0 + 1) * T, h = (y1 - y0 + 1) * T;
      this.auraG.fillStyle(col, this.b.has(u, 'rayonnement') ? 0.1 : 0.05).fillRect(x, y, w, h);
      this.auraG.lineStyle(2, col, 0.6).strokeRect(x + 1, y + 1, w - 2, h - 2);
      // Étendard de l'aube : l'ancienne aura, encore active, en liseré intérieur
      if (u.aiState.auraPassee) this.auraG.lineStyle(2, u.aiState.auraPassee === 1 ? 0xf472b6 : 0xfcd34d, 0.6).strokeRect(x + 4, y + 4, w - 8, h - 8);
    }
  }

  private drawZones() {
    this.zoneG.clear();
    const live = new Set(this.b.s.zones.map(z => z.id));
    for (const [id, objs] of this.zoneFx) if (!live.has(id)) { objs.forEach(o => o.destroy()); this.zoneFx.delete(id); }
    for (const z of this.b.s.zones) {
      if (z.kind === 'alerte') {
        // ligne de feu annoncée : cases rouges hachurées
        for (const c of z.cells) {
          const x = this.ox + c.x * T, y = this.oy + c.y * T;
          this.zoneG.fillStyle(0xff2a1f, 0.16).fillRect(x + 1, y + 1, T - 2, T - 2);
          this.zoneG.lineStyle(2, 0xff5d3d, 0.8).strokeRect(x + 3, y + 3, T - 6, T - 6);
          this.zoneG.lineStyle(1, 0xff5d3d, 0.45);
          for (let i = 6; i < T; i += 8) this.zoneG.lineBetween(x + i, y + 3, x + 3, y + i);
        }
        continue;
      }
      const col = z.kind === 'fire' ? 0xff5a1f : z.kind === 'sanctuaire' ? 0xffe680 : z.kind === 'piege' ? 0x5fa8d3 : z.kind === 'ronces' ? 0x4d7c0f : z.kind === 'sacre' ? 0xffc94d : 0x9fd8ff;
      for (const c of z.cells) {
        const x = this.ox + c.x * T, y = this.oy + c.y * T;
        this.zoneG.fillStyle(col, z.kind === 'fire' ? 0.32 : 0.18).fillRect(x + 1, y + 1, T - 2, T - 2);
        if (z.kind === 'piege') {
          // mâchoires de glace : deux rangées de dents
          const cx = x + T / 2, cy = y + T / 2;
          this.zoneG.lineStyle(2, 0xbff4ff, 0.85).strokeCircle(cx, cy, 13);
          for (let i = -2; i <= 2; i++) {
            this.zoneG.lineBetween(cx + i * 5, cy - 9, cx + i * 5 + 2, cy - 3);
            this.zoneG.lineBetween(cx + i * 5, cy + 9, cx + i * 5 + 2, cy + 3);
          }
        }
        if (z.kind === 'ronces') {
          // tiges épineuses en croisillons
          this.zoneG.lineStyle(2, 0x3f6212, 0.9);
          this.zoneG.lineBetween(x + 6, y + T - 8, x + T - 8, y + 6);
          this.zoneG.lineBetween(x + 8, y + 8, x + T - 6, y + T - 10);
          this.zoneG.fillStyle(0xa3e635, 0.9);
          for (const [dx, dy] of [[12, 30], [24, 18], [34, 10], [16, 14], [28, 26], [38, 34]]) this.zoneG.fillRect(x + dx * T / 48, y + dy * T / 48, 2, 2);
        }
        if (z.kind === 'sacre') {
          this.zoneG.lineStyle(2, col, 0.7);
          this.zoneG.lineBetween(x + T / 2, y + 8, x + T / 2, y + T - 8);
          this.zoneG.lineBetween(x + 8, y + T / 2, x + T - 8, y + T / 2);
        }
        if (z.kind === 'sanctuaire') {
          this.zoneG.lineStyle(2, col, 0.7).strokeCircle(x + T / 2, y + T / 2, 14);
          this.zoneG.lineStyle(1, col, 0.6).strokeRect(x + 4, y + 4, T - 8, T - 8);
        }
      }
      if (!this.zoneFx.has(z.id)) {
        const objs: Phaser.GameObjects.GameObject[] = [];
        for (const c of z.cells) {
          if (z.kind === 'piege' || z.kind === 'ronces') continue;
          if (z.kind === 'fire') {
            objs.push(this.add.particles(this.cx(c), this.cy(c) + 14, 'px2', {
              x: { min: -18, max: 18 }, speedY: { min: -60, max: -20 }, lifespan: { min: 300, max: 650 }, scale: { start: 1.5, end: 0 },
              tint: [0xffe86b, 0xff7b1c, 0xc2261b], frequency: 45, blendMode: 'ADD',
            }).setDepth(10 + c.y * 10 + 4));
          } else if (z.kind === 'grele') {
            objs.push(this.add.particles(this.cx(c), this.cy(c) - 30, 'px', {
              x: { min: -20, max: 20 }, speedY: { min: 120, max: 180 }, speedX: -20, lifespan: 260, scale: { start: 1.3, end: 1 },
              tint: [0xffffff, 0xbff4ff], frequency: 70,
            }).setDepth(860));
          } else {
            objs.push(this.add.particles(this.cx(c), this.cy(c) + 10, 'px', {
              x: { min: -16, max: 16 }, speedY: { min: -30, max: -12 }, lifespan: 900, alpha: { start: 1, end: 0 },
              tint: [0xfff3a8, 0xffe680], frequency: 220, blendMode: 'ADD',
            }).setDepth(860));
          }
        }
        this.zoneFx.set(z.id, objs);
      }
    }
  }

  private drawIntentLines() {
    this.lineG.clear();
    for (const u of this.b.alive('enemy')) {
      const it = u.intent;
      if (!it?.targetId || u.cast) continue;
      if (!it.heavy && this.hoverUnitId !== u.id) continue;
      const t = this.b.unit(it.targetId);
      if (!t || t.state !== 'alive') continue;
      const col = it.heavy ? 0xff3b3b : 0xffb3b3;
      const x1 = this.cx(u.pos), y1 = this.cy(u.pos) - 10, x2 = this.cx(t.pos), y2 = this.cy(t.pos) - 10;
      const n = Math.max(2, Math.floor(Phaser.Math.Distance.Between(x1, y1, x2, y2) / 10));
      for (let i = 0; i < n; i += 2) {
        const a = i / n, bb = Math.min(1, (i + 1) / n);
        this.lineG.lineStyle(2, col, 0.85).lineBetween(x1 + (x2 - x1) * a, y1 + (y2 - y1) * a, x1 + (x2 - x1) * bb, y1 + (y2 - y1) * bb);
      }
      this.lineG.fillStyle(col, 1).fillCircle(x2, y2, 4);
    }
  }

  // ───────────────────────── surbrillances ─────────────────────────
  private fillCells(g: Phaser.GameObjects.Graphics, cells: Pos[], col: number, a: number, border = true) {
    for (const c of cells) {
      const x = this.ox + c.x * T, y = this.oy + c.y * T;
      g.fillStyle(col, a).fillRect(x + 2, y + 2, T - 4, T - 4);
      if (border) g.lineStyle(1, col, Math.min(1, a * 3)).strokeRect(x + 3, y + 3, T - 6, T - 6);
    }
  }
  setMoveCells(cells: Pos[]) { this.moveG.clear(); this.fillCells(this.moveG, cells, 0x5fb4ff, 0.2); }
  setTargetCells(cells: Pos[], ally: boolean) { this.targetG.clear(); this.fillCells(this.targetG, cells, ally ? 0x4ade80 : 0xff6b6b, 0.18); }
  setAreaCells(cells: Pos[]) { this.areaG.clear(); this.fillCells(this.areaG, cells, 0xffb347, 0.35); }
  setHover(p: Pos | null) {
    this.hoverG.clear();
    if (!p) return;
    this.hoverG.lineStyle(2, 0xffffff, 0.8).strokeRect(this.ox + p.x * T + 1, this.oy + p.y * T + 1, T - 2, T - 2);
  }
  setHoverUnit(id: string | null) { if (id !== this.hoverUnitId) { this.hoverUnitId = id; if (this.b) this.drawIntentLines(); } }
  setPreview(entries: PreviewEntry[]) {
    this.previewTexts.forEach(t => t.destroy());
    this.previewTexts = [];
    const byUnit = new Map<string, string[]>();
    for (const e of entries) {
      const arr = byUnit.get(e.unitId) ?? [];
      if (e.kind === 'damage') arr.push(`-${e.amount}${e.crit ? ' CRIT' : ''}`);
      else if (e.kind === 'heal' && e.amount > 0) arr.push(`+${e.amount}`);
      else if (e.kind === 'shield') arr.push(`◆${e.amount}`);
      else if (e.label) arr.push(e.label);
      byUnit.set(e.unitId, arr);
    }
    for (const [id, lines] of byUnit) {
      const u = this.b.unit(id); const v = this.view(id);
      if (!u || !v || !lines.length) continue;
      const crit = lines.some(l => l.includes('CRIT'));
      const t = this.add.text(this.cx(u.pos), this.feetY(u.pos) + v.topY - 14, [...new Set(lines)].join('\n'), {
        fontFamily: FONT, fontSize: '15px', color: crit ? '#ffe45c' : '#ffffff', stroke: '#000', strokeThickness: 4, align: 'center',
        backgroundColor: 'rgba(20,12,28,0.6)', padding: { x: 3, y: 1 }, letterSpacing: 1,
      }).setOrigin(0.5, 1).setDepth(1000);
      this.previewTexts.push(t);
    }
  }
  clearHighlights() {
    this.moveG.clear(); this.targetG.clear(); this.areaG.clear(); this.setPreview([]);
  }

  // ───────────────────────── mise en scène des événements ─────────────────────────
  private wait(ms: number) { return new Promise<void>(r => this.time.delayedCall(ms / this.spd, () => r())); }
  private tw(cfg: Phaser.Types.Tweens.TweenBuilderConfig) {
    return new Promise<void>(r => this.tweens.add({ ...cfg, duration: ((cfg.duration as number) ?? 200) / this.spd, onComplete: () => r() }));
  }

  floatText(x: number, y: number, text: string, color: string, size = 18, rise = 34, life = 750) {
    const t = this.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#0b0710', strokeThickness: 5, fontStyle: 'bold', letterSpacing: 1 })
      .setOrigin(0.5).setDepth(1001);
    this.tweens.add({ targets: t, y: y - rise, duration: life / this.spd, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: t, alpha: 0, delay: (life * 0.6) / this.spd, duration: (life * 0.4) / this.spd, onComplete: () => t.destroy() });
    if (size > 20) this.tweens.add({ targets: t, scale: { from: 1.6, to: 1 }, duration: 180 / this.spd, ease: 'Back.easeOut' });
  }

  burst(x: number, y: number, color: number | number[], n = 14, speed = 120, key = 'px2', life = 450) {
    const e = this.add.particles(0, 0, key, {
      speed: { min: speed * 0.3, max: speed }, lifespan: { min: life * 0.5, max: life }, scale: { start: 1.6, end: 0 },
      tint: color, blendMode: 'ADD', emitting: false,
    }).setDepth(950);
    e.explode(n, x, y);
    this.time.delayedCall(life + 100, () => e.destroy());
  }

  private flashUnit(id: string, color = 0xffffff) {
    const v = this.view(id);
    if (!v) return;
    v.spr.setTintFill(color);
    this.time.delayedCall(90 / this.spd, () => { const u = this.b.unit(id); if (u) this.syncUnit(u); else v.spr.clearTint(); });
  }

  private async projectile(from: Pos, to: Pos, color: number, size = 1.6, ms = 240) {
    const x1 = this.cx(from), y1 = this.cy(from) - 16, x2 = this.cx(to), y2 = this.cy(to) - 16;
    const orb = this.add.image(x1, y1, 'glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(0.25 * size).setDepth(940);
    const core = this.add.rectangle(x1, y1, 6 * size, 6 * size, 0xffffff).setDepth(941);
    const trail = this.add.particles(0, 0, 'px2', { speed: 20, lifespan: 260, scale: { start: 1.4 * size, end: 0 }, tint: color, blendMode: 'ADD', frequency: 12, follow: orb }).setDepth(939);
    await this.tw({ targets: [orb, core], x: x2, y: y2, duration: ms, ease: 'Quad.easeIn' });
    orb.destroy(); core.destroy();
    trail.stop();
    this.time.delayedCall(300, () => trail.destroy());
    this.burst(x2, y2, [color, 0xffffff], 16, 140);
  }

  private async lunge(u: Unit, target: Pos) {
    const v = this.view(u.id);
    if (!v) return;
    const dx = (this.cx(target) - v.c.x) * 0.35, dy = (this.feetY(target) - v.c.y) * 0.35;
    await this.tw({ targets: v.c, x: v.c.x + dx, y: v.c.y + dy, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
  }

  private slash(p: Pos, color: number, big = false) {
    const g = this.add.graphics().setDepth(945);
    const x = this.cx(p), y = this.cy(p) - 12;
    g.lineStyle(big ? 5 : 3, color, 1);
    g.beginPath(); g.arc(x, y, big ? 26 : 18, -2.4, -0.3); g.strokePath();
    g.lineStyle(2, 0xffffff, 1);
    g.beginPath(); g.arc(x, y, big ? 22 : 15, -2.2, -0.5); g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: 260 / this.spd, onComplete: () => g.destroy() });
  }

  private beam(from: Pos, to: Pos, color: number) {
    const g = this.add.graphics().setDepth(944).setBlendMode(Phaser.BlendModes.ADD);
    g.lineStyle(6, color, 0.5).lineBetween(this.cx(from), this.cy(from) - 16, this.cx(to), this.cy(to) - 16);
    g.lineStyle(2, 0xffffff, 0.9).lineBetween(this.cx(from), this.cy(from) - 16, this.cx(to), this.cy(to) - 16);
    this.tweens.add({ targets: g, alpha: 0, duration: 350 / this.spd, onComplete: () => g.destroy() });
    this.burst(this.cx(to), this.cy(to) - 14, [color, 0xffffff], 10, 70, 'px');
  }

  private ringFx(p: Pos, color: number, r = 60) {
    const c = this.add.circle(this.cx(p), this.cy(p), 8).setStrokeStyle(3, color, 1).setDepth(946);
    this.tweens.add({ targets: c, radius: r, alpha: 0, duration: 400 / this.spd, ease: 'Cubic.easeOut', onComplete: () => c.destroy() });
  }

  /** Joue les événements un par un ; l'état affiché avance au même rythme que les animations. */
  async play(events: BattleEvent[], final?: BattleState, onEvent?: (e: BattleEvent) => void) {
    for (const e of events) {
      if (final) applyEvent(this.b.s, e, final);
      await this.handle(e);
      if (AURA_EVENTS.has(e.t)) this.drawAuras();
      onEvent?.(e);
    }
    this.sync();
  }

  private async handle(e: BattleEvent) {
    const b = this.b;
    switch (e.t) {
      case 'turnStart': {
        const u = b.unit(e.unitId);
        if (!u || u.state === 'dead') return;
        this.sync();
        if (u.team === 'enemy') { this.ringFx(u.pos, 0xff6b6b, 34); await this.wait(220); }
        return;
      }
      case 'move': {
        const v = this.view(e.unitId);
        if (!v) return;
        for (const p of e.path.slice(1)) {
          v.c.setDepth(10 + p.y * 10 + 5);
          await this.tw({ targets: v.c, x: this.cx(p), y: this.feetY(p), duration: 95, ease: 'Linear' });
        }
        return;
      }
      case 'teleport': {
        const v = this.view(e.unitId);
        const u = b.unit(e.unitId);
        if (!v || !u) return;
        const col = u.kind === 'voleur' ? 0x9b59ff : u.kind === 'mage' ? 0x8fd3ff : 0x9ad0ff;
        if (u.kind === 'guerrier') {
          const mid = { x: (this.cx(e.from) + this.cx(e.to)) / 2, y: Math.min(this.feetY(e.from), this.feetY(e.to)) - 60 };
          await this.tw({ targets: v.c, x: mid.x, y: mid.y, duration: 140, ease: 'Quad.easeOut' });
          await this.tw({ targets: v.c, x: this.cx(e.to), y: this.feetY(e.to), duration: 140, ease: 'Quad.easeIn' });
          this.cameras.main.shake(90, 0.004);
          this.burst(this.cx(e.to), this.feetY(e.to), [0xd8cdb2, 0x9ad0ff], 14, 90);
        } else {
          this.burst(this.cx(e.from), this.cy(e.from) - 10, col, 18, 90);
          await this.tw({ targets: v.c, alpha: 0, duration: 110 });
          v.c.setPosition(this.cx(e.to), this.feetY(e.to)).setDepth(10 + e.to.y * 10 + 5);
          this.burst(this.cx(e.to), this.cy(e.to) - 10, col, 18, 90);
          await this.tw({ targets: v.c, alpha: 1, duration: 110 });
        }
        return;
      }
      case 'ability': {
        const u = b.unit(e.unitId);
        if (!u) return;
        const fx = FX[e.abilityId] ?? { kind: 'none', color: 0xffffff };
        const name = ABILITIES[e.abilityId]?.name;
        const v = this.view(u.id);
        if (v && name) this.floatText(v.c.x, v.c.y + v.topY - 10, name, u.team === 'hero' ? '#cfe8ff' : '#ffc9c9', 14, 18, 900);
        if (fx.kind === 'melee') { const p = this.lunge(u, e.target); this.slash(e.target, fx.color, ['coupLourd', 'execution', 'assautSauvage'].includes(e.abilityId)); await p; }
        else if (fx.kind === 'bolt') await this.projectile(u.pos, e.target, fx.color, e.abilityId === 'eclat' ? 1.2 : 1.6);
        else if (fx.kind === 'beam') this.beam(u.pos, e.target, fx.color);
        else if (fx.kind === 'self') {
          this.ringFx(u.pos, fx.color);
          if (e.abilityId === 'onde') for (let i = 0; i < 4; i++) this.burst(this.cx(u.pos), this.cy(u.pos), [0xbff4ff, 0xffffff], 22, 220, 'shard');
          if (e.abilityId === 'sanctuaire') this.ringFx(e.target, 0xffe680, 90);
          await this.wait(120);
        }
        return;
      }
      case 'damage': {
        const t = b.unit(e.targetId);
        const v = this.view(e.targetId);
        if (!t || !v) return;
        v.hp.width = v.barW * Math.max(0, e.hp / t.maxHp);
        this.flashUnit(t.id);
        const x = v.c.x, y = v.c.y + v.topY;
        const kb = this.tweens.add({ targets: v.spr, x: { from: -4, to: 0 }, duration: 160 / this.spd, ease: 'Bounce.easeOut' });
        void kb;
        const col = e.kind === 'fire' ? '#ffb347' : e.kind === 'bleed' ? '#ff6b81' : e.kind === 'frost' ? '#bff4ff' : e.kind === 'holy' ? '#ffe680' : t.team === 'hero' ? '#ff8f8f' : '#ffffff';
        if (e.amount > 0) this.floatText(x + (Math.random() * 16 - 8), y + 6, e.crit ? `${e.amount}!` : `${e.amount}`, e.crit ? '#ffe45c' : col, e.crit ? 28 : 19, 38);
        if (e.absorbed > 0) this.floatText(x + 18, y + 18, `◆${e.absorbed}`, '#ffe680', 14, 22);
        const tick = e.kind === 'fire' ? 'Brûlure' : e.kind === 'bleed' ? 'Saignement' : e.kind === 'frost' ? 'Grêle' : e.kind === 'sanction' ? 'Sanction' : e.kind === 'riposte' ? 'Riposte' : e.kind === 'holy' ? 'Éclat sacré' : null;
        if (tick) { this.floatText(x, y + 30, tick, col, 13, 14, 900); await this.wait(180); }
        this.burst(x, v.c.y - 22, e.crit ? [0xffe45c, 0xffffff] : [0xff5d5d, 0xffffff], e.crit ? 22 : 10, e.crit ? 170 : 110, 'px');
        if (e.crit) { this.cameras.main.shake(120, 0.006); await this.wait(70); }
        await this.wait(70);
        return;
      }
      case 'heal': {
        const v = this.view(e.targetId); const t = b.unit(e.targetId);
        if (!v || !t || e.amount <= 0) return;
        v.hp.width = v.barW * (e.hp / t.maxHp);
        this.floatText(v.c.x, v.c.y + v.topY + 6, `+${e.amount}`, '#6dff9e', 19, 36);
        const em = this.add.particles(v.c.x, v.c.y - 10, 'px', { x: { min: -16, max: 16 }, speedY: { min: -80, max: -30 }, lifespan: 600, tint: [0x6dff9e, 0xffffff], blendMode: 'ADD', emitting: false }).setDepth(950);
        em.explode(18);
        this.time.delayedCall(700, () => em.destroy());
        await this.wait(80);
        return;
      }
      case 'shield': {
        const v = this.view(e.targetId);
        if (!v) return;
        const bub = this.add.ellipse(v.c.x, v.c.y - 24, 44, 56).setStrokeStyle(3, 0xffe680, 0.9).setFillStyle(0xffe680, 0.15).setDepth(946);
        this.tweens.add({ targets: bub, scale: { from: 0.6, to: 1.1 }, alpha: 0, duration: 500 / this.spd, onComplete: () => bub.destroy() });
        this.floatText(v.c.x, v.c.y + v.topY + 4, `◆${e.amount}`, '#ffe680', 16, 24);
        return;
      }
      case 'dodge': {
        const v = this.view(e.unitId);
        if (!v) return;
        this.floatText(v.c.x, v.c.y + v.topY, 'Esquive', '#c4b5fd', 17);
        await this.tw({ targets: v.spr, x: 10, duration: 80, yoyo: true });
        return;
      }
      case 'statusAdd': {
        const v = this.view(e.unitId); const info = STATUS_INFO[e.status];
        if (!v || e.status === 'garde') return;
        if (e.status === 'gele') for (let i = 0; i < 2; i++) this.burst(v.c.x, v.c.y - 20, [0xffffff, 0xbff4ff], 16, 100, 'shard');
        this.floatText(v.c.x, v.c.y + v.topY + 22, info.name, info.color, 14, 16, 800);
        const u = b.unit(e.unitId); if (u) this.syncUnit(u);
        return;
      }
      case 'statusRemove': { const u = b.unit(e.unitId); if (u) this.syncUnit(u); return; }
      case 'combo': {
        const v = this.view(e.unitId);
        if (!v) return;
        const big = /RUPTURE|ÉLAN|Exécution parfaite/.test(e.label);
        this.floatText(v.c.x, v.c.y + v.topY - 26, e.label.toUpperCase(), big ? '#ff7dfa' : '#ffd23f', big ? 30 : 24, 30, 1000);
        this.cameras.main.shake(100, big ? 0.008 : 0.004);
        this.burst(v.c.x, v.c.y - 30, [0xffd23f, 0xffffff, 0xff9a2e], 20, 160);
        await this.wait(120);
        return;
      }
      case 'castStart': {
        const u = b.unit(e.unitId); const v = this.view(e.unitId);
        if (!u || !v) return;
        const col = u.team === 'hero' ? 0x8fd3ff : 0xff6b1f;
        const g = this.add.image(v.c.x, v.c.y - 22, 'glow').setTint(col).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3).setDepth(940);
        this.tweens.add({ targets: g, scale: 0.9, alpha: 0, duration: 600 / this.spd, onComplete: () => g.destroy() });
        this.floatText(v.c.x, v.c.y + v.topY - 10, `Incante : ${ABILITIES[e.abilityId].name}`, u.team === 'hero' ? '#bfe3ff' : '#ffb0a0', 14, 20, 1000);
        this.drawTelegraphs();
        await this.wait(260);
        return;
      }
      case 'castResolve': await this.resolveFx(e.unitId, e.abilityId, e.cells); this.drawTelegraphs(); return;
      case 'castCancel': this.drawTelegraphs(); return;
      case 'reaction': {
        const v = this.view(e.unitId);
        const name = e.reactionId === 'garde' ? 'Garde' : REACTIONS[e.reactionId]?.name;
        if (!v || !name) return;
        this.floatText(v.c.x, v.c.y + v.topY - 8, `⟳ ${name}`, '#7dd3fc', 16, 22, 900);
        this.ringFx(b.unit(e.unitId)!.pos, 0x7dd3fc, 40);
        if (e.reactionId === 'interposition' && e.targetId) {
          const t = b.unit(e.targetId)!; const u = b.unit(e.unitId)!;
          await this.lunge(u, t.pos);
        }
        await this.wait(160);
        return;
      }
      case 'interrupt': {
        const v = this.view(e.targetId);
        if (!v) return;
        this.floatText(v.c.x, v.c.y + v.topY - 6, 'INTERROMPU', '#7dd3fc', 22, 26, 1000);
        this.burst(v.c.x, v.c.y - 24, [0x7dd3fc, 0xffffff], 24, 180, 'shard');
        await this.wait(120);
        return;
      }
      case 'sanction': {
        const u = b.unit(e.unitId); const t = b.unit(e.targetId);
        if (!u || !t) return;
        const v = this.view(u.id)!;
        this.floatText(v.c.x, v.c.y + v.topY - 8, 'Sanction', '#9ad0ff', 15, 20);
        await this.lunge(u, t.pos);
        this.slash(t.pos, 0x9ad0ff);
        return;
      }
      case 'ruptureBreak': {
        const v = this.view(e.unitId);
        if (!v) return;
        this.cameras.main.flash(180, 255, 80, 240);
        this.cameras.main.shake(260, 0.012);
        for (let i = 0; i < 3; i++) this.burst(v.c.x, v.c.y - 40, [0xff3df0, 0xffffff, 0xb388ff], 30, 260, 'shard', 700);
        this.floatText(v.c.x, v.c.y + v.topY - 30, 'RUPTURE', '#ff7dfa', 36, 40, 1300);
        await this.wait(350);
        return;
      }
      case 'downed': {
        const v = this.view(e.unitId);
        if (!v) return;
        this.floatText(v.c.x, v.c.y + v.topY, 'À TERRE', '#ff8f8f', 20, 26, 1100);
        await this.tw({ targets: v.spr, angle: 90, y: -4, duration: 240, ease: 'Bounce.easeOut' });
        v.spr.setTint(0x777777);
        return;
      }
      case 'revive': {
        const v = this.view(e.unitId); const u = b.unit(e.unitId);
        if (!v || !u) return;
        this.ringFx(u.pos, 0xfff2b3, 50);
        await this.tw({ targets: v.spr, angle: 0, y: 2, duration: 220 });
        this.floatText(v.c.x, v.c.y + v.topY, 'Relevé !', '#fff2b3', 20);
        this.syncUnit(u);
        return;
      }
      case 'death': {
        const v = this.view(e.unitId); const u = b.unit(e.unitId);
        if (!v || !u) return;
        const em = this.add.particles(v.c.x, v.c.y - 20, 'px2', { x: { min: -16, max: 16 }, y: { min: -20, max: 20 }, speedY: { min: -70, max: -20 }, lifespan: 900, scale: { start: 1.5, end: 0 }, tint: u.team === 'hero' ? [0x9ad0ff, 0xffffff] : [0x2a2330, 0xff6a1f, 0x6f6a78], emitting: false }).setDepth(950);
        em.explode(u.boss ? 120 : 40);
        this.time.delayedCall(1000, () => em.destroy());
        await this.tw({ targets: v.c, alpha: 0, duration: 380 });
        v.gone = true;
        v.c.setVisible(false);
        if (u.boss) { this.cameras.main.flash(400, 255, 200, 120); this.cameras.main.shake(500, 0.014); }
        return;
      }
      case 'zoneAdd': case 'zoneRemove': this.drawZones(); return;
      case 'pulse': {
        const u = b.unit(e.unitId);
        if (!u) return;
        const col = u.kind === 'totemSoin' ? 0x5df08a : 0x8fd3ff;
        this.ringFx(u.pos, col, 52);
        await this.wait(90);
        return;
      }
      case 'despawn': {
        const v = this.view(e.unitId);
        if (!v) return;
        await this.tw({ targets: v.c, alpha: 0, duration: 220 });
        v.gone = true;
        v.c.setVisible(false);
        return;
      }
      case 'respawn': {
        const u = b.unit(e.unitId); const v = this.view(e.unitId);
        if (!u || !v) return;
        v.gone = false;
        v.spr.setAngle(0).clearTint();
        this.syncUnit(u);
        v.c.setAlpha(0);
        this.ringFx(u.pos, 0xa3e635, 50);
        this.floatText(v.c.x, v.c.y + v.topY, 'De retour !', '#d9f99d', 18);
        await this.tw({ targets: v.c, alpha: 1, duration: 260 });
        return;
      }
      case 'summon': {
        const u = b.unit(e.unitId);
        if (!u) return;
        const v = this.view(u.id) ?? this.makeView(u);
        v.c.setAlpha(0);
        const hero = u.team === 'hero';
        this.ringFx(u.pos, hero ? 0x5fb4ff : 0xff6a1f, 60);
        this.burst(this.cx(u.pos), this.cy(u.pos), hero ? [0x8fd3ff, 0xffffff] : [0xff6a1f, 0xffe86b], 30, 160);
        this.syncUnit(u);
        await this.tw({ targets: v.c, alpha: 1, duration: 300 });
        return;
      }
      case 'enrage': {
        const v = this.view(e.unitId);
        if (!v) return;
        this.cameras.main.flash(300, 255, 40, 0);
        this.floatText(v.c.x, v.c.y + v.topY - 30, 'RAGE', '#ff2a00', 34, 40, 1400);
        return;
      }
      case 'intent': { const u = b.unit(e.unitId); if (u) this.syncUnit(u); return; }
      default: return;
    }
  }

  private async resolveFx(unitId: string, abilityId: string, cells: Pos[]) {
    const b = this.b;
    const u = b.unit(unitId);
    if (!u) return;
    switch (abilityId) {
      case 'bouleDeFeu': {
        const center = cells[0] ?? u.pos;
        await this.projectile(u.pos, center, 0xff7b1c, 2.4, 300);
        this.cameras.main.shake(140, 0.007);
        for (const c of cells) this.burst(this.cx(c), this.cy(c), [0xffe86b, 0xff7b1c, 0xc2261b], 14, 120);
        return;
      }
      case 'balayage': {
        const v = this.view(u.id);
        if (v) await this.lunge(u, cells[Math.min(1, cells.length - 1)] ?? u.pos);
        for (const c of cells) { this.slash(c, 0xff3b3b, true); this.burst(this.cx(c), this.cy(c), [0xff3b3b, 0xffffff], 6, 90, 'px'); }
        this.cameras.main.shake(180, 0.01);
        await this.wait(160);
        return;
      }
      case 'embrasement': case 'chaineBrulante': case 'escarbilles':
        for (const c of cells) {
          const e = this.add.particles(this.cx(c), this.cy(c) + 16, 'px2', { x: { min: -16, max: 16 }, speedY: { min: -260, max: -120 }, lifespan: 500, scale: { start: 2.2, end: 0 }, tint: [0xffe86b, 0xff7b1c, 0xc2261b], blendMode: 'ADD', emitting: false }).setDepth(950);
          e.explode(40);
          this.time.delayedCall(700, () => e.destroy());
        }
        this.cameras.main.shake(200, 0.009);
        await this.wait(200);
        return;
      case 'eruption': case 'effondrement': case 'pouls': {
        this.cameras.main.flash(abilityId === 'pouls' ? 200 : 350, 255, 70, 20);
        this.cameras.main.shake(450, 0.018);
        for (const h of b.alive('hero')) this.burst(this.cx(h.pos), this.cy(h.pos), [0xffe86b, 0xff3b3b, 0xff7b1c], 40, 220, 'px2', 700);
        await this.wait(400);
        return;
      }
      case 'tempete':
        for (const c of cells) {
          const e = this.add.particles(this.cx(c), this.cy(c) - 80, 'shard', { x: { min: -20, max: 20 }, speedY: { min: 380, max: 520 }, lifespan: 200, tint: [0xffffff, 0xbff4ff], emitting: false }).setDepth(950);
          e.explode(14);
          this.time.delayedCall(400, () => e.destroy());
        }
        this.cameras.main.shake(140, 0.006);
        await this.wait(180);
        return;
      case 'soinSombre': {
        const t = cells[0];
        if (t) this.beam(u.pos, t, 0x5df08a);
        await this.wait(120);
        return;
      }
    }
  }
}
