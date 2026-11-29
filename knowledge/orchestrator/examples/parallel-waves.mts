// Worked example: turn a task list into parallel "waves". Every task in a wave has all its dependencies
// done, so the orchestrator sends the whole wave at once (several Agent calls in one message).
export type Task = { id: string; owner: string; dependsOn: string[] };

export function planWaves(tasks: Task[]): Task[][] {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  for (const t of tasks) for (const d of t.dependsOn) if (!byId.has(d)) throw new Error(`${t.id} depends on unknown task ${d}`);
  const done = new Set<string>();
  const waves: Task[][] = [];
  let remaining = [...tasks];
  while (remaining.length) {
    const ready = remaining.filter((t) => t.dependsOn.every((d) => done.has(d)));
    if (ready.length === 0) throw new Error(`Dependency cycle among: ${remaining.map((t) => t.id).join(", ")}`);
    waves.push(ready);
    for (const t of ready) done.add(t.id);
    remaining = remaining.filter((t) => !done.has(t.id));
  }
  return waves;
}

/** Example plan: "Build the Library screen" (from docs/expert-roster.md phases). */
export const libraryScreen: Task[] = [
  { id: "T1-flows", owner: "ux-designer-apple-hig", dependsOn: [] },
  { id: "T2-tokens", owner: "ui-designer-apple-liquid-glass", dependsOn: [] },
  { id: "T3-schema", owner: "content-strategist", dependsOn: [] },
  { id: "T4-threats", owner: "security-expert", dependsOn: [] },
  { id: "T5-build-page", owner: "frontend-engineer", dependsOn: ["T1-flows", "T2-tokens", "T3-schema"] },
  { id: "T6-offline", owner: "mobile-pwa-expert", dependsOn: ["T1-flows"] },
  { id: "T7-a11y-review", owner: "accessibility-specialist", dependsOn: ["T5-build-page"] },
  { id: "T8-tests", owner: "qa-engineer", dependsOn: ["T5-build-page", "T6-offline"] },
  { id: "T9-perf", owner: "performance-engineer", dependsOn: ["T5-build-page"] },
  { id: "T10-release", owner: "release-manager", dependsOn: ["T4-threats", "T7-a11y-review", "T8-tests", "T9-perf"] },
];
