import { execSync } from 'node:child_process'

// Every project's test database uses the same port, so the next project's tests need it free.
const teardown = (): void => {
  execSync('just db-test-stop', { stdio: 'inherit' })
}

export default teardown
