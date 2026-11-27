import { expect, mock, test } from 'claude-code/testing'

const PANE = {
  plugin: 'my-todos',
  component: 'Pane',
  requestId: 'my-todos',
  props: {
    title: 'My to-dos',
    isFocused: false,
    bodyColumns: 50,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

test('the pane groups open items by project and marks one done', async ($, on) => {
  mock.clock(on, { now: 1_000_000 })
  mock.store(on)
  on('tool.register', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'todos' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'mcp__my-todos__add_todo', text: 'Merge PR #594', project: 'Pistn' } as never)
  await $.tool.call({ tool: 'mcp__my-todos__add_todo', text: 'Renew the domain' } as never)

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /2 to do/ }))?.text).toContain('2 to do')
    expect(await ui.find({ type: 'Text', text: /PISTN/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /OTHER/ })).toBeDefined()
    await ui.unmount()
  }

  await $.tool.call({ tool: 'mcp__my-todos__complete_todo', match: 'merge' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /1 to do/ }))?.text).toContain('1 to do')
  expect(await ui.find({ type: 'Text', text: /Merge PR/ })).toBeDefined()
  await ui.unmount()
})
