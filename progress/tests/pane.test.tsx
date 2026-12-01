import { expect, test } from 'claude-code/testing'
import { addTodo, cycleItem, nextMood, newlyFinished, parseChecklist, removeTodo, resetsIn, STARTER, toggleTodo } from '../hooks/register'
import { cells, frame, svg } from '../hooks/sprite'

const PANE = {
  plugin: 'progress',
  component: 'Pane',
  requestId: 'progress',
  props: { title: 'Progress', isFocused: false, bodyColumns: 50, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

const SNAP = {
  project: 'iq-filament', version: '0.1.13', branch: 'main', ahead: 0, changed: 2,
  deploy: 'success · v0.1.13: Sales', checkedAt: 0,
  milestones: [
    { name: 'Milestone 1 — design system', done: 1, part: 0, todo: 0 },
    { name: 'Milestone 4 — cart + checkout', done: 0, part: 1, todo: 1 },
  ],
  items: [
    { section: 'Milestone 1 — design system', text: 'Nav and tokens', state: 'done' },
    { section: 'Milestone 4 — cart + checkout', text: 'Cart drawer', state: 'part' },
    { section: 'Milestone 4 — cart + checkout', text: 'OTPiQ phone check', state: 'todo' },
  ],
  todos: [{ section: 'To-do (owner)', text: 'Add contact number', state: 'todo' }],
  commits: [{ hash: 'a4bd135', when: '2 hours', subject: 'v0.1.13: Sales board' }],
}

function seed(on: any, extra: Record<string, unknown> = {}) {
  const values: Record<string, unknown> = {
    snapshot: { shape: 'snapshot-2', value: SNAP },
    view: { shape: 'view-1', value: 'overview' },
    ...extra,
  }
  on('state.get', (_: unknown, e: any) => (e.key in values ? { value: { value: values[e.key], version: 1 } } : { value: { version: 0 } }))
}

test('overview draws version, milestones and commits', async ($, on) => {
  seed(on)
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect(await ui.find({ type: 'Text', text: /v0\.1\.13/ })).toBeDefined()
    expect(await ui.find({ type: 'Button', text: /1\/1 .*M1 · design system/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Sales board/ })).toBeDefined()
    await ui.unmount()
  }
})

test('the terminal draws Timmy the Orange as a Raster', async ($, on) => {
  seed(on, { mascot: { shape: 'mascot-1', value: { mood: 'working', activity: 'editing a file', since: 0 } }, tick: { shape: 'tick-1', value: { n: 3, secs: 75 } } })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Raster' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /editing a file.*1m 15s/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Timmy is working/ })).toBeDefined()
  await ui.unmount()
})

test('report lists done and missing features', async ($, on) => {
  seed(on, { view: { shape: 'view-1', value: 'report' } })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /1 done/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /2 missing/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^ ✗$/ })).toBeDefined()
  await ui.unmount()
})

test('to-do tab shows tasks', async ($, on) => {
  seed(on, { view: { shape: 'view-1', value: 'todo' } })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', text: /Add contact number/ })).toBeDefined()
  await ui.unmount()
})

test('to-do edits keep the rest of the checklist', async () => {
  const base = '# C\n\n## Milestone 1\n- [x] a\n\n## Test log\n- [x] t\n'
  const one = addTodo(base, 'Call the supplier')
  expect(one).toContain('## To-do (owner)\n- [ ] Call the supplier')
  const two = addTodo(one, '  Photos   for PLA ')
  expect(parseChecklist(two).todos.map(t => t.text)).toEqual(['Call the supplier', 'Photos for PLA'])
  const ticked = toggleTodo(two, 1)
  expect(parseChecklist(ticked).todos[1]?.state).toBe('done')
  const gone = removeTodo(ticked, 0)
  expect(parseChecklist(gone).todos.map(t => t.text)).toEqual(['Photos for PLA'])
  expect(gone).toContain('## Milestone 1\n- [x] a')
  expect(parseChecklist(gone).items.map(i => i.text)).toEqual(['a'])
  // a to-do section in the middle: new tasks go under its last task
  const mid = '## To-do (owner)\n- [ ] x\n\n## Milestone 2\n- [ ] y\n'
  expect(addTodo(mid, 'z')).toBe('## To-do (owner)\n- [ ] x\n- [ ] z\n\n## Milestone 2\n- [ ] y\n')
})

