// A token the core takes in development: its own development key (each core's settings) and the project's name.

import { createHmac } from 'node:crypto'

export const KEY = 'dev-only-jwt-key-never-in-production'

const encoded = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url')

export const tokenFor = (project: string): string => {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const content = `${encoded({ alg: 'HS256', typ: 'JWT' })}.${encoded({ iss: project, aud: project, sub: 'real-run', exp })}`
  return `${content}.${createHmac('sha256', KEY).update(content).digest('base64url')}`
}
