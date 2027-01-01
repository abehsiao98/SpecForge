import { createHash } from 'node:crypto'

// Some systems take a file name of 255 bytes, three for a Chinese character. The end of the name says which
// example it is; what is cut off still tells two of them apart.
export const shotOf = (example: string, who: string): string => {
  const slug = (text: string): string => text.replace(/[^\p{L}\p{N}]+/gu, '-')
  const name = slug(example)
  const cut =
    name.length <= 60
      ? name
      : `${createHash('sha256').update(name).digest('hex').slice(0, 6)}-${name.slice(-50)}`
  return `${cut}-${slug(who).slice(0, 10)}`
}
