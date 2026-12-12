import type { ReactNode } from 'react';

interface DetailHeaderProps {
  imageUrl?: string;
  title: string;
  /** Small line above the title (e.g. « Axe 02 · Accompagnement ») */
  kicker?: string;
  titleTag?: 'h1' | 'h2';
  descriptionLabel?: string;
  description?: string;
  /** Element id of the description, for the « Description » entry of the menu */
  descriptionId?: string;
  /** Key facts and buttons shown under the description */
  children?: ReactNode;
}

/**
 * Header of a specialty, axis or formation, shown above the details, left of the navigation menu.
 * The photo sits left of the text and takes the height of the text, so no blank space is left beside it;
 * on narrow screens it goes above the text, at its natural size (no grey bands).
 */
export default function DetailHeader({ imageUrl, title, kicker, titleTag = 'h2', descriptionLabel, description, descriptionId, children }: DetailHeaderProps) {
  const Title = titleTag;
  return (
    <div className="flex flex-col gap-5 bg-white p-5 dark:bg-slate-900 sm:p-6 @2xl:flex-row @2xl:items-stretch @2xl:gap-6">
      {imageUrl && <div className="relative w-full min-w-0 shrink-0 overflow-hidden rounded-2xl bg-slate-100 shadow-md ring-1 ring-slate-200 dark:bg-slate-950 dark:ring-slate-800 @2xl:min-h-[220px] @2xl:w-[36%] @2xl:max-w-sm">
        <img
          src={imageUrl}
          alt={title}
          referrerPolicy="no-referrer"
          className="block h-auto max-h-[28rem] w-full object-contain @2xl:absolute @2xl:inset-0 @2xl:h-full @2xl:max-h-none @2xl:object-cover"
        />
      </div>}
      <div className="min-w-0 flex-1 space-y-3">
        {kicker && <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8A1A24] dark:text-red-300">{kicker}</p>}
        <Title className="font-display text-xl font-extrabold leading-tight text-slate-900 break-words dark:text-white sm:text-2xl">{title}</Title>
        {description && (
          <div id={descriptionId} className="scroll-mt-28">
            {descriptionLabel && <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-emerald dark:text-orange-300">{descriptionLabel}</p>}
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200 sm:text-[15px]">{description}</p>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
