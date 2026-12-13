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

// On direct map links start the map and its datasets before React runs.
// Other routes keep their smaller bundle.
function mapPreloads() {
  return {
    name: 'map-preloads',
    transformIndexHtml(html, { bundle }) {
      if (!bundle) return
      const urls = Object.keys(bundle).filter(file => /(?:shop|textiles)-directory\.generated-.*\.json$/.test(file))
      const modules = new Set()
      function include(chunk) {
        if (!chunk || chunk.type !== 'chunk' || chunk.isEntry || modules.has(chunk.fileName)) return
        modules.add(chunk.fileName)
        for (const dep of chunk.imports) include(bundle[dep])
      }
      include(Object.values(bundle).find(chunk => chunk.name === 'MapView'))
      return [{ tag: 'script', injectTo: 'head', children: `
        if (/[?&](map|shops)=/.test(location.search)) {
          for (const file of ${JSON.stringify([...urls, ...modules])}) {
            const link = document.createElement('link')
            link.rel = file.endsWith('.js') ? 'modulepreload' : 'preload'
            if (link.rel === 'preload') link.as = 'fetch'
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
