// What only the web as it is deployed shows: the build that `just check` made, asked as a browser or a
// search engine asks first, before any script runs.

import { type ChildProcess, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { runFormProbe } from './form.ts'
import type { Database } from './probe.ts'

const PORT = 3100
const WEB = `http://localhost:${PORT}`
const START_SECONDS = 30
// Above what the web waits for the core.
const PATIENCE = 15_000

type Page = { readonly status: number; readonly text: string }

const open = async (path: string): Promise<Page> => {
  const response = await fetch(`${WEB}${path}`, { signal: AbortSignal.timeout(PATIENCE) })
  return { status: response.status, text: await response.text() }
}

const isUp = async (): Promise<boolean> => {
  try {
    return (await open('/')).status === 200
  } catch {
    return false
  }
}

const start = async (dir: string, log: (text: string) => void): Promise<ChildProcess | undefined> => {
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--port', String(PORT)], {
    cwd: join(dir, 'apps/web'),
    env: { ...process.env, NEXT_DIST_DIR: '.next/check', NEXT_PUBLIC_API_BASE_URL: 'http://localhost:5100' },
  })
  server.stdout.on('data', (chunk: Buffer) => log(chunk.toString()))
  server.stderr.on('data', (chunk: Buffer) => log(chunk.toString()))
  const deadline = Date.now() + START_SECONDS * 1000
  while (!(await isUp())) {
    if (server.exitCode !== null || Date.now() > deadline) {
      server.kill()
      return undefined
    }
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  return server
}

// name: an item the list shows first. stopCore: run once the rest is done, as the last page is opened without it.
export const runWebProbe = async (dir: string, item: { readonly id: string; readonly name: string }, database: Database, stopCore: () => void, log: (text: string) => void): Promise<readonly string[]> => {
  const server = await start(dir, log)
  if (server === undefined) return ['正式建置的網頁沒有起來']
  const failures: string[] = []
  const expect = async (what: string, path: string, status: number, text?: string): Promise<void> => {
    const page = await open(path)
    if (page.status !== status) failures.push(`${what}：${path} 應該回 ${status}，回的是 ${page.status}`)
    else if (text !== undefined && !page.text.includes(text)) failures.push(`${what}：${path} 的 HTML 裡沒有「${text}」`)
  }
  try {
    await expect('伺服器先取清單', '/probe', 200, `>${item.name}<`)
    await expect('網址的篩選沒有這個值時當成沒選', '/probe?status=nope&page=-1', 200, `>${item.name}<`)
    await expect('伺服器先取單筆', `/probe/${item.id}`, 200, `>${item.name}<`)
    await expect('沒有這一筆', `/probe/${randomUUID()}`, 404, '找不到這一頁')
    await expect('網址裡的 id 格式不對', '/probe/nope', 404, '找不到這一頁')
    await expect('沒有這一頁', '/nope', 404, '找不到這一頁')
    failures.push(...(await runFormProbe(dir, item, database)))
    stopCore()
    await expect('core 沒開時頁面還是打得開', '/probe', 200)
  } finally {
    server.kill()
  }
  return failures
}
