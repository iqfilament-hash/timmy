# Timmy the Orange

A Claude Code mod: a **Progress** pane beside the chat, kept company by Timmy, a little PICO-8 style orange who works at his laptop while Claude works, cheers when it's done, frets when something breaks, jumps for joy when a milestone is finished and naps while it waits.

![Timmy's moods: working, done, celebrating, worried, napping](screenshots/poses.png)

*Working · Done · Celebrating · Worried · Napping*

The pane shows:

- **Overview**: project version (`package.json`), git branch, unpushed commits, changed files, the latest GitHub Actions run, recent commits, and a bar per milestone read from `CHECKLIST.md`. Press a milestone to open it and see its items, or press **Checklist** to fold the whole list away
- **Report**: every checklist item, done (`- [x]`), partly done (`- [~]`) or missing (`- [ ]`). Press an item to step it ✗ → ◐ → ✓, or a milestone heading (or **close all**) to fold it away
- **To-do**: the `## To-do (owner)` section of `CHECKLIST.md`. Add, tick or delete (red ✕) tasks right in the pane
- **Usage limits**: 5-hour and weekly usage with time until reset

Timmy's moods:

- **Working** at his laptop while Claude works, with what it's doing, a timer and how many helper agents are running
- **Done** when Claude answers; after 3 minutes with no reply he dozes off
- **Worried** when a turn errors out or the latest deploy fails
- **Celebrating** for 20 seconds when a milestone's last box gets ticked
- Turns longer than 2 minutes end with a desktop notification, so you can step away

## Install

```
/plugin marketplace add iqfilament-hash/timmy
/plugin install progress@onion-mods
```

The pane opens by itself in any project that has a `CHECKLIST.md`; otherwise type `/progress`, or `/progress init` to start one.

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
