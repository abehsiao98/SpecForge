import { expect } from '@playwright/test'
import { Given, Then, When } from '../fixtures'

Given('the app is running', async () => {
  // No-op: playwright.config.ts webServer starts the Next.js dev server.
})

When('I navigate to {string}', async ({ page }, path: string) => {
  await page.goto(path)
})

Then('I should see a level 1 heading', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})
