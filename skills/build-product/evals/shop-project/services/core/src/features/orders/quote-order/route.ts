import { eq } from 'drizzle-orm'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { coupons } from '../../../infrastructure/db/schema/coupons.ts'
import { appErrorResponse } from '../../../infrastructure/http/errors.ts'
import { operation } from '../../../infrastructure/http/operation.ts'
import { conflict, notFound } from '../../../domain/errors.ts'
import { describeCoupon } from './describe.ts'
import { refusalOf } from './refusal.ts'

export const route: RouteFactory = ({ db }) =>
  operation('quoteOrder', async ({ c, body, answer }) => {
    const { couponCode, prices } = body
    const [coupon] = await db.select().from(coupons).where(eq(coupons.code, couponCode))
    if (coupon === undefined) return appErrorResponse(c, notFound('找不到這張優惠券'))
    const refusal = refusalOf(coupon, prices)
    if (refusal !== undefined) return appErrorResponse(c, conflict(refusal))

    const total = prices.reduce((sum, price) => sum + price, 0)
    let payable = total
    if (coupon.kind === 'percent') {
      payable = Math.floor((total * coupon.percent) / 100)
    } else if (coupon.kind === 'threshold') {
      payable = total - coupon.amountOff
    } else {
      const cheapestFirst = prices.toSorted((a, b) => a - b)
      const freeCount = Math.floor(prices.length / 3)
      payable = total - cheapestFirst.slice(0, freeCount).reduce((sum, price) => sum + price, 0)
    }

    return answer({ total, payable, note: describeCoupon(coupon) })
  })
