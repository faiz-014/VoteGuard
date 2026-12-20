import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext.jsx'
import { homeFor, hasRole } from './auth/policy.js'
import PublicLayout from './layouts/PublicLayout.jsx'
import AccountLayout from './layouts/AccountLayout.jsx'
import LandingPage from './pages/LandingPage.jsx'
import CredentialsPage from './pages/CredentialsPage.jsx'
import { SetupAuthenticatorPage, VerifyOtpPage, RecoveryCodesPage } from './pages/SecondFactorPages.jsx'
import { ApprovalPage, NotAllowedPage } from './pages/AccountPages.jsx'
import SetupPage from './pages/SetupPage.jsx'
import VoterOverview from './pages/voter/VoterOverview.jsx'
import ElectionList from './pages/voter/ElectionList.jsx'
import ElectionDetail from './pages/voter/ElectionDetail.jsx'
import VoterHistory, { VoteReceiptPage } from './pages/voter/VoterHistory.jsx'
import VoterProfile from './pages/voter/VoterProfile.jsx'
import ResultsList, { ResultDetail } from './pages/voter/VoterResults.jsx'
import AdminDashboard from './pages/admin/AdminDashboard.jsx'
import AdminVoters from './pages/admin/AdminVoters.jsx'
import AdminElections, { CreateElection, EditElection, ElectionWorkspace } from './pages/admin/AdminElections.jsx'
import AdminCandidates from './pages/admin/AdminCandidates.jsx'
import AdminEligibility from './pages/admin/AdminEligibility.jsx'
import { AdminResultsList, AdminResultDetail, AdminStatistics } from './pages/admin/AdminResults.jsx'
import AdminAudit from './pages/admin/AdminAudit.jsx'

function GuestOnly() {
  const { user, recoveryCodes } = useAuth()
  if (user) return <Navigate to={homeFor(user)} replace />
  if (recoveryCodes) return <Navigate to="/auth/recovery-codes" replace />
  return <Outlet />
}
function ChallengeRoute({ step, children }) {
  const { flow, user, recoveryCodes } = useAuth()
  if (user) return <Navigate to={homeFor(user)} replace />
  if (recoveryCodes) return <Navigate to="/auth/recovery-codes" replace />
  if (!flow || flow.nextStep !== step) return <Navigate to="/login" replace />
  return children
}
function RecoveryRoute() {
  const { recoveryCodes } = useAuth()
  return recoveryCodes?.length ? <RecoveryCodesPage /> : <Navigate to="/login" replace />
}
function SignedIn() {
  const { user } = useAuth()
  return user ? <Outlet /> : <Navigate to="/login" replace />
}
function RoleRoute({ role, children }) {
  const { user } = useAuth()
  if (user.approvalStatus !== 'APPROVED') return <Navigate to="/approval" replace />
  return hasRole(user, role) ? children : <Navigate to="/unauthorized" replace />
}
function ApprovalRoute() {
  const { user } = useAuth()
  return user.approvalStatus === 'APPROVED' ? <Navigate to={homeFor(user)} replace /> : <ApprovalPage />
}

export default function App() {
  return <BrowserRouter><AuthProvider><Routes>
    <Route element={<PublicLayout />}>
      <Route index element={<LandingPage />} />
      <Route element={<GuestOnly />}>
        <Route path="login" element={<CredentialsPage key="login" />} />
        <Route path="register" element={<CredentialsPage key="register" register />} />
      </Route>
      <Route path="auth/setup" element={<ChallengeRoute step="TOTP_ENROLLMENT"><SetupAuthenticatorPage /></ChallengeRoute>} />
      <Route path="auth/verify" element={<ChallengeRoute step="TOTP_VERIFICATION"><VerifyOtpPage /></ChallengeRoute>} />
      <Route path="auth/recovery-codes" element={<RecoveryRoute />} />
      <Route path="system-status" element={<Navigate to="/admin/system-status" replace />} />
      <Route path="unauthorized" element={<NotAllowedPage />} />
      <Route path="*" element={<NotAllowedPage notFound />} />
    </Route>
    <Route element={<SignedIn />}>
      <Route element={<AccountLayout />}>
        <Route path="approval" element={<ApprovalRoute />} />
        <Route element={<RoleRoute role="VOTER"><Outlet /></RoleRoute>}>
          <Route path="voter" element={<VoterOverview />} />
          <Route path="voter/elections" element={<ElectionList />} />
          <Route path="voter/elections/:id" element={<ElectionDetail />} />
          <Route path="voter/elections/:id/receipt" element={<VoteReceiptPage />} />
          <Route path="voter/history" element={<VoterHistory />} />
          <Route path="voter/results" element={<ResultsList />} />
          <Route path="voter/results/:id" element={<ResultDetail />} />
          <Route path="voter/profile" element={<VoterProfile />} />
        </Route>
        <Route element={<RoleRoute role="ADMIN"><Outlet /></RoleRoute>}>
          <Route path="admin" element={<AdminDashboard />} />
          <Route path="admin/voters" element={<AdminVoters />} />
          <Route path="admin/elections" element={<AdminElections />} />
          <Route path="admin/elections/new" element={<CreateElection />} />
          <Route path="admin/elections/:id" element={<ElectionWorkspace />} />
          <Route path="admin/elections/:id/edit" element={<EditElection />} />
          <Route path="admin/elections/:id/candidates" element={<AdminCandidates />} />
          <Route path="admin/elections/:id/eligibility" element={<AdminEligibility />} />
          <Route path="admin/elections/:id/statistics" element={<AdminStatistics />} />
          <Route path="admin/elections/:id/results" element={<AdminResultDetail />} />
          <Route path="admin/results" element={<AdminResultsList />} />
          <Route path="admin/audit-logs" element={<AdminAudit />} />
          <Route path="admin/system-status" element={<SetupPage />} />
        </Route>
      </Route>
    </Route>
  </Routes></AuthProvider></BrowserRouter>
}
