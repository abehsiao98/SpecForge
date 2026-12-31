import type { Coupon } from '../../../infrastructure/db/schema/coupons.ts'

export const refusalOf = (coupon: Coupon, prices: readonly number[]): string | undefined => {
  switch (coupon.kind) {
    case 'percent':
      return undefined
    case 'threshold': {
      const total = prices.reduce((sum, price) => sum + price, 0)
      return total < coupon.minimum ? `還差 ${coupon.minimum - total} 元才能用` : undefined
    }
    case 'buy2get1':
      return prices.length < 3 ? '買三件以上才能用' : undefined
  }
}
