import { ArrowRight, SearchX } from 'lucide-react';
import { TAB_PATHS } from '../seo';
import { lienInterne } from '../lib/pageSeo';

const LIENS: [string, string][] = [
  ['home', 'Accueil'],
  ['formations', 'Formations certifiantes'],
  ['accompagnements', 'Conseil et accompagnement'],
  ['elearning', 'E-learning gratuit'],
  ['catalogue', 'Catalogue des formations'],
  ['contact', 'Contact et devis']
];

/** Address that does not exist (the server also answers « 404 » to search engines) */
export default function NotFound({ setActiveTab }: { setActiveTab: (tab: string) => void }) {
  const aller = (tab: string) => lienInterne(() => { setActiveTab(tab); window.scrollTo({ top: 0 }); });
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:py-24">
      <SearchX className="mx-auto h-12 w-12 text-slate-400" />
      <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-brand-emerald">Erreur 404</p>
      <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">Cette page n'existe pas</h1>
      <p className="mt-3 text-slate-600 dark:text-slate-400">
        L'adresse est peut-être mal saisie, ou la page a été déplacée. Voici les pages principales du CICEXF :
      </p>
      <ul className="mx-auto mt-8 grid max-w-xl gap-2 text-left sm:grid-cols-2">
        {LIENS.map(([tab, label]) => (
          <li key={tab}>
            <a
              href={TAB_PATHS[tab]}
              onClick={aller(tab)}
              className="flex items-center justify-between rounded-xl bg-white px-4 py-3 text-sm font-bold text-brand-blue shadow-sm ring-1 ring-slate-200 hover:ring-brand-emerald dark:bg-slate-900 dark:text-sky-300 dark:ring-slate-800"
            >
              {label} <ArrowRight className="h-4 w-4" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
