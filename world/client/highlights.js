// Shared names for the owner form and the Worker. Sample counts are trial-only.
export const metrics = {
  runs: ['Automation runs', 23],
  jobs: ['Different automations run', 6],
  issues: ['GitHub · Issues opened', 7],
  closed: ['GitHub · Issues closed', 4],
  prs: ['GitHub · PRs opened', 5],
  merges: ['GitHub · PRs merged', 3],
  ocIssues: ['OpenClaw · Issues opened', 3],
  ocClosed: ['OpenClaw · Issues closed', 2],
  ocPrs: ['OpenClaw · PRs opened', 2],
  ocMerges: ['OpenClaw · PRs merged', 1],
  completed: ['Successful automation runs', 19],
}
export function sample(keys) {
  return Object.fromEntries(keys.filter(k => Object.hasOwn(metrics, k)).map(k => [k, metrics[k][1]]))
}

// All other keys are account-wide, including the OpenClaw organisation subset.
export const installationMetrics = ['runs','jobs','completed']
export const githubMetric = key => !installationMetrics.includes(key)
