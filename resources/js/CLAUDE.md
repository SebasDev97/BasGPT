## React: useEffect policy

`useEffect` is ONLY for synchronizing a component with a system outside React
(network connection, browser API, DOM measurement, third-party widget, timer,
subscription). If you cannot name that external system, do not write an effect.

### Before writing any useEffect, check in order:
1. Derivable from props/state? → compute during render (useMemo only if measurably expensive).
2. Caused by a user action? → put the logic in the event handler.
3. Resetting state when a prop changes? → use a `key` on the component.
4. Fetching data? → use the project's data layer (e.g. TanStack Query / framework loader), not a raw fetch in an effect.
5. Reading an external store? → useSyncExternalStore.
6. Only if none apply → useEffect.

### Every useEffect you write MUST:
- Have a comment directly above it: `// Syncs with: <external system>`
- Do exactly one job.
- Return a cleanup function if it subscribes, listens, connects, schedules, or fetches
  (fetches must ignore/abort stale responses).
- Be safe to run twice (StrictMode mounts → unmounts → remounts in dev).
- List all dependencies honestly.

### Forbidden
- `// eslint-disable` or `// eslint-disable-next-line` for react-hooks rules. If the
  linter demands a dependency, restructure (updater function, move value inside the
  effect, useEffectEvent) instead of suppressing.
- Setting state in an effect purely from other props/state.
- Chains of effects where one effect's setState triggers another.
- Empty dependency array `[]` used to mean "run once" when the effect reads props/state.

### Existing code
- Don't refactor existing effects outside the scope of the current task. If you
  notice one that violates this policy, mention it in your summary instead.
- If you modify an existing effect, bring it up to this policy.

### Verification
After changing any component with hooks, run the linter (`npm run lint` or the
project equivalent) and fix all react-hooks errors before reporting the task done.

