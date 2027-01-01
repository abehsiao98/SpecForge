// Docker image tags in compose.yaml. The template writes an exact major.minor tag (postgres:17.12);
// any other tag (a bare major, latest, none) is a range that fails new-project.

import { basename } from 'node:path'
import type { PackageSource, Spec } from '../../registry.ts'

// Loose on purpose: a quoted image or one with a comment after it is still reported.
const IMAGE = /^[ \t]*image:[ \t]*["']?([^\s:"'#]+)(?::([^\s"'#]+))?/gm

export const docker: PackageSource = {
  holds: (path) => basename(path) === 'compose.yaml',
  // Anything but a major.minor tag floats: none, latest, a bare major.
  ranges: (_path, text) =>
    [...text.matchAll(IMAGE)]
      .map(([, name = '', tag = 'latest']): Spec => [name, tag])
      .filter(([, tag]) => !/^\d+\.\d+$/.test(tag)),
}
