import { useEffect, useState } from 'react';
import { ArrowUpRight, BriefcaseBusiness, CalendarDays, GraduationCap, Handshake, Menu, UsersRound } from 'lucide-react';

import { useInstitution } from './Institution.jsx';

const features = [
  { title: 'Alumni directory', Icon: UsersRound, description: 'Find alumni by department, graduation year, company, and location.', action: 'Explore directory', target: 'register' },
  { title: 'Jobs and internships', Icon: BriefcaseBusiness, description: 'Browse opportunities posted by alumni and track your applications.', action: 'Browse openings', target: 'opportunities' },
  { title: 'Mentorship', Icon: Handshake, description: 'Find mentors, request a session, and follow up on your goals.', action: 'Find a mentor', target: 'register' },
  { title: 'Events and reunions', Icon: CalendarDays, description: 'Discover upcoming events and manage your registrations.', action: 'Explore events', target: 'register' },
];

function Brand({ institution }) {
  return <a className="public-brand" href="#top" aria-label="Digital Alumni Management home">
    <span className="public-brand-mark">{institution?.logo ? <img src={institution.logo} alt="" width="28" height="28" style={{ objectFit: 'contain' }} /> : <GraduationCap size={21} />}</span>
    <span>Digital Alumni Management</span>
  </a>;
}

export default function PublicLanding({ onLogin, onRegister }) {
  const { config: institution } = useInstitution();
  const [jobs, setJobs] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/v1/public/opportunities', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Openings unavailable');
        const rows = await response.json();
        if (!Array.isArray(rows)) throw new Error('Unexpected openings');
        setJobs(rows);
        setLoadState('ready');
      })
      .catch(() => { if (!controller.signal.aborted) setLoadState('error'); });
    return () => controller.abort();
  }, [attempt]);

  function scrollTo(id) {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return <div className="public-site" id="top">
    <header className="public-header">
      <Brand institution={institution} />
      <button className="public-menu-toggle" type="button" aria-expanded={menuOpen} aria-label="Toggle navigation" onClick={() => setMenuOpen(!menuOpen)}><Menu size={20} /></button>
      <nav className={`public-nav ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
        <button onClick={() => scrollTo('directory')}>Directory</button>
        <button onClick={() => scrollTo('opportunities')}>Opportunities</button>
        <button onClick={() => scrollTo('mentorship')}>Mentorship</button>
        <button onClick={() => scrollTo('events')}>Events</button>
      </nav>
      <div className="public-header-actions">
        <button className="public-login" onClick={onLogin}>Sign in</button>
        <button className="public-join" onClick={onRegister}>Register</button>
      </div>
    </header>
    <main>
      <section className="public-principles" id="community-works">
        <div className="principles-heading">
          <h1 style={{ fontSize: 28, fontWeight: 600 }}>{institution?.name || 'Digital Alumni Management'}</h1>
          <p>Connect with alumni, arrange mentorship, and find jobs and events.</p>
          <div className="public-hero-actions" style={{ justifyContent: 'center' }}>
            <button className="public-cta" onClick={onRegister}>Create your profile</button>
            <button className="public-quiet-cta" onClick={() => scrollTo('directory')}>Explore the platform</button>
          </div>
        </div>
        <div className="public-feature-grid">
          {features.map(({ title, Icon, description, action, target }, index) => <article key={title} id={['directory', 'jobs', 'mentorship', 'events'][index]} className="public-feature-card">
            <span className="feature-icon blue"><Icon size={19} /></span>
            <h2 style={{ fontSize: 20, fontWeight: 600 }}>{title}</h2>
            <p>{description}</p>
            <button onClick={target === 'register' ? onRegister : () => scrollTo(target)}>{action}</button>
          </article>)}
        </div>
      </section>
      <section className="public-opportunities" id="opportunities">
        <div className="opportunities-intro">
          <h2 style={{ fontSize: 20 }}>Public job openings</h2>
          <p>Apply through the employer’s website or sign in to browse the full board.</p>
          <button className="public-quiet-cta" onClick={onLogin}>Sign in to view all openings</button>
        </div>
        <div className="public-jobs-list" aria-live="polite">
          {loadState === 'loading' && <p>Loading openings…</p>}
          {loadState === 'error' && <div><p>Openings could not be loaded.</p><button className="public-quiet-cta" onClick={() => { setLoadState('loading'); setAttempt(attempt + 1); }}>Retry</button></div>}
          {loadState === 'ready' && !jobs.length && <div className="public-jobs-empty"><BriefcaseBusiness size={18} /><p>No public job openings are available.</p></div>}
          {loadState === 'ready' && jobs.slice(0, 3).map((job) => <article className="public-job-card" key={job._id}>
            <div className="job-company-mark">{job.company?.slice(0,1)}</div>
            <div className="public-job-copy"><span className="public-job-source">{job.sourceName}</span><h3>{job.title}</h3><p>{[job.company, job.location].filter(Boolean).join(' · ')}</p><small>{job.workMode}{job.sourceCheckedAt && ` · checked ${new Date(job.sourceCheckedAt).toLocaleDateString()}`}</small></div>
            {/^https?:\/\//i.test(job.link || '') && <a href={job.link} target="_blank" rel="noreferrer" aria-label={`Apply for ${job.title} at ${job.company}`}><ArrowUpRight size={17} /></a>}
          </article>)}
        </div>
      </section>
      <section className="public-join-banner">
        <div><h2 style={{ fontSize: 20 }}>Student and alumni registration</h2><p>Create an account to access your institution’s directory and services.</p></div>
        <button className="public-cta" onClick={onRegister}>Register</button>
      </section>
    </main>
    <footer className="public-footer"><Brand institution={institution} /><address>{institution?.contactEmail && <a href={`mailto:${institution.contactEmail}`}>{institution.contactEmail}</a>}{institution?.contactPhone && <span> {institution.contactPhone}</span>}</address><button onClick={onLogin}>Member sign in</button></footer>
  </div>;
}
