'use client'

import React from 'react' // ✗ no-restricted-syntax
import { useEffect } from 'react' // ✗ no-restricted-imports
import { memo } from 'react' // ✗ no-restricted-imports

export const Outside = () => {
  useEffect(() => {
    document.title = 'x'
  }, [])
  React.useEffect(() => {
    document.title = 'y'
  }, [])
  return null
}

export const today = () => new Date() // ✗ no-restricted-syntax
export const now = () => Date.now() // ✗ no-restricted-syntax

export const Kept = memo(Outside)
