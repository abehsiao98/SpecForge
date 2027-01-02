// The product does not do what the example says. Any other error is the test's own or the environment's.
export class ProductRed extends Error {}

export const red = (message: string): never => {
  throw new ProductRed(message)
}
