import { expect } from '@playwright/test'
import { Then, test } from '../fixtures'

Then('bad code: waits', async ({ page }) => {
  await page.waitForTimeout(3000) // ✗ no-restricted-syntax
})
Then('bad code: made up', async ({ page }) => {
  await page.route('**/health', (route) => route.fulfill({ json: {} })) // ✗ no-restricted-syntax
})
Then('bad code: looks once', async ({ page }) => {
  expect(await page.getByRole('main').isVisible()).toBe(true) // ✗ no-restricted-syntax
})
Then('bad code: hidden', async ({ page }) => {
  await expect(page.getByRole('main')).toBeVisible().catch(() => undefined) // ✗ no-restricted-syntax
})
Then('bad code: nothing', async () => {}) // ✗ no-restricted-syntax
Then('bad code: a constant', async () => {
  expect(true).toBe(true) // ✗ no-restricted-syntax
})
Then('bad code: only if', async ({ page }) => {
  if (page.url() !== '') await expect(page.getByRole('main')).toBeVisible() // ✗ no-restricted-syntax
})
Then('bad code: skipped', async () => {
  test.skip() // ✗ no-restricted-syntax
})
