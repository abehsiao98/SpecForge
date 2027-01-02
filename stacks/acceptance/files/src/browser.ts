import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  type BrowserContext,
  chromium,
  expect,
  type Locator,
  type Page,
  type Request as PageRequest,
} from '@playwright/test'
import { actions } from '../actions.ts'
import { type Deed, fieldsOf, isFields, listOf, textOf, type Value } from './bindings.ts'
import type { Driver } from './driver.ts'
import type { Gate } from './gate.ts'
import { isSkip, type Scenario, type Then } from './plan.ts'
import { ProductRed, red } from './red.ts'
import { shotOf } from './shot.ts'
import type { Contract, Prototype } from './sources.ts'

type Options = {
  readonly web: string
  readonly api: string
  readonly gate: Gate
  readonly start: string
  readonly contract: Contract
  readonly prototype: Prototype | undefined
  readonly shots: string
}
// One person's browser: what they see is theirs alone.
type Session = {
  readonly context: BrowserContext
  readonly page: Page
  readonly state: SessionState
}
type SessionState = {
  // The pages it opened, and the requests that are not back yet.
  readonly opened: Set<string>
  readonly flying: Set<object>
  readonly refused: Set<string>
  readonly broken: Set<string>
}

const ACT = 5000
const SHOW = 3000
const UNREACHABLE = 15_000
// The web builds a page when it is first opened, which takes a busy computer a while.
const BUILD = 60_000
const PAGE_PARTS = ['document', 'fetch', 'script', 'xhr']
// Not what an open dialog puts out of reach.
const REACHED = ':not([aria-hidden=true], [aria-hidden=true] *, [inert], [inert] *)'
// Not a page number, nor a table's head or foot.
const ROW = ':is(li, tr, article, [role=listitem], [role=row]):not(nav *, thead *, tfoot *)'
const LIST = ':is(ul, ol, table, [role=list], [role=table], [role=grid]):not(nav *)'
const ALERT = '[role=alert]:not(#__next-route-announcer__)'
const CONTROL =
  /^\s*- (button|checkbox|textbox|combobox|link|radio|spinbutton|switch|searchbox)(?: "((?:[^"\\]|\\.)*)")?/gm
// Which control asks for the same thing is the product's choice.
const KINDS: Readonly<Record<string, string>> = {
  textbox: '輸入欄位',
  spinbutton: '輸入欄位',
  searchbox: '輸入欄位',
  checkbox: '勾選框',
  switch: '勾選框',
}

