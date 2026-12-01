# Timmy the Orange

A Claude Code mod: a **Progress** pane beside the chat, kept company by Timmy, a little PICO-8 style orange who works at his laptop while Claude works, cheers when it's done and naps while it waits.

The pane shows:

- **Overview**: project version (`package.json`), git branch, unpushed commits, changed files, the latest GitHub Actions run, recent commits, and a bar per milestone read from `CHECKLIST.md`
- **Report**: every checklist item, done (`- [x]`), partly done (`- [~]`) or missing (`- [ ]`)
- **To-do**: the `## To-do (owner)` section of `CHECKLIST.md`. Add, tick or remove tasks right in the pane
- **Usage limits**: 5-hour and weekly usage with time until reset

## Install

```
/plugin marketplace add iqfilament-hash/timmy
/plugin install progress@onion-mods
```

The pane opens by itself in any project that has a `CHECKLIST.md`; otherwise type `/progress`.

## CHECKLIST.md

```markdown
## Milestone 1 — design system
- [x] Tokens and fonts
- [~] Dark mode
- [ ] Icons

## To-do (owner)
- [ ] Send the product photos
```

Sections with `log` or `decisions` in their name are left out of the report.

## Files

- `progress/hooks/register.tsx`: the pane, checklist parsing, git/deploy reading, Timmy's clock
- `progress/hooks/sprite.ts`: Timmy, pixel by pixel (16×16, PICO-8 palette, drawn as half-block cells)
- `progress/tests/pane.test.tsx`: tests
