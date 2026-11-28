// The example project: a small, real project (made of ordinary items) that shows off everything
// Brain Tree does. Add it from Settings → Getting started (or the empty project list); delete it
// like any project when you're done.
//
// KEEP THIS UP TO DATE: whenever Brain Tree gains something new (a kind of item, something on the
// board, a setting worth showing), add an example of it here and a line about it in the project's
// notes below. (The user asked for this in 0.7.1.)
//
// What's in it now:
//   project notes   a checklist tour of what to try
//   to-dos          dates, steps inside one, a repeating one, a done one, a pinned one
//   notes           rich text and a sticky colour, a YouTube clip, a checklist, a drawing, a photo,
//                   a spreadsheet with a formula, a file (a PDF made here), a link to a web page
//   sections        Research, Shoot, Edit (headings in the list, labelled frames on the board)
//   sub-projects    Thumbnail (its own board), Surprise ending (locked, password "tree")
//   board           strings with labels, a branch off one (a T junction), a card made Large,
//                   a drawing made on the board itself (star, highlighter, curved arrow: 0.7.2)
//   notes checklist also points to Settings → Claude (0.7.3: Claude chats can block out projects)
//   strings that point (0.7.7): "feeds into" and "pays for" are set to point to their far end
//   notes checklist also covers the autorouter and shaping a string by hand (0.7.6; no shaped string
//                   in the data itself, since the cards' spots are only worked out when the board opens)
//   Tidy (0.7.8): laid out with the strings really routed, so "read from" and its branch to "Film the
//                   intro" don't cross "Shot plan" → "Write the script"; the notes checklist mentions
//                   routed branches and "Tidy strings only"
//   Tidy (0.7.9): the notes checklist covers packing tight and the suggestion to move a card strung
//                   only outside its section; "then" (Rough cut → Add music) and "shots for" (Shot plan
//                   → Film the intro) keep every section strung together, so the example itself gets
//                   no such suggestion
//   a recording (0.8.0): "How it comes together", 9:16, true crime look, nine shots using most of the
//                   effects (spotlight, circle, trace, rack focus, highlight, tick, push in, flash, drop in,
//                   shake, captions, every transition); a notes line about Record
//   search (0.8.1): a notes line about searching everything, one project, or a board (Find), with
//                   words to try that are only in a spreadsheet ("stock music"), a file name ("hook
//                   lines") and a string label ("pays for"); exampleRecording() is also given to an
//                   example project added before 0.8.0
//   file pictures (0.7.9): the script draft PDF shows its first page on the board (made when the example
//                   is added), with "Hook lines.txt" pinned up small beside it; the checklist covers
//                   "How it shows on the board" (page, snippet, tile)
//   0.9.0           "then" (Rough cut → Add music) now points, so "Add music and captions" waits for the
//                   rough cut (faded, out of Today); two #shopping to-dos with prices (a mic £18, stock
//                   music £15) against a £60 budget; "Film the intro" has a 9:00 reminder; notes lines
//                   about waiting on, tags, costs, the timeline, the weekly review, templates, read-only
//                   links, reminders and quick add with Siri
//   0.9.1           notes lines: the home screen widget (Settings, via Scriptable), and the new themes
//                   (Ocean, Sunset, Sakura, Mocha, Arctic, Newspaper, Amber terminal) in the themes line
//   0.9.2           the themes line says each theme brings its own board look (Ocean, Postcards, Sakura,
//                   Café, Frost, Newsprint, Amber are new looks)
//   0.9.3           the themes line mentions the moving backgrounds (and Settings → Boards → Backgrounds)
//   0.9.4           a notes line about iceberg charts (+ → Iceberg chart) and a board having its own look
//   0.9.5           the themes line names the theme packs (Case file, Studio, Workshop, Field notes,
//                   Night sky, Seasons) that style the lists, timeline and recordings as well as the board
//   0.9.6           (nothing new to show: a long Late list in the weekly review folds after 8; Iceberg is
//                   offered per board, not for every board)
//   0.9.7           (nothing new to show: realistic textures on several looks, pictures that don't flash)
//   0.9.8           (nothing new to show: the iceberg is drawn like the meme's, growing with the tiers)
//   0.9.9           the board-look notes line also mentions a project theme (hold a project → Project theme)
//   0.10.0          the Budget spreadsheet has tick boxes (Paid), £ formats, a "Still to pay" SUMIF and a link;
//                   a new note "Spending so far" takes its numbers from the Budget's cells ('Budget'!C5,
//                   saved by id); a notes line on tick boxes, formats, links and other posts' cells
//   0.11.0          "Spending so far" also uses XLOOKUP, AND/COUNTIF, a date and TODAY() on the Budget's cells;
//                   the spreadsheet notes line mentions Functions and rows that keep references right

