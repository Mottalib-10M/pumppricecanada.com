import { execSync } from 'node:child_process';
import { LAST_UPDATED } from '../data/site-config';

/** Pages fixes (à propos, légal, contact, widget) : leur date est celle du dernier commit de leur fichier,
 *  pas celle des données du jour (MASTERFACTORY IV.8.2). Le workflow clone avec fetch-depth: 0. */
const FIXED: Record<string, string> = Object.fromEntries(
  [['en', ['about', 'contact', 'cookies', 'editorial-policy', 'legal-notice', 'privacy', 'widget']],
   ['fr', ['a-propos', 'contact', 'cookies', 'politique-editoriale', 'mentions-legales', 'confidentialite', 'widget']]]
    .flatMap(([l, names]) => (names as string[]).map((n) => [`/${l}/${n}/`, `src/pages/${l}/${n}.astro`])),
);
const cache = new Map<string, string>();

/** Date de dernière modification d'une page : LAST_UPDATED pour les pages de prix, date git pour les pages fixes. */
export function pageDate(pathname: string): string {
  const file = FIXED[pathname.endsWith('/') ? pathname : `${pathname}/`];
  if (!file) return LAST_UPDATED;
  if (!cache.has(file)) {
    let d = '';
    try { d = execSync(`git log -1 --format=%cs -- ${file}`, { encoding: 'utf8' }).trim(); } catch { /* pas de git : date des données */ }
    cache.set(file, /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : LAST_UPDATED);
  }
  return cache.get(file)!;
}
