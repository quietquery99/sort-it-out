import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { pageSources, sourceIndex, repo } from '../src/data/pageSources.js'

const { links, snapshot } = sourceIndex(readFileSync(new URL('../DATASETS.md', import.meta.url), 'utf8'))
test('All screens and detail panels have sources with an inventory date', () => {
  assert.ok(Date.parse(snapshot))
  for (const key of 'home sort guide item lookup map events pickup district boards quiz report suggest sorty'.split(' ')) {
    assert.ok(pageSources[key]?.[2].length, key)
  }
})
for (const [page, [,,labels]] of Object.entries(pageSources)) {
  test(page + ' source links resolve to inventory entries and existing project files', () => {
    for (const label of labels) {
      const url = links.get(label)
      assert.ok(url, label)
      assert.equal(new URL(url).protocol, 'https:')
      if (url.startsWith(repo)) assert.ok(existsSync(new URL('../'+url.slice(repo.length), import.meta.url)), label)
    }
  })
}
