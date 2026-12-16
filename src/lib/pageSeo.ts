import { useEffect, useRef, type MouseEvent } from 'react';
import { SITE_URL } from '../seo';

export interface SeoInfo {
  /** Page address, from the site root (/formations/...) */
  chemin: string;
  titre: string;
  description: string;
  /** Reference address when it differs from the page address (duplicate content) */
  canonique?: string;
  robots?: string;
  image?: string;
}

const ROBOTS_PAR_DEFAUT = 'index, follow, max-image-preview:large';

function balise(selector: string, attr: 'content' | 'href', value: string, create: () => HTMLElement) {
  let el = document.head.querySelector(selector) as HTMLElement | null;
  if (!el) { el = create(); document.head.appendChild(el); }
  el.setAttribute(attr, value);
}
const meta = (name: string) => () => Object.assign(document.createElement('meta'), { name });
const metaProp = (property: string) => () => { const m = document.createElement('meta'); m.setAttribute('property', property); return m; };

/** Title, description, canonical address and social tags of the page shown */
export function appliquerSeo(seo: SeoInfo): void {
  const url = SITE_URL + (seo.canonique || seo.chemin);
  document.title = seo.titre;
  balise('meta[name="description"]', 'content', seo.description, meta('description'));
  // A page kept out of search results (404, administration) has no reference address
  if (seo.robots?.startsWith('noindex')) document.head.querySelector('link[rel="canonical"]')?.remove();
  else balise('link[rel="canonical"]', 'href', url, () => Object.assign(document.createElement('link'), { rel: 'canonical' }));
  balise('meta[property="og:title"]', 'content', seo.titre, metaProp('og:title'));
  balise('meta[property="og:description"]', 'content', seo.description, metaProp('og:description'));
  balise('meta[property="og:url"]', 'content', url, metaProp('og:url'));
  if (seo.image && /^https:\/\//.test(seo.image)) balise('meta[property="og:image"]', 'content', seo.image, metaProp('og:image'));
  balise('meta[name="robots"]', 'content', seo.robots || ROBOTS_PAR_DEFAUT, meta('robots'));
}

/**
 * A detailed page opened inside a section (formation, article, case study...): its own address
 * (/formations/<slug>), title and description. When it closes, the section's address comes back.
 * `section` is the section's own SEO (restored on close).
 */
export function usePageDetail(detail: SeoInfo | null, section: SeoInfo): void {
  const dernier = useRef<string | null>(null);
  const cle = detail ? `${detail.chemin}|${detail.titre}|${detail.description}|${detail.canonique || ''}` : '';
  useEffect(() => {
    const ici = window.location.pathname.replace(/\/+$/, '') || '/';
    if (detail) {
      if (ici !== detail.chemin) {
        // From the section's list: a new history entry, so « back » returns to the list
        window.history.pushState(window.history.state, '', detail.chemin + window.location.search);
      }
      appliquerSeo(detail);
      dernier.current = detail.chemin;
    } else if (dernier.current) {
      dernier.current = null;
      if (ici.startsWith(`${section.chemin}/`)) window.history.pushState(window.history.state, '', section.chemin);
      if ((window.location.pathname.replace(/\/+$/, '') || '/') === section.chemin) appliquerSeo(section);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
}

/**
 * Click on a real link (<a href>) handled by the site itself: no page reload.
 * Ctrl/Cmd-click, middle click and « open in a new tab » keep the browser's behaviour.
 */
export function lienInterne(action: () => void) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    action();
  };
}
