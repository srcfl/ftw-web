# FTW website

Canonical project landing page for [FTW](https://github.com/srcfl/ftw).

Lean static site. Plain HTML, CSS and small scripts, no build step.

- Canonical target: https://ftw.energy
- Cutover: https://fortytwowatts.com must redirect to the canonical site
- Hosting: Cloudflare Pages
- Design system: https://design.sourceful.energy/DESIGN.md

The legacy `home.fortytwowatts.com` host is not part of the website redirect.
It remains a WebAuthn security identity until the separate passkey migration is
complete.

## Product direction and contribution policy

Use [FTW's vision](https://github.com/srcfl/ftw/blob/master/VISION.md) and
[roadmap](https://github.com/srcfl/ftw/blob/master/docs/roadmap.md) when writing product copy.
Explain FTW as a fast local energy core for people, agents and other software.
Show the app in the App Store and on Google Play, the webapp, Home Assistant app and ChatGPT integration.
Send people who want app betas to Discord; the site does not publish a TestFlight link.
Keep preview integrations and planned features distinct from public releases.
Do not publish predicted savings as measured results. The savings example on
the home page comes from `savings-model.mjs`: one simulated home with made-up
prices, compared with the same home under ordinary self-consumption control,
as the vision asks. Both runs end with the same stored energy. Label it as an
example, and let `tests/savings-model.test.mjs` keep the page's numbers in
step with the model.

Product screenshots show the complete app viewport, without cropping or
changing the interface. Use the public webapp demo and the iOS app's built-in
demo. Label simulated homes. These show the interface, not measured savings
or a worker benchmark. Keep HTML dimensions in step with the image files.

Current images come from the iPhone app's built-in demo on an iPhone 17 Pro
simulator (iOS 27.0), at 600 px wide, in English and dark. All five come from
the app's commit `8d31ca7` (1.1) with `-FTWDemo YES -FTWTab
now|plan|car|history|price -FTWHistorySpan today -AppleLanguages (en)`.
`ftw-ios-now-ring.webp` is also the page's preview image. All use simulated
data.

The box page's pictures (`ftw-box-*.webp`) are whole screens in English and
Swedish on an iPhone 17 simulator, dark, with the status bar set to 09:41.
`ftw-box-start` is from the app at `944bc000` (1.2.4): the first screen.
`ftw-box-ask` is from `b2975235` (1.2.5): a new test box's home, which has no
device yet, says where they are added and opens the box's own page.
`ftw-box-home` is from `6012c69` (1.2.1), the demo home; that screen has not
changed. The three are taken by `FTWUITests/BoxPageShots` in srcfl/ftw-app.
`ftw-box-guide.webp` is not the app: it is the last step of the guide on the
box's own page (FTW 0.205.1), in a phone-sized browser, with a simulated
inverter; the guide is in English, so both pages show the same picture.
`ftw-box-card.webp` and `ftw-box-share.webp` are iOS's own cards, which a
simulator does not have, from an iPhone 17 set to English. Take them again
when the app's setup or the box's guide changes: setup ends when the home
opens, and the devices are added on the box's page.
The store badges on that page are Apple's and Google's own, unchanged but for
the empty edge around Google's.

The Vision part of the home page sums up `VISION.md` and `docs/roadmap.md`
in srcfl/ftw. Keep its goals marked as goals; when the roadmap changes, change
the list. The Videos part links to YouTube and embeds nothing, so a visit
loads nothing from Google. Its covers (`ftw-film-*.webp`, 1280 × 720) are the
films' own YouTube thumbnails, made in srcfl/sourceful-studio
(`product/ftw-updates/ep/<date>/thumb.jpg`). Add each new update there, newest
first, with its date, length and language.

`/sv/` (`sv/index.html`) is the home page in Swedish, part for part. Change
both pages together: `tests/sv-home.test.mjs` checks that they have the same
parts in the same order, the same MCP address, install line and sign-up lists,
that every link and #part reaches a page, that the Swedish page links Swedish
pages where they exist, and that its figures come from the model with a
decimal comma. `home.js`, `dial.mjs`, `phone.mjs` and `demo-home.mjs` read the
page's `lang`; on `sv` they use the app's own Swedish words (the `sv.lproj`
strings in srcfl/ftw-app). Outside a browser they stay English, so the tests
see the English words. The app tour's other screens are English screenshots.
Every Swedish page leads home to `/sv/`, and the English home page links to it
as Svenska.

Now on the home page is not a recording. `phone.mjs` draws it live in a
drawn iPhone 17 Pro, in the app's points, with the app's ring rules ported to
`ring.mjs` from `Flow.swift` and `FlowDiagram.swift`. The layout, the strip
and the pass under it follow the app at `8d31ca7` (`RingGeometry`,
`PlanStripDrawing.swift`, `PlanPass.swift`). Its simulated home in
`demo-home.mjs` is the savings example's plan at four moments of the day, and
`tests/ring.test.mjs` holds both to the app's rules and the example. Label it
as drawn and simulated. When the app's Now changes, port the change and its
tests.

The plan dial in the planner section is the app's clock (`PlanDial.swift`,
`PlanDialFace.swift`): twelve hours a turn, the battery's band, a grey price
ring, the sun with its orb and the car's dots. `dial.mjs` holds its numbers
and words from the same example day, `home.js` draws it, and
`tests/dial.test.mjs` holds it to the app's rules. Its words stand at 11 px
or more, so its stage is the widest of the four.

The home page speaks the FTW app's own design language, so the site and the
app feel like one product (`ftw-app`: the webapp's `tokens.css` and the iPhone
app's `Theme.swift`). It takes the app's dark surfaces, raised cards with the
app's corners (18, 14 and 10 px), pill buttons with the main one in inverse
video, the app's labels (an icon and a word in the energy's colour) and a
floating menu in the shape of the app's tab bar, which moves to the bottom on
a phone and marks the part in view. Type is Inter, as in the webapp: one
heading voice and few sizes, with JetBrains Mono only for code, the chart's
scale and the small kicker over each part. Colour means a kind of energy or a
state, never decoration. The hero is the app's Now screen at page size: the
phone in the middle and the four kinds of energy read out round it, from the
same simulated home as the phone. Keep it free of glows, gradients, scroll
fades and grey second halves in headings. Light belongs to the app's ring:
inside the iPhone, and as thin arcs of the same flow round the phone, running
in toward it for power coming into the home and out for power leaving, with
the phone's reading. Motion must show something, such as the ring, the
example day, the plan dial, the receipt or the app tour. `home.css` holds the
home page's styles and `home.js` runs it, respecting Reduce Motion: the ring
holds still with a chevron for direction and the arcs stop. The other pages
keep `sourceful.css`.

Sourceful maintains the product; Fredrik owns its direction. PRs are welcome,
preferably based on [issues](https://github.com/srcfl/ftw-web/issues). Share a
short Markdown proposal or a focused fix with relevant evidence. Work is
agentic first; see [CONTRIBUTING.md](CONTRIBUTING.md). Keep existing license
and attribution intact. Inspect rendered copy before publishing.

## The mark

FTW's mark, Planbandet, is the word FTW over a band of the next twelve hours.
This repository is its home: `brand/make.py` draws every file in `brand/`.
To change the mark, change the numbers there, run
`uv run --with pillow python brand/make.py` and commit the output. Other
repositories copy these files and never draw the mark by hand.
`brand/README.md` lists the files and the rules.

Every header here is dark and shows `brand/svg/ftw-mark.svg`; a light header
would take `ftw-mark-paper.svg`. `favicon.svg` is a copy of
`brand/svg/ftw-icon-tiny.svg`. Keep its name: the device catalog loads it
too. `tests/brand.test.mjs` checks both.

## The start page

`/start` (`start.html`) and `/sv/start` are the one way in: what a home
needs, the four ways to start (Home Assistant, a Linux computer, a ready box,
an AI assistant) and then the phone. Keep them plain text pages that an
assistant can read and follow. The home page's hero, its row of ways and
"Get FTW" lead there, and `/claude` redirects to `/start#assistant`.

Both start pages and both home pages say how many drivers the
[device catalog](https://srcfl.github.io/device-drivers/) confirms on real
hardware ("6 of 91"). Read the numbers from the catalog's counts and change
all four together; `tests/start-page.test.mjs` keeps them equal and checks
the install line, the Home Assistant button and the MCP address on each page.

`404.html` answers every unknown path with a 404. Without it, Cloudflare
Pages would serve the home page with a 200. Every internal link must point at
a page that exists; the test checks them.

## The box page

`/box` (`box.html`) and `/sv/box` are where an FTW box sends its owner: the
app first, then the box found over Bluetooth, its devices, and the plan. They
describe the app's own setup, so their words are the app's (`NodeWords` in
`srcfl/ftw-app`); `tests/box-page.test.mjs` checks them. A box is on the air
for 90 seconds after it starts, so the page has the owner get the app before
plugging it in. The box controls nothing until the owner turns on the plan in
the app, which offers it only where a battery can be controlled.

The pictures `assets/ftw-box-*.webp` are whole screens from the app's commit
`bee90f43` (1.2) on an iPhone 17 Pro simulator (iOS 27.2), at 600 px wide. The
first screen comes from `PairingTests` (`-FTWStartOver YES`), the devices from
`-FTWDeviceSetup pretend`, a simulated home.

## Works with

`/devices` and `/sv/devices` list every make FTW works with, by kind, with
what FTW does with each (controls or reads) and whether control is confirmed
on real hardware. Section 03 of both home pages shows the same makes as a wall,
with three steps to start. `devices/make.mjs` draws all four from
`devices/catalog.json`, a snapshot of the
[device catalog](https://srcfl.github.io/device-drivers/drivers.json) that keeps
only what the pages show. To take a new snapshot and redraw:

```bash
curl -fsSL https://srcfl.github.io/device-drivers/drivers.json -o /tmp/drivers.json
node devices/make.mjs /tmp/drivers.json
```

Then set the `data-catalog` counts on every page to the snapshot's totals;
`tests/devices.test.mjs` holds the pages to the snapshot and the counts to its
totals. The script files the Zap as a meter, since Core uses it as the site
meter only, and leaves out a driver that names no maker. Any charger that
speaks OCPP 1.6J or 2.0.1 needs no driver; the pages say so.

## Installation copy

Section 05 of the home page gives two paths first: the Home Assistant button
and one line for a Linux computer:

```bash
curl -fsSL https://ftw.energy/install.sh | bash -s -- --fresh-host
```

`_redirects` sends `/install.sh` to `scripts/install.sh` on FTW's `master`
with a 302, and the installer picks the release, so the site never names a
version. Cloudflare Pages applies `_redirects` only to requests that skip the
worker: keep each source out of `include` in `_routes.json`.
`tests/install-redirect.test.mjs` checks both. Say what FTW runs on and what
a home needs, link the device catalog, and say the app needs FTW
running at home. The box waitlist is one row after the
paths. Name the Home Assistant app as its store shows it, **FTW (beta)**
(srcfl/home-assistant-addons#56), on the home page and both support pages.
Do not call FTW stable until the stable release is out.

[Install and update FTW](https://github.com/srcfl/ftw/blob/master/docs/native-beta.md)
is the single source for every other command and for update paths. Link to it
instead of copying version numbers or other shell commands into this site.
2.x and 3.x receive no more updates; recommend the new 0.x line. The old
Pi image, one-line Docker installer and 3.x Home Assistant beta are not
current install choices. Explain that a new setup is available now but guided
transfer of old settings and history is not ready. For an existing Pi, put the
physical SD-card swap before install commands. Present same-host Docker as a
separate option for people who can manage its services, not the next step
after a failed native install.

## Public entry points

- iPhone and Apple Watch app, FTW Energy: https://apps.apple.com/app/ftw-energy/id6822024949
  (Swedish pages use `/se/app/ftw-energy/id6822024949`). App betas go through Discord.
- Android app, FTW Energy: https://play.google.com/store/apps/details?id=energy.ftw.app
  (Google Play picks the language, so both languages use this one address).
- Webapp and interactive demo: https://app.ftw.energy/
- Home Assistant app: https://github.com/srcfl/ftw/blob/master/docs/home-assistant-app.md
  (the button uses https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2Fsrcfl%2Fhome-assistant-addons)
- Linux installer: https://ftw.energy/install.sh (a redirect; see Installation copy)
- Home page: https://ftw.energy/ and https://ftw.energy/sv/
- Get started: https://ftw.energy/start and https://ftw.energy/sv/start
- ChatGPT integration and its availability: `/chatgpt`
- Anonymous project statistics: https://stats.ftw.energy/
- FTW plugin for assistants: https://github.com/srcfl/ftw-plugin
- Discord: https://ftw.energy/discord (a redirect to https://discord.gg/UK2ygPBu8N) and
  https://ftw.energy/sv/discord (the Swedish channel, https://discord.gg/25xcBzQaux).
  The iPhone, Android and web apps and the box's own page link only to these two
  addresses, so a new invite needs one change in `_redirects`.

## Pages for agents

`/llms.txt` is `text/plain; charset=utf-8`: a short map of FTW, the box, devices,
assistants, licensing and the key pages. `/ai` (`ai.html`) and `/ai.md` are the
index. `/ai/box` (`ai/box.html`) and `/ai/box.md` are the FTW Box page in the
AI-QR v1 shape: security boundaries first, then only facts taken from the
public pages and the docs in this repository.

`/ai` and `/ai/box` are HTML unless the request names `text/markdown` in
`Accept` and does not prefer `text/html`. Then `_worker.js` serves the `.md`
twin as `text/markdown; charset=utf-8`. `/ai.md` and `/ai/box.md` always return
that type. `_routes.json` includes those paths so the worker runs. `/ai/*` already
covers `/ai/`, `/ai/box` and `/ai/box.md`; Pages rejects a splat that sits
beside another rule under the same prefix. Every `_redirects` source stays
outside `include`. `_headers` repeats the content
types. `tests/ai-pages.test.mjs` checks the status, the type and the body.

## News and box waitlist sign-ups

The home page's two forms post to `/api/signup` in `_worker.js`. It accepts
same-origin JSON only, checks the address, list and country, ignores a filled
hidden field and answers the same for a new and a known address. It then hands
the sign-up to Utskick ([srcfl/utskick](https://github.com/srcfl/utskick)), our
newsletter sender, through the service binding `UTSKICK`, which calls Utskick's
`subscribe()` over RPC; the call never leaves Cloudflare and the method cannot
be reached from the internet. The site's `news` and `gateway` lists are
`ftw-news` and `ftw-box` there. The site passes the visitor's IP address as
`ip`, so Utskick limits sign-ups to 10 a minute per visitor; Utskick keeps no
IP address. It keeps the lists in its own EU D1 database and sends through
Amazon SES in Frankfurt. Bind `UTSKICK` in
production only: a preview deployment with the binding would sign people up for
real. Without the binding the endpoint answers 503 and the forms say sign-up is
closed. Test only with your own address, then unsubscribe with the link in the
first email. Each sign-up records the consent version that `privacy.html#email`
describes; change both together.

## Local dev

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. The static server runs neither `_worker.js`
nor `_redirects`, so the sign-up forms report that sign-up is closed and
`/install.sh` answers 404. It does not drop `.html` either: open
`/start.html` for `/start`, `/ai.html` for `/ai` and `/ai/box.html` for
`/ai/box`. `Accept: text/markdown` is handled only by the worker.

```bash
node --test tests/*.test.mjs
```

## Product license

FTW code uses AGPL-3.0-only with the narrow Energyplan combination permission.
Commercial FTW use is allowed under the AGPL terms. The proprietary Energyplan
worker is free for private household use; commercial worker use, bundling and
paid services require a separate written Sourceful license. Keep product copy
consistent with [LICENSING.md](LICENSING.md), which also explains the separate
rights in website artwork and brands.
