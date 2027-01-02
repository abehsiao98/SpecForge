import type { ModuleDefinition } from '../registry.ts'

// What every system keeps, whatever it is about: the security norms (rules/), and the acceptance every
// stack of an end passes. The features live here once, and each stack writes the
// steps that run them.
export default {
  slot: 'specs/baseline',
  protected: ['specs/baseline/**'],
} satisfies ModuleDefinition
