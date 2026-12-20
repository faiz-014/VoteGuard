import { ArrowRight } from 'lucide-react'
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { homeFor } from '../auth/policy.js'
import { Brand, LinkButton } from '../components/ui.jsx'

export default function PublicLayout() {
  const { user, recoveryCodes } = useAuth()
  const location = useLocation()
  if (recoveryCodes?.length && location.pathname !== "/auth/recovery-codes") return <Navigate to="/auth/recovery-codes" replace />
  return <div className="public-frame">
    <header className="public-header">
      <div className="header-inner">
        <Brand />
        <nav className="public-nav" aria-label="Main navigation">
          {user ? <LinkButton to={homeFor(user)}>My account <ArrowRight size={15} /></LinkButton> :
            <><NavLink to="/login">Sign in</NavLink><LinkButton to="/register">Register</LinkButton></>}
        </nav>
      </div>
    </header>
    <main className="public-main"><Outlet /></main>
    <footer className="public-footer">
      <div><span>VoteGuard</span><p>Academic voting prototype · Local demonstration</p></div>
    </footer>
  </div>
}
