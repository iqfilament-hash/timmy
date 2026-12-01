export type Milestone = { name: string; done: number; part: number; todo: number }
export type ItemState = 'done' | 'part' | 'todo'
export type Item = { section: string; text: string; state: ItemState }
export type Commit = { hash: string; subject: string; when: string }
export type Snapshot = {
  project: string
  version: string
  milestones: Milestone[]
  items: Item[]
  todos: Item[]
  commits: Commit[]
  changed: number
  branch: string
  ahead: number
  deploy: string
  checkedAt: number
}
export type Mood = 'idle' | 'working' | 'done' | 'worried' | 'cheer'
export type Mascot = { mood: Mood; activity: string; since: number }
export type Tick = { n: number; secs: number }
export type View = 'overview' | 'report' | 'todo'
export type Limit = { kind: string; percentUsed: number; resetsAt?: string }
export type Context = { percent?: number; tokens?: number; window: number }

declare module 'claude-code' {
  interface PluginState {
    progress: {
      snapshot: Shaped<Snapshot | null>
      mascot: Shaped<Mascot>
      tick: Shaped<Tick>
      view: Shaped<View>
      note: Shaped<string>
      limits: Shaped<Limit[]>
      context: Shaped<Context | null>
      helpers: Shaped<number>
    }
  }
}
