/**
 * Wikidata for prototypes: fetch items, labels and search results from
 * www.wikidata.org with caching, polite rate limiting and offline samples.
 * See the README ("Using Wikidata") and `src/composables/useWikidataItem.ts`.
 */
export {
  clearWikidataCache,
  fetchWikidataFormatterUrls,
  fetchWikidataPropertyOrder,
  sortWikidataProperties,
  fetchWikidataItem,
  fetchWikidataLabels,
  isWikidataItemId,
  pickLanguage,
  resolveWikidataMode,
  searchWikidataItems,
  searchWikidataProperties,
  WIKIDATA_HOST,
} from './client'
export {
  applyWikidataLocalEdit,
  discardWikidataLocalEdits,
  isWikidataEntityType,
  newWikidataReferenceHash,
  newWikidataStatement,
  newWikidataStatementId,
  parseWikidataTime,
  parseWikidataValue,
  readWikidataLocalEdits,
  sameWikidataValue,
  wikidataValueInputText,
  writeWikidataLocalEdits,
  type ParsedWikidataValue,
  type WikidataLocalEdits,
} from './edits'
export { getWikidataFixture, listWikidataFixtures, registerWikidataFixture } from './mock'
export * from './types'
export {
  buildWikidataItemView,
  commonsThumbnailUrl,
  commonsFileUrl,
  createWikidataFixture,
  fetchWikidataItemView,
  fetchWikidataReferences,
  formatWikidataCoordinate,
  formatWikidataSnak,
  formatWikidataSnaks,
  formatWikidataTime,
  type CreateWikidataFixtureOptions,
  type WikidataItemViewOptions,
} from './view'
