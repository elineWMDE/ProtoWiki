/**
 * Wikidata for prototypes: fetch items, labels and search results from
 * www.wikidata.org with caching, polite rate limiting and offline samples.
 * See the README ("Using Wikidata") and `src/composables/useWikidataItem.ts`.
 */
export {
  clearWikidataCache,
  fetchWikidataItem,
  fetchWikidataLabels,
  isWikidataItemId,
  pickLanguage,
  resolveWikidataMode,
  searchWikidataItems,
  WIKIDATA_HOST,
} from './client'
export { getWikidataFixture, listWikidataFixtures, registerWikidataFixture } from './mock'
export * from './types'
export {
  buildWikidataItemView,
  commonsThumbnailUrl,
  createWikidataFixture,
  fetchWikidataItemView,
  formatWikidataTime,
  type WikidataItemViewOptions,
} from './view'
