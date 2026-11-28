import { useEffect, useState } from 'react';
import { Bell, BriefcaseBusiness, CalendarDays, GraduationCap, Settings, ShieldCheck, UserRoundCheck, Users } from 'lucide-react';
import { api, requestError } from '../../services/api.js';

const roleTitles = { student: 'Student dashboard', alumni: 'Alumni dashboard', admin: 'Administrator dashboard' };
const dateLabel = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

function DashboardList({ title, items = [], empty, action, onNavigate }) {
  return <section className="dashboard-panel">
    <div className="dashboard-panel-head">
      <h2>{title}</h2>
      {action && <button type="button" className="text-action" onClick={() => onNavigate(action[1])}>{action[0]}</button>}
    </div>
    {items.length ? <ul className="dashboard-list">
      {items.map(({ id, name, detail }) => <li key={id}><strong>{name}</strong>{detail && <span>{detail}</span>}</li>)}
    </ul> : <p className="dashboard-empty">{empty}</p>}
  </section>;
}

function MemberPanels({ user, data, notifications, onNavigate }) {
  const alumni = user.role === 'alumni';
  const fields = [
    ['Name', user.name], ['Department', user.department], ['Graduation year', user.graduationYear], ['Skills', user.skills?.length],
    ...(alumni ? [['Current role', user.jobTitle], ['Professional summary', user.bio]] : [['Career interests', user.careerInterests?.length]]),
  ];
  const missing = fields.filter(([, value]) => !value).map(([field]) => field);
  const completion = Math.round((fields.length - missing.length) / fields.length * 100);
  return <>
    <section className="dashboard-panel profile-progress">
      <div className="dashboard-panel-head">
        <h2>Profile completion</h2>
        <button type="button" className="text-action" onClick={() => onNavigate('profile')}>Edit profile</button>
      </div>
      <div className="profile-progress-count"><strong>{completion}%</strong><progress max="100" value={completion} aria-label="Profile completion" /></div>
      <p>{missing.length ? `Add ${missing.map((field) => field.toLowerCase()).join(', ')}.` : 'Your core profile is complete.'}</p>
    </section>
    <div className="dashboard-grid">
      <DashboardList title={alumni ? 'Incoming mentorship' : 'Your mentorship requests'} empty="No mentorship requests yet." action={['Open mentorship', 'mentorship']} onNavigate={onNavigate}
        items={data.mentorship?.map((row) => ({ id: row._id, name: row.topic, detail: row.status }))} />
      <DashboardList title={alumni ? 'Incoming referrals' : 'Your referral requests'} empty="No referral requests yet." action={['Open career growth', 'career']} onNavigate={onNavigate}
        items={data.referrals?.map((row) => ({ id: row._id, name: row.jobTitle, detail: [row.company, row.status].filter(Boolean).join(' · ') }))} />
      <DashboardList title={alumni ? 'Your open job postings' : 'Recent job opportunities'} empty="No open job postings." action={['Open opportunities', 'opportunities']} onNavigate={onNavigate}
        items={data.jobs?.map((row) => ({ id: row._id, name: row.title, detail: row.company }))} />
      {alumni ? <DashboardList title="Upcoming mentorship sessions" empty="No scheduled sessions." action={['Open mentorship', 'mentorship']} onNavigate={onNavigate}
        items={data.sessions?.map((row) => ({ id: row._id, name: row.topic, detail: dateLabel(row.scheduledAt) }))} /> :
        <DashboardList title="Available mentors" empty="No verified alumni are offering mentorship yet." action={['Find a mentor', 'mentorship']} onNavigate={onNavigate}
          items={data.mentors?.map((row) => ({ id: row._id, name: row.name, detail: [row.jobTitle, row.department].filter(Boolean).join(' · ') }))} />}
      <DashboardList title="Recent notifications" empty={notifications ? 'No recent updates.' : 'Notifications are temporarily unavailable.'}
        items={notifications?.slice(0, 4).map((row) => ({ id: row.id, name: row.title, detail: row.detail }))} />
    </div>
  </>;
}

function AdminPanels({ data, onNavigate }) {
  return <div className="dashboard-grid">
    <DashboardList title="Alumni by department" empty="No department information is available." action={['Open analytics', 'analytics']} onNavigate={onNavigate}
      items={data.byDepartment?.map((row) => ({ id: row.department, name: row.department, detail: String(row.count) }))} />
    <DashboardList title="Employment information" empty="No verified alumni accounts are available."
      items={data.employment?.map((row) => ({ id: row._id, name: row._id, detail: String(row.count) }))} />
    <DashboardList title="Referral activity" empty="No referral requests have been recorded."
      items={data.referrals?.map((row) => ({ id: row._id, name: row._id, detail: String(row.count) }))} />
    <DashboardList title="Recent verification activity" empty="No verification approvals have been recorded." action={['Open verification', 'verification']} onNavigate={onNavigate}
      items={data.recentActivity?.map((row) => ({ id: `${row.createdAt}-${row.detail}`, name: row.detail, detail: dateLabel(row.createdAt) }))} />
  </div>;
}

