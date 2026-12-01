import type { PlanRunState } from "./runner"

type Runs = Readonly<Record<string, PlanRunState>>
const NEWS: Partial<Record<PlanRunState["status"], string>> = {
  completed: "Plan finished",
  failed: "Plan failed",
  waiting: "Your pick is needed",
}

/** What to tell someone on another tab: a plan that was running and now isn't. Not one they stopped, or one just loaded from storage. */
export function planNews(before: Runs, after: Runs) {
  for (const run of Object.values(after)) {
    const title = NEWS[run.status]
    if (title && before[run.key]?.status === "running") return { title, detail: run.title }
  }
}