import { clipDivHTML } from './media.js';
import { drawDivHTML, drawingBox } from './draw.js';
import { sheetDivHTML } from './sheet.js';
import { docDivHTML, linkDivHTML } from './attach.js';
import { listPDF } from './export.js';

const pad = n => String(n).padStart(2, '0');
const day = offset => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

export const EXAMPLE_TITLE = 'Example: Make a short video';
export const EXAMPLE_PASSWORD = 'tree';

// makeLock(password) comes from the app (it's how a project gets its lock), and so does
// makePreview(file, info) (0.7.9: a file's picture for the board, {pv, pva}).
export async function addExample(store, { makeLock, makePreview } = {}) {
  // Made a minute "ago", so opening one doesn't jump into renaming it like a brand-new item does.
  const created = new Date(Date.now() - 60_000).toISOString();
  let order = Date.now();
  const make = data => store.create({ created, order: order++, body: '', ...data });
  const now = new Date().toISOString();

  // A photo and a file, made here so the example needs nothing from outside.
  const photo = await sketchPhoto(store).catch(() => null);
  const draft = await scriptPDF(store, makePreview).catch(() => null);
  const hooks = await hooksFile(store, makePreview).catch(() => null);

  const project = await make({
    type: 'project', title: EXAMPLE_TITLE, start: day(0), due: day(21), budget: 60,
    body: `<p>This is an example project, to show what Brain Tree can do. Have a look around, tick things off, change anything, then delete it with the bin at the top when you're done.</p>
<ul class="checklist"><li data-checked="true">A project holds to-dos, notes, sections and smaller projects</li><li>Open its board (the Board button at the top) to see everything pinned up, with strings between related cards</li><li>On the board, tap String, then two cards, to tie them together. Tap a string to label it</li><li>Drag a string's label onto another card to branch it, like a T junction: “read from” goes to two cards</li><li>Strings and their branches find their own way round cards, turning corners like tracks on a circuit board (on Corkboard they're real string, so they cross)<li>Tap a string and drag it, or its dots, to shape it yourself: drag a small dot to add a turn, double-tap a big one to take it out. Auto in the string's menu hands it back<li>A string can point one way, the other, both ways or neither: tap it, then the arrow line in its menu. “feeds into” points to “Write the script” on every look<li>Labels sit on their string where there's room, otherwise just beside it with a dotted line back, and Tidy leaves room for them between cards</li><li>Tap Draw on the board to draw straight onto it, with pens, a highlighter, shapes and arrows. The star is a drawing like that: tap it to change it</li><li>Tidy lays the board out again in the order the work flows, like the autoplacer on a circuit board: it routes the strings for real and moves cards round until they're short and don't cross (“read from” and its branch stay clear of the string from “Shot plan”). “Tidy inside sections” keeps the sections where you put them, and “Tidy strings only” leaves every card where it is and routes every string again, even ones you've shaped</li><li>Tidy packs things tight when that suits the screen (usually on a phone): sections tuck up under shorter ones, and cards stack in columns with no gaps. If a card's strings all go to cards outside its section, it tries the card out of the section and suggests moving it if the board comes out tidier (Settings → Boards can let it just do it)</li><li>Files show on the board as what they are: “Write the script” has the draft PDF's first page pinned up, and a text file beside it, small. Tap a file in a note, then “How it shows on the board”, to pick another page, drag out just part of it, or show it as a tile. Photos, videos, Word, Excel, PowerPoint, text, audio and zips get pictures too</li><li>Tap Record on the board to make it into a video, like a true-crime wall: “How it comes together” is already there, so tap Play. Each shot is something on the board; tap one to change how long it stays, how the camera gets there (glide, cut, whip, zoom, fade) and what happens: a spotlight, a circle, rack focus, the text highlighted or underlined, strings traced card to card, a to-do ticked, a card dropped in, a slow push in, a shake, a flash, a caption. Add a voiceover and tap along to time the shots to it, then Make video saves it as a video file</li><li>Spreadsheets can have tick boxes (type [ ] in a cell, or Tick box), money and other formats (Format), web links, dates, and cells from other posts' spreadsheets: “Spending so far” takes the Budget's total, and follows it, even when rows go in. Functions lists over 100 formulas, the same as Excel's (XLOOKUP, SUMIFS, TODAY…), and each one shows what goes in it as you type. Paste a checklist into one (“- [ ] Paint £12”), or add a spreadsheet to a note that has a checklist, and it comes in as tick boxes with the prices added up</li><li>Search looks inside everything: titles, text, checklists, spreadsheets, file names and string labels. Try “stock music” (only in the budget's spreadsheet), “hook lines” (a file's name) or “pays for” (a string's label). The search box at the top searches everything; the magnifier at the top of a project searches just that project; on the board it finds cards, fades the rest and goes from one to the next</li><li>A string with an arrow from a to-do into another means the second waits for the first: “Add music and captions” waits for “Rough cut”, so it's faded and stays out of Today until the rough cut is ticked. “+ Waits for…” under Strings in a to-do does the same</li><li>Put a hash in front of a word in a title or note to tag it, like the two things to buy here: tap “shopping” under Tags in the sidebar to see everything with that tag, from any project</li><li>Type a price in a new to-do (“Buy a clip-on mic £18”) or set it beside its dates: the project adds them up against its budget (£60 here), and each section shows its total</li><li>Timeline (in the sidebar) shows every project and dated to-do as bars across the weeks: drag one to move it, or an end to change how long it takes</li><li>Weekly review (in the sidebar) looks back at what got done and sorts out what's late, stuck or gone quiet, with a button on each</li><li>Hold a project and choose “Make it a template”: then “Start a project from it” copies everything, with every date moved to fit the day you pick</li><li>Hold a project and choose “Share a read-only link” to show it (its list and board) to someone who doesn't use Brain Tree</li><li>“Film the intro” has a reminder at 9:00 on its day: switch reminders on in Settings to get it as a notification, plus a morning summary if you like. Settings → Quick add with Siri lets you say “add to Brain Tree” to add things</li><li>Settings → Home screen widget puts what's due today on your home screen or lock screen, in any size (it uses the free Scriptable app, since web apps can't have widgets of their own)</li><li>+ → Iceberg chart makes an iceberg: tiers from what everyone knows at the tip down to the abyss, drawn as an iceberg in the sea, with a dive down through it ready in Record. Any board can have its own look like that: hold its project → Board look. A project can have a whole theme of its own too: hold it → Project theme</li><li>Drag the bottom corner of a card to make it bigger or smaller: the thumbnail sketch is Large</li><li>+ Add on the board adds notes, to-dos, sections, YouTube clips, drawings, spreadsheets, files and links</li><li>“Write the script” is pinned to the top of the list. Hold it to unpin it</li><li>“Surprise ending” is locked. Its password is <b>${EXAMPLE_PASSWORD}</b></li><li>The share button at the top prints the list or the board, or saves it as a PDF, a picture or a spreadsheet</li><li>In the list, swipe a to-do left or right, or hold it for more (hold and drag to move it)</li><li>A project opens as its list or its board, whichever you looked at last</li><li>Settings → Claude connects Claude: then in any Claude chat, say “block this out in Brain Tree” and it makes a project like this one, with a link back to the chat</li><li>Theme packs change the whole app, not just the board: Case file (typewritten, a corkboard with red string, recordings start true-crime), Studio (a storyboard in an edit suite, the timeline like an editor's), Workshop (a pegboard, hazard stripes, costs like a bill of materials), Field notes (a bullet journal), Night sky (moving stars) and Seasons (changes with the month)</li><li>Settings (the cog at the top) has colour themes and a look for every board: try Circuit board or Neon, or the newer Ocean, Sunset, Sakura, Mocha, Arctic, Newspaper and Amber terminal. Each theme brings its own board look (the newer ones have looks of their own: sea glass, postcards on a sunset, petals and ribbons, a café wall with twine, frost, newspaper clippings, an amber screen), and you can still pick any look under Boards. Ocean, Space, Frost and Sakura move a little (light and bubbles, twinkling and shooting stars, snow, petals): Settings → Boards → Backgrounds keeps them still</li></ul>`,
  });
  const P = { parent: project };

  // Loose to-dos and notes.
  await make({ ...P, type: 'task', title: 'Pick a topic', done: true, doneAt: now, body: '<p>Octopuses: three hearts, blue blood, and arms that can taste.</p>' });
  const script = await make({ ...P, type: 'task', title: 'Write the script', due: day(0), pinned: now,
    body: '<p>Keep it under 60 seconds. Steps are inside this to-do, and the draft is attached.</p>' + (draft ? docDivHTML(draft) : '') + (hooks ? docDivHTML(hooks) : '') });
  await make({ parent: script, type: 'task', title: 'A hook for the first 10 seconds', done: true, doneAt: now });
  await make({ parent: script, type: 'task', title: 'Three main points' });
  await make({ parent: script, type: 'task', title: 'Ending and call to action' });
  await make({ ...P, type: 'task', title: 'Check comments on the last video', due: day(1), repeat: 'week',
    body: '<p>A repeating to-do: tick it and it moves on to next week. Set how often under Repeat.</p>' });
  await make({ ...P, type: 'note', title: 'Ideas', color: 'yellow',
    body: '<p>Anything goes in a note: text, <b>bold</b>, lists, links, photos, clips, drawings, spreadsheets and files.</p><ul><li>Behind the scenes</li><li>A quick how-to</li><li>Top 5 facts</li></ul>' });
  const sketch = await make({ ...P, type: 'note', title: 'Thumbnail sketch', cork: { [project]: { s: 1.5 } },
    body: (photo ? `<p><img data-file="${photo}" alt="Thumbnail sketch"></p>` : '') + '<p>A photo in a note. On the board this card is Large.</p>' });

  // Sections: groups inside the project (headings in the list, labelled frames on the board).
  const research = await make({ ...P, type: 'section', title: 'Research', color: 'blue' });
  const shoot = await make({ ...P, type: 'section', title: 'Shoot', color: 'green' });
  const edit = await make({ ...P, type: 'section', title: 'Edit', color: 'pink' });

  const pacing = await make({ parent: research, type: 'note', title: 'Pacing reference',
    body: '<p>Just the bit worth watching: notice how quickly the shots change.</p>'
      + clipDivHTML({ id: 'aqz-KE-bpKQ', start: 30, end: 75, title: 'Big Buck Bunny 60fps 4K - Official Blender Foundation Short Film' }) });
  const facts = await make({ parent: research, type: 'note', title: 'Facts to check',
    body: '<ul class="checklist"><li data-checked="true">Find two good sources</li><li>Check the three hearts</li><li>Note where each fact came from</li></ul>' });
  await make({ parent: research, type: 'note', title: 'How storyboards work',
    body: '<p>A link to a page or a document somewhere else (Google Docs, OneDrive…) shows as a tile. Tap it to open it.</p>'
      + linkDivHTML({ url: 'https://en.wikipedia.org/wiki/Storyboard', title: 'Storyboard (Wikipedia)' }) });

  const shotPlan = await make({ parent: shoot, type: 'note', title: 'Shot plan',
    body: '<p>Drawn in Brain Tree: tap the drawing to change it.</p>' + drawDivHTML({ v: 1, s: [
      { id: 'hook', k: 'box', x: 0, y: 0, w: 150, h: 64, t: 'Hook (first 10 s)', f: 'yellow', c: 'ink' },
      { id: 'points', k: 'box', x: 220, y: 0, w: 150, h: 64, t: 'Three facts', f: 'blue', c: 'ink' },
      { id: 'end', k: 'ellipse', x: 440, y: -4, w: 150, h: 72, t: 'Ending', f: 'green', c: 'ink' },
      { id: 'check', k: 'diamond', x: 210, y: 120, w: 170, h: 96, t: 'Under 60 s?', f: 'pink', c: 'ink' },
      { id: 'l1', k: 'line', a: 'hook', b: 'points', t: '', c: 'ink', e: 'arrow', d: 0 },
      { id: 'l2', k: 'line', a: 'points', b: 'end', t: '', c: 'ink', e: 'arrow', d: 0 },
      { id: 'l3', k: 'line', a: 'points', b: 'check', t: 'time it', c: 'red', e: 'arrow', d: 1, cv: 1 },
      { id: 'note', k: 'text', x: 420, y: 128, w: 170, h: 52, t: 'Cut anything that drags', f: '', c: 'red' },
      { id: 'best', k: 'star', x: 560, y: -40, w: 44, h: 42, t: '', f: 'yellow', c: 'orange' },
    ] }) });
  // A drawing made on the board itself: no card, just what was drawn (tap it on the board to change it).
  const doodle = { v: 1, s: [
    { id: 'mark', k: 'pen', p: [96, 46, 180, 44, 262, 47], c: 'yellow', w: 16, hl: 1 },
    { id: 'star', k: 'star', x: 0, y: 0, w: 74, h: 70, t: '', f: 'yellow', c: 'orange' },
    { id: 'say', k: 'text', x: 84, y: 10, w: 200, h: 32, t: 'Start with the script!', f: '', c: 'ink' },
    { id: 'go', k: 'line', a: [196, 58], b: [140, 128], t: '', c: 'red', e: 'arrow', d: 0, cv: 1 },
  ] };
  // (a drawing on the board is exactly as big as it was drawn: 1 drawing unit = 1 board pixel)
  await make({ ...P, type: 'note', title: 'Drawing', sketch: true, cork: { [project]: { s: Math.round(drawingBox(doodle, true).w / 220 * 1000) / 1000 } },
    body: drawDivHTML(doodle) });
  const intro = await make({ parent: shoot, type: 'task', title: 'Film the intro', due: day(3), remind: '09:00' });
  await make({ parent: shoot, type: 'task', title: 'Buy a clip-on mic #shopping', due: day(2), cost: 18 });
  const voice = await make({ parent: shoot, type: 'task', title: 'Record the voiceover', due: day(5) });

  const rough = await make({ parent: edit, type: 'task', title: 'Rough cut', due: day(7) });
  const music = await make({ parent: edit, type: 'task', title: 'Add music and captions', due: day(10) });
  await make({ parent: edit, type: 'task', title: 'Buy the stock music #shopping', due: day(8), cost: 15 });
  const budget = await make({ parent: edit, type: 'note', title: 'Budget', color: 'green',
    body: '<p>A spreadsheet: tap it to change it, or tick a box right here. The total is a formula, =SUM(C2:C4); “Still to pay” only adds up the unticked ones, and the font shop is a link.</p>' + sheetDivHTML({ v: 1, h: 1, c: [
      ['Paid', 'Item', 'Cost'],
      ['[x]', 'Stock music', '15'],
      ['[ ]', 'Captions app', '4.99'],
      ['[ ]', 'Thumbnail font', '0'],
      ['', 'Total', '=SUM(C2:C4)'],
      ['', 'Still to pay', '=SUMIF(A2:A4, FALSE, C2:C4)'],
      ['', 'Font shop', 'https://fonts.google.com'],
    ], f: { C: 'gbp', B5: 'b', C5: 'b' } }) });
  await make({ parent: edit, type: 'note', title: 'Spending so far',
    body: '<p>This spreadsheet takes its numbers from the Budget’s, so it changes when that does: =\'Budget\'!C5 is the budget’s total. In any spreadsheet, “From a post” picks a cell like that.</p>' + sheetDivHTML({ v: 1, h: 1, c: [
      ['What', 'Amount'],
      ['The video', `='@${budget}'!C5`],
      ['Still to pay', `='@${budget}'!C6`],
      ['Left of the £60', '=60-B2'],
      ['Biggest cost', `=XLOOKUP(MAX('@${budget}'!C2:C4), '@${budget}'!C2:C4, '@${budget}'!B2:B4)`],
      ['All paid?', `=IF(AND('@${budget}'!A2:A4), "Yes", COUNTIF('@${budget}'!A2:A4, FALSE) & " still to pay")`],
      ['Publish day', day(21)],
      ['Days to go', '=B7-TODAY()'],
    ], f: { B: 'gbp', B7: 'dt', B8: 'int', B4: 'gbp b' } }) });

  // Smaller projects inside this one (each has its own board).
  const thumb = await make({ ...P, type: 'project', title: 'Thumbnail', due: day(9), body: '<p>A project inside a project. It has its own board too.</p>' });
  await make({ parent: thumb, type: 'task', title: 'Try three designs' });
  await make({ parent: thumb, type: 'task', title: 'Pick the clearest one' });

  const secret = await make({ ...P, type: 'project', title: 'Surprise ending',
    body: `<p>A locked project: everything in it stays hidden, on every device, until someone types its password (${EXAMPLE_PASSWORD}). Hold it to change the password or take the lock off.</p>` });
  await make({ parent: secret, type: 'note', title: 'The twist', body: '<p>End on the strangest fact of all: an octopus can taste with its arms.</p>' });
  await make({ parent: secret, type: 'task', title: 'Film the reveal', due: day(6) });
  if (makeLock) await store.update(secret, { lock: await makeLock(EXAMPLE_PASSWORD) });

  // Strings between related things (they show on the board, and under "Strings" in each item).
  const tie = (from, to, label, also, dir) => store.update(from, { links: [...(store.get(from).data.links || []),
    { to, ...(label ? { label } : {}), ...(also ? { also } : {}), ...(dir ? { dir } : {}) }] });
  await tie(pacing, rough, 'match this pace');
  await tie(script, voice, 'read from', [intro]);   // a branch: the intro reads from the script too
  await tie(facts, script, 'feeds into', null, 'to');     // (an arrow on every look: 0.7.7)
  await tie(shotPlan, script);
  await tie(sketch, thumb, 'first try');
  await tie(budget, music, 'pays for', null, 'to');
  // (0.7.9) so each section's cards are strung together, and Tidy has no card to suggest moving
  await tie(rough, music, 'then', null, 'to');   // (0.9.0: an arrow into a to-do: it waits for the rough cut)
  await tie(shotPlan, intro, 'shots for');

  // (0.8.0) A recording of the board: Record on the board bar shows its shots; Play plays it.
  await store.update(project, { recs: [exampleRecording({ facts, script, intro, sketch, budget, edit })] });

  return project;
}

