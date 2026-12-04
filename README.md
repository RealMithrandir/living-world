# Living World

The list of Living cities: live miniatures of real places, built by different people, most of them from the same open code.

It started with [Living Boston](https://github.com/RealMithrandir/living-boston), a 3D model of Greater Boston where the trains, ships,
planes, weather and tide are the real ones, moving now. People then began building their own places, and sharing related
projects they had already made. This repository keeps track of them, and will become the globe at world.pja.fyi that shows them all.

**See the list: [realmithrandir.github.io/living-world](https://realmithrandir.github.io/living-world/)**

## Add a city

Every place is one small file in [`cities/`](cities), holding the projects people have made for it. A place can have several.

- **A new place:** copy [`cities/_template.json`](cities/_template.json) to `cities/your-city.json` (lowercase with hyphens) and fill it in.
- **Another project for a place already listed:** add it to the `projects` list in that place's file.
- **A place you would like to see:** add the file with no `projects`. It shows as wanted until someone starts.

Then open a pull request. A check runs and tells you if a field is off.

Not comfortable with pull requests? [Open an issue](../../issues/new?template=city.yml) and we will add it for you.

### Two kinds of project

| Kind | Meaning |
|---|---|
| `living` | A live 3D miniature of the place in the manner of Living Boston. Most are built from its code. |
| `related` | Other work on the same place's open data: a different idea, a different codebase, the same spirit. |

Related projects are welcome. They are shown beside the living ones and marked as related.

### A place

| Field | | |
|---|---|---|
| `name` | required | The place as people call it: `"Boston"` |
| `place` | required | Region and country: `"Massachusetts, United States"` |
| `country` | required | Two-letter ISO code: `"US"` |
| `lat`, `lon` | required | Where the dot goes on the globe, in decimal degrees |
| `added` | required | The date it joined the list, `YYYY-MM-DD` |
| `projects` | optional | The list of projects, below. Leave it out for a wanted place. |

### A project

| Field | | |
|---|---|---|
| `title` | required | What it is called: `"Living Boston"` |
| `kind` | required | `living` or `related` |
| `status` | required | `building` (there is code, no public site yet) or `live` (anyone can open it) |
| `url` | live | The public site, https |
| `repo` | building | Where the code is. Optional once live, and always appreciated. |
| `maintainers` | living | A list of people, each with a `github` handle, a `name`, or both, and optionally a `url` |
| `summary` | optional | One plain sentence, up to 200 characters |
| `image` | optional | A picture: `images/your-city.jpg` in this repository (up to 500 KB), or an https address |
| `added` | required | The date the project joined the list, `YYYY-MM-DD` |

Run `node tools/check.mjs` to check your file before you send it. It needs Node 20 and nothing else.

### What live means

A living project is listed as live when:

- the site is public and loads without an account,
- it keeps the attribution its data needs (OpenStreetMap at the least) and says where its data comes from,
- anything simulated is labeled as simulated, and
- it does not claim to be affiliated with a transit agency, a government or a data provider unless it is.

That is the whole bar. It does not have to be finished. A related project only needs a public site.

## Use the list

The list is published as one file, rebuilt on every change:

```
https://realmithrandir.github.io/living-world/cities.json
```

```json
{ "version": 2, "updated": "2026-12-04T21:30:00.000Z", "cities": [
  { "id": "boston", "name": "Boston", "lat": 42.3554, "lon": -71.0605, "status": "live", "projects": [
    { "title": "Living Boston", "kind": "living", "status": "live", "url": "https://boston.pja.fyi" } ] } ] }
```

Each place carries the fields above plus `id`, its file name, and `status`: `live` once any project there can be visited, `building`
while there is only code, `wanted` when nobody has started. It can be fetched from any page. Field names and meanings only change
with a new `version`. Text in it was written by many people, so treat it as text and escape it.

## Good to know

- **Projects are independent.** Each one is run by the people named beside it, on their own servers, under their own data terms. Being
  listed is not an endorsement, and the maintainers of this list may decline or remove an entry.
- **The first entries were added from public forks and links people shared.** If one is yours, change it or ask for it to be removed,
  by pull request or issue.
- **Starting a city?** Fork [Living Boston](https://github.com/RealMithrandir/living-boston) and read its notes on other cities.
  Questions go to its [discussions](https://github.com/RealMithrandir/living-boston/discussions).

The code here is [MIT](LICENSE). The list itself, the files in `cities/` and the published `cities.json`, is dedicated to the public
domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Images belong to the people who made them.
