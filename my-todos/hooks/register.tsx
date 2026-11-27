import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Todo } from '../types'

const PANE = 'my-todos'
const STORE_KEY = 'todos'
const ADD = 'mcp__my-todos__add_todo'
const DONE = 'mcp__my-todos__complete_todo'

const todos = atom({ plugin: 'my-todos', key: 'todos' } as const, [] as Todo[])

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const saved = ((await $.store.get(STORE_KEY)) as Todo[] | undefined) ?? []
    await update($, todos, () => saved)

    await $.tool.register({
      name: 'add_todo',
      description:
        'Add an item to the user\'s personal to-do pane. Call this EVERY time you ask the user to do something themselves ' +
        '(run a command on their machine, change a setting, sign in somewhere, buy/renew something, test on a device, ' +
        'reply to someone, decide something). One call per action. Keep text short and imperative, e.g. ' +
        '"Rotate the Cloudflare API token for pistn.com". Still mention the step in your reply as usual.',
      inputSchema: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'The action, short and imperative' },
          project: { type: 'string', description: 'Project it belongs to, if any (e.g. Pistn, MyDiaTrack)' },
        },
        required: ['text'],
      },
      isDeferred: false,
    })
    await $.tool.register({
      name: 'complete_todo',
      description:
        'Mark an item in the user\'s to-do pane done when the user says they finished it. Match by a few words of its text.',
      inputSchema: {
        type: 'object',
        properties: { match: { type: 'string', description: 'Words from the item text' } },
        required: ['match'],
      },
      isDeferred: false,
    })
    await $.command.register({ name: 'todos', description: 'Open the My to-dos pane' })
    void $.ui.open({ id: PANE, title: 'My to-dos' })

    return next(e)
  })

  on('command.run', { command: 'todos' }, async $ => {
    await $.ui.open({ id: PANE, title: 'My to-dos' })
    const open = (await read($, todos)).filter(t => !t.isDone).length

    return { text: `My to-dos pane opened (${open} open).` }
  })

  on('tool.call', { tool: ADD }, async ($, e) => {
    const args = e as unknown as { text?: string; project?: string }
    const text = (args.text ?? '').trim()
    if (!text) return { deny: 'text is required' }
    const item: Todo = {
      id: `${await $.clock.now()}-${Math.floor(Math.random() * 1e6)}`,
      text,
      project: args.project?.trim() || undefined,
      addedAt: await $.clock.now(),
      isDone: false,
    }
    let list: Todo[] = []
    await update($, todos, prev => (list = [...prev, item]))
    await $.store.set(STORE_KEY, list)
    void $.ui.open({ id: PANE, title: 'My to-dos' })
    $.ui.toast(`Added to your to-dos: ${text}`)

    return { result: `Added to the user's to-do pane: ${text}` }
  })

  on('tool.call', { tool: DONE }, async ($, e) => {
    const match = ((e as unknown as { match?: string }).match ?? '').toLowerCase().trim()
    let hit: Todo | undefined
    let list: Todo[] = []
    await update($, todos, prev => {
      hit = prev.find(t => !t.isDone && t.text.toLowerCase().includes(match))
      list = prev.map(t => (t === hit ? { ...t, isDone: true } : t))
      return list
    })
    if (!hit) return { result: `No open to-do matched "${match}".` }
    await $.store.set(STORE_KEY, list)

    return { result: `Marked done: ${hit.text}` }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = await read($, todos)
    const now = await $.clock.now()
    const open = list.filter(t => !t.isDone)
    const done = list.filter(t => t.isDone)

    const setList = async (fn: (l: Todo[]) => Todo[]) => {
      let next: Todo[] = []
      await update($, todos, prev => (next = fn(prev)))
      await $.store.set(STORE_KEY, next)
    }
    const markDone = (id: string) => setList(l => l.map(x => (x.id === id ? { ...x, isDone: true } : x)))

    // One heading per project, in the order each project first appeared;
    // items with no project go last under "Other".
    const groups: { name: string; items: Todo[] }[] = []
    for (const t of open) {
      const name = t.project ?? 'Other'
      const group = groups.find(g => g.name === name)
      if (group) group.items.push(t)
      else groups.push({ name, items: [t] })
    }
    groups.sort((a, b) => Number(a.name === 'Other') - Number(b.name === 'Other'))

    return (
      <Box flexDirection="column" paddingX={1}>
        <Box gap={1} marginBottom={1}>
          <Text bold color="claude">
            {open.length === 0 ? '✓ All clear' : `● ${open.length} to do`}
          </Text>
          {done.length > 0 && <Text dimColor>· {done.length} done</Text>}
        </Box>

        {open.length === 0 && <Text color="success">Nothing is waiting on you.</Text>}

        {groups.map(g => (
          <Box key={`g-${g.name}`} flexDirection="column" marginBottom={1}>
            <Text bold color="suggestion">
              {g.name.toUpperCase()} <Text dimColor>({g.items.length})</Text>
            </Text>
            {g.items.map(t => (
              <Box key={t.id} gap={1} hover={{ backgroundColor: 'subtle' }}>
                <Button key={`done-${t.id}`} label="○" plain onPress={() => markDone(t.id)} />
                <Box flexGrow={1}>
                  <Text>{t.text}</Text>
                </Box>
                <Text dimColor>{age(now - t.addedAt)}</Text>
              </Box>
            ))}
          </Box>
        ))}

        {done.length > 0 && (
          <Box flexDirection="column">
            <Text dimColor>── Done ──</Text>
            {done.slice(-5).map(t => (
              <Text key={`d-${t.id}`} dimColor strikethrough>
                ✓ {t.text}
              </Text>
            ))}
            <Box marginTop={1}>
              <Button key="clear-done" label="Clear done" dimColor plain onPress={() => setList(l => l.filter(x => !x.isDone))} />
            </Box>
          </Box>
        )}
      </Box>
    )
  })
}

// "now", "5m", "3h", "2d": how long an item has waited.
function age(ms: number): string {
  const minutes = Math.floor(ms / 60000)
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  return `${Math.floor(hours / 24)}d`
}
