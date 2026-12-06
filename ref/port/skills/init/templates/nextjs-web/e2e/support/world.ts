import { World, setWorldConstructor } from '@cucumber/cucumber'
import type { Browser, BrowserContext, Page, Response } from 'playwright'

export class CustomWorld extends World {
  browser!: Browser
  context!: BrowserContext
  page!: Page
  lastResponse!: Response | null
}

setWorldConstructor(CustomWorld)
