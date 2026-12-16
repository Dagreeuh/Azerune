import type { BattleEvent, BattleState } from '../engine/types';

/**
 * Fait avancer un état « affiché » événement par événement, pour que l'écran
 * ne montre jamais le résultat d'une action avant son animation.
 */
export function applyEvent(s: BattleState, e: BattleEvent, final: BattleState) {
  const u = (id: string) => s.units.find(x => x.id === id);
  const f = (id: string) => final.units.find(x => x.id === id);
  switch (e.t) {
    case 'turnStart': {
      s.currentId = e.unitId;
      const x = u(e.unitId);
      if (x) x.armed = null;
      break;
    }
    case 'move': { const x = u(e.unitId); if (x) x.pos = { ...e.path[e.path.length - 1] }; break; }
    case 'teleport': { const x = u(e.unitId); if (x) x.pos = { ...e.to }; break; }
    case 'damage': {
      const x = u(e.targetId);
      if (!x) break;
      x.hp = e.hp;
      const sh = x.statuses.find(st => st.id === 'protege');
      if (sh && e.absorbed) sh.value = Math.max(0, (sh.value ?? 0) - e.absorbed);
      break;
    }
    case 'heal': { const x = u(e.targetId); if (x) x.hp = e.hp; break; }
    case 'shield': {
      const sh = u(e.targetId)?.statuses.find(st => st.id === 'protege');
      if (sh) sh.value = (sh.value ?? 0) + e.amount;
      break;
    }
    case 'statusAdd': {
      const x = u(e.unitId);
      if (!x) break;
      const cur = x.statuses.find(st => st.id === e.status);
      const fin = f(e.unitId)?.statuses.find(st => st.id === e.status);
      if (cur) { if (e.stacks !== undefined) cur.stacks = e.stacks; if (fin) cur.turns = fin.turns; }
      else x.statuses.push(fin ? { ...fin, value: e.status === 'protege' ? 0 : fin.value } : { id: e.status, turns: 1, stacks: e.stacks });
      break;
    }
    case 'statusRemove': { const x = u(e.unitId); if (x) x.statuses = x.statuses.filter(st => st.id !== e.status); break; }
    case 'resource': { const x = u(e.unitId); if (x?.resource) x.resource.cur = e.cur; break; }
    case 'momentum': s.momentum = e.value; break;
    case 'rupture': { const x = u(e.unitId); if (x?.rupture) x.rupture.cur = e.cur; break; }
    case 'castStart': { const x = u(e.unitId); if (x) x.cast = { abilityId: e.abilityId, turnsLeft: e.turns, cells: e.cells, targetId: e.targetId }; break; }
    case 'castResolve': case 'castCancel': { const x = u(e.unitId); if (x) x.cast = null; break; }
    case 'intent': { const x = u(e.unitId); if (x) x.intent = e.intent; break; }
    case 'reaction': { const x = u(e.unitId); if (x && e.reactionId !== 'garde') x.armed = null; break; }
    case 'downed': { const x = u(e.unitId); if (x) { x.state = 'downed'; x.hp = 0; x.statuses = []; x.downedTurns = 2; x.cast = null; } break; }
    case 'revive': { const x = u(e.unitId); if (x) { x.state = 'alive'; x.hp = e.hp; } break; }
    case 'death': { const x = u(e.unitId); if (x) { x.state = 'dead'; x.cast = null; x.statuses = []; } break; }
    case 'zoneAdd': s.zones.push(structuredClone(e.zone)); break;
    case 'zoneRemove': s.zones = s.zones.filter(z => z.id !== e.zoneId); break;
    case 'respawn': { const x = u(e.unitId); if (x) { x.state = 'alive'; x.hp = e.hp; x.pos = { ...e.pos }; x.statuses = []; } break; }
    case 'despawn': { const x = u(e.unitId); if (x) { x.state = 'dead'; x.statuses = []; } break; }
    case 'summon': { const x = f(e.unitId); if (x && !u(e.unitId)) s.units.push(structuredClone(x)); break; }
    case 'end': s.outcome = e.outcome; break;
  }
}
