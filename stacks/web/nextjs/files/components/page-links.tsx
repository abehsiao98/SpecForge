import { PAGE_SIZE, shownPages } from '../lib/paging'
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from './ui/pagination'

export const PageLinks = ({
  page,
  total,
  hrefOf,
}: {
  readonly page: number
  readonly total: number
  readonly hrefOf: (page: number) => string
}) => {
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE))
  // Past the last page, when what was on it is gone, there is still a way back.
  if (last === 1 && page === 1) return null
  return (
    <Pagination>
      <PaginationContent>
        {page > 1 && (
          <PaginationItem>
            <PaginationPrevious href={hrefOf(Math.min(page - 1, last))} />
          </PaginationItem>
        )}
        {shownPages(page, last).map((one, i) =>
          one === undefined ? (
            <PaginationItem key={i === 1 ? 'before' : 'after'}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={one}>
              <PaginationLink
                href={hrefOf(one)}
                isActive={one === page}
                aria-label={`第 ${one} 頁`}
              >
                {one}
              </PaginationLink>
            </PaginationItem>
          ),
        )}
        {page < last && (
          <PaginationItem>
            <PaginationNext href={hrefOf(page + 1)} />
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  )
}
