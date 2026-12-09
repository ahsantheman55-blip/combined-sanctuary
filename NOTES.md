# Combined Sanctuary

One web app that merges Ahsan's sanctuary apps, lecture apps and Crease by Ear. Built 5 December 2026.
Published at https://ahsantheman55-blip.github.io/combined-sanctuary/. The main sanctuary app (folder apps/ultimate-sanctuary/, same address as before) is named Combined Sanctuary in the page itself. Not yet tried on an iPhone 11 with VoiceOver.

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

## Ultimate Sanctuary version 2 (6 December 2026, local only)
Ultimate Sanctuary is now the main sanctuary, listed first in the Sanctuary menu. All six worlds and the carrier drift tick box are unchanged. Ported from Sound Sanctuary: Fade in at the start (slider, 0 to 180 seconds, default 10), Natural drift (tick box on by default plus Drift amount slider, default 40 percent; the binaural brainwave layer is never moved), Bass warmth (slider, 0 to 9 decibels, default off) and a Breathing guide (pace, pattern, tone volume, optional spoken in and out). The Stop button reads Stop all sound. Service worker cache is us2-shell-v2. Version 1 saved settings still load.
Not ported on purpose: the other apps' world-specific sound content and journeys (singing bowls, gong, crystal bowls, didgeridoo, train and boat journeys, London day drift, water journey, wake-up sessions, cosmic library), because they are separate sound design and would add size; the other seven sanctuary apps are untouched and still in the menu.
Checks: node tests/combined.spec.mjs; node tests/ultimate-sanctuary.spec.mjs chromium|webkit (serve the folder on port 8977 first: python3 -m http.server 8977); crease suites as above.

## Version 3 (published)
Combined Sanctuary v3 (the app in apps/ultimate-sanctuary/) builds on v2 (all v2 behaviour kept). SW cache `us3-shell-v3-voice` (still matches the earlier us3-shell-v3 name).
- Added from other sanctuaries, app-synthesised: noise bed, singing bowl, gong, crystal bowl, didgeridoo, strikes (section "Extras"); bass warmth; stereo balance; presets Gong bath and Bowls and rain.
- `apps/ultimate-sanctuary/imports.js` (new): Import sounds.
  - File picker (multi-select) and optional web address (CORS limits stated in the UI). IndexedDB storage. 100 MB per file (`IMPORT_MAX_MB`), no batch cap, `navigator.storage.estimate` warning.
  - Auto-name, auto-category (fire, clock, lecture, nature, other), aria-live announcements (`#impLive`).
  - Loop scan: scan window slider 1-60 min (default 20); WAV exact and MP3 estimated byte-slice decoding in 120 s chunks (fully decoded up to 240 s); FFT autocorrelation, loops 1-45 s; quality scoring rejects clipping, dropouts, silence, loud events, hiss, low level; early stop on a seamless candidate; background continuation with polite progress; candidates spoken in words; zero-crossing aligned equal-power crossfade; join-click flag.
  - Choices: Use trimmed loop (default, focused), Delete repeats (full-decode files only), Keep original; undo. "Auto-trim repeated loops without asking" off by default.
  - Over 20 minutes goes to Lectures unscanned, with Scan anyway.
  - Add to world: any world or the tone group; Balance 0-100 (default 50), own volume, Remove from world. Obeys fade-in, master volume, Stop all sound. My mixes save/rename/delete.
  - Section "Lectures, fire and clocks together" links the existing lectures in the Combined shell and the fire and clock layers.
- Not present anywhere, so not invented: baby-training tones, a separate crystal-bowl-healing world. Not ported: Sound Sanctuary world journeys and wake-up sessions.
- Tests: `tests/ultimate-import.spec.mjs` (synthetic WAV fixtures), `tests/ultimate-sanctuary.spec.mjs`, `tests/combined.spec.mjs`.

