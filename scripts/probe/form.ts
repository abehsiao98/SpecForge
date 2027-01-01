// What the template's form does when the user is quick, careless or late: in a real browser, on the web
// as it is deployed and the real core. Each of these once lost what the user typed, or saved it twice.

import { createRequire } from 'node:module'
import { join } from 'node:path'
import type { Database } from './probe.ts'

const WEB = 'http://localhost:3100'
const CORE = 'http://localhost:5100'
const PATIENCE = 5000

type Item = { readonly id: string; readonly name: string }
type Saved = { readonly note?: string; readonly remindAt: string | null; readonly nextStatus: string | null; readonly lines: readonly { readonly name: string }[]; readonly version: number; readonly name: string }
type Listed = { readonly total: number }

export const runFormProbe = async (dir: string, { id, name }: Item, database: Database): Promise<readonly string[]> => {
  // The project's own browser: this repo installs nothing.
  const { chromium } = createRequire(join(dir, 'apps/web/package.json'))('@playwright/test')
  const browser = await chromium.launch()
  const failures: string[] = []
  const expect = (what: string, is: unknown, wanted: unknown): void => {
    const [got, want] = [JSON.stringify(is), JSON.stringify(wanted)]
    if (got !== want) failures.push(`${what}：應該是 ${want}，實際是 ${got}`)
  }
  const ask = async <T>(path: string): Promise<T> => (await (await fetch(`${CORE}${path}`)).json()) as T
  const saved = (): Promise<Saved> => ask(`/probe-items/${id}`)
  try {
    const page = await (await browser.newContext({ timezoneId: 'UTC' })).newPage()
    page.setDefaultTimeout(PATIENCE)
    const crashes: string[] = []
    page.on('pageerror', (error: Error) => crashes.push(error.message))
    const button = (label: string) => page.getByRole('button', { name: label, exact: true })
    const field = (label: string) => page.getByLabel(label, { exact: true })
    const shown = (text: string): Promise<void> => page.getByText(text, { exact: true }).first().waitFor()
    const save = async (version: number): Promise<void> => {
      await button('儲存').click()
      await shown(`第 ${version} 版`)
    }

    database(`UPDATE probe_items SET remind_at = '2026-03-10T10:00:45Z', lines = '[{"name":"一"}]' WHERE id = '${id}';`)
    await page.goto(`${WEB}/probe/${id}`)
    expect('時間依業務時區顯示', await field('提醒時間').inputValue(), '2026-03-10T18:00')
    await field('備註').fill('先存一次')
    await save(2)
    await field('備註').fill('馬上再存一次')
    await save(3)
    expect('連存兩次，沒動到的時間原樣送回', [(await saved()).note, Date.parse((await saved()).remindAt ?? '')], ['馬上再存一次', Date.parse('2026-03-10T10:00:45Z')])

    await field('提醒時間').focus()
    await page.keyboard.press('Delete')
    await button('儲存').click()
    await shown('請填完整')
    expect('時間只填一半不存', (await saved()).version, 3)
    await field('提醒時間').fill('')
    await field('下一個狀態').click()
    await page.getByRole('option', { name: '已封存' }).click()
    await button('加一行').click()
    await button('儲存').click()
    await page.locator('[aria-invalid=true]').first().waitFor()
    expect('錯的那一欄拿到焦點', await page.evaluate('document.activeElement.name'), 'lines[1].name')
    await field('第 2 行').fill('二')
    await save(4)
    const full = await saved()
    expect('清空時間、選單和加一行', [full.remindAt, full.nextStatus, full.lines.map((line) => line.name)], [null, 'archived', ['一', '二']])
    await button('刪除第 1 行').click()
    await field('下一個狀態').click()
    await page.getByRole('option', { name: '不指定' }).click()
    await save(5)
    const less = await saved()
    expect('刪一行、選單改回不指定', [less.nextStatus, less.lines.map((line) => line.name)], [null, ['二']])

    // The answer comes late, and the user types on.
    await page.route(`${CORE}/**`, async (route: { readonly continue: () => Promise<void> }) => {
      await new Promise((resolve) => setTimeout(resolve, 500))
      await route.continue()
    })
    await field('名稱').fill('改過的')
    await button('儲存').click()
    await field('備註').fill('儲存中打的')
    await shown('第 6 版')
    await page.unroute(`${CORE}/**`)
    expect('儲存中打的字還在', await field('備註').inputValue(), '儲存中打的')
    await save(7)
    expect('再存一次就存下來', [(await saved()).name, (await saved()).note], ['改過的', '儲存中打的'])

    database(`UPDATE probe_items SET name = '別人改的', lines = '[{"name":"甲"},{"name":"乙"},{"name":"丙"}]', version = version + 1 WHERE id = '${id}';`)
    await field('備註').fill('晚了一步')
    await button('儲存').click()
    await button('載入最新的內容').click()
    await shown('第 8 版')
    await page.waitForFunction(`[...document.querySelectorAll('input')].some((one) => one.value === '別人改的')`)
    await field('第 3 行').waitFor()
    await field('備註').fill('再改一次')
    await save(9)
    expect('和別人衝突後救得回來', [(await saved()).name, (await saved()).note, (await saved()).lines.length], ['別人改的', '再改一次', 3])

    await page.goto(`${WEB}/probe`)
    const { total } = await ask<Listed>('/probe-items')
    await field('名稱').fill('只新增一筆')
    await field('數量').fill('1')
    await page.evaluate(`{
      const send = [...document.querySelectorAll('button')].find((one) => one.textContent === '新增')
      send.click()
      send.click()
    }`)
    await page.getByRole('link', { name: '只新增一筆' }).first().waitFor()
    expect('連按兩下只新增一筆', (await ask<Listed>('/probe-items')).total, total + 1)
    await page.getByLabel('顯示', { exact: false }).first().selectOption('archived')
    await page.waitForURL('**/probe?status=archived')
    await page.goBack()
    await page.getByRole('link', { name: '只新增一筆' }).first().waitFor()
    expect('網頁自己沒有出錯', crashes, [])
  } catch (error) {
    failures.push(`做到一半停下（${name}）：${error instanceof Error ? error.message.slice(0, 600) : String(error)}`)
  } finally {
    await browser.close()
  }
  return failures
}
