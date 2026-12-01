import { expect, it } from "vitest"
import { planNews } from "./news"
import type { PlanRunState } from "./runner"

const run = (status: PlanRunState["status"]) => ({ k: { key: "k", planId: "p", title: "Slip on Ava", status, steps: [], createdAssetIds: [], startedAt: 0 } })

it("reports a plan that finished, failed or paused", () => {
  expect(planNews(run("running"), run("completed"))).toEqual({ title: "Plan finished", detail: "Slip on Ava" })
  expect(planNews(run("running"), run("failed"))?.title).toBe("Plan failed")
  expect(planNews(run("running"), run("waiting"))?.title).toBe("Your pick is needed")
})
it("stays quiet for saved, unchanged, running and stopped plans", () => {
  expect(planNews({}, run("completed"))).toBeUndefined()
  expect(planNews(run("completed"), run("completed"))).toBeUndefined()
  expect(planNews(run("waiting"), run("running"))).toBeUndefined()
  expect(planNews(run("running"), run("stopped"))).toBeUndefined()
})
