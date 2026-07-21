import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import HomePage from './pages/HomePage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import PdfToolsPage from './pages/PdfToolsPage.jsx'
import PdfEditorPage from './pages/PdfEditorPage.jsx'
import ResumeBuilderPage from './pages/ResumeBuilderPage.jsx'
import ConverterPage from './pages/ConverterPage.jsx'
import AiAssistantPage from './pages/AiAssistantPage.jsx'
import AuthPage from './pages/AuthPage.jsx'
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx'
import PricingPage from './pages/PricingPage.jsx'
import FeaturesPage from './pages/FeaturesPage.jsx'
import PublicLayout from './components/layout/PublicLayout.jsx'
import ProtectedRoute from './components/auth/ProtectedRoute.jsx'
import AuthBootstrap from './components/auth/AuthBootstrap.jsx'
import { AuthPromptProvider } from './context/AuthPromptContext.jsx'
import PrivacyNotice from './components/ui/PrivacyNotice.jsx'
import UserStatsSync from './components/sync/UserStatsSync.jsx'

function App() {
  return (
    <BrowserRouter>
      <AuthBootstrap />
      <AuthPromptProvider>
      <UserStatsSync />
      <PrivacyNotice />
      <Routes>
        <Route path="/" element={<PublicLayout><HomePage /></PublicLayout>} />
          <Route path="/features" element={<PublicLayout><FeaturesPage /></PublicLayout>} />
          <Route path="/pricing" element={<PublicLayout><PricingPage /></PublicLayout>} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/dashboard/*" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/tools/pdf" element={<ProtectedRoute><PdfToolsPage /></ProtectedRoute>} />
          <Route path="/tools/editor" element={<ProtectedRoute><PdfEditorPage /></ProtectedRoute>} />
          <Route path="/tools/resume" element={<ProtectedRoute><ResumeBuilderPage /></ProtectedRoute>} />
          <Route path="/tools/convert" element={<ProtectedRoute><ConverterPage /></ProtectedRoute>} />
          <Route path="/tools/ai" element={<ProtectedRoute><AiAssistantPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </AuthPromptProvider>
    </BrowserRouter>
  )
}

export default App