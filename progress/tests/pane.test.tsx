import { expect, test } from 'claude-code/testing'
import { addTodo, parseChecklist, removeTodo, toggleTodo } from '../hooks/register'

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
    expect(await ui.find({ type: 'Text', text: /1\/1/ })).toBeDefined()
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
  expect(await ui.find({ type: 'Text', text: /✗ OTPiQ phone check/ })).toBeDefined()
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
