// Dialogues de la campagne : boîte en bas d'écran, portraits des deux camps, texte qui s'écrit.
import { CAST, COMPANION_GREETING, ROLE_CLASSES, type CompanionRole, type Line } from '../../data/campaign';
import { TEMPLATES } from '../../data/units';
import { PORTRAIT_IDS, portraitUrl } from '../portraits';

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Qui parle, vu par le joueur : le champion et ses compagnons à gauche, les PNJ et ennemis à droite. */
export interface DialogueCtx { pseudo: string; main: string; companion: string | null }

type Side = 'ally' | 'npc' | 'foe';
interface Speaker { key: string; name: string; sub: string; side: Side; portrait: string | null }

const roleOf = (kind: string) => (Object.keys(ROLE_CLASSES) as CompanionRole[]).find(r => ROLE_CLASSES[r].includes(kind)) ?? 'dps';

function speaker(who: Line['who'], c: DialogueCtx): Speaker {
  const pic = (id: string) => (PORTRAIT_IDS.includes(id) ? portraitUrl(id, 6) : null);
  if (who === 'champion') return { key: who, name: c.pseudo, sub: TEMPLATES[c.main].name, side: 'ally', portrait: pic(c.main) };
  if (who === 'compagnon') {
    const k = c.companion ?? c.main;
    return { key: who, name: TEMPLATES[k].name, sub: 'compagnon', side: 'ally', portrait: pic(k) };
  }
  const cast = CAST[who];
  return { key: who, name: cast.name, sub: '', side: cast.side, portrait: pic(who) };
}

/** Remplace {nom}, {classe}, {compagnon} et {greeting}. */
export function fillText(text: string, c: DialogueCtx): string {
  const comp = c.companion ?? c.main;
  return text
    .replace(/\{greeting\}/g, COMPANION_GREETING[roleOf(comp)])
    .replace(/\{nom\}/g, c.pseudo)
    .replace(/\{classe\}/g, TEMPLATES[c.main].name.toLowerCase())
    .replace(/\{compagnon\}/g, TEMPLATES[comp].name.toLowerCase());
}

let open = false;
/** Un dialogue est-il affiché (le contrôleur ignore alors le clavier) ? */
export const dialogueOpen = () => open;

/** Joue les répliques ; se résout quand le joueur a tout lu ou cliqué sur « Passer ». */
export function playDialogue(lines: Line[], c: DialogueCtx): Promise<void> {
  if (!lines.length) return Promise.resolve();
  const el = document.getElementById('dialogue')!;
  const sp = lines.map(l => speaker(l.who, c));
  const firstRight = sp.find(s => s.side !== 'ally') ?? null;
  let left: Speaker = speaker('champion', c);
  let right: Speaker | null = firstRight;
  el.innerHTML = `<button class="dlg-skip">Passer ⏭</button>
    <div class="dlg-pic left"><img alt=""></div><div class="dlg-pic right"><img alt=""></div>
    <div class="dlg-box"><div class="dlg-name"></div><div class="dlg-text"></div><div class="dlg-next">▼</div></div>`;
  el.className = 'show';
  open = true;
  const picL = el.querySelector<HTMLElement>('.dlg-pic.left')!;
  const picR = el.querySelector<HTMLElement>('.dlg-pic.right')!;
  const name = el.querySelector<HTMLElement>('.dlg-name')!;
  const text = el.querySelector<HTMLElement>('.dlg-text')!;
  const next = el.querySelector<HTMLElement>('.dlg-next')!;
  const setPic = (box: HTMLElement, s: Speaker | null, talking: boolean) => {
    box.style.visibility = s?.portrait ? 'visible' : 'hidden';
    if (!s?.portrait) return;
    box.querySelector('img')!.src = s.portrait;
    box.className = `dlg-pic ${box.classList.contains('left') ? 'left' : 'right'} ${s.side} ${talking ? 'talk' : 'dim'}`;
  };

  return new Promise(resolve => {
    let i = -1;
    let full = '';
    let shown = 0;
    let timer = 0;
    const finish = () => {
      clearInterval(timer);
      open = false;
      el.className = '';
      el.innerHTML = '';
      window.removeEventListener('keydown', onKey, true);
      resolve();
    };
    const show = () => {
      const s = sp[i];
      if (s.side === 'ally') left = s; else right = s;
      setPic(picL, left, s.side === 'ally');
      setPic(picR, right, s.side !== 'ally');
      name.className = `dlg-name ${s.side === 'ally' ? 'l' : 'r'} ${s.side}`;
      name.innerHTML = `${esc(s.name)}${s.sub ? `<small>${esc(s.sub)}</small>` : ''}`;
      full = fillText(lines[i].text, c);
      shown = 0;
      text.textContent = '';
      next.style.visibility = 'hidden';
      clearInterval(timer);
      timer = window.setInterval(() => {
        shown = Math.min(full.length, shown + 1);
        text.textContent = full.slice(0, shown);
        if (shown >= full.length) { clearInterval(timer); next.style.visibility = 'visible'; }
      }, 22);
    };
    const advance = () => {
      if (i >= 0 && shown < full.length) { shown = full.length; text.textContent = full; clearInterval(timer); next.style.visibility = 'visible'; return; }
      if (++i >= lines.length) { finish(); return; }
      show();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); advance(); }
      else if (e.key === 'Escape') { e.stopPropagation(); finish(); }
    };
    window.addEventListener('keydown', onKey, true);
    el.onclick = e => { if ((e.target as HTMLElement).closest('.dlg-skip')) finish(); else advance(); };
    advance();
  });
}