// (0.8.0) The example's recording, of these cards. (0.8.1: an example project added before 0.8.0 had
// none, so app.js gives it one, finding the cards by their titles: EXAMPLE_REC_CARDS.)
export const EXAMPLE_REC_CARDS = { facts: 'Facts to check', script: 'Write the script', intro: 'Film the intro', sketch: 'Thumbnail sketch', budget: 'Budget', edit: 'Edit' };
export function exampleRecording({ facts, script, intro, sketch, budget, edit }) {
  let n = 0;
  const S = (k, tid, extra = {}) => ({ sid: `ex${k}${n++}`, k, tid: tid || null, at: { dx: 0, dy: 0, w: 0 }, dur: 3, trans: 'glide', fx: {}, cap: null, ...extra });
  return { id: 'example-rec', name: 'How it comes together', aspect: '9:16', look: 'crime', audio: null, shots: [
    S('board', null, { dur: 2.5, cap: { text: 'One idea. Sixty seconds. Here is how it comes together.', style: 'type' } }),
    S('card', facts, { fx: { spot: true, circle: true }, cap: { text: 'Facts to check', style: 'lower', sub: 'Where it starts' } }),
    S('string', `${facts}|${script}`, { dur: 2.5, fx: { trace: true } }),
    S('card', script, { trans: 'whip', fx: { focus: true, hl: true } }),
    S('card', intro, { trans: 'zoom', fx: { tick: true, kb: true } }),
    S('card', sketch, { fx: { kb: true, flash: true }, cap: { text: 'The thumbnail', style: 'lower', sub: 'First try' } }),
    S('card', budget, { trans: 'cut', dur: 2.5, fx: { reveal: true, shake: true } }),
    S('section', edit, { trans: 'fade', fx: { spot: true }, cap: { text: 'Edit', style: 'lower', sub: 'Rough cut, music, captions' } }),
    S('board', null, { trans: 'zoom', dur: 3.5, cap: { text: 'Your turn: tap Record on any board.', style: 'type' } }),
  ] };
}

