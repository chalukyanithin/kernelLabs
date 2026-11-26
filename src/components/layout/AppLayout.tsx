import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from './Footer'
import { Navbar } from './Navbar'

export function AppLayout() {
  const location = useLocation()
  const isWorkspaceRoute = location.pathname.startsWith('/problems/') && location.pathname !== '/problems/'

  return (
    <div className="flex min-h-screen flex-col bg-[var(--ka-bg)] text-[var(--ka-text)]">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      {!isWorkspaceRoute && <Footer />}
    </div>
  )
}
