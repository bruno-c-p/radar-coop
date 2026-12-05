# Agent skills

Claude Code loads the skills in this folder automatically when it works in this repository.

| Skill | Source | Licence |
| --- | --- | --- |
| `anatomy` | [wheresryan22/anatomy](https://github.com/wheresryan22/anatomy) at `1482e84` | MIT, © 2026 Ryan (`anatomy/LICENSE`) |
| `awwwards` | [juliobsz/skills](https://github.com/juliobsz/skills) at `65131d3` | MIT, © 2026 Julio (juliobsz) (`awwwards/LICENSE`) |
| `jury` | [juliobsz/skills](https://github.com/juliobsz/skills) at `65131d3` | MIT, © 2026 Julio (juliobsz) (`jury/LICENSE`) |

All files are copied from upstream unchanged. Left out of `anatomy`: the prebuilt example pages and PDFs
(about 25 MB, which `node examples/<name>/build.mjs` regenerates), the repository's own tests, and its
`.github`, `agents` and `evals` folders. Left out of juliobsz/skills: its `tests/` sample projects.

To update a skill, copy the same folders from a newer upstream commit over these ones and change the
commit hash above.
