import { type ListProbeItemsData, listProbeItemsOptions, type ProbeStatus } from './api'
import { paged } from './paging'

export type Chosen = { readonly status: ProbeStatus | undefined; readonly page: number }

// What both the server and the browser ask for: the same key, so it is fetched once.
export const listOptions = ({ status, page }: Chosen) => {
  const filter: ListProbeItemsData['query'] = status === undefined ? {} : { status }
  return listProbeItemsOptions({ query: { ...paged(page), ...filter } })
}
