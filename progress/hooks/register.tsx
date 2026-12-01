import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Commit, Item, ItemState, Limit, Mascot, Milestone, Snapshot, Tick, View } from '../types'
import { cells, frame, type Pose } from './sprite'

const PANE = 'progress'
const CHECKLIST = 'CHECKLIST.md'
const TODO_HEAD = '## To-do (owner)'

const snapshot = atom({ plugin: 'progress', key: 'snapshot' } as const, null, { shape: 'snapshot-2' })
const mascot = atom(
  { plugin: 'progress', key: 'mascot' } as const,
  { mood: 'idle', activity: '', since: 0 } as Mascot,
  { shape: 'mascot-1' },
)
const tick = atom({ plugin: 'progress', key: 'tick' } as const, { n: 0, secs: 0 } as Tick, { shape: 'tick-1' })
const view = atom({ plugin: 'progress', key: 'view' } as const, 'overview' as View, { shape: 'view-1' })
const note = atom({ plugin: 'progress', key: 'note' } as const, '', { shape: 'note-1' })
const limits = atom({ plugin: 'progress', key: 'limits' } as const, [] as Limit[], { shape: 'limits-1' })

const CLAUDE = '#D97757'
const SPARK = ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢']

const VERB: Record<string, string> = {
  Bash: 'running a command',
  Edit: 'editing a file',
  Write: 'writing a file',
  Read: 'reading',
  Grep: 'searching',
  Glob: 'looking around',
  Agent: 'asking a helper',
  Skill: 'loading a skill',
  WebSearch: 'searching the web',
}

// ---------- Timmy's clock ----------
// One timer for the session: while Claude works it redraws the pane (timer, dots, sprite);
// otherwise it repaints only the sprite's cells, once every two seconds. Timmy moves about once a second.
let ticker: { cancel: () => void } | null = null
let n = 0
let pose: Pose = 'idle'
let since = 0

const poseOf = (m: Mascot): Pose => (m.mood === 'working' ? 'working' : m.mood === 'done' ? 'done' : 'idle')

function startTicker($: EngineInterface) {
  ticker?.cancel()
  ticker = $.clock.every(250, () => {
    n = (n + 1) % 960
    if (pose === 'working') {
      void $.clock.now().then(now =>
        update($, tick, () => ({ n, secs: Math.max(0, Math.floor((now - since) / 1000)) })),
      )
    } else if (n % 8 === 0) {
      void $.ui.blit({ requestId: PANE, key: 'timmy', cells: cells(frame(pose, n >> 3)) }).catch(() => undefined)
    }
  })
}

// ---------- CHECKLIST.md ----------
const BOX = /^(\s*[-*]\s+)\[([ xX~])\]\s*(.*)$/
const stateOf = (c: string): ItemState => (c === 'x' || c === 'X' ? 'done' : c === '~' ? 'part' : 'todo')
const isTodoHead = (name: string) => /^to-?do\b/i.test(name)
const isSkipped = (name: string) => /\b(log|decisions?)\b/i.test(name)

/** Sections with their boxes: "- [x]" done, "- [~]" partly, "- [ ]" not yet. */
export function parseChecklist(text: string): { milestones: Milestone[]; items: Item[]; todos: Item[] } {
  const milestones: Milestone[] = []
  const items: Item[] = []
  const todos: Item[] = []
  let cur: Milestone | null = null
  for (const line of text.split('\n')) {
    const head = /^##\s+(.+)$/.exec(line)
    if (head) {
      cur = { name: (head[1] ?? '').trim(), done: 0, part: 0, todo: 0 }
      milestones.push(cur)
      continue
    }
    const box = BOX.exec(line)
    if (!box || !cur) continue
    const state = stateOf(box[2] ?? ' ')
    const item = { section: cur.name, text: (box[3] ?? '').trim(), state }
    if (isTodoHead(cur.name)) todos.push(item)
    else if (!isSkipped(cur.name)) items.push(item)
    cur[state]++
  }
  return {
    milestones: milestones.filter(
      r => !isSkipped(r.name) && !isTodoHead(r.name) && (/^(phase|milestone)/i.test(r.name) || r.done + r.part + r.todo > 0),
    ),
    items,
    todos,
  }
}

