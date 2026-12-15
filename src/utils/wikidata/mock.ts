import type { WikidataFixture } from './types'

/**
 * Offline samples, one JSON file per item in `./fixtures/` (named by ID, like
 * `Q42.json`). They answer requests in `mock` mode, and in `auto` mode when the
 * API can't be reached or is rate limiting. Make a new one with
 * `createWikidataFixture()` (see the README).
 */
const files = import.meta.glob<WikidataFixture>('./fixtures/*.json', {
  eager: true,
  import: 'default',
})

const registry = new Map<string, WikidataFixture>()
for (const fixture of Object.values(files)) registry.set(fixture.entity.id, fixture)

/** Add an offline sample at runtime, for one prototype's own data. */
export function registerWikidataFixture(fixture: WikidataFixture): void {
  registry.set(fixture.entity.id, fixture)
}

export function getWikidataFixture(id: string): WikidataFixture | undefined {
  return registry.get(id)
}

export function listWikidataFixtures(): WikidataFixture[] {
  return [...registry.values()]
}
