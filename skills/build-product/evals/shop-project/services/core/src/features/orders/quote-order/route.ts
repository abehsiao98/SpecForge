import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { coupons } from '../../../infrastructure/db/schema/coupons.ts'
import { appErrorResponse } from '../../../infrastructure/http/errors.ts'
import { respond, validate } from '../../../infrastructure/http/respond.ts'
import { conflict, notFound } from '../../../domain/errors.ts'
import { zQuoteOrderBody, zQuoteOrderResponse } from '@shop/contracts/zod'
import { describeCoupon } from './describe.ts'
import { refusalOf } from './refusal.ts'

export const route: RouteFactory = ({ db }) =>
  new Hono().post('/orders/quote', validate('json', zQuoteOrderBody), async (c) => {
    const { couponCode, prices } = c.req.valid('json')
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

    return respond(c, zQuoteOrderResponse, { total, payable, note: describeCoupon(coupon) })
  })
