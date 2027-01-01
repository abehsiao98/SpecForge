import { zGetProbeItemPath } from '@{{PROJECT_NAME}}/contracts/zod'
import { notFound } from 'next/navigation'
import { ProbeItemPage } from '../../../components/features/probe/probe-item'
import { Prefetch } from '../../../components/prefetch'
import { getProbeItemOptions } from '../../../lib/api'
import { choiceIn } from '../../../lib/paging'

const ProbeItemRoute = async ({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>
}) => {
  const path = choiceIn(zGetProbeItemPath, await params)
  if (path === undefined) notFound()
  return (
    <Prefetch load={(client) => [client.query(getProbeItemOptions({ path }))]}>
      <ProbeItemPage id={path.id} />
    </Prefetch>
  )
}

export default ProbeItemRoute
