import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, GraduationCap, LockKeyhole, Sparkles } from 'lucide-react';

const roles = [
  { id: 'student', name: 'Student', detail: 'Explore mentors and opportunities' },
  { id: 'alumni', name: 'Alumni', detail: 'Share advice, jobs, and events' },
  { id: 'admin', name: 'Admin', detail: 'Manage your community' },
];

export default function AuthScreen({ onAuthenticated, initialMessage = '', initialMode = 'login', onBack }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student', graduationYear: '', department: '', institution: '', enrollmentNumber: '', company: '', jobTitle: '', location: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialMessage);
  const register = mode === 'register';

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch(`/api/auth/${register ? 'register' : 'login'}`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, graduationYear: form.graduationYear ? Number(form.graduationYear) : undefined }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not sign in.');
      onAuthenticated(data.user);
    } catch (err) { setError(err.message === 'Failed to fetch' ? 'Could not reach the server. Check that the API is running and MongoDB is configured.' : err.message); }
    finally { setBusy(false); }
  }

  function setModeAndClear(nextMode) { setMode(nextMode); setError(''); if(nextMode==='register'&&form.role==='admin')setForm(current=>({...current,role:'student'})); }
  const visibleRoles = register ? roles.filter((role)=>role.id!=='admin') : roles;

  return <div className="auth-shell">
    <aside className="auth-story">
      <div className="auth-brand"><div className="brand-mark"><span>DA</span></div><span className="brand-name">Digital Alumni Portal</span></div>
      <div className="auth-story-copy"><div className="auth-kicker"><Sparkles size={14}/>YOUR COMMUNITY, ALWAYS</div><h1>Where your<br/>next chapter<br/><em>finds its people.</em></h1><p>Students, graduates, and admins building a stronger professional community.</p><div className="auth-community"><div className="auth-avatars"><span>ST</span><span>AL</span><span>AD</span><span>CO</span></div><div><strong>Career connections that keep moving</strong><small>Real advice, job leads, campus-to-career links.</small></div></div></div>
      <div className="auth-story-foot">DIGITAL ALUMNI PORTAL <span>•</span> BUILT FOR EVERY COMMUNITY</div><div className="auth-decoration auth-decoration-a"/><div className="auth-decoration auth-decoration-b"/>
    </aside>
    <main className="auth-panel">
      <div className="auth-mobile-brand"><div className="brand-mark"><span>DA</span></div><span className="brand-name">Digital Alumni Portal</span></div>
      {onBack&&<button className="auth-back-link" onClick={onBack}><ArrowRight size={14}/>Back to community home</button>}
      <div className="auth-card">
        <div className="auth-icon"><LockKeyhole size={19}/></div>
        <div className="auth-heading"><span className="section-overline">DIGITAL ALUMNI PORTAL</span><h2>{register ? 'Create an account' : 'Welcome back.'}</h2><p>{register ? 'Register as a student or alumni.' : 'Choose your account type to sign in.'}</p></div>
        <div className="auth-mode-tabs" role="tablist" aria-label="Account access"><button type="button" role="tab" aria-selected={!register} className={!register?'selected':''} onClick={()=>setModeAndClear('login')}>Sign in</button><button type="button" role="tab" aria-selected={register} className={register?'selected':''} onClick={()=>setModeAndClear('register')}>Register</button></div>
        <div className="auth-role-picker" aria-label="Account type">{visibleRoles.map((role)=><button type="button" key={role.id} className={form.role===role.id?'selected':''} aria-pressed={form.role===role.id} onClick={()=>setForm({...form,role:role.id})}><strong>{role.name}</strong><span>{role.detail}</span></button>)}</div>
        {error && <div className="auth-alert" role="alert">{error}</div>}
        <form onSubmit={submit} className="auth-form">
          {register && <label className="form-field">Full name<input autoComplete="name" required minLength={2} maxLength={80} value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})} placeholder="Your name"/></label>}
          <label className="form-field">{register&&form.role==='student'?'University email':'Email address'}<input autoComplete="email" required type="email" maxLength={254} value={form.email} onChange={(e)=>setForm({...form,email:e.target.value})} placeholder={register&&form.role==='student'?'you@university.ac.in':'you@example.com'}/></label>
          {register && <div className="auth-row"><label className="form-field">{form.role==='student'?'Expected graduation year':'Graduation year'}<input type="number" min={form.role==='student'?new Date().getFullYear():1950} max={form.role==='student'?new Date().getFullYear()+10:new Date().getFullYear()} required value={form.graduationYear} onChange={(e)=>setForm({...form,graduationYear:e.target.value})} placeholder={form.role==='student'?'e.g. 2028':'e.g. 2020'}/></label><label className="form-field">Department<select required value={form.department} onChange={(e)=>setForm({...form,department:e.target.value})}><option value="">Choose department</option>{['Computer Science','Information Technology','Electronics','Mechanical','Business','Design','Engineering','Psychology','Arts & Humanities','Other'].map((d)=><option key={d}>{d}</option>)}</select></label></div>}
          {register&&<div className="auth-row"><label className="form-field">{form.role==='student'?'Enrollment number':'Former enrollment number'}<input required maxLength={80} value={form.enrollmentNumber} onChange={(e)=>setForm({...form,enrollmentNumber:e.target.value})} placeholder="Your student ID"/></label>{form.role==='alumni'&&<label className="form-field">Institution<input required maxLength={160} value={form.institution} onChange={(e)=>setForm({...form,institution:e.target.value})} placeholder="University or college name"/></label>}</div>}
          {register&&form.role==='alumni'&&<p className="verification-explainer">An administrator will review your graduation and enrollment details before approving your alumni profile.</p>}
          {register&&form.role==='alumni'&&<div className="auth-row"><label className="form-field">Current job title<input maxLength="120" value={form.jobTitle} onChange={(e)=>setForm({...form,jobTitle:e.target.value})} placeholder="Software Engineer"/></label><label className="form-field">Company<input maxLength="120" value={form.company} onChange={(e)=>setForm({...form,company:e.target.value})} placeholder="Your organization"/></label></div>}
          <label className="form-field">Password<div className="password-wrap"><input autoComplete={register?'new-password':'current-password'} required type={showPassword?'text':'password'} minLength={register?10:1} maxLength={128} value={form.password} onChange={(e)=>setForm({...form,password:e.target.value})} placeholder={register?'At least 10 characters':'Enter your password'}/><button type="button" aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>
          {register&&<p className="password-hint">Use at least 10 characters with uppercase, lowercase, and a number.</p>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy?'Please wait…':register?'Create account':`Sign in as ${roles.find((role)=>role.id===form.role)?.name}`} {!busy&&<ArrowRight size={16}/>}</button>
        </form>
        <div className="auth-switch">{register?'Already part of the community?':'New to the community?'} <button onClick={()=>setModeAndClear(register?'login':'register')}>{register?'Sign in':'Create an account'}</button></div>
        <div className="auth-secure"><LockKeyhole size={13}/> Your account is protected with encrypted password storage.</div>
      </div>
      <div className="auth-panel-foot"><span><GraduationCap size={14}/> Alumni Community</span><a href="/privacy.html">Privacy & security</a></div>
    </main>
  </div>;
}
