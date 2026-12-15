# Wikidata

Wikidata (`www.wikidata.org`) has the same two surfaces as other wikis, plus
the Wikibase REST API for entities. All of it is CORS-enabled for anonymous
browser `GET`s, including with an `Api-User-Agent` header (checked from a
non-Wikimedia origin on 15 December 2026).

| You want                                                            | Surface       | Endpoint                                                                                               |
| ------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------ |
| A whole item (labels, descriptions, aliases, statements, sitelinks) | Wikibase REST | `/w/rest.php/wikibase/v1/entities/items/{id}`                                                          |
| Only some parts                                                     | Wikibase REST | `…/items/{id}?_fields=labels,descriptions`                                                             |
| Labels of many items / properties in one language                   | Action        | `?action=wbgetentities&ids=Q5\|P31&props=labels&languages=de&languagefallback=1&origin=*` (max 50 IDs) |
| Find items by name                                                  | Action        | `?action=wbsearchentities&search=berlin&language=de&type=item&origin=*`                                |
| Complex queries                                                     | SPARQL        | `https://query.wikidata.org/sparql?query=…&format=json` (slow; avoid in live prototypes)               |

## Things that trip people up

- **Labels may only exist in `mul`.** Many names are stored once, in the
  language-neutral `mul` code (Q42 has no `en` label, only `mul`). When reading
  REST terms, fall back `lang → mul → en`. With `wbgetentities`,
  `languagefallback=1` does this for you and still answers under the language
  you asked for.
- **Statement values are IDs.** A `wikibase-item` value is just `"Q5"`; you
  need a second request for its label. Batch them.
- **Ranks.** Show `preferred` statements if there are any, else `normal`; skip
  `deprecated`. (Berlin's first population statement is from 1200.)
- **Value shapes depend on the data type** (`property.data_type`): `time`
  is `{ time: "+1952-03-11T00:00:00Z", precision: 11 }` (11 day, 10 month,
  9 year, 8 decade, 7 century); unknown parts are `00`; a leading `-` is BCE.
  `quantity` is `{ amount: "+1.96", unit: "http://www.wikidata.org/entity/Q11573" }`
  (`unit: "1"` means no unit). `commonsMedia` is a file name on Commons.
- **Errors.** A malformed ID gets HTTP 400 from the REST API, a missing one 404.
- **Statement order.** The REST API (and `Special:EntityData`) returns
  statements in the order the item stores them. The mobile item page shows
  them in that order, split into statements and identifiers (`external-id`).
  The desktop page sorts them by the list in
  `MediaWiki:Wikibase-SortedProperties` (about 480 KB of wikitext; fetch it
  with `?action=query&prop=revisions&rvprop=content&rvslots=main&titles=…`
  and read the `P…` at the start of each list line). Unlisted properties
  come last, in stored order.
- **Identifier links.** An `external-id` value links through its property's
  formatter URL (P1630, with `$1` for the ID):
  `?action=wbgetentities&ids=P214|P227&props=claims&origin=*`. That returns
  every claim of each property, constraints included (about 1 MB per 50
  properties), so keep only P1630 before caching it in browser storage,
  which allows only a few MB per site.
- **References** are snaks like qualifiers; their properties and item values
  need labels too.

## Rate limits

Wikimedia's API rate limits (new in 2026) allow unauthenticated browser
requests 200 per minute per client and ask for at most 3 concurrent requests.
On 429 or 503, wait for `Retry-After` (else at least 5 seconds, backing off).
See [Wikimedia APIs/Rate limits](https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits).
Cache answers, and keep offline samples for anything shown in user tests.

## Inside ProtoWiki

`src/utils/wikidata/` wraps all of the above (cache, concurrency limit,
backoff, offline samples, property order, formatter URLs) and
`src/composables/useWikidataItem.ts` gives a display-ready item.
`src/components/wikidata/WikidataItemPage.vue` draws a realistic item page
(desktop and mobile) with Wikidata's editing, kept in `sessionStorage` and
never sent (`src/utils/wikidata/edits.ts`), and `WikidataLogo.vue` brands the
header. Property search for editing uses `wbsearchentities` with
`type=property`, which also returns each property's `datatype`. See the
README's "Using Wikidata" section and the `example-wikidata-item` route.
