import { isSkip, type Scenario, type Step } from './plan.ts'

// Which checks an example owes, read off the Gherkin and its bindings alone. run.ts, which does the
// checks, shares no judgement with it: a check the run forgets is one this list still has.

export type End = 'core' | 'web'

const NOT_CHECKS = new Set(['call', 'path', 'query', 'noDetail', 'do', 'within'])

export const checksOf = (step: Step, end: End): readonly string[] => {
  if (step.kind === 'Given') return []
  if (step.kind === 'When') return ['outcome', 'changes']
  const part = step[end]
  const named = isSkip(part) ? [] : Object.keys(part).filter((name) => !NOT_CHECKS.has(name))
  return [...named, ...(step.data === undefined ? [] : ['data'])]
}

export const expectedChecks = (scenario: Scenario, end: End): readonly string[] =>
  scenario.steps.flatMap((step, i) => checksOf(step, end).map((name) => `${i}:${name}`))
