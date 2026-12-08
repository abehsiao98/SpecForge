import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: '{{PROJECT_TITLE}}',
  description: '{{PROJECT_DESCRIPTION}}',
}

const RootLayout = ({ children }: { readonly children: React.ReactNode }) => {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  )
}

export default RootLayout
