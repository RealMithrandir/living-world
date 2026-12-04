# Living World

The list of Living cities: live miniatures of real places, built by different people from the same open code.

It started with [Living Boston](https://github.com/RealMithrandir/living-boston), a 3D model of Greater Boston where the trains, ships,
planes, weather and tide are the real ones, moving now. People then began building their own places. This repository keeps track of
them, and will become the globe at world.pja.fyi that shows them all.

**See the list: [realmithrandir.github.io/living-world](https://realmithrandir.github.io/living-world/)**

## Add a city

Every city is one small file in [`cities/`](cities). To add yours:

1. Copy [`cities/_template.json`](cities/_template.json) to `cities/your-city.json`. The file name is lowercase with hyphens.
2. Fill it in and open a pull request. A check runs and tells you if a field is off.

Not comfortable with pull requests, or just want to ask for a city? [Open an issue](../../issues/new?template=city.yml) and we will
add it for you.

A city has one of three states, and moves up as it grows:

| State | Meaning | Needs |
|---|---|---|
| `wanted` | Someone asked for it. Nobody has started. | name and location |
| `building` | There is code, and no public site yet. | `repo`, a maintainer |
| `live` | Anyone can open it. | `url`, `repo`, a maintainer |

### Fields

| Field | | |
|---|---|---|
| `name` | required | The place as people call it: `"Boston"` |
| `place` | required | Region and country: `"Massachusetts, United States"` |
| `country` | required | Two-letter ISO code: `"US"` |
| `lat`, `lon` | required | Where the dot goes on the globe, in decimal degrees |
| `status` | required | `wanted`, `building` or `live` |
| `url` | live | The public site, https |
| `repo` | building, live | Where the code is |
| `maintainers` | building, live | A list of people, each with a `github` handle, a `name`, or both, and optionally a `url` |
| `summary` | optional | One plain sentence, up to 200 characters |
| `image` | optional | A picture of the city: `images/your-city.jpg` in this repository (up to 500 KB), or an https address |
| `added` | required | The date it joined the list, `YYYY-MM-DD` |

Run `node tools/check.mjs` to check your file before you send it. It needs Node 20 and nothing else.

### What live means

A city is listed as live when:

- the site is public and loads without an account,
- it keeps the attribution its data needs (OpenStreetMap at the least) and says where its data comes from,
- anything simulated is labeled as simulated, and
- it does not claim to be affiliated with a transit agency, a government or a data provider unless it is.

That is the whole bar. It does not have to be finished.

## Use the list

The list is published as one file, rebuilt on every change:

```
https://realmithrandir.github.io/living-world/cities.json
```

```json
{ "version": 1, "updated": "2026-12-04T20:33:41.221Z", "cities": [ { "id": "boston", "name": "Boston", "lat": 42.3554, "lon": -71.0605, "status": "live", "url": "https://boston.pja.fyi" } ] }
```

Each city carries the fields above plus `id`, its file name. It can be fetched from any page. Field names and meanings only change
with a new `version`. Text in it was written by many people, so treat it as text and escape it.

## Good to know

- **Cities are independent.** Each one is run by the people named beside it, on their own servers, under their own data terms. Being
  listed is not an endorsement, and the maintainers of this list may decline or remove an entry.
- **The first entries were added from public forks.** If one is yours, change it or ask for it to be removed, by pull request or issue.
- **Starting a city?** Fork [Living Boston](https://github.com/RealMithrandir/living-boston) and read its notes on other cities.
  Questions go to its [discussions](https://github.com/RealMithrandir/living-boston/discussions).

The code here is [MIT](LICENSE). The list itself, the files in `cities/` and the published `cities.json`, is dedicated to the public
domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Images belong to the people who made them.
