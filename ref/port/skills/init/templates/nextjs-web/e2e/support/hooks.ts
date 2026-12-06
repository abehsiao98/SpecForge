import { BeforeAll, AfterAll, Before, After, setDefaultTimeout } from '@cucumber/cucumber'
import { chromium, type Browser } from 'playwright'
import { spawn, type ChildProcess } from 'node:child_process'
import type { CustomWorld } from './world.js'

setDefaultTimeout(60_000)

let browser: Browser
let devServer: ChildProcess | undefined

const BASE_URL = process.env['BASE_URL'] ?? 'http://localhost:3000'

const waitForServer = async (url: string, timeout = 30_000): Promise<void> => {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    try {
      const res = await fetch(url)
      if (res.ok || res.status === 307) return
    } catch {
      // Server not ready yet
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`Server at ${url} did not start within ${timeout}ms`)
}

BeforeAll(async () => {
  // Start Next.js dev server if not already running
  try {
    await fetch(BASE_URL)
  } catch {
    devServer = spawn('npx', ['next', 'dev', '--port', '3000'], {
      stdio: 'ignore',
      detached: true,
      shell: true,
    })
    await waitForServer(BASE_URL)
  }

  browser = await chromium.launch()
})

AfterAll(async () => {
  await browser.close()
  if (devServer?.pid) {
    process.kill(-devServer.pid)
  }
})

// Before/After use function() for Cucumber World `this` binding
Before(async function (this: CustomWorld) {
  this.browser = browser
  this.context = await browser.newContext()
  this.page = await this.context.newPage()
})

After(async function (this: CustomWorld) {
  await this.context.close()
})
