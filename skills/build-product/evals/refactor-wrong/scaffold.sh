#!/usr/bin/env bash
# 「兌換點數」變綠、還沒重構的產品專案：扣點和留紀錄沒包交易，點數讀出來算好再寫回。
set -euo pipefail
cp -r "$(dirname "${BASH_SOURCE[0]}")/../shop-project/." .
sed -i -e 's/^- \[ \] 重構/- [x] 重構/' -e 's|^- \[ \] core/orders/cancel-order$|- [x] core/points/redeem-points\n- [ ] 重構 core/points/redeem-points\n&|' specs/plans/001-shop/tasks.md
mkdir -p services/core/src/features/points/redeem-points specs/truth/features/core/points
cat > specs/plans/001-shop/acceptance/redeem-points.feature <<'END'
Feature: 兌換點數

  Rule: 點數夠才能兌換，換了就扣掉，並留下一筆兌換紀錄
    Example: 有 500 點，換 300 點的杯子，剩 200 點，多一筆杯子的紀錄

  Rule: 點數不夠就拒絕
    Example: 有 200 點，換 300 點的杯子，看到「點數不夠」，點數還是 200
END
cp specs/plans/001-shop/acceptance/redeem-points.feature specs/truth/features/core/points/
cat > services/core/src/features/points/redeem-points/route.ts <<'END'
import { eq } from 'drizzle-orm'
import { Hono } from 'hono'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { gifts, members, redemptions } from '../../../infrastructure/db/schema/index.ts'
import { appErrorResponse } from '../../../infrastructure/http/errors.ts'
import { noContent, validate } from '../../../infrastructure/http/respond.ts'
import { conflict, notFound } from '../../../domain/errors.ts'
import { zRedeemPointsBody } from '@shop/contracts/zod'

export const route: RouteFactory = ({ db }) =>
  new Hono().post('/redemptions', validate('json', zRedeemPointsBody), async (c) => {
    const data = c.req.valid('json')
    const [member] = await db.select().from(members).where(eq(members.id, data.memberId))
    if (member === undefined) return appErrorResponse(c, notFound('找不到這位會員'))
    const [gift] = await db.select().from(gifts).where(eq(gifts.id, data.giftId))
    if (gift === undefined) return appErrorResponse(c, notFound('找不到這個贈品'))
    if (member.points < gift.points) return appErrorResponse(c, conflict('點數不夠'))

    const temp = member.points - gift.points
    await db.update(members).set({ points: temp }).where(eq(members.id, member.id))
    await db.insert(redemptions).values({ memberId: member.id, giftId: gift.id })
    return noContent(c)
  })
END
