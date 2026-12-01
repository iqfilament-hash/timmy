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
/** Folding: the Overview's whole checklist closed, which Overview milestones are opened up to show their items, and which Report sections are shut. */
export type Fold = { closed: boolean; open: string[]; shut: string[] }
export type View = 'overview' | 'report' | 'todo'
export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

declare module 'claude-code' {
  interface PluginState {
    progress: {
      snapshot: Shaped<Snapshot | null>
      mascot: Shaped<Mascot>
      tick: Shaped<Tick>
      view: Shaped<View>
      note: Shaped<string>
      limits: Shaped<Limit[]>
      helpers: Shaped<number>
      fold: Shaped<Fold>
    }
  }
}
