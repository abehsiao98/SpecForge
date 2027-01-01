import { zProbeStatus } from '@{{PROJECT_NAME}}/contracts/zod'
import { ProbeItems } from '../../components/features/probe/probe-items'
import { Prefetch } from '../../components/prefetch'
import { choiceIn, pageIn, type SearchParams } from '../../lib/paging'
import { listOptions } from '../../lib/probe-list'

const ProbePage = async ({ searchParams }: { readonly searchParams: SearchParams }) => {
  const { status, page } = await searchParams
  const chosen = { status: choiceIn(zProbeStatus, status), page: pageIn(page) }
  return (
    <Prefetch load={(client) => [client.query(listOptions(chosen))]}>
      <ProbeItems chosen={chosen} />
    </Prefetch>
  )
}

export default ProbePage