## Lectures in the main sanctuary (6 December 2026, published)
The lecture series from data/lectures/ (432 lectures in 10 series, text read aloud with the phone's speech, Long Passage and Fun modes) now play inside the main sanctuary app, in a Lectures section on the same page. The existing Combined Sanctuary home, lecture apps, Long Passage and Fun reader, and all version 3 sanctuary features are unchanged. The Lectures section reuses the same JSON files and the same listening-mode logic as shell/reader.js. There is no second ambient bed in this section: press Start so the sanctuary worlds can play under the voice. Stop all sound also stops the lecture. The app's user-facing name is Combined Sanctuary (page title, heading, welcome, spoken status, media session and home-screen title). The folder and URL stay apps/ultimate-sanctuary/.

## Daniel voice only (6 December 2026, published)
Lectures in the main sanctuary app and in the Combined home Long Passage and Fun reader request an en-GB voice named Daniel, and no other voice. Enhanced or Premium Daniel is preferred when it is installed; compact Daniel is used only when it is the only Daniel. After voiceschanged and a short retry, if Daniel is not found, nothing is spoken. A message is shown in an assertive alert near the lecture controls: "Daniel voice not found. On iPhone, go to Settings, Accessibility, Spoken Content, Voices, English, Daniel, and download it." Fire, clocks and other Web Audio keep running if the voice is missing. Daniel is Apple's built-in British system voice; the browser cannot bundle it. The breathing guide also stays silent rather than using another voice. Shared picker: shared/voice-picker.js.

## Imaginative Teachers (December 2026)
A modular spoken library inside the main sanctuary app (section Imaginative Teachers in apps/ultimate-sanctuary/, file teachers.js), also listed as a Long Passage and Fun series. Short, self-contained pieces of 30 seconds to 5 minutes, read by Daniel on iPhone, in the same tab as the sanctuary audio.
- Teachers (tools/teachers-roster.mjs): Gilgamesh, Enheduanna, Hammurabi, Herodotus, Socrates (added, via Plato in Jowett's translation), Euclid, Vitruvius (added), al-Khwarizmi, Roger Bacon (added, the scientist-monk voice of the wise-things thread), Ibn Khaldun, Blackstone, Johnson, Faraday, Feynman, Bill Gates.
- Threads: core, wise-things (inventions that mattered in their time), cross-commentary (teachers on each other's disciplines), contest (Philosophers versus Historians rounds; a matched pair shares a round id and plays back to back).
- Linking (shared/teachers-link.js): every piece records the subject it opens in and closes in (history, philosophy, law, mathematics, literature, science, engineering, economics), and its first and last sentences are bridge lines. The shuffle picks the next piece whose opening subject matches the last closing subject, then an adjacent subject. History is the main anchor, philosophy the second spine. Interludes every 4 to 6 pieces. Crossfade gap slider; the sanctuary keeps playing underneath.
- Collection 1 (content/teachers/collection-01, batch-01 to batch-32): 283 pieces, about 15.05 hours, satire 6. Threads: core 174, wise-things 47 (17 percent), cross-commentary 33 (12 percent), contest 29 (16 rounds, 10 percent). Interlude slots open every 4 to 6 core pieces and must be filled; between slots interlude pieces may also play at a lower weight, so they never cluster at the end. Validate with node tools/validate-teachers.mjs --final.
- Play modes: Automatic (all sliders neutral, full shuffle) and Tuned (a weight per discipline plus an abstract-to-empirical slider; each piece has meta.abstract from 0 to 1). At least 25 percent of listening time always comes from the other side of the axis. Settings saved in localStorage key combined.teachers.v2.
- Voices: Daniel first, then the best en-GB voice, then any English voice, with a voice picker. Daniel and the backup voice each have their own reading speed (0.6 to 1.6) and volume (0 to 100 percent); volume multiplies with Lecture volume, capped at 1. No voice: an assertive alert once, the sanctuary audio untouched.
- Planned voice, not implemented: Vocalizer Expressive on Android. When Ahsan moves to Android, a voice whose name matches "Vocalizer" will be recognised by name and preferred as the backup voice (see the comment by chooseVoice in teachers.js).
- Copyright: direct quotations only from public-domain texts or translators who died before 1956 (King for Hammurabi, Heath for Euclid, Macaulay for Herodotus, Morgan for Vitruvius, Jowett for Plato, Johnson, Blackstone and Faraday themselves). Enheduanna, Ibn Khaldun, Feynman and Gates are original paraphrases, labelled "in the spirit of" and "not his or her own words" in the metadata and the spoken intro. Every quote's source is in its piece metadata.

### Add a collection (no code change needed)
1. Make a folder content/teachers/collection-NN (next number) with pack.json: id (for example c02, unique), name, date, description, teachers, threads, targetMinutes.
2. Add batch-01.json, batch-02.json and so on: arrays of pieces with id (unique within the pack, for example t001; the full id becomes c02.t001), teacher (a key in tools/teachers-roster.mjs; add new teachers there), title, mood, thread, subjects (in order), opens, closes, bridgeIn, bridgeOut, satire (optional), with (co-teachers), round and side (contest pieces), quotes (text, source, of) or source, and body (paragraphs separated by blank lines). Every piece must make sense on its own.
3. Run: node tools/build-teachers.mjs, then node tools/validate-teachers.mjs --final, then node tests/teachers.spec.mjs.
4. The build writes data/teachers/c02.json and adds it to data/teachers/manifest.json; the player loads every collection in the manifest and new pieces join the current shuffle round.

## Imaginative Teachers, collection 2: the Quantum series (9 December 2026)
content/teachers/collection-02 (pack.json plus batch-01 to batch-10) built into data/teachers/c02.json and listed in data/teachers/manifest.json, so the player loads it with no code change and its pieces join the same shuffle as collection 1. 46 pieces, about 2.36 hours (142 minutes, about 21,000 spoken words): core 32, wise-things 6 (quantum inventions), cross-commentary 4, contest 4 (two Philosophers versus Historians rounds). Lengths: 5 short (under 90 seconds), 26 medium, 15 long, longest about 4.4 minutes. Satire 4. Intuition over equations; no equation is read aloud.
- New teachers added to tools/teachers-roster.mjs, all modernOnly (original paraphrase, never their own words): Planck, Einstein, Bohr, de Broglie, Heisenberg, Schrödinger, Everett, Bell. Feynman, Faraday, Euclid, Johnson, Herodotus and Socrates are reused. The only direct quotations are from Boswell and Johnson's Dictionary (public domain).
- Quotations and sayings of uncertain origin (Bohr and God, the expert saying, Planck's act of desperation, Heisenberg's night on Heligoland) are flagged as reported or paraphrased inside the pieces.
- data/teachers/c01.json was deliberately not rebuilt in the commit: rebuilding only changes four refersTo lists in collection 1 (they now notice the new teacher names); content and text are identical. data/lectures/teachers.json and index.json do include the new pieces, so the Long Passage and Fun series Imaginative Teachers also grows.
- node tools/validate-teachers.mjs passes. With --final it reports two collection-wide balance checks calibrated to collection 1 alone (teacher counts within 2.5 times of each other, satire about 6); they cannot hold for a small second collection with different teachers.
- Quantum computing status is stated as of the mid twenty-twenties; refresh when the field moves.

## The Anchorage (9 December 2026)
A seventh sound world in the main sanctuary app (apps/ultimate-sanctuary/, world id anchorage): a sailing boat at anchor in a mild storm, built from Creative Commons recordings from Freesound (high-quality preview MP3s; the CC BY ones are credited exactly as their uploaders ask). Files are in packs/anchorage/, the entries are in manifest.json, and tools/build-anchorage.py rebuilds them from the raw previews (not committed; tools/anchorage-build.json is the record of the last build).
- The Anchorage overnight sequence (key anchorage.night, new layer type sequence, class SequencePlayer in app.js): 11 sections in a fixed order, calm water and gentle rigging first, building through stronger wind in the rigging, then settling back to calm water. Each section joins the next with an equal-power crossfade (slider, 4 to 40 seconds, default 15) and the last section fades into the first, so it loops all night. Only the current and next section are decoded at once. Each file is stored at minus 23 LUFS with its own level offset (lvl, decibels) that makes the build.
- The Anchorage, shuffled (anchorage.shuffle): the same files through the existing bed player, random sections, no fixed order. Reuses the same files, so it adds no download.
- Four optional beds, off by default: Night ropes, Anchored off a Croatian island with cicadas, Under way in low wind, A night harbour with squeaking metal. These are the clips with possible problems.
- Not included: the Pixabay wooden ship loop (JoelFazhari). Pixabay answers scripted requests with a bot check, so its audio could not be fetched.
- Credits: in the app (Credits and licences), credits.html and ANCHORAGE-CREDITS.txt. Tests: tests/ultimate-sanctuary.spec.mjs now expects seven worlds. Not heard by ear and not tried on a real phone.


## The Story of Time, collection 1 (9 December 2026)
content/teachers/collection-03 (pack id time, pack.json plus batch-01 to batch-05) built into data/teachers/time.json and listed in data/teachers/manifest.json, so the player loads it with no code change and its pieces join the same shuffle as collections 1 and 2. 50 pieces, about 2.35 hours (about 20,700 words), threads: core 41, wise-things 4, cross-commentary 3, contest 2 (one Philosophers versus Historians round, r01, a matched pair). Piece ids are time.t001 to time.t050. The folder is collection-03 because the build only reads folders named collection-NN; the data file and ids use the slug time so they never collide with c01 or c02.
- Ground covered: Egyptian and Babylonian hours, base sixty, the Roman and Julian calendars, Gregory's reform and Britain's lost eleven days of 1752, monastic bells, the escapement, Galileo, Huygens, Harrison and longitude, railway time and the 1884 meridian conference, Newton and Leibniz, Einstein's simultaneity, light clock, twins, gravity, muons and GPS, Boltzmann and the arrow of time, atomic clocks and leap seconds, body clocks and the feel of time, Augustine, Plato's Timaeus, McTaggart, the block universe, the Big Bang and the end of time, and the law's strange clocks.
- Satire (4): Blackstone and the tenant who wants his eleven days back, the committee that decided what time it is (Fleming), Einstein files a late expense claim, Boltzmann tidies a teenager's bedroom.
- New teachers added to tools/teachers-roster.mjs: Hipparchus, Augustine, Galileo, Huygens, Harrison, Newton, Leibniz, Fleming, McTaggart and Boltzmann (Boltzmann is modernOnly, a paraphrase). Einstein comes from collection 2. Hammurabi, Herodotus, Vitruvius, al-Khwarizmi, Roger Bacon, Blackstone, Johnson, Faraday, Feynman, Gates and Socrates are reused.
- Direct quotations (all checked word for word against the public-domain texts): Herodotus (Macaulay, Gutenberg 2707), Augustine's Confessions (Pusey, Gutenberg 3296), Plato's Timaeus (Jowett, Gutenberg 1572), Newton's Principia scholium (Motte, 1729). Everything else is paraphrase. Sayings of doubtful origin are flagged inside the pieces: Galileo's lamp at Pisa, the Give us our eleven days riots, Fleming's missed train at Bundoran, the reply to Loschmidt, and the line that time is what keeps everything from happening at once.
- data/teachers/c01.json was not rebuilt in this commit (same reason as collection 2: only refersTo lists change). node tools/validate-teachers.mjs passes; with --final the collection-wide balance checks calibrated to collection 1 (teacher counts, satire about 6, philosophy as second spine) fail, as the notes for collection 2 already say.

## Imaginative Teachers: The Lost Libraries (9 December 2026)
content/teachers/collection-05 (pack id libraries, pack.json plus batch-01 to batch-04) built into data/teachers/libraries.json and listed in data/teachers/manifest.json, so the player loads it with no code change and its pieces join the same shuffle as the other collections. 31 pieces, about 89 minutes (about 12,900 spoken words): core 25, wise-things 2 (parchment, paper), cross-commentary 2, contest 2 (one Philosophers versus Historians round on who burned the library of Alexandria). Lengths: 3 short, the rest medium and long, longest about 4.4 minutes. Satire 3 (Callimachus visits Nineveh, Johnson's invented definitions, a scribe's colophon).
- New teachers added to tools/teachers-roster.mjs, all modernOnly (original paraphrase, never their own words): Ashurbanipal, Callimachus, Eratosthenes, Hypatia, al-Kindi, Ahmad Baba (a Timbuktu scholar), Xuanzang, Cassiodorus, Aristotle, Archimedes, Pliny the Elder. Herodotus, Socrates, Euclid, Johnson, Vitruvius and al-Khwarizmi are reused. There are no direct quotations.
- Doubtful or legendary claims are flagged inside the pieces: Caesar and the harbour fire, Aurelian and the Serapeum, the Caliph Omar story (first written about 600 years later), Hypatia's death and the legends round it, Pliny's papyrus embargo, al-Ma'mun's dream of Aristotle, Hunayn paid in gold, the Talas paper story, Nalanda's nine-storey library and its burning, Strabo's cellar story of Aristotle's books, Archimedes and the Roman soldier, the proverb about salt, gold and books, and manuscript counts for Timbuktu.
- Herculaneum and Timbuktu are stated as of the mid twenty-twenties; refresh when the work moves.
- Not rebuilt in this commit: data/teachers/c01.json, c02.json and time.json (only refersTo lists would change). node tools/validate-teachers.mjs passes; with --final the balance checks calibrated to collection 1 still fail, as they did for the Quantum and Time collections (some teachers have fewer than 2 pieces in a small themed collection).
## Imaginative Teachers, Infinity collection (9 December 2026)
content/teachers/collection-04 (pack.json plus batch-01 to batch-06, pack id infinity) built into data/teachers/infinity.json and listed in data/teachers/manifest.json, so the player loads it with no code change and its pieces join the same shuffle. 30 pieces, about 93 minutes (about 14,000 spoken words): core 19, wise-things 3 (Leibniz on calculus, Wallis's sideways eight, computers holding endless numbers), cross-commentary 4, contest 4 (two Philosophers versus Historians rounds). Lengths: 1 short, 15 medium, 14 long, longest about 4.6 minutes. Satire 4. Intuition over equations; no equation is read aloud and there are no direct quotations.
- New teachers added to tools/teachers-roster.mjs, all modernOnly (original paraphrase, never their own words): Zeno, Aristotle, Cantor, Dedekind, Hilbert, Gödel, Cohen, Ramanujan. Euclid, Galileo, Einstein, Feynman, Leibniz, Newton, Johnson, Socrates and Herodotus are reused.
- Sayings and stories of uncertain origin (Diogenes walking, Kronecker on God and the integers, the remark about set theory as a disease, Hilbert's hotel lecture of 1924, the Namagiri and taxi-number stories, Einstein's two infinite things, Einstein's greatest blunder, Feynman's dippy process) are flagged as reported inside the pieces.
- Statements about the shape and size of the universe are as understood in the mid twenty-twenties.
- data/teachers/c01.json, c02.json and time.json were deliberately not rebuilt (only their refersTo lists would change). node tools/validate-teachers.mjs passes; with --final it reports the collection-wide balance checks calibrated to collection 1 alone (teacher counts, satire about 6), plus Dedekind and Cohen having one piece each.
