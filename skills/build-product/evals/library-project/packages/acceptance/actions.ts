import type { Page } from '@playwright/test'

// What a browser can do beyond opening, filling, clicking and checking. Bindings use one by its name.
export const actions: Readonly<
  Record<string, (page: Page, values: Readonly<Record<string, string>>) => Promise<void>>
> = {}