test('usage limits draw a bar, percent and reset time', async ($, on) => {
  const NOW = Date.parse('2026-11-28T12:00:00Z')
  const soon = new Date(NOW + (2 * 60 + 10) * 60000 - 1000).toISOString()
  on('clock.now', () => ({ value: NOW }))
  seed(on, { limits: { shape: 'limits-1', value: [{ kind: 'five_hour', percentUsed: 34.5, resetsAt: soon }, { kind: 'seven_day', percentUsed: 92 }] } })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /Usage limits/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /35% 5-hour/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /resets in 2h 10m/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /92% Weekly/ })).toBeDefined()
  await ui.unmount()
})

test('no limits reading, no usage section', async ($, on) => {
  seed(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /Usage limits/ })).toBeUndefined()
  await ui.unmount()
})

test('report items step not yet → partly → done → not yet, skipping to-do and log sections', async () => {
  const base = '## To-do (owner)\n- [ ] call\n\n## Milestone 1\n- [x] a\n- [ ] b\n\n## Log\n- [ ] l\n\n## Milestone 2\n- [ ] c\n'
  const step1 = cycleItem(base, 1)
  expect(step1).toContain('- [~] b')
  expect(cycleItem(step1, 1)).toContain('- [x] b')
  expect(cycleItem(base, 0)).toContain('- [ ] a')
  // index 2 is Milestone 2's item, not the to-do or the log line
  const c = cycleItem(base, 2)
  expect(c).toContain('- [~] c')
  expect(c).toContain('- [ ] call')
  expect(c).toContain('- [ ] l')
  expect(cycleItem(base, 9)).toBe(base)
})

test('a milestone that fills up is noticed once', async () => {
  const before = [{ name: 'M1', done: 1, part: 1, todo: 0 }, { name: 'M2', done: 2, part: 0, todo: 0 }]
  const after = [{ name: 'M1', done: 2, part: 0, todo: 0 }, { name: 'M2', done: 2, part: 0, todo: 0 }, { name: 'M3', done: 1, part: 0, todo: 0 }]
  expect(newlyFinished(before, after).map(m => m.name)).toEqual(['M1'])
  expect(newlyFinished(after, after)).toEqual([])
})

test('Timmy cheers, then rests, then naps', async () => {
  expect(nextMood('cheer', 5_000)).toBe(null)
  expect(nextMood('cheer', 25_000)).toBe('done')
  expect(nextMood('done', 60_000)).toBe(null)
  expect(nextMood('done', 4 * 60_000)).toBe('idle')
  expect(nextMood('worried', 4 * 60_000)).toBe('idle')
  expect(nextMood('working', 60 * 60_000)).toBe(null)
  expect(nextMood('idle', 60 * 60_000)).toBe(null)
})

test('every pose draws a full 16×16 frame, terminal cells and SVG', async () => {
  for (const pose of ['working', 'done', 'idle', 'worried', 'cheer'] as const) {
    for (let n = 0; n < 8; n++) {
      const g = frame(pose, n)
      expect(g.length).toBe(16)
      expect(g.every(row => row.length === 16)).toBe(true)
      expect(g.flat().some(c => c >= 0)).toBe(true)
    }
    expect(cells(frame(pose, 0)).length).toBe(Math.ceil((16 * 8 * 12) / 3) * 4)
    expect(svg(frame(pose, 0))).toMatch(/^<svg[^>]*viewBox="0 0 16 16".*<rect .*<\/svg>$/)
  }
  // the cheering orange hops: two frames differ
  expect(JSON.stringify(frame('cheer', 0))).not.toBe(JSON.stringify(frame('cheer', 1)))
})

test('reset times', async () => {
  const NOW = Date.parse('2026-11-28T12:00:00Z')
  expect(resetsIn(undefined, NOW)).toBe('')
  expect(resetsIn('not a date', NOW)).toBe('')
  expect(resetsIn(new Date(NOW - 1000).toISOString(), NOW)).toBe('')
  expect(resetsIn(new Date(NOW + 45 * 60000).toISOString(), NOW)).toBe('45m')
  expect(resetsIn(new Date(NOW + (3 * 1440 + 4 * 60) * 60000).toISOString(), NOW)).toBe('3d 4h')
})

test('milestone filter keeps headed phases and drops empty other sections', async () => {
  const text = '## Milestone 1\n\n## Notes\n\n## Phase 2\n- [ ] x\n## Extras\n- [x] y\n## Decisions\n- [x] z\n'
  expect(parseChecklist(text).milestones.map(m => m.name)).toEqual(['Milestone 1', 'Phase 2', 'Extras'])
})

test('the starter checklist parses into two milestones and a to-do section', async () => {
  const p = parseChecklist(STARTER('shop'))
  expect(p.milestones.length).toBe(2)
  expect(p.items.length).toBe(4)
  expect(STARTER('shop')).toContain('## To-do (owner)')
})

