export type Todo = {
  id: string
  text: string
  project?: string
  addedAt: number
  isDone: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'my-todos': { todos: Todo[] }
  }
}
