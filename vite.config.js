import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { withDropOffs } from './src/data/dropOffs.js'
import { withManualItems } from './src/data/manual-items.js'
import { mergeGuideItems } from './src/data/guideCatalog.js'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { cloudflare } from '@cloudflare/vite-plugin'

// Keep autocomplete synchronous without shipping the full rule book, facilities
// and map datasets to the home page. Both catalogs use the same merge rules.
function searchIndex(mode) {
  const id = 'virtual:guide-index'
  return {
    name: 'guide-search-index',
    resolveId(name) { if (name === id) return '\0' + id },
    load(name) {
      if (name !== '\0' + id) return
      const read = file => {
        const path = resolve('src/data', file)
        this.addWatchFile(path)
        return JSON.parse(readFileSync(path, 'utf8'))
      }
      const guide = read(mode === 'guide-preview' ? 'disposal.preview.json' : 'disposal.published.json')
      const catalog = withDropOffs({ ...guide, items: withManualItems(guide.items) })
      const index = mergeGuideItems(catalog.items, read('donation.seed.json').items)
        .map(({ id, name, aliases, category, subcategory, donation }) => ({
          id, name, aliases, category, subcategory,
          donation: donation && { name: donation.name, site_category: donation.site_category, slug: donation.slug },
        }))
      return 'export default ' + JSON.stringify(index)
    },
  }
}

// For direct map links, the HTML can start the two directory requests
// before React runs. Other pages do not pay for these files.
function mapPreloads() {
  return {
    name: 'map-preloads',
    transformIndexHtml(html, { bundle }) {
      if (!bundle) return
      const urls = Object.keys(bundle).filter(file => /(?:shop|textiles)-directory\.generated-.*\.json$/.test(file))
      return [{ tag: 'script', injectTo: 'head', children: `
        if (/[?&](map|shops)=/.test(location.search)) {
          for (const file of ${JSON.stringify(urls)}) {
            const link = document.createElement('link')
            link.rel = 'preload'
            link.as = 'fetch'
            link.crossOrigin = 'anonymous'
            link.href = '/' + file
            document.head.append(link)
          }
        }` }]
    },
  }
}

// react() builds the website; cloudflare() runs our Worker (backend) alongside it.
export default defineConfig(({ mode }) => ({
  plugins: [searchIndex(mode), mapPreloads(), react(), mode !== 'guide-preview' && cloudflare()],
}))
