import { CircleUserRound, LayoutDashboard, LogOut, ShieldCheck, Activity, CalendarDays, History, BarChart3, UserRound, Users, FileText } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { homeFor } from '../auth/policy.js'
import { Brand, Button, StatusPill } from '../components/ui.jsx'

export default function AccountLayout() {
  const { user, signOut } = useAuth()
  const [busy, setBusy] = useState(false)
  const home = homeFor(user)
  const approvedVoter = home === "/voter"
  const approvedAdmin = home === "/admin"
  return <div className="account-layout">
    <aside className="sidebar">
      <Brand light />
      <div className="sidebar-role">{user.role === 'ADMIN' ? 'Administrator portal' : 'Voter portal'}</div>
      <nav aria-label="Account navigation">
        <NavLink to={home} end><LayoutDashboard size={20} />{home === '/approval' ? 'Approval status' : approvedVoter || approvedAdmin ? 'Dashboard' : 'Account overview'}</NavLink>
        {approvedVoter && <>
          <NavLink to="/voter/elections"><CalendarDays size={20} /> Elections</NavLink>
          <NavLink to="/voter/history"><History size={20} /> Voting history</NavLink>
          <NavLink to="/voter/results"><BarChart3 size={20} /> Results</NavLink>
          <NavLink to="/voter/profile"><UserRound size={20} /> My profile</NavLink>
        </>}
        {approvedAdmin && <>
          <NavLink to="/admin/voters"><Users size={20} /> Voters</NavLink>
          <NavLink to="/admin/elections"><CalendarDays size={20} /> Elections</NavLink>
          <NavLink to="/admin/results"><BarChart3 size={20} /> Results</NavLink>
          <NavLink to="/admin/audit-logs"><FileText size={20} /> Audit logs</NavLink>
          <NavLink to="/admin/system-status"><Activity size={20} /> System status</NavLink>
        </>}
      </nav>
      <div className="sidebar-bottom"><ShieldCheck size={20} /><span>Two-factor authenticated session</span></div>
    </aside>
    <div className="account-main">
      <header className="account-header">
        <div className="mobile-brand"><Brand /></div>
        <div className="header-identity"><CircleUserRound size={31} aria-hidden="true" /><div><strong>{user.fullName}</strong><small>{user.role === 'ADMIN' ? 'Administrator' : 'Voter'}</small></div></div>
        <div className="header-actions"><StatusPill status={user.approvalStatus} /><Button busy={busy} variant="secondary" onClick={async () => { setBusy(true); try { await signOut() } finally { setBusy(false) } }}><LogOut size={17} /> Sign out</Button></div>
      </header>
      <div className="account-content"><Outlet /></div>
      <footer className="account-footer">VoteGuard · Academic prototype</footer>
    </div>
  </div>
}
