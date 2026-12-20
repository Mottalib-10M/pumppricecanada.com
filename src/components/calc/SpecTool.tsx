/**
 * Rend un simulateur déclaratif (src/lib/tool-specs.ts) : champs à gauche, carte de résultat à droite
 * (data-resultat), options repliées, lien de partage écrit seulement après une action de l'utilisateur.
 * Premier rendu = valeurs par défaut du build ; un lien partagé est lu après le montage (RECETTE §17.5).
 */
import { useEffect, useMemo, useState } from 'react';
import NumberField from '../ui/NumberField';
import SelectField from '../ui/SelectField';
import { Choice, ResultCard, Rows, ShareRow } from './parts';
import { readParams, updateURL } from '../../lib/url-state';
import { getTool } from '../../lib/tool-specs';
import { optsOf, resolve, type Input, type V } from '../../lib/tool-types';
import { t } from '../../i18n/ui';
import type { Lang } from '../../lib/format';

/** Un seul événement de réussite par session, après un vrai changement de champ, jamais au chargement ; il ne porte
 *  que le type d'outil, aucune saisie ni résultat. */
let envoye = false;
function reussite(kind: string) {
  if (envoye) return; envoye = true;
  try { if (sessionStorage.getItem('ppc-reussite')) return; sessionStorage.setItem('ppc-reussite', '1'); } catch { /* stockage bloqué : une fois par page */ }
  (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.('event', 'tool_result', { tool: kind });
}

interface Props { kind: string; lang: Lang; arg?: string; methodHref?: string; idPrefix?: string }

export default function SpecTool({ kind, lang, arg, methodHref, idPrefix = 't' }: Props) {
  const ui = t(lang);
  const spec = useMemo(() => getTool(kind, lang, arg ? JSON.parse(arg) : undefined), [kind, lang, arg]);
  const defaults = useMemo(() => Object.fromEntries(spec.inputs.map((i) => [i.id, i.def])) as V, [spec]);
  const [v, setV] = useState<V>(defaults);
  useEffect(() => {
    const u = readParams(window.location.search);
    if (![...u.keys()].length) return;
    const next: V = { ...defaults };
    for (const i of spec.inputs) {
      const x = u.get(i.id);
      if (x === null) continue;
      if (i.kind === 'choice') { if (i.options.some((o) => o.value === x)) next[i.id] = x; }
      else if (i.kind === 'select') { if (optsOf(i, next).some((o) => o.value === x)) next[i.id] = x; }
      else { const f = parseFloat(x); if (!isNaN(f)) next[i.id] = Math.min(f, i.max ?? Infinity); }
    }
    setV(next);
  }, []);
  const rv = useMemo(() => resolve(spec.inputs, v), [v, spec]);
  useEffect(() => updateURL(rv as Record<string, string | number>), [rv]);
  const out = useMemo(() => spec.run(rv), [rv, spec]);
  const set = (id: string) => (x: number | string) => { setV((o) => ({ ...o, [id]: x })); reussite(kind); };
  const field = (i: Input) => {
    const id = `${idPrefix}-${i.id}`;
    const cls = i.wide ? 'sm:col-span-2 lg:col-span-1' : '';
    if (i.kind === 'choice') return <div key={i.id} className={`grid grid-rows-subgrid row-span-3 ${cls}`}><Choice id={id} label={i.label} value={String(rv[i.id])} options={i.options} onChange={set(i.id)} /></div>;
    if (i.kind === 'select') return <SelectField key={i.id} id={id} label={i.label} value={String(rv[i.id])} onChange={set(i.id)} options={optsOf(i, rv)} help={i.help} className={cls} />;
    return <NumberField key={i.id} id={id} label={i.label} value={Number(rv[i.id])} onChange={set(i.id)} unit={i.unit} max={i.max} decimals={i.decimals} help={i.help} className={cls} lang={lang} />;
  };
  const main = spec.inputs.filter((i) => !i.adv), adv = spec.inputs.filter((i) => i.adv);
  // Deux champs ou moins (outil « demain ») : champs côte à côte et résultat dessous, sinon vide de 277 px sous les champs (audit 2026-12-10).
  const few = main.length <= 2 && adv.length === 0;
  // Deux champs (ville et carburant) côte à côte dès le téléphone : le prix remonte dans le premier écran (décision du 2026-12-21, /fr/ à 360 px : 776 px).
  const pair = main.length === 2;
  return (
    <div className="rounded-xl border border-navy-200 bg-white p-4 sm:p-5">
      {/* Bureau : deux colonnes égales et champs empilés, sinon grand vide sous les champs à côté d'un résultat étroit et haut (check-rendu, 2026-11-30). */}
      <div className={few ? 'grid gap-5' : 'grid gap-5 lg:grid-cols-2'}>
        <form className={`grid content-start gap-x-3 gap-y-3 sm:gap-x-4 ${pair ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'} ${few ? '' : 'lg:grid-cols-1'}`} onSubmit={(e) => e.preventDefault()}>
          {main.map(field)}
          {adv.length > 0 && (
            <details className={`${pair ? 'col-span-2' : 'sm:col-span-2'} lg:col-span-1 rounded-lg border border-navy-200 px-3 py-2`}>
              {/* Zone cliquable de 44 px de haut (avis du 2026-12-20 : 21 px mesurés). */}
              <summary className="-mx-3 -my-2 cursor-pointer px-3 py-3 text-sm font-medium text-navy-700">{ui.moreOptions}</summary>
              <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-1">{adv.map(field)}</div>
            </details>
          )}
        </form>
        <ResultCard label={out.label} value={out.value} sub={out.sub}>
          <Rows rows={out.rows} />
          {out.note && <p className="mt-2 text-xs text-navy-600">{out.note}</p>}
          <ShareRow methodHref={methodHref} labels={ui} />
        </ResultCard>
      </div>
      {out.table && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            {out.table.caption && <caption className="mb-2 text-left text-sm text-navy-700">{out.table.caption}</caption>}
            <thead><tr>{out.table.headers.map((h, i) => <th key={h} scope="col" className={`border-b border-navy-300 px-2 py-1.5 font-semibold text-navy-900 ${out.table!.align?.[i] === 'r' ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
            <tbody>{out.table.rows.map((r, k) => <tr key={k}>{r.map((c, i) => <td key={i} className={`tabular-nums border-b border-navy-100 px-2 py-1.5 text-navy-800 ${out.table!.align?.[i] === 'r' ? 'text-right' : 'text-left'}`}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
