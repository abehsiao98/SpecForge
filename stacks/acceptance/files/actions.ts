import type { Page } from '@playwright/test'

// Ways to operate a page that the acceptance tests do not have, such as dragging a card. bindings.yaml
// names one with `use`, and gives it `with`. Write it for any feature, not for one sentence: an
// action does something and never checks it.
export type Action = (page: Page, given: Readonly<Record<string, string>>) => Promise<void>

export const actions: Readonly<Record<string, Action>> = {}
