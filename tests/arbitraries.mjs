import fc from "fast-check";

// Media paths: valid local files, hostile/invalid values, or missing — the page must cope with all of them.
const mediaPath = ext => fc.oneof(
  fc.stringMatching(/^[a-z0-9-]{1,12}$/).map(s => `media/${s}.${ext}`),
  fc.constantFrom("", "javascript:alert(1)", "https://evil.example/x." + ext, "media/../x." + ext, "media/a b." + ext),
  fc.constant(undefined),
);

const iso = fc.date({ min: new Date("2020-01-01T00:00:00Z"), max: new Date("2030-12-31T23:59:59Z"), noInvalidDate: true })
  .map(d => d.toISOString());

export const game = fc.record({
  t: fc.string({ minLength: 1, maxLength: 40 }),
  u: fc.oneof(fc.constant("https://online-fix.me/games/x/1-x.html"), fc.webUrl(), fc.string()),
  d: iso,
  coop: fc.boolean(),
  mp: fc.boolean(),
  cat: fc.option(fc.string({ maxLength: 20 }), { nil: undefined }),
  desc: fc.option(fc.string({ maxLength: 80 }), { nil: undefined }),
  upd: fc.option(fc.constant(true), { nil: undefined }),
  cap: mediaPath("jpg"),
  img: mediaPath("jpg"),
  clip: mediaPath("mp4"),
}, { requiredKeys: ["t", "d"] });

// Up to 45 games, so the 30-game page limit and the "show more" button are exercised too.
export const games = fc.array(game, { maxLength: 45 });

export const isMedia = u => /^media\/[\w.-]+$/.test(u || "");
