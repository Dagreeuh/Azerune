// Compteur de dégâts : additionne les événements du combat, par héros et par capacité.
import { ABILITIES, REACTIONS } from '../data/abilities';
import type { BattleEvent, Unit } from '../engine/types';

export type MeterMode = 'degats' | 'soins' | 'subis';

export const MODE_NAME: Record<MeterMode, string> = { degats: 'Dégâts', soins: 'Soins', subis: 'Subis' };

export interface MeterLine { total: number; hits: number; crits: number; max: number }
export interface MeterEntry { id: string; total: number; by: Record<string, MeterLine> }

const EXTRA_NAME: Record<string, string> = {
  feu: 'Feu au sol', brasero: 'Ligne de feu', saignement: 'Saignement', grele: 'Grêle', sanction: 'Zone de contrôle',
  riposte: 'Riposte', tirCouverture: 'Tir de couverture', pulsation: 'Pulsations de totem', regeneration: 'Régénération', floraison: 'Floraison', coeurBraise: 'Cœur de braise', absorption: 'Boucliers (absorbé)', autre: 'Autre',
};

export const sourceName = (ab: string) => ABILITIES[ab]?.name ?? REACTIONS[ab]?.name ?? EXTRA_NAME[ab] ?? ab;

export class Meter {
  data: Record<MeterMode, Record<string, MeterEntry>> = { degats: {}, soins: {}, subis: {} };
  turns: Record<string, number> = {};

  private add(mode: MeterMode, id: string, ab: string, amount: number, crit = false) {
    if (amount <= 0) return;
    const e = (this.data[mode][id] ??= { id, total: 0, by: {} });
    const l = (e.by[ab] ??= { total: 0, hits: 0, crits: 0, max: 0 });
    e.total += amount;
    l.total += amount;
    l.hits++;
    if (crit) l.crits++;
    l.max = Math.max(l.max, amount);
  }

  /** Ajoute un événement. `unit` retrouve une unité (y compris invoquée) par son identifiant. */
  push(e: BattleEvent, unit: (id: string) => Unit | undefined) {
    const hero = (id?: string | null) => (id ? unit(id)?.team === 'hero' : false);
    // un compagnon compte pour son maître ; les coups qu'il subit ne sont pas comptés
    const who = (id: string) => unit(id)?.ownerId ?? id;
    const pet = (id: string) => !!unit(id)?.pet;
    switch (e.t) {
      case 'turnStart':
        if (hero(e.unitId)) this.turns[e.unitId] = (this.turns[e.unitId] ?? 0) + 1;
        break;
      case 'damage': {
        const ab = e.ab ?? 'autre';
        const total = e.amount + e.absorbed;
        if (hero(e.sourceId) && !hero(e.targetId)) this.add('degats', who(e.sourceId!), ab, total, e.crit);
        if (hero(e.targetId) && !pet(e.targetId)) this.add('subis', e.targetId, ab, total, e.crit);
        if (e.absorbed && hero(e.absorbedBy) && hero(e.targetId)) this.add('soins', e.absorbedBy!, 'absorption', e.absorbed);
        break;
      }
      case 'heal':
        if (hero(e.sourceId)) this.add('soins', who(e.sourceId), e.ab ?? 'autre', e.amount);
        break;
    }
  }

  /** Lignes triées d'un mode. */
  rows(mode: MeterMode): MeterEntry[] {
    return Object.values(this.data[mode]).sort((a, b) => b.total - a.total);
  }

  perTurn(id: string, total: number): number {
    return Math.round(total / Math.max(1, this.turns[id] ?? 1));
  }
}
