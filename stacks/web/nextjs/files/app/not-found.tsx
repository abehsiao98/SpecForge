import Link from 'next/link'
import { Button } from '../components/ui/button'

const NotFoundPage = () => (
  <main className="flex flex-col items-center gap-4 p-8 text-center">
    <h1 className="text-xl font-medium">找不到這一頁</h1>
    <p>它可能已經刪除，或網址打錯了。</p>
    <Button asChild>
      <Link href="/">回首頁</Link>
    </Button>
  </main>
)

export default NotFoundPage