test('worried and celebrating headlines, and helpers', async ($, on) => {
  seed(on, {
    mascot: { shape: 'mascot-1', value: { mood: 'worried', activity: 'hit a snag', since: 0 } },
    helpers: { shape: 'helpers-1', value: 2 },
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /Timmy is worried/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /hit a snag · 2 helpers/ })).toBeDefined()
  await ui.unmount()
})

test('the desktop draws Timmy as an SVG', async ($, on) => {
  seed(on, { mascot: { shape: 'mascot-1', value: { mood: 'cheer', activity: 'finished M1!', since: 0 } } })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Svg' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Timmy is celebrating!/ })).toBeDefined()
  await ui.unmount()
})

test('report items are buttons', async ($, on) => {
  seed(on, { view: { shape: 'view-1', value: 'report' } })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', text: /OTPiQ phone check/ })).toBeDefined()
  await ui.unmount()
})

/** Like seed, but only for the keys given: the rest (fold) live in the test's own store, so a press redraws. */
function store(on: any, tab = 'overview') {
  const values: Record<string, unknown> = {
    snapshot: { shape: 'snapshot-2', value: SNAP },
    view: { shape: 'view-1', value: tab },
  }
  on('state.get', (_: unknown, e: any, next: any) => (e.key in values ? { value: { value: values[e.key], version: 1 } } : next(e)))
}

test('milestones start closed and open to show their items', async ($, on) => {
  store(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', text: /▸ .*M4 · cart \+ checkout/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /OTPiQ phone check/ })).toBeUndefined()
  await ui.press({ key: 'fold-Milestone 4 — cart + checkout' })
  expect(await ui.find({ type: 'Button', text: /▾ .*M4 · cart \+ checkout/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /OTPiQ phone check/ })).toBeDefined()
  await ui.press({ key: 'fold-Milestone 4 — cart + checkout' })
  expect(await ui.find({ type: 'Button', text: /OTPiQ phone check/ })).toBeUndefined()
  await ui.unmount()
})

test('the checklist heading closes and opens the whole list', async ($, on) => {
  store(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', text: /M1 · design system/ })).toBeDefined()
  await ui.press({ key: 'fold-checklist' })
  expect(await ui.find({ type: 'Button', text: /▸ Checklist/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /M1 · design system/ })).toBeUndefined()
  await ui.press({ key: 'fold-checklist' })
  expect(await ui.find({ type: 'Button', text: /M1 · design system/ })).toBeDefined()
  await ui.unmount()
})

test('report sections close and open from their heading', async ($, on) => {
  store(on, 'report')
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', text: /▾ .*M4 · cart \+ checkout/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /OTPiQ phone check/ })).toBeDefined()
  await ui.press({ key: 'shut-Milestone 4 — cart + checkout' })
  expect(await ui.find({ type: 'Button', text: /▸ .*M4 · cart \+ checkout/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /OTPiQ phone check/ })).toBeUndefined()
  expect(await ui.find({ type: 'Button', text: /Nav and tokens/ })).toBeDefined()
  await ui.press({ key: 'shut-Milestone 4 — cart + checkout' })
  expect(await ui.find({ type: 'Button', text: /OTPiQ phone check/ })).toBeDefined()
  await ui.unmount()
})

test('report close all shuts every section, open all brings them back', async ($, on) => {
  store(on, 'report')
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'fold-report-all' })
  expect(await ui.find({ type: 'Button', text: /open all/ })).toBeDefined()
  expect(await ui.find({ type: 'Button', text: /Nav and tokens/ })).toBeUndefined()
  expect(await ui.find({ type: 'Button', text: /OTPiQ phone check/ })).toBeUndefined()
  await ui.press({ key: 'fold-report-all' })
  expect(await ui.find({ type: 'Button', text: /Nav and tokens/ })).toBeDefined()
  await ui.unmount()
})

test('to-do tasks have a red ✕ that deletes them', async ($, on) => {
  store(on, 'todo')
  let wrote = ''
  on('clock.now', () => ({ value: 0 }))
  on('fs.read', () => ({ value: '## To-do (owner)\n- [ ] Add contact number\n- [ ] b\n' }))
  on('fs.write', (_: unknown, e: any) => {
    wrote = e.text
    return { value: {} }
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Button', text: /✕/ })).toBeDefined()
  await ui.press({ key: 'del-0-Add contact number' }).catch(() => {})
  expect(wrote).toBe('## To-do (owner)\n- [ ] b\n')
  await ui.unmount()
})