export default function OverviewPage({ user, onNavigate }) {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const admin = user.role === 'admin';
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([
      api.get('/dashboard', options),
      admin ? null : api.get('/notifications', options).catch(() => null),
    ]).then(([result, notifications]) => {
      if (!controller.signal.aborted) setState({ status: 'ready', data: result.data, notifications: notifications?.data });
    }).catch((error) => {
      if (!controller.signal.aborted) setState({ status: 'error', message: requestError(error) });
    });
    return () => controller.abort();
  }, [admin, attempt, user.id]);

  const metrics = {
    admin: [['Student accounts', 'students', null, GraduationCap], ['Alumni accounts', 'alumniAccounts', 'directory', Users], ['Verified alumni', 'verified', 'verification', ShieldCheck], ['Pending verification', 'pending', 'verification', UserRoundCheck], ['Active mentorship', 'activeMentorship', 'mentorship', Users]],
    alumni: [['Conversations', 'connections', 'messages', Users], ['Mentorship requests', 'pendingMentorship', 'mentorship', UserRoundCheck], ['Referral requests', 'pendingReferrals', 'career', Bell], ['Your open jobs', 'openJobs', 'opportunities', BriefcaseBusiness]],
    student: [['Conversations', 'connections', 'messages', Users], ['Pending mentorship', 'pendingMentorship', 'mentorship', UserRoundCheck], ['Pending referrals', 'pendingReferrals', 'career', BriefcaseBusiness], ['Upcoming events', 'upcomingEvents', 'events', CalendarDays]],
  }[user.role];
  const data = state.data;

  return <div className="community-page dashboard-page">
    <header className="community-page-head">
      <div><h1>{roleTitles[user.role]}</h1><p>Welcome, {user.name}.</p></div>
      <div className="dashboard-actions">
        <button type="button" className="button button-secondary" onClick={() => onNavigate('profile')}><Settings size={15} /> Account settings</button>
        <button type="button" className="button button-primary" onClick={() => onNavigate(admin ? 'verification' : 'directory')}>
          {admin ? <ShieldCheck size={15} /> : <Users size={15} />}{admin ? 'Review alumni' : 'Explore directory'}
        </button>
      </div>
    </header>
    {user.role === 'alumni' && <div className={`verification-banner ${user.verificationStatus}`}>
      <ShieldCheck size={18} /><div><strong>Alumni verification</strong>
      <span>{user.verificationStatus === 'verified' ? 'Verified' : user.verificationStatus === 'rejected' ? user.verificationNote || 'Please contact your administrator to review your submission.' : 'Your request is awaiting administrator review.'}</span></div>
    </div>}
    {state.status === 'loading' && <div className="dashboard-metrics" role="status" aria-label="Loading dashboard">
      {metrics.map(([label]) => <div className="dashboard-skeleton" aria-hidden="true" key={label} />)}
    </div>}
    {state.status === 'error' && <div className="inline-error dashboard-error" role="alert">{state.message}
      <button type="button" className="text-action" onClick={() => { setState({ status: 'loading' }); setAttempt(attempt + 1); }}>Retry</button>
    </div>}
    {data && <>
      <section className="dashboard-metrics" aria-label="Dashboard counts">
        {metrics.map(([label, key, view, Icon]) => {
          const content = <><Icon size={17} aria-hidden="true" /><span>{label}</span><strong>{data.totals[key].toLocaleString()}</strong></>;
          return view ? <button type="button" className="dashboard-metric" key={key} onClick={() => onNavigate(view)}>{content}</button> :
            <article className="dashboard-metric" key={key}>{content}</article>;
        })}
      </section>
      {admin ? <AdminPanels data={data} onNavigate={onNavigate} /> : <MemberPanels user={user} data={data} notifications={state.notifications} onNavigate={onNavigate} />}
      <DashboardList title="Upcoming events" empty="There are no upcoming events." action={['Open events', 'events']} onNavigate={onNavigate}
        items={data.upcoming.map((row) => ({ id: row.id, name: row.title, detail: `${dateLabel(row.date)} · ${row.type} · ${row.status}` }))} />
    </>}
    <footer className="footer"><span>Digital Alumni Management</span><a href="/privacy.html">Privacy & security</a></footer>
  </div>;
}
