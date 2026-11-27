# claude-mods

Small mods for [Claude Code](https://claude.com/claude-code).

## Install

Run these once. The mods then work in every project.

```
claude plugin marketplace add brobertsaz/claude-mods
claude plugin install my-todos@bob-mods --scope user
```

Then start a new Claude Code session.

To get updates later:

```
claude plugin marketplace update bob-mods
```

## Mods

### my-todos

A pane that collects the things Claude asks you to do yourself. They stop getting lost in the scrollback.

- When Claude asks you to do something, like run a command, change a setting or reply to someone, it adds that step to the pane.
- Steps are grouped by project.
- Each step shows how long it has waited.
- Click `○` to mark a step done. You can also tell Claude you did it.
- **Clear done** removes the finished steps.
- Type `/todos` to open the pane.

Your list stays between sessions. It is saved on your own machine only.
