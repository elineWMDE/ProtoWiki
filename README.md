> [!NOTE]
> This is an experimental project that's used internally at Wikimedia to create prototypes for research, testing, exploration, thought experiments, and fun. You are welcome to explore it and try it out too.

# ProtoWiki

ProtoWiki contains two things:

1. [A big list](#resources) of links to many resources and tools that you can use.
2. [A prototyping system](#prototyping-system) for making minimal prototypes.

We'd love to hear from you. Have some feedback? Have a suggestion? Found a bug?\
In all cases, please feel free to [let us know](https://github.com/wikimedia/ProtoWiki/issues/new).

## Resources

> [!TIP]
> This is the big list of resources. For the prototyping system itself, [scroll down](#prototyping-system).

### Prototype templates

Depending on what you're trying to prototype, you might want to consider using one of these templates or systems.

- [ProtoWiki](https://github.com/wikimedia/ProtoWiki#using-protowiki-as-a-system) — This repo! An unopinionated prototyping system for MediaWiki and list of resources.
- [Wikipedia Article Template](https://github.com/bmartinezcalvo/wikipedia-article-template) - "Interactive UX prototype template for Wikipedia article pages, built with Vue 3 and Wikimedia Codex design system."
- [Suggestion Mode Template](https://github.com/bmartinezcalvo/suggestion-mode) - "Interactive UX prototype showing the Suggestion Mode feature in the edit mode of a Wikipedia's article."
- [Wikihack Starter](https://gitlab.wikimedia.org/egardner/wikihack-starter) — "A Vue 3 prototyping environment for experimenting with Wikipedia reader features. Built for hackathons and rapid iteration, this starter kit lets you test new UI ideas in front of real users with minimal setup."
- [FakeMediaWiki System](https://github.com/todepond/fakemediawiki) — "An opinonated system for building lightweight MediaWiki prototypes. I should probably give it a better name."
- [Wikipedia Boilerplate](https://github.com/Sudhanshugtm/boiler_plate) — "Rapid prototyping framework for Wikipedia UX design work."
- Amin's monorepo. You'll have to ask Amin for access :)
- [Minerva Prototypes](https://github.com/justinscherer/minerva-prototypes) — Prototyping system for reading experiences on mobile web.

### Agent skills

Skills that you can ask an AI agent to copy and use.

- [ProtoWiki Skills](https://github.com/wikimedia/ProtoWiki/blob/main/AGENTS.md) — "Skills for MediaWiki prototyping."
- [Wiki Skills](https://gitlab.wikimedia.org/santhosh/wiki-skills) — "A collection of skills for AI coding agents focused on Wikimedia projects."

### Packages

- [Codex package](https://www.npmjs.com/package/@wikimedia/codex) — The Wikimedia Codex design system. You'll want to use this!
- [FakeWiki package](https://www.npmjs.com/package/fakewiki) — Used within FakeMediaWiki, it contains methods for using various MediaWiki APIs and common prototyping patterns. Highly experimental, but you can try it out if you feel adventurous!

### References

Lists of APIs you can use within prototypes.

- [Wiki Signals](https://todepond.github.io/FakeMediaWiki/Fullscreen/WikiSignals) — "Guidance for using real MediaWiki data in prototypes."
- [FakeWiki Playground](https://todepond.github.io/FakeMediaWiki/Fullscreen/ApiPlayground) — Explore every function from the `fakewiki` package.
- [FakeWiki LLMs.txt](https://todepond.github.io/FakeMediaWiki/llms.txt) — Intended for AI agents: A list of methods and composables exported from the `fakewiki` package.
- [FakeWiki Reference](https://todepond.github.io/FakeMediaWiki/Fullscreen/FakeWikiReference) — Intended for humans: A list of methods and composables exported from the `fakewiki` package.

## Prototyping system

> [!TIP]
> Either follow these instructions, or ask an AI agent to follow them for you.

ProtoWiki's prototyping system tries to make things simpler and faster (and more on-design) by bringing you a preconfigured environment with sensible defaults. It comes with Codex installed and all the right styles for a Wikipedia-ish look. It also contains a growing collection of components and templates for commonly prototyped pages. And it does various things automatically that you'll probably need, like [deploying](#deploying-a-prototype).

There are also many skills within the repo that agents can use to navigate all of this, including how to use Codex properly, how to use ProtoWiki, how to get live data from wikis, and more.

### Getting started

To run ProtoWiki locally, click "Use this template" on this repo, then clone your copy.

Then install dependencies and run the dev server:

```bash
npm install
npm run dev
```

Then open [localhost:5173](https://localhost:5173) in your browser.

### Creating a prototype

1. Make a new folder in the `prototypes` folder.
2. Put an `index.vue` file in the folder containing your prototype.
3. Click your prototype from the home page!

I recommend copying one of the `template-*` prototypes as a starting point. For example, copy paste `template-chrome`, give it a new folder name, and change its title and description inside its `index.vue` file.

Trouble-shooting: If it doesn't appear at first or you see a blank screen, try restarting the dev server. If you don't know how to do this, ask a friendly human or AI agent to help you.

### Deploying a prototype

ProtoWiki gets deployed when you commit to the `main` branch.\
It's available at `[your-username].github.io/[your-copy-name]`\
For example: [wikimedia.github.io/ProtoWiki](https://wikimedia.github.io/ProtoWiki).\
You might need to enable actions within the actions tab of your repo to get this to work.

Alternatively, when you create a pull request on your copy, a preview gets deployed. Here's an [example](https://github.com/wikimedia/ProtoWiki/pull/3#issuecomment-4488446669).\
This is great because it also creates a QR code that people can use to try the prototype on their phone.

### Planned features

- Visual editor prototyping support https://github.com/wikimedia/ProtoWiki/issues/15
- Helpers for accessing real data https://github.com/wikimedia/ProtoWiki/issues/21

To see more planned work, check out the [issues](https://github.com/wikimedia/ProtoWiki/issues).

## Examples

### Prototypes

Here are some examples of ProtoWiki's prototyping system in use:

- [Codex playground](https://wikimedia.github.io/ProtoWiki/pr-preview/pr-49/example-codex-kitchen-sink): A kitchen sink for exploring all of Codex's features.
- [Suggested edits feed](https://wikimedia.github.io/ProtoWiki/pr-preview/pr-11/no-distractions?title=Jade+Thirlwall&screen=home&username=NewEditor): A remix of the Newcomer Homepage that pulls edit suggestions from the Visual Editor's "Suggestion mode" and presents them as a feed.
- [Experimental main page](https://wikimedia.github.io/ProtoWiki/pr-preview/pr-44/musical-group): A thought experiment that re-imagines the main page and how it can evolve as you save interests over time.
- [Amin's onboarding flow](https://aminalhazwani.github.io/protowiki3/pr-preview/pr-1/no-distractions?title=Curlew+sandpiper&screen=welcome&username=TestUser): A streamlined re-imagining of the welcome survey and interest picker.
- [Julieta's event worklist](https://julietafernandez23.github.io/worklists/worklist-event): A page for configuring a list of pages to edit as part of an event.
- [Eduardo's recent edit highlight](https://medied.github.io/ProtoWiki/mock-article-section-highlight): An article with a highlighted paragraph, showcasing a recent edit.

### Using wrappers

There are various wrappers that you can use within the prototyping system.

It's common to wrap everything in a `ChromeWrapper` component, which adds the usual Wikipedia-ish chrome around the page.

```vue
<script setup>
import ChromeWrapper from '@/components/chrome/ChromeWrapper.vue'
</script>

<template>
  <ChromeWrapper>
    <!-- Your prototype goes here -->
  </ChromeWrapper>
</template>
```

To force your prototype into a phone-sized view, even on desktop, use `MobileWrapper`.

```vue
<template>
  <MobileWrapper>
    <ChromeWrapper>
      <!-- Your prototype goes here -->
    </ChromeWrapper>
  </MobileWrapper>
</template>
```

For minimal pages, use `PlainWrapper`.

```vue
<template>
  <PlainWrapper title="My prototype">
    <p>This is a prototype.</p>
  </PlainWrapper>
</template>
```

To simulate a special page, use `SpecialPageWrapper`.

```vue
<template>
  <ChromeWrapper>
    <SpecialPageWrapper title="My special page">
      <p>This is a special page</p>
    </SpecialPageWrapper>
  </ChromeWrapper>
</template>
```

### Using article components

For article-like prototypes, it's often best to use the `ArticleLive` component. By default it loads a random article from English Wikipedia.

```vue
<template>
  <ChromeWrapper>
    <ArticleLive />
  </ChromeWrapper>
</template>
```

To load from different languages, use the `langs` prop.

```vue
<template>
  <ChromeWrapper>
    <ArticleLive :langs="['en', 'fr', 'es']" />
  </ChromeWrapper>
</template>
```

Alternatively, load a specific article by passing the article name to the `ArticleLive` component.

```vue
<template>
  <ChromeWrapper>
    <ArticleLive article="Wet Leg" />
  </ChromeWrapper>
</template>
```

To craft a static hand-written article page, use `ArticleCustom` (or compose `ArticleWrapper` and `ArticleRenderer` directly). See [`protowiki-components` → `article.md`](.agents/skills/protowiki-components/references/article.md) and the **`example-custom-article`** gallery route for a worked demo.

```vue
<script setup>
import ArticleCustom from '@/components/article/ArticleCustom.vue'
import ChromeWrapper from '@/components/chrome/ChromeWrapper.vue'
</script>

<template>
  <ChromeWrapper>
    <ArticleCustom title="My custom article">
      <section>
        <p>This is a custom article.</p>
      </section>
      <section>
        <h2>Section title</h2>
        <p>This is a section.</p>
      </section>
    </ArticleCustom>
  </ChromeWrapper>
</template>
```

### Using Wikidata

To show data from [Wikidata](https://www.wikidata.org) in a prototype, use `useWikidataItem`. It fetches an item and gives you its label, description, image and statements, ready to show, with the labels of the items it refers to in the language you ask for.

```vue
<script setup>
import { useWikidataItem } from '@/composables/useWikidataItem'

const { view, loading, error, source } = useWikidataItem('Q42', { lang: 'en' })
</script>

<template>
  <p v-if="loading">Loading…</p>
  <section v-else-if="view">
    <h2>{{ view.label }}</h2>
    <p>{{ view.description }}</p>
    <dl>
      <template v-for="statement in view.statements" :key="statement.propertyId">
        <dt>{{ statement.propertyLabel }}</dt>
        <dd v-for="value in statement.values">{{ value.text }}</dd>
      </template>
    </dl>
  </section>
</template>
```

The ID, language and mode can be refs, so the item reloads when they change. Pass `properties: ['P31', 'P569']` to show only some properties, in that order, and `allRanks: true` to get every value with its rank, qualifiers and number of references. For pickers, `searchWikidataItems(query)` finds items by label. Lower-level helpers (`fetchWikidataItem`, `fetchWikidataLabels`, `fetchWikidataReferences`, `formatWikidataTime`, …) are in `src/utils/wikidata/`.

**A Wikidata item page.** To prototype on Wikidata itself, `WikidataItemPage` draws an item's page as Wikidata shows it: the title and tabs, the terms in several languages, statements with ranks, qualifiers and references (loaded when opened), identifiers and sitelinks. It follows the skin: Wikidata's desktop layout under Vector 2022, and its 2025 mobile layout under `?skin=mobile`. Put it in a `ChromeWrapper`, with `WikidataLogo` in the header:

```vue
<script setup>
import ChromeWrapper from '@/components/chrome/ChromeWrapper.vue'
import WikidataItemPage from '@/components/wikidata/WikidataItemPage.vue'
import WikidataLogo from '@/components/wikidata/WikidataLogo.vue'
</script>

<template>
  <ChromeWrapper :last-edited-notice="false">
    <template #logo><WikidataLogo /></template>
    <WikidataItemPage item="Q42" lang="en" />
  </ChromeWrapper>
</template>
```

**Editing, locally.** The page has Wikidata's edit links: on desktop, "edit" for the terms and for each statement (value, rank, qualifiers), "add reference", "add value" and "add statement"; on mobile, "edit" on each property opens the "edit statements" screen, and the pencil edits the terms. Publishing never sends anything to Wikidata. Edits are kept in the browser tab (`sessionStorage`), so they survive reloads; a new tab starts again from Wikidata's data. Browsers allow only a few MB of storage per site, so when it is full, cached Wikidata answers make room for the edits; if there is still no room, edits show until the page reloads (the console says so), and "Discard local edits" in the "…" menu (desktop) undoes them. Pass `:editable="false"` for a read-only page. Elsewhere, `useWikidataItem(id, { localEdits: true })` gives you the same `saveEdit()` and `discardEdits()`.

Groups appear in the same order as on Wikidata: on desktop that is Wikidata's own property order ([MediaWiki:Wikibase-SortedProperties](https://www.wikidata.org/wiki/MediaWiki:Wikibase-SortedProperties)), on mobile the order the item stores them in. Identifiers link out the way Wikidata links them (from each property's formatter URL, P1630). To make the header search find Wikidata items instead of articles, give `provideChromeSearchHandlers` a `search` function and a `placeholder`. The **`example-wikidata-item`** gallery route does all of this: `?item=Q64` opens another item, `?uselang=de` shows German labels, and the search opens the item you pick.

**Offline samples.** Each request runs in one of three modes:

- `auto` (default): ask Wikidata, and if it can't be reached or is rate limiting, use the offline sample for that item when there is one.
- `live`: only Wikidata. Errors show as errors.
- `mock`: only offline samples. Nothing goes over the network, except images from Commons.

Add `?wikidata=mock` to a prototype's link to force the samples, for example for user tests, so every participant sees the same data. `source` tells you what you got: `live`, `cache` or `mock`. Samples live in `src/utils/wikidata/fixtures/`, one JSON file per item, and there's one for Q42 (Douglas Adams). To add one, run this in the browser console of a running prototype, then save the copied text as `src/utils/wikidata/fixtures/<ID>.json`:

```js
const { createWikidataFixture } = await import('/src/utils/wikidata/index.ts')
copy(JSON.stringify(await createWikidataFixture('Q64', { langs: ['en', 'de'] }), null, 2))
```

**Limits.**

- **Rate limits.** Since 2026, Wikimedia limits unauthenticated requests from a browser to 200 per minute, and asks for 3 or fewer at the same time ([Wikimedia APIs/Rate limits](https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits)). The limit is counted per client, so participants on one shared network may share it. The helpers keep to 3 requests at a time, cache answers for an hour (also across reloads, in `sessionStorage`), share identical requests, and on a 429 or 503 wait as long as `Retry-After` says (or 5 seconds, then 10) before trying twice more. One item costs 1 request plus 1 per 50 labels it needs: Douglas Adams (Q42) with a few properties takes 2, but all 309 properties of Berlin (Q64) took 11. Pass `properties` to show only what the prototype needs. The item page also asks for the identifiers' formatter URLs (1 request per 50 identifier properties), the property order on desktop (1 request of about 480 KB, kept for an hour), and the labels in a statement's references when you open them.
- **Nothing reaches Wikidata.** The helpers only read and send no login; edits stay in the tab. The page shows edit links on every item, as for a logged-in user (Wikidata hides them from logged-out readers on protected items such as Q42 and Q64). Its star doesn't watch anything.
- **Simplified editing.** Values are typed as text (dates like "11 March 1952", numbers, "52.52, 13.40" for coordinates) or picked from a search for items. You can't switch a value to "unknown value" or "no value", change a quantity's unit, edit or remove existing references (you can add new ones), or edit sitelinks. Search suggestions in sample mode only know the items and properties named in the sample. The mobile term editor is our own layout, not checked against Wikidata's.
- **Simplified values.** By default, statements show the preferred values (or the normal ones if none is preferred), never deprecated ones. Dates ignore the calendar model, and decades and centuries are written in English. Coordinates are written out, without Wikidata's map. Outside the item page, external IDs are shown as text, without a link.
- **English interface.** `lang` changes the labels and values, but the page's own words ("Statements", "In more languages", …) are in English.
- **Samples are trimmed.** The Q42 sample has the first 32 statements and 12 identifiers of the real page, with qualifiers and up to 2 references each, terms in 10 languages, 12 sitelinks, and labels in English and German. It's a copy from 15 December 2026, so it can differ from Wikidata today.

### Using other components

There are other components that you can use within the prototyping system. Explore the `components` folder to discover them all.

## Contributing

> [!TIP]
> Either follow these instructions yourself, or ask an AI agent to follow them for you.

### Setting up

To begin contributing to ProtoWiki, first create a fork of the repo by clicking the **Fork** button near the top right of the page. You'll use this fork to do all of your contributions.

When you've done that, clone your fork locally.

### Making a contribution

In your local fork, create a new branch for your contribution. You can name the branch whatever you want.\
Make any changes you want in your branch. Then push up your changes to your fork.

When you've done that, go to the [ProtoWiki repo page](https://github.com/wikimedia/protowiki).\
Click on **[Pull requests](https://github.com/wikimedia/ProtoWiki/pulls)**.\
Then click on **[New pull request](https://github.com/wikimedia/ProtoWiki/compare)**.

In the **compare** dropdown, pick your branch from your fork.\
Then click **Create pull request**.
Fill in some details and submit!
