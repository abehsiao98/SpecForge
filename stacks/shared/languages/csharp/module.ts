import type { ModuleDefinition } from '../../../registry.ts'

// How C# is written, whichever stack: the naming and style rules of the root .editorconfig, which a C#
// stack's build enforces.
export default {
  // At any depth: the analyzers read every .editorconfig from a file's folder up to the root one, and
  // a .globalconfig beside any source file.
  protected: ['**/.editorconfig', '**/.globalconfig'],
} satisfies ModuleDefinition
