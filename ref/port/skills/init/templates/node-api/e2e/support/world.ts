import { World, setWorldConstructor } from '@cucumber/cucumber'

export class CustomWorld extends World {
  lastResponse!: Response
  lastBody: Record<string, unknown> = {}
}

setWorldConstructor(CustomWorld)
