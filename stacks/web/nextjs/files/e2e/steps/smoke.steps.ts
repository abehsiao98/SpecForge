import { expect } from '@playwright/test'
import { Given, Then, When } from '../fixtures'

Given('the app is running', async () => {
  // No-op: playwright.config.ts starts the core and the web before the tests.
})

When('I navigate to {string}', async ({ page }, path: string) => {
  await page.goto(path)
})

Then('I should see a level 1 heading', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

Then('the response of {string} has the security headers', async ({ request }, path: string) => {
  const headers = (await request.get(path)).headers()
  expect(headers['x-frame-options']).toBe('DENY')
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(headers).not.toHaveProperty('x-powered-by')
})

Then('I should see the backend status {string}', async ({ page }, status: string) => {
  await expect(page.getByRole('main').getByRole('status')).toHaveText(status)
})
