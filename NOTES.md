# Combined Sanctuary (local only)

One web app that merges Ahsan's sanctuary apps, lecture apps and Crease by Ear. Built 5 December 2026.
Local only: not pushed, not published, no live site changed. Not yet tried on an iPhone 11 with VoiceOver.

## Open it
    cd /workspace/combined-sanctuary && python3 -m http.server 8080
then open http://localhost:8080/ (it needs a web server; opening index.html as a file will not load the lecture text).

## Layout
- index.html, shell/: home screen (headings, section links, two volume sliders), app frames, Long Passage and Fun reader.
- shared/volume-bridge.js: injected first into each copied app. Lecture apps follow Lecture volume, sanctuary apps follow
  Nature and meditation volume. It multiplies Web Audio output (one master gain per audio context), utterance volume and
  media element volume. 100 percent leaves every app at its own level. Crease by Ear has no bridge and keeps its own levels.
- apps/<id>/: unchanged copies of each app, except the one bridge script tag and the pack URL fix below.
- data/lectures/: lecture text for Long Passage and Fun, built word for word by tools/build-lectures.py from the original
  content folders (stage cues such as {coins} and formula boxes dropped).
- tests/combined.spec.mjs: Playwright checks for the shell.

## Sources merged
Sanctuary: gh-sites/sound-sanctuary, sound-sanctuary-night-fire, ultimate-sanctuary, city-sanctuary, clock-sanctuary,
water-cycle-sanctuary, cosmic-sanctuary-v2, night-fire-clock-ensemble (published copies in /workspace/gh-sites).
Lectures: maths-by-ear-v4/site, history-by-ear-v1/site, cs-by-ear/site, ice-age-by-ear/site, education-by-ear/site,
voices-across-the-static/site, the-last-light/site; famous-trials-audiobook and on-war-by-ear cloned read-only from
github.com/ahsantheman55-blip into /workspace/combined-sanctuary-sources.
Game: cricket-footsteps/crease-by-ear at 68a40c3 (git archive, byte for byte).

## Changes to the copies
- Sound Sanctuary and Sound Sanctuary Night Fire list one sound pack with a trailing slash (packs/pack1.html/ and
  packs/pack2.html/). The live site answers 404 for those URLs (checked with curl on 5 December 2026), so rain, stream,
  ocean and wind (Sound Sanctuary) and one Night Fire pack never load live. Fixed in these copies only.
- On War by Ear asks for audio/what-is-war.mp3, friction.mp3 and modern.mp3, which are not in its GitHub repo. Left as found.

## Run the checks
    node tests/combined.spec.mjs
    (cd apps/crease-by-ear && for t in tests/*.spec.mjs; do node $t; done)
Original lecture suites were run against these copies from /tmp/combined-orig-tests (Chromium only: WebKit needs system
libraries the box lacks).

## The Sealed Letter (added 5 December 2026, local only)
45 lectures from the public site https://rapid-crisp-ivory-yarrow.grok.me/ listed in the Codex academic library email of the same day. They play in Long Passage and Fun, and appear in the Lectures list. Text is word for word, including In Time as lecture 39. Famous Blind People is not included. This change was not pushed.

## Famous Blind People (added 5 December 2026)
- Part 1, the already built 13-chapter app (A Complete Little History), copied from https://famous-blind-people.sproutingperch8.chatgpt.site into apps/famous-blind-people-part-1. Also in Long Passage and Fun.
- Codex version: no separate Codex-built app was found. The collected essays from the 30 November 2026 emails (29 short biographies and three longer lives of Metcalf, Holman and Wilson) are in Long Passage and Fun as Famous Blind People: collected essays from the Codex library. The two Codex build briefs hold plans only and were not added as lectures.
