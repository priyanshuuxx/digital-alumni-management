import { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, BriefcaseBusiness, CalendarDays, GraduationCap, Handshake, Menu, Network, Sparkles, UsersRound } from 'lucide-react';

export default function PublicLanding({ onLogin, onRegister }) {
  const [jobs, setJobs] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/public/opportunities').then((response) => response.ok ? response.json() : []).then((data) => {
      if (active && Array.isArray(data)) setJobs(data);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const scrollTo = (id) => {
    setMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return <div className="public-site">
    <header className="public-header">
      <a className="public-brand" href="#top" aria-label="Digital Alumni Management home"><span className="public-brand-mark"><GraduationCap size={21}/></span><span>Digital Alumni<span>Management</span></span></a>
      <button className="public-menu-toggle" type="button" aria-expanded={menuOpen} aria-label="Toggle navigation" onClick={() => setMenuOpen((open) => !open)}><Menu size={20}/></button>
      <nav className={`public-nav ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
        <button onClick={() => scrollTo('community-works')}>The community</button>
        <button onClick={() => scrollTo('opportunities')}>Opportunities</button>
        <button onClick={() => scrollTo('community-works')}>Mentorship & events</button>
      </nav>
      <div className="public-header-actions"><button className="public-login" onClick={onLogin}>Sign in</button><button className="public-join" onClick={onRegister}>Join the network<ArrowRight size={15}/></button></div>
    </header>

    <main id="top">
      <section className="public-hero">
        <div className="public-hero-copy">
          <span className="public-eyebrow"><Sparkles size={14}/> A NETWORK THAT GROWS WITH YOU</span>
          <h1>Your people are part of <em>every next step.</em></h1>
          <p>Meet alumni who remember where they started, find opportunities worth exploring, and keep the best parts of your community close.</p>
          <div className="public-hero-actions"><button className="public-cta" onClick={onRegister}>Build your profile<ArrowRight size={16}/></button><button className="public-quiet-cta" onClick={() => scrollTo('community-works')}>See how it works<ArrowDownRight size={16}/></button></div>
          <div className="public-trust-line"><span className="trust-dot"/> A shared home for students, alumni, and community teams</div>
        </div>
        <div className="public-hero-visual" aria-label="Illustration of a connected alumni network" role="img">
          <div className="network-orbit orbit-outer"/><div className="network-orbit orbit-inner"/><div className="network-center"><span><Network size={24}/></span><strong>Community<br/>in motion</strong></div>
          <div className="network-node node-one"><span>AR</span><small>Advice</small></div><div className="network-node node-two"><span>JS</span><small>New roles</small></div><div className="network-node node-three"><span>MK</span><small>Meetups</small></div><div className="network-node node-four"><span>SP</span><small>Mentors</small></div>
          <div className="network-note note-one"><BriefcaseBusiness size={15}/><span><strong>A warm introduction</strong><small>can open a new door</small></span></div>
          <div className="network-note note-two"><Handshake size={15}/><span><strong>Give advice</strong><small>pass it forward</small></span></div>
          <div className="visual-sparkle sparkle-one">✳</div><div className="visual-sparkle sparkle-two">✦</div>
        </div>
        <div className="hero-bottom-wash"/>
      </section>

      <section className="public-principles" id="community-works">
        <div className="principles-heading"><span className="public-eyebrow">MORE THAN A DIRECTORY</span><h2>Make your alumni network useful, human, and active.</h2><p>One place to reconnect today and make a difference for someone tomorrow.</p></div>
        <div className="public-feature-grid">
          <article className="public-feature-card"><span className="feature-icon sage"><UsersRound size={19}/></span><span className="feature-index">01 / RECONNECT</span><h3>Find the people behind the paths</h3><p>Search alumni by institution, class, field, and location. Send a thoughtful message when an alum has joined the network.</p><button onClick={onRegister}>Explore your network<ArrowRight size={14}/></button></article>
          <article className="public-feature-card"><span className="feature-icon clay"><BriefcaseBusiness size={19}/></span><span className="feature-index">02 / GROW</span><h3>Turn experience into opportunity</h3><p>Alumni share jobs, internships, and workplace visits. Students apply or ask for a place, then track the response.</p><button onClick={() => scrollTo('opportunities')}>Browse real listings<ArrowRight size={14}/></button></article>
          <article className="public-feature-card"><span className="feature-icon lavender"><Handshake size={19}/></span><span className="feature-index">03 / GIVE BACK</span><h3>Make time for the next class</h3><p>Offer mentorship, answer a career question, or host a campus-to-workplace visit through your community.</p><button onClick={onRegister}>Take part<ArrowRight size={14}/></button></article>
          <article className="public-feature-card"><span className="feature-icon blue"><CalendarDays size={19}/></span><span className="feature-index">04 / GATHER</span><h3>Keep the community in motion</h3><p>Share meetups and reunions, reserve a spot, and keep a record of what your community is building together.</p><button onClick={onRegister}>See community events<ArrowRight size={14}/></button></article>
        </div>
      </section>

      <section className="public-opportunities" id="opportunities">
        <div className="opportunities-intro"><span className="public-eyebrow">A HEAD START FROM THE NETWORK</span><h2>Real roles, straight from the source.</h2><p>Preview official career listings. Apply directly on the employer’s website, then join the community to connect with people who can offer context and advice.</p><button className="public-quiet-cta" onClick={onLogin}>Sign in to see the full board<ArrowUpRight size={15}/></button></div>
        <div className="public-jobs-list">{jobs.length ? jobs.slice(0, 3).map((job) => <article className="public-job-card" key={job._id}><div className="job-company-mark">{job.company?.slice(0,1) || 'C'}</div><div className="public-job-copy"><span className="public-job-source">{job.sourceName || 'Official company listing'}</span><h3>{job.title}</h3><p>{job.company} <span>·</span> {job.location || job.workMode}</p><small>{job.workMode}{job.sourceCheckedAt ? ` · checked ${new Date(job.sourceCheckedAt).toLocaleDateString()}` : ''}</small></div><a href={job.link} target="_blank" rel="noreferrer" aria-label={`Apply for ${job.title} at ${job.company}`}><ArrowUpRight size={17}/></a></article>) : <div className="public-jobs-empty"><BriefcaseBusiness size={18}/><p>Official employer listings will appear here when available.</p></div>}</div>
        <p className="public-job-disclaimer">Job availability can change. Confirm the opening and requirements with the employer before applying.</p>
      </section>

      <section className="public-join-banner"><div><span className="public-eyebrow">YOUR NEXT CHAPTER STARTS HERE</span><h2>Keep good people within reach.</h2><p>Create a profile and help your community stay connected beyond campus.</p></div><button className="public-cta" onClick={onRegister}>Join the network<ArrowRight size={16}/></button><div className="join-banner-leaf leaf-a"/><div className="join-banner-leaf leaf-b"/></section>
    </main>
    <footer className="public-footer"><a className="public-brand" href="#top"><span className="public-brand-mark"><GraduationCap size={19}/></span><span>Digital Alumni<span>Management</span></span></a><span>Built for communities that last beyond graduation.</span><button onClick={onLogin}>Member sign in<ArrowRight size={13}/></button></footer>
  </div>;
}