/** Where the To-do section's box lines are: [heading index, end index, box line indexes]. */
function todoLines(lines: string[]): [number, number, number[]] {
  const head = lines.findIndex(l => /^##\s+/.test(l) && isTodoHead(l.replace(/^##\s+/, '')))
  if (head < 0) return [-1, -1, []]
  let end = lines.findIndex((l, i) => i > head && /^##\s+/.test(l))
  if (end < 0) end = lines.length
  const boxes: number[] = []
  for (let i = head + 1; i < end; i++) if (BOX.test(lines[i] ?? '')) boxes.push(i)
  return [head, end, boxes]
}

export function addTodo(text: string, task: string): string {
  const clean = task.replace(/\s+/g, ' ').trim().slice(0, 240)
  if (!clean) return text
  const lines = text.split('\n')
  const [head, end, boxes] = todoLines(lines)
  if (head < 0) {
    const body = text.replace(/\n*$/, '')
    return `${body}\n\n${TODO_HEAD}\n- [ ] ${clean}\n`
  }
  const at = boxes.length ? boxes[boxes.length - 1]! + 1 : head + 1
  lines.splice(Math.min(at, end), 0, `- [ ] ${clean}`)
  return lines.join('\n')
}

export function toggleTodo(text: string, index: number): string {
  const lines = text.split('\n')
  const i = todoLines(lines)[2][index]
  if (i === undefined) return text
  lines[i] = (lines[i] ?? '').replace(/\[([ xX~])\]/, (_, c: string) => (c === 'x' || c === 'X' ? '[ ]' : '[x]'))
  return lines.join('\n')
}

export function removeTodo(text: string, index: number): string {
  const lines = text.split('\n')
  const i = todoLines(lines)[2][index]
  if (i === undefined) return text
  lines.splice(i, 1)
  return lines.join('\n')
}

export function bar(m: Milestone, width: number): string {
  const total = m.done + m.part + m.todo
  if (total === 0) return '·'.repeat(width)
  const d = Math.round((m.done / total) * width)
  const p = Math.min(width - d, Math.round((m.part / total) * width))
  return '█'.repeat(d) + '▒'.repeat(p) + '░'.repeat(width - d - p)
}

// ---------- usage limits ----------
const LIMIT_NAME: Record<string, string> = { five_hour: '5-hour', seven_day: 'Weekly', spend_limit: 'Spend' }
export const limitName = (kind: string) =>
  LIMIT_NAME[kind] ?? kind.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase())

/** "2h 10m", "3d 4h", "45m" until the window resets; '' when unknown or past. */
export function resetsIn(resetsAt: string | undefined, now: number): string {
  const at = resetsAt ? Date.parse(resetsAt) : NaN
  if (!Number.isFinite(at) || at <= now) return ''
  const mins = Math.ceil((at - now) / 60000)
  const d = Math.floor(mins / 1440)
  const h = Math.floor((mins % 1440) / 60)
  const m = mins % 60
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`
}

export function levelBar(pct: number, width: number): string {
  const d = Math.max(0, Math.min(width, Math.round((pct / 100) * width)))
  return '█'.repeat(d) + '░'.repeat(width - d)
}

const sameLimits = (a: Limit[], b: Limit[]) =>
  a.length === b.length && a.every((l, i) => l.kind === b[i]?.kind && l.percentUsed === b[i]?.percentUsed && l.resetsAt === b[i]?.resetsAt)

async function saveLimits($: EngineInterface, list: readonly Limit[]) {
  const next = list.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt }))
  await update($, limits, cur => (sameLimits(cur, next) ? cur : next))
}

// ---------- reading the project ----------
let lastDeploy = ''
let lastDeployAt = 0

async function run($: EngineInterface, argv: string[], timeoutMs = 10000): Promise<string> {
  try {
    const r = await $.process.run(argv, { timeoutMs })
    return r.exitCode === 0 ? String(r.stdout).trim() : ''
  } catch {
    return ''
  }
}

async function refresh($: EngineInterface, withDeploy = false) {
  const [checklist, pkg, log, status, branch, ahead] = await Promise.all([
    $.fs.read(CHECKLIST).catch(() => ''),
    $.fs.read('package.json').catch(() => ''),
    run($, ['git', 'log', '-6', '--pretty=format:%h\t%cr\t%s']),
    run($, ['git', 'status', '--porcelain']),
    run($, ['git', 'branch', '--show-current']),
    run($, ['git', 'rev-list', '--count', '@{u}..HEAD']),
  ])
  let version = ''
  let project = ''
  try {
    const p = JSON.parse(pkg)
    version = p.version ?? ''
    project = p.name ?? ''
  } catch {}
  const commits: Commit[] = log
    .split('\n')
    .filter(Boolean)
    .map(l => {
      const [hash = '', when = '', ...rest] = l.split('\t')
      return { hash, when: when.replace(/ ago$/, ''), subject: rest.join('\t') }
    })

  const now = await $.clock.now()
  if (withDeploy || now - lastDeployAt > 120000) {
    lastDeployAt = now
    const out = await run($, ['gh', 'run', 'list', '--limit', '1', '--json', 'status,conclusion,displayTitle'], 15000)
    try {
      const [r] = JSON.parse(out)
      if (r) lastDeploy = `${r.status === 'completed' ? r.conclusion : r.status} · ${r.displayTitle}`
    } catch {}
  }

  const parsed = parseChecklist(checklist)
  const snap: Snapshot = {
    project,
    version,
    ...parsed,
    commits,
    changed: status ? status.split('\n').length : 0,
    branch,
    ahead: Number(ahead) || 0,
    deploy: lastDeploy,
    checkedAt: now,
  }
  await update($, snapshot, () => snap)
}

async function editChecklist($: EngineInterface, change: (text: string) => string, done: string) {
  try {
    const text = await $.fs.read(CHECKLIST).catch(() => '# Checklist\n')
    const next = change(text)
    if (next !== text) await $.fs.write(CHECKLIST, next)
    await update($, note, () => done)
  } catch (err) {
    await update($, note, () => `Could not save: ${String((err as Error)?.message ?? err).slice(0, 80)}`)
  }
  await refresh($)
}

const short = (s: string, w: number) => (s.length > w ? s.slice(0, Math.max(1, w - 1)) + '…' : s)
const plain = (s: string) => s.replace(/\*\*|`/g, '').replace(/^\d{4}-\d{2}-\d{2}:\s*/, '')
const sectionName = (s: string) => s.replace(/^Milestone\s+/i, 'M').replace(/\s+—\s+/, ' · ')

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({
      name: 'progress',
      description: 'Show project progress, the feature report and the to-do list in a pane',
    })
    const hasChecklist = await $.fs.stat(CHECKLIST).then(
      () => true,
      () => false,
    )
    if (hasChecklist) {
      void refresh($, true)
      void $.ui.open({ id: PANE, title: 'Progress' })
    }
    $.clock.every(60000, () => void refresh($))
    void $.session.usage().then(u => saveLimits($, u.rateLimits), () => undefined)
    const m = await read($, mascot)
    pose = poseOf(m)
    since = m.since
    startTicker($)
    return started
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    since = await $.clock.now()
    pose = 'working'
    await update($, mascot, () => ({ mood: 'working', activity: 'thinking', since }))
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    const answered = e.reason === 'answer'
    pose = answered ? 'done' : 'idle'
    await update($, mascot, (m): Mascot => ({
      ...m,
      mood: answered ? 'done' : 'idle',
      activity: answered ? 'done' : e.reason === 'aborted' ? 'stopped' : 'hit a snag',
    }))
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await saveLimits($, e.rateLimits)
    return next(e)
  })

  on('command.run', { command: 'progress' }, async $ => {
    await refresh($, true)
    await $.ui.open({ id: PANE, title: 'Progress' })
    return { text: 'Progress pane opened.' }
  })

  // Refresh when Claude changes files or runs git/npm.
  on('tool.call', async ($, e, next) => {
    const verb = VERB[e.tool] ?? (e.tool.startsWith('mcp__') ? 'using a connector' : `using ${e.tool}`)
    await update($, mascot, m => (m.mood === 'working' ? { ...m, activity: verb } : m))
    const ran = await next(e)
    await update($, mascot, m => (m.mood === 'working' ? { ...m, activity: 'thinking' } : m))
    if (e.tool === 'Edit' || e.tool === 'Write') void refresh($)
    else if (e.tool === 'Bash') {
      const cmd = String((e as { command?: unknown }).command ?? '')
      if (/\b(git|npm)\b/.test(cmd)) void refresh($, /git push|npm run ship/.test(cmd))
    }
    return ran
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Input } = $.ui.resolve(e)
    const s = await read($, snapshot)
    const m = await read($, mascot)
    const tab = await read($, view)
    const msg = await read($, note)
    const working = m.mood === 'working'
    const t = working ? await read($, tick) : { n, secs: 0 }
    const p = poseOf(m)
    const fn = working ? t.n >> 2 : n >> 3
    const cols = Math.max(24, e.props.bodyColumns ?? 40)
    const lims = await read($, limits)
    const now = lims.length ? await $.clock.now() : 0

    // ----- Timmy the Orange -----
    const dots = working ? '.'.repeat(fn % 4).padEnd(3) : ''
    const clock = t.secs >= 60 ? `${Math.floor(t.secs / 60)}m ${t.secs % 60}s` : `${t.secs}s`
    const sprite =
      e.surface === 'terminal' ? (
        (() => {
          const { Raster } = $.ui.resolve(e)
          return <Raster key="timmy" columns={16} rows={8} cells={cells(frame(p, fn))} />
        })()
      ) : (
        <Text color={CLAUDE} weight="bold">
          {working ? SPARK[fn % SPARK.length] : p === 'done' ? '✻' : 'z'} {p === 'done' ? '(^ᴗ^)' : working ? '(•ᴗ•)' : '(-ᴗ-)'}
        </Text>
      )
    const buddy = (
      <Box flexDirection="row" gap={2}>
        {sprite}
        <Box flexDirection="column" justifyContent="center">
          <Text weight="bold" color={working ? CLAUDE : undefined}>
            {working ? 'Timmy is working' : p === 'done' ? 'Timmy is done!' : 'Timmy is napping'}
          </Text>
          <Text dimColor>
            {working ? `${m.activity}${dots} ${clock}` : p === 'done' ? 'your turn' : m.activity || 'waiting for you'}
          </Text>
          {s && (
            <Text dimColor>
              {s.project || 'project'} v{s.version || '?'}
            </Text>
          )}
        </Box>
      </Box>
    )
    // ----- usage limits -----
    const limW = Math.max(6, Math.min(16, cols - 30))
    const usage = lims.length > 0 && (
      <Box flexDirection="column">
        <Text weight="bold">Usage limits</Text>
        {lims.map(l => {
          const pct = Math.round(l.percentUsed)
          const color = pct >= 90 ? 'error' : pct >= 70 ? 'warning' : 'success'
          const left = resetsIn(l.resetsAt, now)
          return (
            <Text key={`lim-${l.kind}`} wrap="truncate-end">
              <Text color={color}>{levelBar(pct, limW)}</Text> {`${pct}%`.padStart(4)} {limitName(l.kind)}
              {left !== '' && <Text dimColor> · resets in {left}</Text>}
            </Text>
          )
        })}
      </Box>
    )

    if (!s)
      return usage ? (
        <Box flexDirection="column" gap={1}>
          {buddy}
          {usage}
        </Box>
      ) : (
        buddy
      )

    // ----- tabs -----
    const missing = s.items.filter(i => i.state !== 'done')
    const openTodos = s.todos.filter(i => i.state !== 'done').length
    const tabs = (
      <Box flexDirection="row" gap={1}>
        {(
          [
            ['overview', 'Overview'],
            ['report', `Report ${missing.length}✗`],
            ['todo', `To-do ${openTodos}`],
          ] as [View, string][]
        ).map(([id, label]) => (
          <Button
            key={`tab-${id}`}
            label={label}
            variant={tab === id ? 'primary' : 'secondary'}
            onPress={() => update($, view, () => id)}
          />
        ))}
      </Box>
    )

    let body
    if (tab === 'report') {
      const sections = [...new Set(s.items.map(i => i.section))]
      const done = s.items.length - missing.length
      body = (
        <Box flexDirection="column" gap={1}>
          <Text>
            <Text color="success" weight="bold">
              {done} done
            </Text>
            <Text dimColor> · </Text>
            <Text color="warning" weight="bold">
              {missing.length} missing
            </Text>
            <Text dimColor> (from {CHECKLIST})</Text>
          </Text>
          {sections.map(sec => {
            const list = s.items.filter(i => i.section === sec)
            const open = list.filter(i => i.state !== 'done').length
            return (
              <Box flexDirection="column">
                <Text weight="bold" wrap="truncate-end">
                  {sectionName(sec)}{' '}
                  <Text dimColor>
                    {list.length - open}/{list.length}
                  </Text>
                </Text>
                {list.map(i => (
                  <Text wrap="truncate-end" dimColor={i.state === 'done'}>
                    <Text color={i.state === 'done' ? 'success' : i.state === 'part' ? 'warning' : 'error'}>
                      {i.state === 'done' ? ' ✓' : i.state === 'part' ? ' ◐' : ' ✗'}
                    </Text>{' '}
                    {short(plain(i.text), cols - 4)}
                  </Text>
                ))}
              </Box>
            )
          })}
          {s.milestones
            .filter(ms => ms.done + ms.part + ms.todo === 0)
            .map(ms => (
              <Text dimColor wrap="truncate-end">
                {sectionName(ms.name)} · nothing listed yet
              </Text>
            ))}
        </Box>
      )
    } else if (tab === 'todo') {
      body = (
        <Box flexDirection="column" gap={1}>
          <Input
            key="todo-new"
            label="+ "
            placeholder="Add a task, press Enter"
            submitLabel="add"
            onSubmit={value => {
              if (value.trim()) void editChecklist($, text => addTodo(text, value), `Added: ${short(value.trim(), 40)}`)
            }}
          />
          {s.todos.length === 0 ? (
            <Text dimColor>Nothing yet. Tasks you add land in {CHECKLIST} under “To-do (owner)”.</Text>
          ) : (
            <Box flexDirection="column">
              {s.todos.map((item, i) => (
                <Box flexDirection="row" gap={1}>
                  <Button
                    key={`todo-${i}-${item.text.slice(0, 24)}`}
                    label={`${item.state === 'done' ? '☑' : '☐'} ${short(plain(item.text), cols - 8)}`}
                    plain
                    dimColor={item.state === 'done'}
                    onPress={() => editChecklist($, text => toggleTodo(text, i), item.state === 'done' ? 'Reopened' : 'Done ✓')}
                  />
                  <Button
                    key={`del-${i}-${item.text.slice(0, 24)}`}
                    label="✕"
                    plain
                    dimColor
                    onPress={() => editChecklist($, text => removeTodo(text, i), 'Removed')}
                  />
                </Box>
              ))}
            </Box>
          )}
          {msg !== '' && <Text dimColor>{msg}</Text>}
        </Box>
      )
    } else {
      const barW = Math.max(6, Math.min(16, cols - 26))
      const nameW = Math.max(8, cols - barW - 8)
      const all = s.milestones.reduce(
        (a, ms) => ({ d: a.d + ms.done + ms.part / 2, t: a.t + ms.done + ms.part + ms.todo }),
        { d: 0, t: 0 },
      )
      const pct = all.t ? Math.round((all.d / all.t) * 100) : 0
      const deployColor = /success/.test(s.deploy) ? 'success' : /failure|cancel/.test(s.deploy) ? 'error' : 'warning'
      body = (
        <Box flexDirection="column" gap={1}>
          <Box flexDirection="column">
            <Text dimColor>
              {s.branch}
              {s.ahead ? ` · ${s.ahead} to push` : ' · pushed'}
              {s.changed ? ` · ${s.changed} changed` : ' · clean'}
            </Text>
            {s.deploy !== '' && (
              <Text wrap="truncate-end">
                <Text color={deployColor}>●</Text> deploy {s.deploy}
              </Text>
            )}
          </Box>
          {s.milestones.length > 0 && (
            <Box flexDirection="column">
              <Text weight="bold">
                Checklist <Text dimColor>{pct}% done</Text>
              </Text>
              {s.milestones.map(ms => {
                const total = ms.done + ms.part + ms.todo
                const finished = total > 0 && ms.done === total
                return (
                  <Text wrap="truncate-end" dimColor={total === 0}>
                    <Text color={finished ? 'success' : ms.done + ms.part ? 'warning' : undefined}>{bar(ms, barW)}</Text>{' '}
                    {total ? `${ms.done}/${total}`.padEnd(5) : '  —  '} {short(sectionName(ms.name), nameW)}
                  </Text>
                )
              })}
            </Box>
          )}
          {s.commits.length > 0 && (
            <Box flexDirection="column">
              <Text weight="bold">Recent</Text>
              {s.commits.map(c => (
                <Text wrap="truncate-end">
                  <Text dimColor>{c.when.padEnd(7).slice(0, 7)}</Text> {c.subject}
                </Text>
              ))}
            </Box>
          )}
        </Box>
      )
    }

    return (
      <Box flexDirection="column" gap={1}>
        {buddy}
        {usage}
        {tabs}
        {body}
      </Box>
    )
  })
}
