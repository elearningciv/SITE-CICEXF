import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AppWindow,
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Factory,
  Globe,
  GraduationCap,
  HandCoins,
  Handshake,
  LayoutTemplate,
  Leaf,
  Network,
  PackageCheck,
  Rocket,
  ShoppingBasket,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Sprout,
  Target,
  Users,
  Workflow,
  Wrench
} from 'lucide-react';
import { AxisOffer, AxisOfferCatalog } from '../data/axisOffers';

const ICONS: Record<string, typeof Globe> = {
  AppWindow, Bot, Database, Factory, Globe, GraduationCap, HandCoins, Handshake, LayoutTemplate, Leaf, Network,
  PackageCheck, Rocket, ShoppingBasket, ShoppingCart, Smartphone, Sprout, Users, Workflow, Wrench
};

const OfferIcon = ({ name, className }: { name: string; className?: string }) => {
  const Icon = ICONS[name] || Globe;
  return <Icon className={className} />;
};

const ALL = 'Toutes les offres';

interface AxisOffersProps {
  catalog: AxisOfferCatalog;
  onRequestQuote: (offer: AxisOffer) => void;
}

function Bullets({ items, icon: Icon = Check }: { items: string[]; icon?: typeof Check }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-[13.5px] sm:text-[14px] leading-relaxed text-slate-700 dark:text-slate-300">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F25C05]/10 text-[#F25C05]">
            <Icon className="h-3 w-3" />
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-5 ring-1 ring-slate-200/80 dark:bg-slate-800/40 dark:ring-slate-800 sm:p-6">
      <h4 className="mb-3.5 text-sm font-extrabold uppercase tracking-wider text-[#8A1A24] dark:text-red-300">{title}</h4>
      {children}
    </div>
  );
}

