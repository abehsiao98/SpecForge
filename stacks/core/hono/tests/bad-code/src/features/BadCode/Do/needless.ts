export const onlyHere = (size: number): number => size * 2 // ✗ knip

export const alsoOnlyHere = (size: number): number => onlyHere(size) + 1

export type NobodyUses = { readonly size: number } // ✗ knip
