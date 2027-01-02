import { zProbeStatus } from '@{{PROJECT_NAME}}/contracts/zod'
import { connection } from 'next/server'
import { ProbeItems } from '../../components/features/probe/probe-items'
import { Prefetch } from '../../components/prefetch'
import { choiceIn, pageIn, type SearchParams } from '../../lib/paging'
import { listOptions } from '../../lib/probe-list'

const ProbePage = async ({ searchParams }: { readonly searchParams: SearchParams }) => {
  await connection()
  const { status, page } = await searchParams
  const chosen = { status: choiceIn(zProbeStatus, status), page: pageIn(page) }
  return (
    <Prefetch load={(client) => [client.query(listOptions(chosen))]}>
      <ProbeItems chosen={chosen} />
    </Prefetch>
  )
}

export default ProbePage
