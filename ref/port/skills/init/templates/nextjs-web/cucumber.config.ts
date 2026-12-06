export default {
  paths: ['../../specs/truth/features/frontend/**/*.feature', 'e2e/smoke/**/*.feature'],
  requireModule: ['tsx'],
  import: ['e2e/support/**/*.ts', 'e2e/steps/**/*.ts', 'e2e/smoke/**/*.ts'],
  format: ['json:e2e/reports/cucumber-report.json'],
} as const
