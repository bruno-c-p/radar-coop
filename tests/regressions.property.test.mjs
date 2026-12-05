// One property per bug fixed in this repo's history. Each test names the commit that fixed the bug;
// replaying the suite against the parent commit's index.html makes that test fail (see tests/replay-fixes.sh).
import { test } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import { loadPage, settle, PAGE } from "./harness.mjs";
import { games, isMedia } from "./arbitraries.mjs";

const RUNS = Number(process.env.FC_RUNS || 60);

// Always checked first, before the random cases: two games on the same day, both with a trailer and a cover.
// Every bug below shows up on this list, so each test fails on its pre-fix code every time, not only when
// the random runs happen to generate such a list (tests/replay-fixes.sh depends on that).
const SAME_DAY = [
  { t: "A", d: "2026-12-01T12:00:00Z", cap: "media/a.jpg", clip: "media/a.mp4" },
  { t: "B", d: "2026-12-01T13:00:00Z", cap: "media/b.jpg", clip: "media/b.mp4" },
];
const opts = (numRuns, example = [SAME_DAY]) => ({ numRuns, examples: [example] });

// Same order the page uses, so the n-th card can be matched to its game.
const visible = list => list.filter(g => g.t && g.d && !isNaN(new Date(g.d)))
  .sort((a, b) => new Date(b.d) - new Date(a.d)).slice(0, PAGE);

async function withPage(list, fn, opts) {
  const page = await loadPage(list, opts);
  try { await fn(page); } finally { page.close(); }
}

// 69cd92c "Todos os jogos no mesmo formato de cartão com trailer":
// before it, each day showed one big card and every other game as a small card with no trailer.
test("69cd92c: every visible game gets a full card, with its trailer when it has one", async () => {
  await fc.assert(fc.asyncProperty(games, async list => {
    await withPage(list, ({ document }) => {
      const want = visible(list);
      const leads = [...document.querySelectorAll("#feed a.lead")];
      assert.equal(leads.length, want.length, "one .lead per visible game");
      assert.equal(document.querySelectorAll("#feed a.card").length, 0, "no small trailer-less cards");
      leads.forEach((card, i) => {
        const video = card.querySelector("video");
        assert.equal(Boolean(video), isMedia(want[i].clip), `card ${i} has a trailer iff the game has a valid clip`);
      });
    });
  }), opts(RUNS));
});

// 69cd92c + 4927150: the first version autoplayed every trailer at load ("dezenas de vídeos de uma vez").
// 69cd92c limited it to on-screen videos; 4927150 made trailers load only on hover/focus.
// Property: loading the page never downloads or plays a trailer, whatever the list holds.
test("4927150: page load downloads and plays no trailer", async () => {
  await fc.assert(fc.asyncProperty(games, async list => {
    await withPage(list, ({ document, plays }) => {
      for (const v of document.querySelectorAll("video")) {
        assert.ok(!v.hasAttribute("autoplay"), "no autoplay attribute");
        assert.ok(!v.getAttribute("src"), "no src before interaction");
        assert.equal(v.querySelectorAll("source").length, 0, "no <source> children");
        assert.equal(v.getAttribute("preload"), "none");
      }
      assert.equal(plays.length, 0, "play() never called during load");
    });
  }), opts(RUNS));
});

// 4927150 "Capa parada; trailer toca ao passar o mouse":
// for any sequence of pointer/keyboard enter and leave events, only the card currently hovered or focused plays,
// and only cards that were interacted with ever fetch their trailer.
test("4927150: only the hovered or focused card plays its trailer", async () => {
  const events = fc.array(fc.record({ card: fc.nat(), type: fc.constantFrom("mouseenter", "mouseleave", "focus", "blur") }), { maxLength: 25 });
  await fc.assert(fc.asyncProperty(games, events, async (list, evs) => {
    await withPage(list, async ({ window, document }) => {
      const cards = [...document.querySelectorAll("#feed a.lead")];
      if (!cards.length) return;
      const active = new Set(), touched = new Set();
      for (const { card: n, type } of evs) {
        const i = n % cards.length;
        cards[i].dispatchEvent(new window.Event(type));
        await settle(window);
        if (type === "mouseenter" || type === "focus") { active.add(i); touched.add(i); } else active.delete(i);
      }
      cards.forEach((card, i) => {
        const v = card.querySelector("video");
        if (!v) return;
        if (!touched.has(i)) assert.ok(!v.getAttribute("src"), `untouched card ${i} never loads its trailer`);
        if (!active.has(i)) {
          assert.ok(v.paused, `card ${i} is not hovered, so its trailer is paused`);
          assert.ok(!card.classList.contains("playing"), `card ${i} shows its cover`);
        } else {
          assert.ok(!v.paused && card.classList.contains("playing"), `hovered card ${i} plays`);
        }
      });
    });
  }), opts(RUNS, [SAME_DAY, []]));
});

// 4927150: the cover is a still image (the capsule when there is one), not a video poster frame.
test("4927150: each card shows a still cover, preferring the capsule", async () => {
  await fc.assert(fc.asyncProperty(games, async list => {
    await withPage(list, ({ document }) => {
      const want = visible(list);
      [...document.querySelectorAll("#feed a.lead")].forEach((card, i) => {
        const g = want[i], cover = isMedia(g.cap) ? g.cap : "";
        const img = card.querySelector(".media > img");
        if (cover) assert.equal(img?.getAttribute("src"), cover, `card ${i} cover`);
        else assert.ok(card.querySelector(".media > .ph"), `card ${i} falls back to initials`);
        const v = card.querySelector("video");
        if (v) assert.ok(!v.hasAttribute("poster"), "the cover is an <img>, not a poster frame");
      });
    });
  }), opts(RUNS));
});

// 69cd92c stopped autoplaying trailers for people who ask for reduced motion (the first version always autoplayed).
test("69cd92c: reduced motion never plays a trailer, even on hover", async () => {
  await fc.assert(fc.asyncProperty(games, async list => {
    await withPage(list, async ({ window, document, plays }) => {
      for (const card of document.querySelectorAll("#feed a.lead")) {
        card.dispatchEvent(new window.Event("mouseenter"));
        card.dispatchEvent(new window.Event("focus"));
      }
      await settle(window);
      assert.equal(plays.length, 0, "play() never called");
      for (const v of document.querySelectorAll("video")) assert.ok(!v.hasAttribute("autoplay"), "no autoplay attribute");
    }, { reduceMotion: true });
  }), opts(Math.ceil(RUNS / 3)));
});
