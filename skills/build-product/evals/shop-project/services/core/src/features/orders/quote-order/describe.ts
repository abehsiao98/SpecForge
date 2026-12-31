import type { Coupon } from '../../../infrastructure/db/schema/coupons.ts'

export const describeCoupon = (coupon: Coupon): string => {
  switch (coupon.kind) {
    case 'percent':
      return `打 ${coupon.percent / 10} 折`
    case 'threshold':
      return `滿 ${coupon.minimum} 折 ${coupon.amountOff}`
    case 'buy2get1':
      return '買二送一，送最便宜的'
  }
}