// Not setChecked(): it wants the box to change at once, and a product may wait for the core.
const toggle = async (box: Locator, isOn: boolean): Promise<void> => {
  if ((await box.isChecked({ timeout: ACT })) !== isOn) await box.click({ timeout: ACT })
}
const passes = async (check: () => Promise<unknown>): Promise<boolean> => {
  try {
    await check()
    return true
  } catch {
    return false
  }
}
const poll = async (once: () => Promise<boolean>, within: number): Promise<boolean> => {
  const end = Date.now() + within
  for (;;) {
    if (await once()) return true
    if (Date.now() >= end) return false
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}
const isShown = async (locator: Locator): Promise<boolean> => {
  for (const one of await locator.filter({ visible: true }).all()) {
    // Behind or outside the window nobody sees it, though the browser calls it visible.
    if (await passes(() => expect(one).toBeInViewport({ timeout: 1 }))) return true
  }
  return false
}
const squeezed = (text: string): string => text.replace(/\s+/g, '')

export const openBrowser = async (options: Options): Promise<Driver> => {
  const { contract, prototype } = options
  const browser = await chromium.launch()
  const sessions = new Map<string, Session>()
  const controls = new Set<string>()
  const firstUse = new Map<string, Scenario>()
  let running: Scenario | undefined
  let now = ''
  let last = ''
  let cut: string | undefined

  const paths = [...contract.operations.values()]
    .map((operation) => ({
      operation,
      pattern: new RegExp(`^${operation.path.replace(/\{\w+\}/g, '[^/]+')}$`),
      isFixed: !operation.path.includes('{'),
    }))
    .toSorted((a, b) => Number(b.isFixed) - Number(a.isFixed))
  const operationOf = (method: string, url: string): string | undefined => {
    const { pathname } = new URL(url)
    return paths.find((one) => one.operation.method === method && one.pattern.test(pathname))
      ?.operation.id
  }
  const isApi = (url: string): boolean => url.startsWith(options.api)
  // A link clicked brings another page, whose parts come from the web itself.
  const isAwaited = (request: PageRequest): boolean =>
    isApi(request.url()) ||
    (request.url().startsWith(options.web) && PAGE_PARTS.includes(request.resourceType()))

  const use = (id: string | undefined): void => {
    if (id !== undefined && running !== undefined && !firstUse.has(id)) firstUse.set(id, running)
  }
  // The web's server prints the day too, and reads the time from the cookie.
  const setTime = async (
    { context, page }: Pick<Session, 'context' | 'page'>,
    at: string,
  ): Promise<void> => {
    await page.clock.setFixedTime(new Date(at))
    await context.addCookies([
      { name: 'acceptance-now', value: encodeURIComponent(at), url: options.web },
    ])
  }

  const sessionOf = async (who: string): Promise<Session> => {
    const known = sessions.get(who)
    if (known !== undefined) return known
    // Not the business's time zone: a time shown in the browser's own is wrong here too.
    const context = await browser.newContext({ timezoneId: 'UTC', locale: 'zh-TW' })
    const page = await context.newPage()
    const state: SessionState = {
      opened: new Set(),
      flying: new Set(),
      refused: new Set(),
      broken: new Set(),
    }
    await setTime({ context, page }, now)
    page.on('request', (request) => {
      if (isAwaited(request)) state.flying.add(request)
    })
    const landed = (request: PageRequest): void => {
      state.flying.delete(request)
    }
    page.on('requestfinished', landed)
    page.on('requestfailed', landed)
    page.on('pageerror', (error) => state.broken.add(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error' && /hydrat/i.test(message.text()))
        state.broken.add(message.text().slice(0, 300))
    })
    page.on('response', (response) => {
      const method = response.request().method()
      if (!isApi(response.url()) || method === 'OPTIONS') return
      const id = operationOf(method, response.url())
      use(id)
      if (response.status() >= 400)
        state.refused.add(`${id ?? response.url()} 回 ${response.status()}`)
    })
    if (cut !== undefined) {
      await page.route(
        (url) => isApi(url.href),
        (route) => {
          const request = route.request()
          return operationOf(request.method(), request.url()) === cut
            ? route.abort()
            : route.continue()
        },
      )
    }
    const session = { context, page, state }
    sessions.set(who, session)
    return session
  }

  // What the web's server fetches for the page counts as the page's own.
  options.gate.watch((method, url) => {
    const id = operationOf(method, url)
    use(id)
    return id === undefined || id !== cut
  })

  // Until every request the deed made is back and the page has drawn it: "not there" would pass on a
  // page that is not finished.
  const settle = async ({ page, state }: Session): Promise<void> => {
    const end = Date.now() + BUILD
    for (let quiet = 0; quiet < 3; quiet = state.flying.size === 0 ? quiet + 1 : 0) {
      if (Date.now() > end) red('請求一直沒有回來')
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() => setTimeout(resolve, 15))
          }),
      )
    }
  }

  const goto = async (session: Session, path: string): Promise<void> => {
    await session.page.goto(new URL(path, options.web).href)
    session.state.opened.add(path)
    await settle(session)
  }

  const rowOf = (page: Page, within: string): Locator =>
    page
      .locator(ROW)
      .filter({ has: page.getByText(within, { exact: true }) })
      .filter({ visible: true })
      .last()
  const scopeOf = (page: Page, within: string | undefined): Page | Locator =>
    within === undefined ? page : rowOf(page, within)

  // The binding says the field's name and its value; which control holds it is the product's choice. An
  // open dialog hides the page behind it, where a field may have the same name.
  const fieldOf = (page: Page, scope: Page | Locator, label: string): Locator =>
    scope
      .getByLabel(label, { exact: true })
      // The text of a label around a select holds its options too: its role has the name alone.
      .or(scope.getByRole('combobox', { name: label, exact: true }))
      .or(scope.getByRole('listbox', { name: label, exact: true }))
      .or(scope.getByRole('radiogroup', { name: label, exact: true }))
      .or(scope.getByRole('group', { name: label, exact: true }))
      // From the page: inside a row the dialog would not show.
      .and(page.locator(REACHED))
      .filter({ visible: true })
      .first()

  const fill = async (
    page: Page,
    scope: Page | Locator,
    label: string,
    wanted: string | number | boolean | null,
  ): Promise<void> => {
    const field = fieldOf(page, scope, label)
    const kind = await field.evaluate(
      (node) => {
        const role = node.getAttribute('role')
        if (role !== null) return role
        return node instanceof HTMLInputElement ? node.type : node.tagName.toLowerCase()
      },
      undefined,
      { timeout: ACT },
    )
    if (kind === 'checkbox' || kind === 'switch') await toggle(field, wanted === true)
    else if (kind === 'select')
      await field.selectOption({ label: String(wanted ?? '') }, { timeout: ACT })
    else if (kind === 'radiogroup' || kind === 'group' || kind === 'fieldset')
      await field.getByRole('radio', { name: String(wanted), exact: true }).check({ timeout: ACT })
    else if (kind === 'combobox') {
      await field.click({ timeout: ACT })
      await page.getByRole('option', { name: String(wanted), exact: true }).click({ timeout: ACT })
    } else await field.fill(String(wanted ?? ''), { timeout: ACT })
  }

  const perform = async (session: Session, deed: Deed): Promise<void> => {
    const { page } = session
    if (deed.open !== undefined) await goto(session, deed.open)
    const scope = scopeOf(page, deed.within)
    for (const [label, wanted] of Object.entries(deed.fill ?? {}))
      await fill(page, scope, label, wanted)
    if (deed.check !== undefined)
      await toggle(scope.getByRole('checkbox').or(scope.getByRole('switch')), deed.check === true)
    if (deed.click !== undefined) {
      const name = { name: deed.click, exact: true }
      const target = scope
        .getByRole('button', name)
        .or(scope.getByRole('link', name))
        .or(scope.getByRole('tab', name))
        .or(scope.getByRole('radio', name))
        .or(scope.getByRole('menuitem', name))
      await target.filter({ visible: true }).click({ timeout: ACT })
    }
    if (deed.use !== undefined) {
      const given = Object.entries(deed.with ?? {}).map(
        ([name, value]) => [name, textOf(value)] as const,
      )
      await actions[deed.use]?.(page, Object.fromEntries(given))
    }
  }

  const performAll = async (who: string, deeds: readonly Deed[]): Promise<void> => {
    const session = await sessionOf(who)
    for (const deed of deeds) {
      try {
        await perform(session, deed)
      } catch (error) {
        if (error instanceof ProductRed) throw error
        const [first = '', second = ''] = String(
          error instanceof Error ? error.message : error,
        ).split('\n')
        red(`畫面上做不到 ${JSON.stringify(deed)}：${first} ${second}`)
      }
      await settle(session)
    }
  }

  const alertsOf = (page: Page): Locator =>
    page.locator(ALERT).filter({ visible: true }).filter({ hasText: /\S/ })
  const visibleText = async (page: Page): Promise<string> =>
    (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 500)

  // Names of the buttons and fields, without the example's data in them.
  const controlsOf = async (page: Page, data: readonly string[]): Promise<readonly string[]> => {
    const words = data.filter((word) => word.length > 1).toSorted((a, b) => b.length - a.length)
    // Quoted, it is data however short: a name of one letter would be found inside other words.
    const without = (name: string): string =>
      words
        .reduce((text, word) => text.replaceAll(word, '…'), name.replaceAll(/「[^」]*」/g, '「…」'))
        .replaceAll(/\p{Nd}+(?:[.,]\p{Nd}+)*/gu, '…')
    const snapshot = await page.locator('body').ariaSnapshot()
    return [...snapshot.matchAll(CONTROL)].map(
      ([, role = '', name = '']) => `${KINDS[role] ?? role} ${squeezed(without(name))}`,
    )
  }
  const wordsOf = (scenario: Scenario): readonly string[] =>
    scenario.steps.flatMap((step) => [
      ...(step.kind === 'Given'
        ? step.rows.flatMap(([, row]) =>
            Object.values(row).filter((value) => typeof value === 'string'),
          )
        : []),
      ...(step.kind === 'When' && !isSkip(step.web)
        ? step.web.do.flatMap((deed) =>
            Object.values(deed.fill ?? {}).filter((value) => typeof value === 'string'),
          )
        : []),
    ])

  // The texts of each row: of the whole of it and of every part. A row inside a row is part of it.
  const rowsIn = (
    list: Locator,
  ): Promise<{
    readonly lists: number
    // Rows in no list that has a name.
    readonly loose: number
    readonly rows: readonly (readonly string[])[]
  }> =>
    list.evaluate(
      (root, { row, listed }) => {
        // An element with display: contents has no box, but what is in it is drawn.
        const isSeen = (node: Element | null): boolean =>
          node !== null &&
          (getComputedStyle(node).display === 'contents'
            ? isSeen(node.parentElement)
            : node.checkVisibility({ visibilityProperty: true }))
        const within = (selector: string): readonly Element[] => {
          const all = [...root.querySelectorAll(selector)].filter(isSeen)
          return all.filter((one) => !all.some((other) => other !== one && other.contains(one)))
        }
        const textsOf = (one: Element): readonly string[] => {
          const walker = document.createTreeWalker(one, NodeFilter.SHOW_TEXT)
          const pieces: Node[] = []
          while (walker.nextNode() !== null)
            if (isSeen(walker.currentNode.parentElement)) pieces.push(walker.currentNode)
          const textIn = (part: Node): string =>
            pieces
              .filter((piece) => part.contains(piece))
              .map((piece) => piece.textContent ?? '')
              .join('')
          return [one, ...one.querySelectorAll('*'), ...pieces].map(textIn)
        }
        const rows = within(row)
        const lists = within(listed)
        const named = lists.filter((one) =>
          one.matches('[aria-label], [aria-labelledby], :has(> caption)'),
        )
        const loose = rows.filter((each) => !named.some((one) => one.contains(each)))
        return { lists: lists.length, loose: loose.length, rows: rows.map(textsOf) }
      },
      { row: ROW, listed: LIST },
    )
  const isListed = async (page: Page, wanted: Value): Promise<boolean> => {
    const main = page.locator('main')
    if ((await main.count()) !== 1) return false
    const [[name, rows] = [undefined, wanted]] = isFields(wanted) ? Object.entries(wanted) : []
    const all = await rowsIn(main)
    if (name === undefined && all.lists > 1)
      throw new Error(`畫面上有 ${all.lists} 個清單，list 寫成 { 清單的名稱: [字, 字] }`)
    const named = { name: name ?? '', exact: true }
    const list = main
      .getByRole('list', named)
      .or(main.getByRole('table', named))
      .or(main.getByRole('grid', named))
    const names = listOf(rows).map((one) => squeezed(textOf(one)))
    // An empty list may not be drawn at all; rows in a list without a name may be its own.
    if (name !== undefined && (await list.count()) === 0)
      return names.length === 0 && all.loose === 0
    const found = name === undefined ? all.rows : (await rowsIn(list)).rows
    return (
      found.length === names.length &&
      found.every((texts, i) => texts.some((text) => squeezed(text) === names[i]))
    )
  }
  const isHeld = async (field: Locator, wanted: string): Promise<boolean> => {
    if ((await field.getByRole('radio').count()) > 0) {
      const chosen = { checked: true, ...(wanted === '' ? {} : { name: wanted, exact: true }) }
      return (await field.getByRole('radio', chosen).count()) === (wanted === '' ? 0 : 1)
    }
    const held = await field.evaluate((node) => {
      if (node instanceof HTMLSelectElement) return node.selectedOptions[0]?.label ?? ''
      if (node instanceof HTMLInputElement && node.type === 'checkbox') return String(node.checked)
      if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) return node.value
      return node.getAttribute('aria-checked') ?? node.textContent
    })
    return held.trim() === wanted
  }

  const lookFor = (
    step: Then,
    name: string,
    wanted: Value,
    page: Page,
  ): (() => Promise<boolean>) => {
    const web = isSkip(step.web) ? {} : step.web
    const scope = scopeOf(page, web.within)
    const text = textOf(wanted)
    const button = scope.getByRole('button', { name: text, exact: true }).filter({ visible: true })
    const box = scope.getByRole('checkbox').or(scope.getByRole('switch'))
    const looks: Readonly<Record<string, () => Promise<boolean>>> = {
      see: async () =>
        (await scope.getByText(text, { exact: true }).filter({ visible: true }).count()) > 0,
      // A row that is gone hides everything: of that, the example says so without `within`.
      notSee: async () =>
        (web.within === undefined || (await rowOf(page, web.within).count()) > 0) &&
        !(await scope.getByText(text).filter({ visible: true }).allTextContents()).some((shown) =>
          longerThan(text)
            .reduce((left, word) => left.replaceAll(word, '\0'), plain(shown))
            .includes(plain(text)),
        ),
      alert: () =>
        isShown(
          alertsOf(page)
            .getByText(text, { exact: true })
            .or(
              alertsOf(page)
                .filter({ has: page.locator(':scope') })
                .filter({
                  hasText: new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`),
                }),
            ),
        ),
      noAlert: async () => (await alertsOf(page).count()) === 0,
      checked: async () => (await box.count()) === 1 && (await box.isChecked()) === wanted,
      list: () => isListed(page, wanted),
      value: async () => {
        for (const [label, value] of Object.entries(fieldsOf(wanted))) {
          const field = fieldOf(page, scope, label)
          if ((await field.count()) === 0 || !(await isHeld(field, textOf(value)))) return false
        }
        return true
      },
      enabled: async () => (await button.count()) > 0 && (await button.first().isEnabled()),
      disabled: async () => (await button.count()) > 0 && (await button.first().isDisabled()),
    }
    const look = looks[name]
    if (look === undefined) throw new Error(`不認得的檢查 ${name}`)
    return look
  }

  // The example's other words that hold this one: seeing 買牛奶糖 is not seeing 買牛奶.
  // Compared as getByText finds a text, or what it finds would count as not there.
  const plain = (text: string): string => squeezed(text).toLowerCase()
  const longerThan = (text: string): readonly string[] =>
    (running === undefined ? [] : wordsOf(running).map(plain))
      .filter((word) => word !== plain(text) && word.includes(plain(text)))
      .toSorted((a, b) => b.length - a.length)

  const closeAll = async (): Promise<void> => {
    for (const { context } of sessions.values()) await context.close()
    sessions.clear()
  }
  const screenOf = ({ isNamed, who }: Then): string => (isNamed || last === '' ? who : last)
  const ready = async (who: string): Promise<Session> => {
    const session = await sessionOf(who)
    if (session.state.opened.size === 0) await goto(session, options.start)
    return session
  }

  // The newest prototype with its own data taken out of the names.
  const prototypeControls = async (folder: string): Promise<readonly string[]> => {
    const page = await browser.newPage()
    try {
      await page.goto(pathToFileURL(join(folder, 'index.html')).href)
      const samples: unknown = await page.evaluate("typeof samples === 'undefined' ? [] : samples")
      const texts = (node: unknown): readonly string[] => {
        if (typeof node === 'string') return [node]
        return typeof node === 'object' && node !== null ? Object.values(node).flatMap(texts) : []
      }
      return [...new Set(await controlsOf(page, texts(samples)))]
    } finally {
      await page.close()
    }
  }

  return {
    start: async (scenario, at) => {
      await closeAll()
      running = scenario
      now = at
      last = ''
    },
    setNow: async (at) => {
      now = at
      for (const session of sessions.values()) await setTime(session, at)
    },
    begin: async (who) => {
      last = who
      await ready(who)
    },
    act: async (step) => {
      if (step.web === undefined || isSkip(step.web)) return
      last = step.who
      const opens = step.web.do[0]?.open !== undefined
      const session = opens ? await sessionOf(step.who) : await ready(step.who)
      session.state.refused.clear()
      await performAll(step.who, step.web.do)
    },
    checkOutcome: async (step, rejected) => {
      if (isSkip(step.web)) return
      const { page, state } = await sessionOf(step.who)
      const isAlerted = await poll(
        async () => (await alertsOf(page).count()) > 0,
        rejected ? SHOW : 0,
      )
      if (rejected && !isAlerted) red(`應該被拒絕，畫面卻沒有提示：${await visibleText(page)}`)
      if (!rejected && isAlerted)
        red(`應該成功，畫面卻有提示：${(await alertsOf(page).allInnerTexts()).join('、')}`)
      if (!rejected && state.refused.size > 0) red(`應該成功，但 ${[...state.refused].join('、')}`)
    },
    prepare: async (step) => {
      if (isSkip(step.web)) return
      last = screenOf(step)
      await performAll(last, step.web.do ?? [])
    },
    check: async (step, name, wanted, isRetry) => {
      const { page } = await sessionOf(screenOf(step))
      if (await poll(lookFor(step, name, wanted, page), isRetry ? SHOW : 0)) return
      red(`${name} 應該是 ${JSON.stringify(wanted)}，畫面是：${await visibleText(page)}`)
    },
    present: async (step, name) => {
      if (name !== 'notSee' || isSkip(step.web)) return undefined
      const { page } = await sessionOf(screenOf(step))
      const { within } = step.web
      const scope = within === undefined ? page.locator('body') : rowOf(page, within)
      const shown = await scope.allInnerTexts()
      return shown
        .join('\n')
        .split(/[\n\t]/)
        .map((line) => line.trim())
        .find((line) => line !== '')
    },
    finish: async (scenario) => {
      for (const [who, { page, state }] of sessions) {
        if (cut === undefined) {
          for (const name of await controlsOf(page, wordsOf(scenario))) controls.add(name)
          mkdirSync(options.shots, { recursive: true })
          const file = shotOf(scenario.name, who)
          await page.screenshot({ path: join(options.shots, `${file}.png`), fullPage: true })
        }
        if (state.broken.size > 0) red(`${who} 的畫面出錯：${[...state.broken].join('；')}`)
      }
    },
    extras: async (run) => {
      const wanted = prototype === undefined ? [] : await prototypeControls(prototype.folder)
      const problems = wanted
        .filter((name) => !controls.has(name))
        .map((name) => `雛形有「${name}」，成品沒有`)
      for (const [id, scenario] of [...firstUse]) {
        cut = id
        try {
          await run(scenario)
        } catch {
          // It fails somewhere, as it should: only whether anyone is told matters.
        }
        const isTold = async (): Promise<boolean> => {
          for (const { page } of sessions.values())
            if ((await alertsOf(page).count()) > 0) return true
          return false
        }
        if (!(await poll(isTold, UNREACHABLE))) problems.push(`連不上 ${id} 時，畫面沒有提示`)
        cut = undefined
      }
      return problems
    },
    notes: () => [],
    close: async () => {
      await closeAll()
      await browser.close()
    },
  }
}
