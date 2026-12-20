import { ArrowRight, BadgeCheck, Vote, KeyRound, ShieldCheck, Smartphone, UserCheck } from 'lucide-react'
import { LinkButton } from '../components/ui.jsx'
import { useAuth } from '../auth/AuthContext.jsx'
import { homeFor } from '../auth/policy.js'

const steps = [
  { icon: KeyRound, title: 'Create your account', description: 'Register with your student ID and email.' },
  { icon: Smartphone, title: 'Secure your account', description: 'Connect a time-based authenticator and verify your identity.' },
  { icon: UserCheck, title: 'Receive approval', description: 'An administrator reviews your registration.' },
  { icon: Vote, title: 'Cast your vote', description: 'Participate in elections for which you are eligible.' },
]
export default function LandingPage() {
  const { user } = useAuth()
  return <div className="landing">
    <section className="hero">
      <div className="hero-copy">
        <div className="hero-label"><span /> Institutional elections</div>
        <h1>Secure access.<br /><span>Confident voting.</span></h1>
        <p>A voting portal for college and institutional elections. Verify your account, participate in eligible elections and view published results.</p>
        <div className="hero-actions">
          <LinkButton to={user ? homeFor(user) : '/login'}>{user ? 'Open my account' : 'Sign in'} <ArrowRight size={18} /></LinkButton>
          {!user && <LinkButton to="/register" variant="secondary">Create voter account</LinkButton>}
        </div>
        <div className="hero-note"><ShieldCheck size={17} /> Two-factor authentication for every account</div>
      </div>
      <div className="hero-visual" aria-label="Voting access requires password, authenticator verification and approval">
        <div className="hero-visual-top"><div className="hero-shield"><ShieldCheck size={41} strokeWidth={1.6} /></div><div><strong>Verified access</strong><p>VoteGuard authentication</p></div></div>
        <div className="hero-process">
          <div><span className="process-icon"><KeyRound size={22} /></span><span><strong>Account password</strong><small>First factor</small></span></div>
          <div className="connector" />
          <div><span className="process-icon"><Smartphone size={22} /></span><span><strong>Authenticator code</strong><small>Second factor</small></span></div>
          <div className="connector" />
          <div><span className="process-icon process-green"><BadgeCheck size={23} /></span><span><strong>Voter approval</strong><small>Required for election access</small></span></div>
        </div>
      </div>
    </section>
    <section className="how-section">
      <div className="section-heading"><h2>How it works</h2><p>From registration to participating in an election.</p></div>
      <div className="steps-grid">{steps.map(({ icon: Icon, title, description }) => <article className="step-card" key={title}>
        <span className="soft-icon"><Icon size={23} aria-hidden="true" /></span><h3>{title}</h3><p>{description}</p>
      </article>)}</div>
    </section>
    <section className="landing-foot"><div><h2>Already registered?</h2><p>Use your account credentials and current authenticator code to sign in.</p></div><LinkButton to={user ? homeFor(user) : '/login'} variant="secondary">Go to sign in <ArrowRight size={16} /></LinkButton></section>
  </div>
}
