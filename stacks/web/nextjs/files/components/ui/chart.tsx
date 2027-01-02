'use client'

import { cn } from 'cn'
import { type ComponentProps, type ComponentType, createContext, type ReactNode, use } from 'react'
import {
  type DefaultLegendContentProps,
  type DefaultTooltipContentProps,
  Legend,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'

// Each data key's name on the chart and its colour; in a pie, each slice's. A series draws in
// var(--color-<key>).
export type ChartConfig = Readonly<
  Record<
    string,
    { readonly label: ReactNode; readonly color?: string; readonly icon?: ComponentType }
  >
>

// Before the container is measured, and in tests.
const INITIAL_DIMENSION = { width: 320, height: 200 }

const ChartContext = createContext<ChartConfig | null>(null)

const useChart = (): ChartConfig => {
  const config = use(ChartContext)
  if (config === null) throw new Error('A chart part goes inside <ChartContainer>')
  return config
}

const colorsOf = (config: ChartConfig): Record<string, string> =>
  Object.fromEntries(
    Object.entries(config).flatMap(([key, { color }]) =>
      color === undefined ? [] : [[`--color-${key}`, color]],
    ),
  )

function ChartContainer({
  className,
  children,
  config,
  style,
  ...props
}: Omit<ComponentProps<'div'>, 'children'> & {
  config: ChartConfig
  children: ComponentProps<typeof ResponsiveContainer>['children']
}) {
  return (
    <ChartContext value={config}>
      <div
        data-slot="chart"
        className={cn(
          "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-dot[stroke='#fff']]:stroke-transparent [&_.recharts-layer]:outline-hidden [&_.recharts-polar-grid_[stroke='#ccc']]:stroke-border [&_.recharts-radial-bar-background-sector]:fill-muted [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted [&_.recharts-reference-line_[stroke='#ccc']]:stroke-border [&_.recharts-sector]:outline-hidden [&_.recharts-sector[stroke='#fff']]:stroke-transparent [&_.recharts-surface]:outline-hidden",
          className,
        )}
        style={{ ...colorsOf(config), ...style }}
        {...props}
      >
        <ResponsiveContainer initialDimension={INITIAL_DIMENSION}>{children}</ResponsiveContainer>
      </div>
    </ChartContext>
  )
}

const ChartTooltip = Tooltip

// A range holds two numbers, which React would join into one.
const shownValue = (value: unknown): string =>
  (Array.isArray(value) ? value : [value])
    .map((one: unknown) => (typeof one === 'number' ? one.toLocaleString('zh-TW') : String(one)))
    .join(' – ')

function Mark({ name, color }: { readonly name: string; readonly color: string | undefined }) {
  const Icon = useChart()[name]?.icon
  return Icon === undefined ? (
    <div className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: color }} />
  ) : (
    <Icon />
  )
}

function ChartTooltipContent({
  active = false,
  payload = [],
  className,
  label,
}: Partial<Pick<DefaultTooltipContentProps, 'payload' | 'label'>> & {
  readonly active?: boolean
  readonly className?: string
}) {
  const config = useChart()
  if (!active || payload.length === 0) return null
  return (
    <div
      className={cn(
        'grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl',
        className,
      )}
    >
      {label === undefined ? null : <div className="font-medium">{label}</div>}
      {payload.map(({ graphicalItemId, name, value, color }) => {
        const key = String(name)
        return (
          <div
            key={`${graphicalItemId} ${key}`}
            className="flex items-center gap-2 [&>svg]:size-2.5"
          >
            <Mark name={key} color={color} />
            <span className="flex-1 text-muted-foreground">{config[key]?.label ?? name}</span>
            <span className="font-mono font-medium text-foreground tabular-nums">
              {shownValue(value)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

const ChartLegend = Legend

function ChartLegendContent({
  className,
  payload = [],
}: Partial<Pick<DefaultLegendContentProps, 'payload'>> & { readonly className?: string }) {
  const config = useChart()
  return (
    <div className={cn('flex items-center justify-center gap-4 pt-3', className)}>
      {payload.map(({ value, color }) => {
        const key = value ?? ''
        return (
          <div key={key} className="flex items-center gap-1.5 [&>svg]:size-3">
            <Mark name={key} color={color} />
            {config[key]?.label ?? value}
          </div>
        )
      })}
    </div>
  )
}

export { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent }
