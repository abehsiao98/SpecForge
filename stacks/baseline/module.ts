import type { ModuleDefinition } from '../registry.ts'

// The acceptance every stack of an end passes: the features live here once, and each stack writes the
// steps that run them.
export default {
  slot: 'specs/baseline',
  protected: ['specs/baseline/**'],
} satisfies ModuleDefinition
