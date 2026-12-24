import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import { MotionPreferencesProvider } from './hooks/useMotionPreferences'
import { ThemeProvider } from './hooks/useTheme'
import { HomePage } from './pages/HomePage'
import { LabsPage } from './pages/LabsPage'
import { LearnPage } from './pages/LearnPage'
import { LessonPage } from './pages/LessonPage'
import { ProblemsPage } from './pages/ProblemsPage'
import { WorkspacePage } from './pages/WorkspacePage'

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center space-y-3">
      <h1 className="font-mono text-lg font-semibold text-[var(--ka-text)]">404 — Route Not Found</h1>
      <p className="text-xs text-[var(--ka-text-muted)]">
        The requested page does not exist in KernelLabs.
      </p>
      <Link
        to="/problems"
        className="inline-block rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface)] px-3 py-1.5 text-xs text-[var(--ka-text)] hover:border-[#22C55E]"
      >
        Go to Problem Bank
      </Link>
    </div>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/problems" element={<ProblemsPage />} />
        <Route path="/problems/:slug" element={<WorkspacePage />} />
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/learn/:moduleSlug/:lessonSlug" element={<LessonPage />} />
        <Route path="/labs" element={<LabsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <MotionPreferencesProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </MotionPreferencesProvider>
    </ThemeProvider>
  )
}
