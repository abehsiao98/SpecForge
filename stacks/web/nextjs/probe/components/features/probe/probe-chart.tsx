import { Bar, BarChart, XAxis } from 'recharts'
import type { ProbeItem } from '../../../lib/api'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from '../../ui/chart'

const CONFIG = { quantity: { label: '總數', color: 'var(--chart-2)' } }

export const ProbeChart = ({ items }: { readonly items: readonly ProbeItem[] }) => {
  const total = items.reduce((sum, { quantity }) => sum + quantity, 0)
  return (
    <ChartContainer config={CONFIG} className="max-w-md">
      <BarChart aria-label="這一頁的總數" data={[{ label: '這一頁', quantity: total }]}>
        <XAxis dataKey="label" />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="quantity" fill="var(--color-quantity)" />
      </BarChart>
    </ChartContainer>
  )
}
