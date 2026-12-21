import { ArrowRight, Video } from 'lucide-react';
import { TAB_PATHS } from '../seo';
import { lienInterne } from '../lib/pageSeo';
import { classesActives, etatClasse, salleOuverte, seanceDuMoment, seanceLisible, useClassesPubliques, useMaintenant } from '../lib/classeVirtuelle';

/** Page d'une formation : sa classe virtuelle à venir ou en cours (classes affichées sur le site seulement) */
export default function BandeauClasse({ formationId }: { formationId: string }) {
  const { classes } = useClassesPubliques();
  const maintenant = useMaintenant();
  const classe = classesActives(classes.filter(c => c.publique !== false && c.formationId === formationId), maintenant)[0];
  if (!classe) return null;
  const s = seanceDuMoment(classe, maintenant);
  const enCours = etatClasse(classe, maintenant) === 'en-cours';
  const adresse = `${TAB_PATHS.classe}?classe=${encodeURIComponent(classe.id)}`;
  const ouvrir = () => {
    window.history.pushState({ tab: 'classe' }, '', adresse);
    window.dispatchEvent(new PopStateEvent('popstate', { state: { tab: 'classe' } }));
    window.scrollTo({ top: 0 });
  };
  return (
    <a
      href={adresse}
      onClick={lienInterne(ouvrir)}
      className="flex flex-col gap-3 rounded-2xl bg-brand-blue p-4 text-white shadow-sm hover:bg-brand-blue-dark sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <span className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15">
          <Video className="h-5 w-5" />
        </span>
        <span>
          <span className="block text-xs font-bold uppercase tracking-wider text-white/80">
            {enCours ? 'Classe virtuelle en cours' : 'Cette formation se suit aussi en visioconférence'}
          </span>
          {s && <span className="block text-sm font-bold">{enCours ? 'Séance en cours' : 'Prochaine séance'} : {seanceLisible(s)}</span>}
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl bg-white px-4 py-2 text-sm font-black text-brand-blue sm:self-center">
        {salleOuverte(classe, maintenant) ? 'Rejoindre la visio' : 'Voir la classe virtuelle'} <ArrowRight className="h-4 w-4" />
      </span>
    </a>
  );
}