// A rough thumbnail drawn on a canvas, kept like any photo. Returns its id. (4:3, the shape a
// card shows a photo at, so nothing gets cropped off.)
async function sketchPhoto(store) {
  const W = 960, H = 720;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#16307A'); bg.addColorStop(1, '#0E9BD8');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // An octopus: eight wavy arms, a round head, two eyes.
  g.strokeStyle = '#F06BAE'; g.lineWidth = 24; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 8; i++) {
    const x0 = 630 + i * 26, spread = (i - 3.5) * 14;
    g.beginPath(); g.moveTo(x0, 480);
    for (let t = 1; t <= 7; t++) g.lineTo(x0 + spread * t * 0.5 + Math.sin(t * 1.3 + i) * 14, 480 + t * 28);
    g.stroke();
  }
  g.fillStyle = '#F06BAE';
  g.beginPath(); g.ellipse(720, 410, 120, 110, 0, 0, Math.PI * 2); g.fill();
  for (const ex of [678, 762]) {
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(ex, 415, 25, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1B1030'; g.beginPath(); g.arc(ex + 5, 420, 12, 0, Math.PI * 2); g.fill();
  }
  // The words.
  g.fillStyle = '#FFFFFF'; g.font = '900 112px "Arial Black", Impact, Helvetica, sans-serif';
  g.fillText('3 HEARTS', 64, 170);
  g.fillStyle = '#FFD84A'; g.font = '900 70px "Arial Black", Impact, Helvetica, sans-serif';
  g.fillText('BLUE BLOOD', 68, 270);
  g.fillStyle = '#FFFFFF'; g.font = '700 44px Helvetica, Arial, sans-serif';
  g.fillText('in 60 seconds', 70, 345);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86));
  if (!blob) throw new Error('no canvas');
  return store.addPhoto(blob);
}

