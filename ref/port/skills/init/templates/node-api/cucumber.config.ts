export default {
  paths: ['../../specs/truth/features/backend/**/*.feature', 'e2e/smoke/**/*.feature'],
  import: ['e2e/support/**/*.ts', 'e2e/steps/**/*.ts', 'e2e/smoke/**/*.ts'],
  requireModule: ['tsx'],
  format: ['json:e2e/reports/cucumber-report.json'],
} as const
