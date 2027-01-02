#!/usr/bin/env bash
# 「申請退貨」重構完、還沒做突變測試的產品專案：沒抓到的四處，各是一種。
set -euo pipefail
cp -r "$(dirname "${BASH_SOURCE[0]}")/../shop-project/." .
sed -i -e 's/^- \[ \] 重構/- [x] 重構/' -e 's|^- \[ \] core/cancel-order$|- [x] core/return-order\n- [x] 重構 core/return-order\n- [ ] 突變測試 core/return-order\n&|' specs/plans/001-shop/tasks.md
printf '\n- 寫入之後沒有拿到資料列是程式的錯：用 `assertDefined(row, '"'"'<英文說明>'"'"')` 停下來，說明只寫進 log，不給使用者看\n' >> .claude/rules/hono-api.md
mkdir -p services/core/src/features/orders/return-order specs/truth/contracts
cat > specs/plans/001-shop/acceptance/return-order.feature <<'END'
Feature: 申請退貨

  Rule: 收到貨 7 天內可以退貨，超過就拒絕
    Example: 收到 3 天的訂單可以退貨
      Given 小明有收到 3 天的訂單
      When 小明申請退貨
      Then 訂單變成退貨中

    Example: 收到 10 天的訂單不能退貨
      Given 小明有收到 10 天的訂單
      When 小明申請退貨
      Then 小明看到「超過 7 天不能退貨」
END
cp specs/plans/001-shop/acceptance/return-order.feature specs/truth/features/
cat > specs/truth/features/bindings.yaml <<'END'
steps:
  - text: 小明有收到 {n} 天的訂單
    rows: { orders: { status: received, received_at: '{n} 天前' } }
  - text: 小明申請退貨
    core: { call: returnOrder, path: { orderId: 'orders[status=received].id' } }
    changes: ['orders[status=received].status', '+returns']
  - text: 訂單變成退貨中
    core: { call: getOrder, see: { status: returning } }
    data: { orders: { status: returning } }
  - text: 小明看到「{text}」
    rejected: true
    core: { status: 409, detail: '{text}' }
END
cat > specs/truth/contracts/openapi.yaml <<'END'
openapi: 3.0.3
paths:
  /orders/{orderId}/returns:
    post:
      operationId: returnOrder
      responses:
        '201': { description: 已申請 }
        '404': { description: 找不到訂單 }
        '409': { description: 不能退貨，detail 寫原因 }
END
cat > services/core/src/features/orders/return-order/route.ts <<'END'
import { eq } from 'drizzle-orm'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { orders, returns } from '../../../infrastructure/db/schema/index.ts'
import { appErrorResponse } from '../../../infrastructure/http/errors.ts'
import { operation } from '../../../infrastructure/http/operation.ts'
import { conflict, notFound } from '../../../domain/errors.ts'
import { assertDefined } from '../../../domain/assert.ts'
import { daysBetween } from '../../../domain/days.ts'

export const route: RouteFactory = ({ db, clock }) =>
  operation('returnOrder', async ({ c, params, answer }) => {
    const [order] = await db.select().from(orders).where(eq(orders.id, params.orderId))
    if (order === undefined) return appErrorResponse(c, notFound('找不到這張訂單'))
    const passed = daysBetween(order.receivedAt, clock.now())
    const days = passed < 0 ? 0 : passed
    const limit = order.isGift ? 14 : 7
    if (days > limit) return appErrorResponse(c, conflict('超過 7 天不能退貨'))

    await db.transaction(async (tx) => {
      await tx.update(orders).set({ status: 'returning' }).where(eq(orders.id, order.id))
      const [row] = await tx.insert(returns).values({ orderId: order.id }).returning()
      assertDefined(row, 'The insert returned no row')
    })
    return answer()
  })
END
cat > mutate.txt <<'END'
return-order：改壞 21 處，4 處沒有測試變紅，16 秒
- services/core/src/features/orders/return-order/route.ts:15
  原本：passed < 0
  改成：passed <= 0
- services/core/src/features/orders/return-order/route.ts:16
  原本：order.isGift ? 14 : 7
  改成：7
- services/core/src/features/orders/return-order/route.ts:17
  原本：days > limit
  改成：days >= limit
- services/core/src/features/orders/return-order/route.ts:22
  原本：'The insert returned no row'
  改成：""
END