// The script draft as a PDF (made with the same writer as the list export), kept like any file.
async function scriptPDF(store, makePreview) {
  const say = text => ({ t: 'p', text });
  const blob = listPDF({
    title: 'Script draft: Octopuses in 60 seconds', sub: 'Version 1 · about 55 seconds',
    groups: [
      { name: 'Hook (0–10 s)', items: [{ kind: 'note', title: 'One animal has three hearts, blue blood, and arms that can taste.', lines: [say('Close-up of an octopus arm. Text on screen: 3 HEARTS?')] }] },
      { name: 'Three facts (10–45 s)', items: [
        { kind: 'note', title: 'Three hearts', lines: [say('Two pump blood through the gills, one pumps it round the body.')] },
        { kind: 'note', title: 'Blue blood', lines: [say('Their blood uses copper, not iron, to carry oxygen, which turns it blue.')] },
        { kind: 'note', title: 'Arms that taste', lines: [say('The suckers can taste what they touch, so an arm can explore on its own.')] },
      ] },
      { name: 'Ending (45–55 s)', items: [{ kind: 'note', title: 'Ask which fact surprised them most, then point to the next video.', lines: [] }] },
    ],
  });
  const file = new File([blob], 'Script draft.pdf', { type: 'application/pdf' });
  return withPicture(file, store, makePreview);
}

// A file kept, with its picture for the board (0.7.9) if the app gave a way to make one.
async function withPicture(file, store, makePreview) {
  const d = await store.addDoc(file);
  const p = makePreview && await Promise.race([makePreview(file, d), new Promise(r => setTimeout(() => r(null), 10000))]);
  return p ? { ...d, ...p } : d;
}

// (0.7.9) A short text file, so the script to-do has a second file pinned up small beside the PDF.
function hooksFile(store, makePreview) {
  const text = 'Hook lines to try\n\n1. "This animal has three hearts. And blue blood."\n2. "What if your arm could taste?"\n3. "Octopuses: smarter than they look."\n\nRead them out loud. Keep the one that makes you want to watch.\n';
  return withPicture(new File([text], 'Hook lines.txt', { type: 'text/plain' }), store, makePreview);
}