/** The offers of an accompaniment axis: cards with a photo, then the full sheet of the chosen offer */
export default function AxisOffers({ catalog, onRequestQuote }: AxisOffersProps) {
  const [category, setCategory] = useState(ALL);
  const [openId, setOpenId] = useState<string | null>(null);

  const { offers } = catalog;
  const shown = category === ALL ? offers : offers.filter(o => o.category === category);
  const openIdx = offers.findIndex(o => o.id === openId);
  const open = openIdx >= 0 ? offers[openIdx] : null;

  // The cards adapt to the room left by the navigation menu: 1, 2 or 3 per row,
  // and the last card widens to fill its row instead of leaving a blank space
  const gridRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(3);
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const update = () => setCols(el.clientWidth >= 820 ? 3 : el.clientWidth >= 520 ? 2 : 1);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open]);
  const rest = shown.length % cols;
  const lastSpan = rest ? cols - rest + 1 : 1;

  const scrollToTop = () => setTimeout(() => document.getElementById('axis-offers')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  const show = (id: string | null) => {
    setOpenId(id);
    scrollToTop();
  };

  return (
    <section id="axis-offers" className="@container scroll-mt-24 border-t border-slate-100 bg-white px-5 py-7 dark:border-slate-800 dark:bg-slate-900 sm:px-6 sm:py-9">
      {!open ? (
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="max-w-4xl space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-brand-emerald dark:text-orange-300">
              {offers.length} offres · Organisations et particuliers
            </p>
            <h3 className="font-display text-xl font-extrabold leading-tight text-slate-900 dark:text-white sm:text-2xl">{catalog.title}</h3>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">{catalog.intro}</p>
          </div>

          {/* Filter by family */}
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Familles d'offres">
            {[ALL, ...catalog.categories].map(cat => {
              const count = cat === ALL ? offers.length : offers.filter(o => o.category === cat).length;
              const active = cat === category;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#8A1A24] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat} <span className={active ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'}>({count})</span>
                </button>
              );
            })}
          </div>

          <div ref={gridRef} className="grid gap-5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {shown.map((offer, i) => {
              const wide = i === shown.length - 1 && lastSpan > 1;
              return (
              <button
                key={offer.id}
                type="button"
                onClick={() => show(offer.id)}
                style={wide ? { gridColumn: `span ${lastSpan} / span ${lastSpan}` } : undefined}
                className={`group flex h-full ${wide ? 'flex-row' : 'flex-col'} overflow-hidden rounded-2xl bg-white text-left shadow-sm ring-1 ring-slate-200 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:bg-slate-900 dark:ring-slate-800 cursor-pointer`}
              >
                <div
                  className={`relative overflow-hidden bg-slate-100 dark:bg-slate-800 ${wide ? 'min-h-[200px] shrink-0' : 'aspect-[16/10] w-full'}`}
                  style={wide ? { width: `calc((100% - ${lastSpan - 1} * 1.25rem) / ${lastSpan})` } : undefined}
                >
                  <img
                    src={offer.imageUrl}
                    alt={offer.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#8A1A24] shadow-sm">
                    <OfferIcon name={offer.iconName} className="h-3.5 w-3.5" />
                    {offer.category}
                  </span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex-1 space-y-2 p-5">
                  <h4 className="font-display text-base font-extrabold leading-snug text-slate-900 transition-colors group-hover:text-[#8A1A24] dark:text-white dark:group-hover:text-red-300">
                    {offer.title}
                  </h4>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{offer.tagline}</p>
                  {/* A widened card has room for the start of the context */}
                  {wide && offer.context[0] && (
                    <p className="line-clamp-4 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">{offer.context[0]}</p>
                  )}
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5" />
                    {offer.duration}
                  </span>
                  <span className="inline-flex items-center gap-1 text-sm font-bold text-[#8A1A24] dark:text-red-300">
                    Découvrir
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
                </div>
              </button>
              );
            })}
          </div>
        </div>
      ) : (
        <article className="space-y-6 animate-in fade-in duration-300">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => show(null)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 transition-all hover:bg-slate-100 hover:text-[#8A1A24] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 text-[#8A1A24]" />
              Toutes les offres
            </button>
            <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-slate-500">
              Offre {String(openIdx + 1).padStart(2, '0')} sur {offers.length}
            </span>
          </div>

          {/* Header: photo left, text right (photo on top when the room is narrow) */}
          <div className="grid grid-cols-1 items-stretch gap-6 @3xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] @3xl:gap-7">
            <div className="order-2 flex flex-col justify-center space-y-4">
              <p className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#8A1A24]/10 px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-widest text-[#8A1A24] dark:text-red-300">
                <OfferIcon name={open.iconName} className="h-3.5 w-3.5" />
                {open.category}
              </p>
              <h3 className="font-display text-2xl font-extrabold leading-tight text-slate-900 dark:text-white sm:text-3xl">{open.title}</h3>
              <p className="text-base font-semibold leading-relaxed text-slate-700 dark:text-slate-200">{open.tagline}</p>
              <dl className="grid grid-cols-1 gap-3 @md:grid-cols-2">
                <div className="rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200 dark:bg-slate-800/50 dark:ring-slate-700">
                  <dt className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5" /> {open.durationLabel || 'Délai indicatif'}
                  </dt>
                  <dd className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">{open.duration}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200 dark:bg-slate-800/50 dark:ring-slate-700">
                  <dt className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <PackageCheck className="h-3.5 w-3.5" /> Tarif
                  </dt>
                  <dd className="mt-1 text-sm font-extrabold text-slate-900 dark:text-white">Sur devis, selon votre projet</dd>
                </div>
              </dl>
              <div>
                <button
                  type="button"
                  onClick={() => onRequestQuote(open)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#8A1A24] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-md transition-all hover:bg-[#6D141C] active:scale-95 cursor-pointer"
                >
                  <ArrowRight className="h-4 w-4" />
                  Demander un devis pour cette offre
                </button>
              </div>
            </div>
            <div className="relative order-1 aspect-[16/10] overflow-hidden rounded-2xl bg-slate-100 shadow-md ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-800 @3xl:aspect-auto @3xl:min-h-[280px]">
              <img src={open.imageUrl} alt={open.title} referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" />
            </div>
          </div>

          <Block title="Contexte">
            <div className="space-y-3 text-[14px] leading-relaxed text-slate-700 dark:text-slate-300 sm:text-[15px]">
              {open.context.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            </div>
          </Block>

          {open.benefits && open.benefits.length > 0 && (
            <div className="rounded-2xl bg-[#8A1A24] p-5 text-white shadow-md sm:p-6">
              <h4 className="mb-3.5 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-white">
                <Sparkles className="h-4 w-4" /> Ce qui change pour vous
              </h4>
              <ul className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
                {open.benefits.map(benefit => (
                  <li key={benefit} className="flex items-start gap-2.5 text-[13.5px] font-semibold leading-relaxed sm:text-[14px]">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20">
                      <Check className="h-3 w-3" />
                    </span>
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 @2xl:grid-cols-2">
            <Block title="Objectifs">
              <Bullets items={open.objectives} icon={Target} />
            </Block>
            <Block title="Ce que comprend l'offre">
              <Bullets items={open.services} />
            </Block>
            <Block title="Ce que vous recevez">
              <Bullets items={open.deliverables} icon={PackageCheck} />
            </Block>
            <Block title="Pour qui ?">
              <Bullets items={open.audiences} icon={Users} />
            </Block>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400">{catalog.toolsLabel || "Exemples d'outils et de technologies, choisis selon votre projet :"}</p>
            <div className="flex flex-wrap gap-2">
              {open.tools.map(tool => (
                <span key={tool} className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">{tool}</span>
              ))}
            </div>
          </div>

          {/* Previous / next offer */}
          <nav className="flex items-stretch justify-between gap-3 border-t border-slate-100 pt-5 dark:border-slate-800" aria-label="Autres offres">
            {openIdx > 0 ? (
              <button type="button" onClick={() => show(offers[openIdx - 1].id)} className="group flex min-w-0 items-center gap-2 text-left text-sm font-bold text-slate-700 hover:text-[#8A1A24] dark:text-slate-200 cursor-pointer">
                <ChevronLeft className="h-5 w-5 shrink-0 text-[#8A1A24]" />
                <span className="min-w-0"><span className="block text-[10.5px] uppercase tracking-wider text-slate-500">Offre précédente</span><span className="block truncate">{offers[openIdx - 1].title}</span></span>
              </button>
            ) : <span />}
            {openIdx < offers.length - 1 ? (
              <button type="button" onClick={() => show(offers[openIdx + 1].id)} className="group flex min-w-0 items-center gap-2 text-right text-sm font-bold text-slate-700 hover:text-[#8A1A24] dark:text-slate-200 cursor-pointer">
                <span className="min-w-0"><span className="block text-[10.5px] uppercase tracking-wider text-slate-500">Offre suivante</span><span className="block truncate">{offers[openIdx + 1].title}</span></span>
                <ChevronRight className="h-5 w-5 shrink-0 text-[#8A1A24]" />
              </button>
            ) : <span />}
          </nav>
        </article>
      )}
    </section>
  );
}
