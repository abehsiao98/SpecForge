// Docker image tags in compose.yaml. The template names a major (postgres:17); init pins the newest
// major.minor tag of it (postgres:17.12) and reports the next major when it exists.

import { basename } from 'node:path'
import type { PackageSource, Spec } from '../registry.ts'

const MAJOR_TAG = /^([ \t]*image:[ \t]*)([^\s:]+):(\d+)[ \t]*$/gm
// Loose on purpose: a quoted image or one with a comment after it is still reported.
const IMAGE = /^[ \t]*image:[ \t]*["']?([^\s:"'#]+)(?::([^\s"'#]+))?/gm

type Page = { readonly next: string | null; readonly results: readonly { readonly name: string }[] }

// The major.minor tags of one major on Docker Hub, where official images live under library/.
const tagsOf = async (image: string, major: number): Promise<readonly string[]> => {
  const [namespace, repository] = image.includes('/') ? image.split('/') : ['library', image]
  const exact = new RegExp(`^${major}\\.\\d+$`)
  const tags: string[] = []
  let url: string | null =
    `https://hub.docker.com/v2/namespaces/${namespace}/repositories/${repository}/tags?page_size=100&name=${major}.`
  while (url !== null) {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Docker Hub ${response.status}`)
    const page = (await response.json()) as Page
    tags.push(...page.results.map((result) => result.name).filter((name) => exact.test(name)))
    url = page.next
  }
  return tags
}

export const docker: PackageSource = {
  holds: (path) => basename(path) === 'compose.yaml',
  rewrite: (_path, text, pin) =>
    text.replace(MAJOR_TAG, (whole, head: string, name: string, major: string) => {
      const version = pin(name, major)
      return version === undefined ? whole : `${head}${name}:${version}`
    }),
  // Anything but a major.minor tag floats: none, latest, a bare major.
  ranges: (_path, text) =>
    [...text.matchAll(IMAGE)]
      .map(([, name = '', tag = 'latest']): Spec => [name, tag])
      .filter(([, tag]) => !/^\d+\.\d+$/.test(tag)),
  releases: async (name, range) => {
    if (!/^\d+$/.test(range)) throw new Error(`映像標籤只支援主版號（例如 postgres:17），不支援「${range}」`)
    const inRange = await tagsOf(name, Number(range))
    return { all: [...inRange, ...(await tagsOf(name, Number(range) + 1))], inRange }
  },
}
