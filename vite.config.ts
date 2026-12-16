import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {prerender} from './scripts/prerender';

/**
 * SEO for a single-page app: after the build, every page gets its own HTML file with its
 * title, description, canonical URL, structured data and real text (read by search engines and
 * link previews without running JavaScript), plus 404.html, sitemap.xml and robots.txt.
 * public/.htaccess serves /formations from formations.html, /formations/<slug> from
 * _pages/formations/<slug>.html, and so on (see scripts/prerender.ts).
 */
function seoPages(): Plugin {
  let outDir = 'dist';
  return {
    name: 'cicexf-seo-pages',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      await prerender(outDir);
    }
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), seoPages()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify; file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
