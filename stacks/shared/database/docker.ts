// Docker image tags in compose.yaml. The template writes an exact major.minor tag (postgres:17.12);
// any other tag (a bare major, latest, none) is a range that fails new-project. hubTags lets the
// upgrade-stacks skill ask Docker Hub which major.minor tags a major has.

import { basename } from 'node:path'
import type { PackageSource, Spec } from '../../registry.ts'

// Loose on purpose: a quoted image or one with a comment after it is still reported.
const IMAGE = /^[ \t]*image:[ \t]*["']?([^\s:"'#]+)(?::([^\s"'#]+))?/gm

type Page = { readonly next: string | null; readonly results: readonly { readonly name: string }[] }

// The major.minor tags of one major on Docker Hub, where official images live under library/. For the
// upgrade-stacks skill: an empty list means that major has no release yet.
export const hubTags = async (image: string, major: number): Promise<readonly string[]> => {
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
  // Anything but a major.minor tag floats: none, latest, a bare major.
  ranges: (_path, text) =>
    [...text.matchAll(IMAGE)]
      .map(([, name = '', tag = 'latest']): Spec => [name, tag])
      .filter(([, tag]) => !/^\d+\.\d+$/.test(tag)),
}
