import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Public font URLs stay root-absolute in dev. In the production CSS, which
// is emitted under assets/, rewrite them so they resolve next to that folder
// on GitHub Pages and at the domain root.
function rebasePublicFontUrls(): Plugin {
  return {
    name: 'rebase-public-font-urls',
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        if (item.type !== 'asset' || !item.fileName.endsWith('.css')) continue
        const source =
          typeof item.source === 'string' ? item.source : new TextDecoder().decode(item.source)
        item.source = source
          .replaceAll("url('/fonts/", "url('../fonts/")
          .replaceAll('url("/fonts/', 'url("../fonts/')
          .replaceAll('url(/fonts/', 'url(../fonts/')
      }
    },
  }
}

// Relative base so built assets resolve on GitHub Pages
// (/personal-details-pdf/) and at the domain root.
export default defineConfig({
  base: './',
  plugins: [react(), rebasePublicFontUrls()],
})
