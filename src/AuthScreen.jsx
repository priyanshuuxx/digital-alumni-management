import { useInstitution } from './Institution.jsx';
import { useState } from 'react';
import { Eye, EyeOff, GraduationCap } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import alumniNetwork from './assets/alumni-network-hero.jpg';
import { api, requestError } from './services/api.js';

const roles = [['student', 'Student'], ['alumni', 'Alumni'], ['admin', 'Administrator']];
const emptyForm = { name: '', email: '', password: '', role: 'student', graduationYear: '', department: '', institution: '', enrollmentNumber: '', company: '', jobTitle: '' };
const copy = {
  login: ['Sign in', 'Use your portal account to access your dashboard.'],
  register: ['Create an account', 'Register as a student or alumnus.'],
  forgot: ['Forgot your password?', 'Enter the email address associated with your account.'],
  reset: ['Reset your password', 'Choose a new password for your account.'],
  verify: ['Verify your email', 'Confirm the email address associated with your account.'],
};

export default function AuthScreen({ mode, initialMessage = '', onAuthenticated, token }) {
  const {config,error:settingsError,load} = useInstitution();
  const departments = config?.departments || [];
  const [form, setForm] = useState(emptyForm);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialMessage);
  const [notice, setNotice] = useState('');
  const navigate = useNavigate();
  const register = mode === 'register';
  const login = mode === 'login';
  const rolePicker = login || register;
  const alumni = form.role === 'alumni';
  const newPassword = register || mode === 'reset';
  const year = new Date().getFullYear();

  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const request = {
        login: ['/auth/login', { email: form.email, password: form.password, role: form.role }],
        register: ['/auth/register', { ...form, graduationYear: Number(form.graduationYear) }],
        forgot: ['/auth/forgot-password', { email: form.email }],
        reset: ['/auth/reset-password', { password: form.password, token }],
        verify: ['/auth/email-verification/confirm', { token }],
      }[mode];
      const { data } = await api.post(...request);
      if (rolePicker) {
        onAuthenticated(data);
        navigate('/workspace', { replace: true });
      } else {
        setNotice(data.message);
        setForm(emptyForm);
      }
    } catch (failure) {
      setError(requestError(failure));
    } finally {
      setBusy(false);
    }
  }

  return <div className="auth-shell portal-auth">
    <aside className="portal-auth-story">
      <img src={alumniNetwork} alt="University students collaborating together" />
      <div className="portal-auth-brand">{config?.logo ? <img style={{position:'static',width:28,height:28,objectFit:'contain'}} alt="" src={config.logo}/> : <GraduationCap size={24} />} {config?.name || 'Digital Alumni Management'}</div>
      <a className="portal-photo-credit" href="https://unsplash.com/license" target="_blank" rel="noreferrer">Photo by Mikael Kristenson · Unsplash License</a>
    </aside>
    <main className="portal-auth-panel">
      <Link className="portal-auth-home" to="/">Back to community home</Link>
      <section className="portal-auth-card" aria-labelledby="auth-heading">
        <h1 id="auth-heading">{copy[mode][0]}</h1>
        <p>{copy[mode][1]}</p>
        {rolePicker && <nav className="portal-auth-tabs" aria-label="Account access">
          <Link to="/login" aria-current={login ? 'page' : undefined}>Sign in</Link>
          <Link to="/register" aria-current={register ? 'page' : undefined}>Register</Link>
        </nav>}
        {register && settingsError && <p role="alert">{settingsError} <button onClick={load}>Retry</button></p>}
        {error && <div className="auth-alert" role="alert">{error}</div>}
        {notice ? <div className="portal-auth-notice" role="status">{notice}</div> :
          (mode === 'reset' || mode === 'verify') && !token ? <div className="auth-alert" role="alert">Open the complete link from your email.</div> :
          <form className="auth-form" onSubmit={submit}>
            {rolePicker && <fieldset className="portal-auth-roles"><legend>Account type</legend>
              <div>{roles.filter(([id]) => !register || id !== 'admin').map(([id, label]) => <label key={id}>
                <input type="radio" name="role" value={id} checked={form.role === id} onChange={set('role')} />{label}
              </label>)}</div>
            </fieldset>}
            {register && <label className="form-field">Full name<input autoComplete="name" required minLength={2} maxLength={80} value={form.name} onChange={set('name')} /></label>}
            {(rolePicker || mode === 'forgot') && <label className="form-field">Email address<input type="email" required autoComplete="email" maxLength={254} value={form.email} onChange={set('email')} /></label>}
            {register && <>
              {config?.programs.length > 0 && <label className="form-field">Academic program<select required value={form.program || ''} onChange={set('program')}><option value="">Choose a program</option>{config.programs.map(p=><option key={p}>{p}</option>)}</select></label>}
              <div className="auth-row">
                <label className="form-field">{alumni ? 'Graduation year' : 'Expected graduation year'}{config?.batches.length ? <select required value={form.graduationYear} onChange={set('graduationYear')}><option value="">Choose a batch</option>{config.batches.filter(n=>alumni?n<=year:n>=year).map(n=><option key={n}>{n}</option>)}</select> : <input required type="number" min={alumni ? 1950 : year} max={alumni ? year : year + 10} value={form.graduationYear} onChange={set('graduationYear')} />}</label>
                <label className="form-field">Department<select required value={form.department} onChange={set('department')}><option value="">Choose a department</option>{departments.map((name) => <option key={name}>{name}</option>)}</select></label>
              </div>
              <div className="auth-row">
                <label className="form-field">{alumni ? (config?.alumniEnrollment ? 'Former enrollment number' : 'Former enrollment number (optional)') : 'Enrollment number'}<input required={!alumni || config?.alumniEnrollment} maxLength={80} value={form.enrollmentNumber} onChange={set('enrollmentNumber')} /></label>
                {alumni && !config?.name && <label className="form-field">Institution<input required minLength={2} maxLength={160} value={form.institution} onChange={set('institution')} /></label>}
              </div>
              {alumni && <>
                <div className="auth-row">
                  <label className="form-field">Job title (optional)<input maxLength={120} value={form.jobTitle} onChange={set('jobTitle')} /></label>
                  <label className="form-field">Company (optional)<input maxLength={120} value={form.company} onChange={set('company')} /></label>
                </div>
                <p>An administrator will review your university details after you register.</p>
              </>}
            </>}
            {(rolePicker || mode === 'reset') && <div>
              <div className="form-field">
                <label htmlFor="auth-password">{mode === 'reset' ? 'New password' : 'Password'}</label>
                <div className="password-wrap"><input id="auth-password" autoComplete={newPassword ? 'new-password' : 'current-password'} required type={showPassword ? 'text' : 'password'}
                  minLength={newPassword ? 10 : 1} maxLength={newPassword ? 72 : 128} aria-describedby={newPassword ? 'password-help' : undefined}
                  value={form.password} onChange={set('password')} />
                  <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                </div>
              </div>
              {newPassword && <small id="password-help">Use at least 10 characters with uppercase, lowercase, and a number.</small>}
            </div>}
            {login && <Link className="portal-auth-link" to="/forgot-password">Forgot password?</Link>}
            <button className="auth-submit" type="submit" disabled={busy || (register && !config)}>{busy ? 'Please wait…' : mode === 'forgot' ? 'Send reset link' : copy[mode][0].replace('?', '')}</button>
          </form>}
        {!rolePicker && <Link className="portal-auth-link portal-auth-return" to="/login">Back to sign in</Link>}
      </section>
      <a className="portal-auth-home" href="/privacy.html">Privacy & security</a>
    </main>
  </div>;
}
