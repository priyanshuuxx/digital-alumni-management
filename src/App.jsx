import {MemberReview,Resubmit} from './MemberReview.jsx';
import PrivateDocuments from './PrivateDocuments.jsx';
import Audit from './Audit.jsx';
import Connections from './Connections.jsx';
import { useInstitution, InstitutionSettings } from './Institution.jsx';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDown, ArrowLeft, ArrowRight, Bell, Bookmark, BriefcaseBusiness, Check, ChevronDown, ChevronRight, CircleHelp, Download, Ellipsis, Filter, GraduationCap, LayoutDashboard, Link2, LogOut, MapPin, Menu, MessageCircle, Plus, Search, Settings, SlidersHorizontal, Sparkles, Users, UserRoundCheck, CalendarDays, X, ShieldCheck, Compass } from 'lucide-react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, requestError } from './services/api.js';

const AuthScreen = lazy(() => import('./AuthScreen.jsx'));
const PublicLanding = lazy(() => import('./PublicLanding.jsx'));
const OverviewPage = lazy(() => import('./features/dashboard/OverviewPage.jsx'));
const AnalyticsPage = lazy(() => import('./CommunityPages.jsx').then((module) => ({ default: module.AnalyticsPage })));
const ConversationsPage = lazy(() => import('./CommunityPages.jsx').then((module) => ({ default: module.ConversationsPage })));
const EventsPage = lazy(() => import('./CommunityPages.jsx').then((module) => ({ default: module.EventsPage })));
const HelpPage = lazy(() => import('./CommunityPages.jsx').then((module) => ({ default: module.HelpPage })));
const MentorshipPage = lazy(() => import('./CommunityPages.jsx').then((module) => ({ default: module.MentorshipPage })));
const OpportunitiesPage = lazy(() => import('./CommunityPages.jsx').then((module) => ({ default: module.OpportunitiesPage })));
const ProfilePage = lazy(() => import('./CommunityPages.jsx').then((module) => ({ default: module.ProfilePage })));
const VerificationPage = lazy(() => import('./CommunityPages.jsx').then((module) => ({ default: module.VerificationPage })));
const CareerPage = lazy(() => import('./CommunityPages.jsx').then((module) => ({ default: module.CareerPage })));

const workspaceViews = ['members','audit','connections','institution', 'overview', 'directory', 'events', 'opportunities', 'messages', 'mentorship', 'career', 'analytics', 'verification', 'help', 'profile'];

const initials = (name = '') => name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();

function DirectoryWorkspace({ user, onLogout, onUserUpdated, emailVerificationEnabled }) {
  const {config} = useInstitution();
  const routerNavigate = useNavigate();
  const { view: workspaceView = 'overview' } = useParams();
  const [alumni, setAlumni] = useState([]);
  const [savedAlumni, setSavedAlumni] = useState(new Set());
  const [search, setSearch] = useState('');
  const searchInputRef = useRef(null);
  const importInputRef = useRef(null);
  const [department, setDepartment] = useState('All departments');
  const [year, setYear] = useState('All years');
  const [activeTab, setActiveTab] = useState('All alumni');
  const [page, setPage] = useState(1);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [selected, setSelected] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [directoryMenuOpen, setDirectoryMenuOpen] = useState(false);
  const [sortBy, setSortBy] = useState('name');
  const [sortDirection, setSortDirection] = useState('asc');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationItems, setNotificationItems] = useState([]);
  const [contactTarget, setContactTarget] = useState(null);
  const [preview,setPreview]=useState(null);
  const [importBusy,setImportBusy]=useState(false);
  const [notice, setNotice] = useState('');
  const apiMode = 'live';
  const [form, setForm] = useState({ name: '', email: '', role: '', company: '', institution: '', graduationYear: new Date().getFullYear(), department: config?.departments[0] || '', location: '', status: 'Connected' });

  const [revision,setRevision]=useState(0);
  const [total,setTotal]=useState(0);
  const [summary,setSummary]=useState({total:0,counts:{},years:[],departments:[],samples:0});
  const [directoryLoading,setDirectoryLoading]=useState(true);
  const pageSize=6;
  const params=useMemo(()=>({search,year:year==='All years'?undefined:year,department:department==='All departments'?undefined:department,status:['All alumni','Saved'].includes(activeTab)?undefined:activeTab,saved:activeTab==='Saved',sort:sortBy,direction:sortDirection}),[search,year,department,activeTab,sortBy,sortDirection]);
  useEffect(()=>{
    const controller=new AbortController();
    api.get('/alumni/summary',{signal:controller.signal}).then(r=>setSummary(r.data)).catch(e=>{if(!controller.signal.aborted)flash(requestError(e));});
    return ()=>controller.abort();
  },[revision]);
  useEffect(()=>{
    if(workspaceView!=='directory')return;
    const controller=new AbortController();
    setDirectoryLoading(true);
    const timer=setTimeout(()=>api.get('/alumni',{params:{...params,page,size:pageSize},signal:controller.signal}).then(({data})=>{
      setAlumni(data.rows);setTotal(data.total);setPage(p=>Math.min(p,Math.max(1,Math.ceil(data.total/pageSize))));
    }).catch(e=>{if(!controller.signal.aborted)flash(requestError(e));}).finally(()=>{if(!controller.signal.aborted)setDirectoryLoading(false);}),200);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[workspaceView,params,page,revision,savedAlumni]);
  useEffect(() => {
    fetch('/api/alumni/saved', { credentials: 'include' })
      .then(async (response) => { if (!response.ok) throw new Error('Could not load saved profiles.'); return response.json(); })
      .then((ids) => setSavedAlumni(new Set(ids.map(String))))
      .catch(() => {});
  }, []);
  useEffect(() => {
    const heartbeat = async () => {
      if(document.hidden)return;
      await fetch('/api/auth/presence', { method: 'POST', credentials: 'include' }).catch(() => {});
      try { const response = await fetch('/api/auth/me', { credentials: 'include' }); if (response.ok) { const data = await response.json(); onUserUpdated(data.user); } } catch { /* Keep the current account snapshot during a network interruption. */ }
    };
    heartbeat();
    const timer = window.setInterval(heartbeat, 30000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (workspaceView !== 'directory') return undefined;
    const refreshPresence = () => {if(!document.hidden)setRevision(n=>n+1);};
    const timer = window.setInterval(refreshPresence, 30000);
    return () => window.clearInterval(timer);
  }, [workspaceView]);
  useEffect(() => {
    function onShortcut(event) { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchInputRef.current?.focus(); } }
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  const pageCount=Math.max(1,Math.ceil(total/pageSize));
  const visible=alumni;
  const connectedCount=summary.counts.Connected||0;
  const yearOptions=summary.years.map(String);

  function flash(message) { setNotice(message); window.setTimeout(() => setNotice(''), 2800); }
  function toggleSort(field) { if (sortBy === field) setSortDirection((current) => current === 'asc' ? 'desc' : 'asc'); else { setSortBy(field); setSortDirection('asc'); } }
  function resetFilters() { setDepartment('All departments'); setYear('All years'); setSearch(''); setActiveTab('All alumni'); setPage(1); setDirectoryMenuOpen(false); }
  function refreshDirectory(){setRevision(n=>n+1);setDirectoryMenuOpen(false);}
  async function removeSampleData() { const samples = alumni.filter((person) => person.recordOrigin === 'sample'); const count = summary.samples; if (!count || !window.confirm(`Remove ${count} illustrative sample profiles? Other alumni records will stay.`)) return; const response = await fetch('/api/alumni/sample-data', { method: 'DELETE', credentials: 'include' }); const data = await response.json(); if (!response.ok) { flash(data.message || 'Could not remove sample data'); return; } const removedIds = new Set(samples.map((person) => String(person._id))); setAlumni((rows) => rows.filter((person) => person.recordOrigin !== 'sample')); setSavedAlumni((current) => new Set([...current].filter((id) => !removedIds.has(id)))); setDirectoryMenuOpen(false); refreshDirectory();flash(`${data.deleted} sample profiles removed`); }
  async function deleteSelected() { if (!selected.length || !window.confirm(`Delete ${selected.length} selected alumni records? This cannot be undone.`)) return; const removed=[]; for (const id of selected) { const response=await fetch(`/api/alumni/${id}`,{method:'DELETE',credentials:'include'}); if(response.ok) removed.push(id); } setAlumni((rows)=>rows.filter((person)=>!removed.includes(person._id)));setSavedAlumni((current)=>new Set([...current].filter((id)=>!removed.includes(id))));refreshDirectory();setSelected([]);flash(`${removed.length} alumni records deleted`); }
  async function toggleNotifications() { if (notificationsOpen) { setNotificationsOpen(false); return; } try { const response=await fetch('/api/notifications',{credentials:'include'}); const data=await response.json(); if(!response.ok) throw new Error(data.message); setNotificationItems(data); } catch(error) { flash(error.message || 'Could not load notifications'); } setNotificationsOpen(true); }
  function parseCsv(text) {
    const rows=[];let row=[],cell='',quoted=false;
    for(let i=0;i<text.length;i++){const char=text[i];if(char==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++;}else if(char==='"'){quoted=!quoted;}else if(char===','&&!quoted){row.push(cell.trim());cell='';}else if((char==='\n'||char==='\r')&&!quoted){if(char==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell='';}else cell+=char;}
    row.push(cell.trim());if(row.some(Boolean))rows.push(row);if(rows.length<2)throw new Error('The CSV needs a header row and at least one alumni record.');
    const keyMap={full_name:'name',alumni_name:'name',class_of:'graduationYear',graduation_year:'graduationYear',graduationyear:'graduationYear',year:'graduationYear',job_title:'role',title:'role',current_role:'role',current_company:'company',city:'location',status:'status'};
    const headers=rows[0].map((header)=>{const key=header.toLowerCase().replace(/[\s-]+/g,'_');return keyMap[key]||key;});
    if(rows.length-1>500)throw new Error('Import up to 500 alumni records at a time.');
    return rows.slice(1).map((values)=>Object.fromEntries(headers.map((header,index)=>[header,values[index]||''])));
  }
  async function importCsv(event) {
    const file=event.target.files?.[0];
    event.target.value='';
    if(!file)return;
    if(!file.name.toLowerCase().endsWith('.csv') || file.size>1024*1024){flash('Choose a CSV file smaller than 1 MB.');return;}
    try {
      const records=parseCsv(await file.text());
      const {data}=await api.post('/alumni/import/preview',{records});
      setPreview({...data,records});
    } catch(error){flash(error.response?.data?.message || error.message);}
  }
  async function confirmImport(){
    setImportBusy(true);
    try{
      const {data}=await api.post('/alumni/import',{records:preview.records});
      setPreview(null);await refreshDirectory();flash(`${data.imported} imported · ${data.skipped} skipped`);
    }catch(error){flash(requestError(error));}finally{setImportBusy(false);}
  }
  function openCreate() { setEditing(null); setForm({ name: '', email: '', role: '', company: '', institution: '', graduationYear: new Date().getFullYear(), department: config?.departments[0] || '', location: '', status: 'Connected' }); setShowForm(true); }
  function openEdit(person) { setEditing(person); setForm({ ...person }); setShowForm(true); }
  function openProfile(person) { setViewing(person); }
  async function saveAlumni(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    if (apiMode === 'live' && user.role === 'admin') {
      try {
        const response = await fetch(editing ? `/api/alumni/${editing._id}` : '/api/alumni', { method: editing ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
        const saved = await response.json(); if (!response.ok) throw new Error(saved.message);
        setAlumni((current) => editing ? current.map((p) => p._id === editing._id ? saved : p) : [saved, ...current]);
      } catch (error) { flash(error.message); return; }
    } else { flash('Only community admins can manage directory records.'); return; }
    refreshDirectory();setShowForm(false); flash(editing ? 'Alumni profile updated' : 'Alumni added to your community');
  }
  async function removePerson(person) {
    if (!window.confirm(`Delete ${person.name}'s alumni record? This cannot be undone.`)) return;
    const response = await fetch(`/api/alumni/${person._id}`, { method: 'DELETE', credentials: 'include' }); if (!response.ok) { flash('Could not delete this profile'); return; }
    setAlumni((current) => current.filter((p) => p._id !== person._id)); setSelected((current) => current.filter((id) => id !== person._id)); setSavedAlumni((current) => { const next = new Set(current); next.delete(String(person._id)); return next; }); flash('Alumni profile deleted');
  }
  async function toggleSaved(person) {
    try {
      const response = await fetch(`/api/alumni/${person._id}/save`, { method: 'POST', credentials: 'include' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Could not update saved profiles.');
      setSavedAlumni((current) => {
        const next = new Set(current);
        if (result.saved) next.add(String(person._id));
        else next.delete(String(person._id));
        return next;
      });
      flash(result.saved ? `${person.name} added to your saved people` : `${person.name} removed from saved people`);
    } catch (error) { flash(error.message); }
  }
  async function exportCsv() {
    const filtered=[];
    try {
      let current=1;
      while(true){
        const {data}=await api.get('/alumni',{params:{...params,page:current++,size:100}});
        filtered.push(...data.rows);
        if(!data.rows.length||filtered.length>=data.total)break;
      }
    } catch(error){flash(requestError(error));return;}
    const columns = ['name', 'email', 'role', 'company', 'graduationYear', 'cohort', 'institution', 'department', 'location', 'status'];
    const csv = [columns.join(','), ...filtered.map((person) => columns.map((key) => `"${String(person[key] ?? '').replace(/^(?=\s*[=+@-]|[\t\r])/, "'").replaceAll('"', '""')}"`).join(','))].join('\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); link.download = 'alumni-directory.csv'; link.click(); URL.revokeObjectURL(link.href); flash('Directory exported as CSV');
  }
  function downloadCsvTemplate() { const csv='name,email,role,company,graduationYear,institution,department,location,status\nSample Alumni,sample@alumni.example,Product Designer,Example Company,2020,Example University,Design,Indore India,Connected\n';const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));link.download='alumni-import-template.csv';link.click();URL.revokeObjectURL(link.href);setDirectoryMenuOpen(false);flash('CSV template downloaded'); }
  function navigate(view) { routerNavigate(view === 'overview' ? '/workspace' : `/workspace/${view}`); setMenuOpen(false); }

  if (user.role === 'student' && ['pending','rejected'].includes(user.verificationStatus)) return <main className="auth-loading"><h1>Student verification</h1><p>{user.verificationStatus === 'pending' ? 'An administrator is reviewing your registration.' : user.verificationNote || 'Contact your institution about your registration.'}</p>{config?.contactEmail && <a href={'mailto:'+config.contactEmail}>{config.contactEmail}</a>}{user.verificationStatus==='rejected'&&<Resubmit user={user} onUpdated={onUserUpdated}/>}<PrivateDocuments user={user}/><button onClick={onLogout}>Sign out</button></main>;
  if (!workspaceViews.includes(workspaceView)) return <RouteNotice heading="Page not found" />;
  if (['verification', 'analytics', 'institution','audit','members'].includes(workspaceView) && user.role !== 'admin') return <RouteNotice heading="Administrator access required" />;
  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><span>DA</span></div><span className="brand-name">digital alumni<span>management</span></span><button className="icon-button mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button></div>
      <div className="workspace"><div className="school-mark">{config?.logo ? <img src={config.logo} width="30" alt="Institution logo"/> : <GraduationCap size={18}/>}</div><div className="workspace-copy"><strong>{config?.name || 'Digital Alumni Management'}</strong><span>Member workspace</span></div></div>
      <div className="nav-label">WORKSPACE</div>
      <nav className="main-nav">
        <button onClick={() => navigate('overview')} className={`nav-item ${workspaceView === 'overview' ? 'active' : ''}`}><LayoutDashboard size={18} />Overview</button>
        <button onClick={() => navigate('directory')} className={`nav-item ${workspaceView === 'directory' ? 'active' : ''}`}><Users size={18} />Alumni directory<span className="nav-count">{summary.total}</span></button>
        <button onClick={() => navigate('opportunities')} className={`nav-item ${workspaceView === 'opportunities' ? 'active' : ''}`}><BriefcaseBusiness size={18} />Jobs & workplace visits</button>
        <button onClick={() => navigate('events')} className={`nav-item ${workspaceView === 'events' ? 'active' : ''}`}><CalendarDays size={18} />Events & reunions</button>
        <button onClick={() => navigate('mentorship')} className={`nav-item ${workspaceView === 'mentorship' ? 'active' : ''}`}><UserRoundCheck size={18} />Mentorship</button>
        <button onClick={() => navigate('career')} className={`nav-item ${workspaceView === 'career' ? 'active' : ''}`}><Compass size={18} />Career growth</button>
        <button className={`nav-item ${workspaceView==='connections'?'active':''}`} onClick={()=>navigate('connections')}><Link2 size={18}/>Connections</button><button onClick={() => navigate('messages')} className={`nav-item ${workspaceView === 'messages' ? 'active' : ''}`}><MessageCircle size={18} />Messages</button>
      </nav>
      <div className="nav-label second-label">ACCOUNT</div>
      <nav className="main-nav">{user.role==='admin'&&<><button className={`nav-item ${workspaceView==='members'?'active':''}`} onClick={() => navigate('members')}><Users size={18}/>Member accounts</button><button className={`nav-item ${workspaceView==='audit'?'active':''}`} onClick={() => navigate('audit')}><Activity size={18}/>Audit history</button><button className="nav-item" onClick={() => navigate('institution')}><Settings size={18}/>Institution settings</button><button onClick={() => navigate('verification')} className={`nav-item ${workspaceView === 'verification' ? 'active' : ''}`}><ShieldCheck size={18} />Alumni verification</button><button onClick={() => navigate('analytics')} className={`nav-item ${workspaceView === 'analytics' ? 'active' : ''}`}><Activity size={18} />Analytics</button></>}<button onClick={() => navigate('profile')} className={`nav-item ${workspaceView === 'profile' ? 'active' : ''}`}><Settings size={18} />My profile</button><button onClick={() => navigate('help')} className={`nav-item ${workspaceView === 'help' ? 'active' : ''}`}><CircleHelp size={18} />Help & guide</button></nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={18} /></div><strong>Need a hand?</strong><p>Reach out to your community administrator for help.</p><button onClick={() => navigate('help')}>Get help <ArrowRight size={14} /></button></div><div className="profile"><div className="profile-avatar">{initials(user.name)}</div><div className="profile-info"><strong>{user.name}</strong><span>{{admin:'Community admin',alumni:'Alumni member',student:'Student member'}[user.role]}</span></div><button className="icon-button" aria-label="Sign out" title="Sign out" onClick={onLogout}><LogOut size={16} /></button></div></div>
    </aside>
    {menuOpen && <button className="scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}
    <main className="main-content">
        <header className="topbar"><button className="icon-button mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={19} /></button><div className="breadcrumb">Community <ChevronRight size={14} /><span>{({members:'Member accounts',audit:'Audit history',connections:'Connections',institution:'Institution settings',overview:'Overview',directory:'Alumni directory',events:'Events & reunions',opportunities:'Jobs & workplace visits',messages:'Messages',mentorship:'Mentorship',career:'Career growth',analytics:'Community analytics',verification:'Alumni verification',profile:'My profile',help:'Help & guide'})[workspaceView]}</span></div><div className="topbar-right"><div className="sync-status live"><span />Secure session</div><div className="notification-wrap"><button className="icon-button notification" aria-label="Notifications" title="Notifications" onClick={toggleNotifications}><Bell size={18} />{notificationItems.length>0&&<i/>}</button>{notificationsOpen&&<div className="notification-popover"><div className="notification-popover-head"><strong>Community updates</strong><button onClick={()=>setNotificationsOpen(false)} aria-label="Close notifications"><X size={14}/></button></div>{notificationItems.length===0?<p className="notification-empty">You’re all caught up. Event reminders and mentorship requests will appear here.</p>:notificationItems.map((item)=><button className="notification-item" key={item.id} onClick={()=>{navigate(item.type==='event'?'events':item.type==='message'?'messages':'mentorship');setNotificationsOpen(false);}}><span className="notification-type">{item.type==='event'?<CalendarDays size={14}/>:item.type==='message'?<MessageCircle size={14}/>:<UserRoundCheck size={14}/>}</span><span><strong>{item.title}</strong><small>{item.detail}</small></span></button>)}<button className="notification-all" onClick={()=>{navigate('messages');setNotificationsOpen(false);}}>Open messages <ArrowRight size={13}/></button></div>}</div><button className="topbar-logout" type="button" onClick={onLogout} aria-label="Log out"><LogOut size={17}/>Log out</button><div className="top-avatar">{initials(user.name)}</div></div></header>
      <div className="page-wrap">
       <input ref={importInputRef} type="file" accept=".csv,text/csv" className="visually-hidden" onChange={importCsv} />
       {workspaceView === 'directory' ? <>
        <section className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" />YOUR COMMUNITY, CONNECTED</div><h1>Alumni directory</h1><p className="subtitle">Get to know the people who make your community extraordinary.</p></div><div className="header-actions">{user.role === 'admin' && <><button className="button button-secondary" onClick={exportCsv}><Download size={16} />Export</button><button className="button button-primary" onClick={openCreate}><Plus size={17} />Add alumni</button></>}</div></section>
        <section className="hero-card"><div className="hero-copy"><div className="hero-label"><Sparkles size={14} />THE ALUMNI COMMUNITY</div><h2>Good things happen<br />when we <em>stay connected.</em></h2><p>Every great connection starts with a hello.<br className="desktop-only" /> Find your people, wherever they are.</p><button onClick={() => { setActiveTab('All alumni'); setSearch(''); document.getElementById('directory')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>Explore the community <ArrowRight size={15} /></button></div><div className="hero-art" aria-hidden="true"><div className="orb orb-one" /><div className="orb orb-two" /><div className="art-ring ring-one" /><div className="art-ring ring-two" /><div className="art-ring ring-three" /><div className="art-sun" /><div className="art-star star-a">✳</div><div className="art-star star-b">✳</div><div className="art-person person-one"><span>OR</span></div><div className="art-person person-two"><span>PB</span></div><div className="art-person person-three"><span>LS</span></div><div className="art-person person-four"><span>DW</span></div><div className="art-pill">✦ &nbsp; {summary.total} profiles</div><div className="art-note"><span>👋</span><div><strong>New connections</strong><small>happen every day</small></div></div></div><div className="hero-bottom-line" /></section>
        <section className="stats-row"><div className="stat-card"><div className="stat-icon stat-icon-green"><Users size={18} /></div><div className="stat-text"><span>Total alumni</span><div><strong>{summary.total.toLocaleString()}</strong><small className="trend neutral">in directory</small></div><small className="stat-caption">across your network</small></div><div className="sparkline sparkline-green"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></div><div className="stat-card"><div className="stat-icon stat-icon-lime"><Link2 size={18} /></div><div className="stat-text"><span>Connected</span><div><strong>{connectedCount.toLocaleString()}</strong><small className="trend neutral">connected</small></div><small className="stat-caption">actively in the community</small></div><div className="sparkline sparkline-lime"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></div><div className="stat-card"><div className="stat-icon stat-icon-peach"><GraduationCap size={18} /></div><div className="stat-text"><span>Represented classes</span><div><strong>{summary.years.length}</strong><small className="trend neutral">across</small></div><small className="stat-caption">years of shared memories</small></div><div className="mini-dots">{Array.from({ length: 25 }).map((_, i) => <i key={i} />)}</div></div></section>
        <section className="directory-section" id="directory"><div className="section-heading"><div><div className="section-overline">PEOPLE & POSSIBILITIES</div><h2>Your people, all in one place<span className="heading-dot">.</span></h2><p>A little catch-up can lead to something big.</p></div><div className="directory-options-wrap"><button className="more-button" onClick={() => setDirectoryMenuOpen((open)=>!open)} aria-label="More directory options" aria-expanded={directoryMenuOpen}><Ellipsis size={19} /></button>{directoryMenuOpen&&<div className="directory-options"><button onClick={refreshDirectory}><Activity size={14}/>Refresh directory</button><button onClick={resetFilters}><Filter size={14}/>Clear search and filters</button>{user.role==='admin'&&<button onClick={downloadCsvTemplate}><Download size={14}/>Download CSV template</button>}{user.role==='admin'&&<button onClick={()=>importInputRef.current?.click()}><Plus size={14}/>Import alumni CSV</button>}{user.role==='admin'&&<button onClick={exportCsv}><Download size={14}/>Export filtered CSV</button>}{user.role==='admin'&&summary.samples>0&&<button className="danger-option" onClick={removeSampleData}><X size={14}/>Remove illustrative sample data</button>}</div>}</div></div>{summary.samples>0&&<div className="sample-data-note"><span>Illustrative sample data</span>These India-based profiles use fictional identities and example email addresses. They are not real or verified alumni.</div>}
          <div className="directory-toolbar"><div className="tabs">{['All alumni', 'Saved', 'Connected', 'Invited', 'Pending', 'Public profile'].map((tab) => <button key={tab} className={`tab ${activeTab === tab ? 'selected' : ''}`} onClick={() => { setActiveTab(tab); setPage(1); }}>{tab}<span>{tab === 'All alumni' ? summary.total : tab === 'Saved' ? savedAlumni.size : (summary.counts[tab]||0)}</span></button>)}</div><div className="toolbar-controls"><label className="search-box"><Search size={16} /><input ref={searchInputRef} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search alumni..." /><kbd>⌘ K</kbd></label><label className="select-box"><Filter size={15} /><select value={department} onChange={(event) => { setDepartment(event.target.value); setPage(1); }}><option>All departments</option>{summary.departments.map((d) => <option key={d}>{d}</option>)}</select><ChevronDown size={14} /></label><label className="select-box year-select"><select value={year} onChange={(event) => { setYear(event.target.value); setPage(1); }}><option>All years</option>{yearOptions.map((y) => <option key={y}>{y}</option>)}</select><ChevronDown size={14} /></label><button className="filter-button" onClick={resetFilters}><SlidersHorizontal size={16} /><span>Reset</span></button></div></div>
          <div className="table-wrap"><table><thead><tr><th className="check-cell">{user.role==='admin'&&<input type="checkbox" aria-label="Select all alumni" checked={visible.length > 0 && visible.every((p) => selected.includes(p._id))} onChange={(event) => setSelected(event.target.checked ? [...new Set([...selected, ...visible.map((p) => p._id)])] : selected.filter((id) => !visible.some((p) => p._id === id)) )} />}</th><th><button className="sort-head" onClick={()=>toggleSort('name')}>ALUMNI <ArrowDown className={sortBy==='name'?`sort-arrow ${sortDirection}`:'sort-arrow'} size={12}/></button></th><th><button className="sort-head" onClick={()=>toggleSort('graduationYear')}>CLASS OF <ArrowDown className={`sort-arrow ${sortBy==='graduationYear'?sortDirection:''}`} size={12}/></button></th><th><button className="sort-head" onClick={()=>toggleSort('company')}>WORKS AT <ArrowDown className={`sort-arrow ${sortBy==='company'?sortDirection:''}`} size={12}/></button></th><th><button className="sort-head" onClick={()=>toggleSort('department')}>DEPARTMENT <ArrowDown className={`sort-arrow ${sortBy==='department'?sortDirection:''}`} size={12}/></button></th><th><button className="sort-head" onClick={()=>toggleSort('location')}>LOCATION <ArrowDown className={`sort-arrow ${sortBy==='location'?sortDirection:''}`} size={12}/></button></th><th>STATUS</th><th /></tr></thead><tbody>{visible.map((person) => <tr key={person._id}><td className="check-cell">{user.role==='admin'&&<input type="checkbox" aria-label={`Select ${person.name}`} checked={selected.includes(person._id)} onChange={(event) => setSelected(event.target.checked ? [...selected, person._id] : selected.filter((id) => id !== person._id))} />}</td><td><button className="person-cell" onClick={() => user.role === 'admin' && person.recordOrigin !== 'public' ? openEdit(person) : openProfile(person)}><span className={`person-avatar ${person.color || 'mint'}`}>{person.avatar || initials(person.name)}</span><span className="person-meta"><strong>{person.name}</strong><small>{person.email || (person.institution ? `${person.institution} · public profile` : 'Public profile')}</small></span></button></td><td><span className="year-value">{person.cohort || person.graduationYear || '—'}</span></td><td><span className="company-cell"><span className="company-mark">{(person.company || 'A')[0]}</span><span><strong>{person.company || 'Independent'}</strong><small>{person.role || 'Alumni'}</small></span></span></td><td><span className="department-pill">{person.department || '—'}</span></td><td><span className="location-cell"><MapPin size={13} />{person.location || '—'}</span></td><td><span className={`status-pill ${person.status.toLowerCase().replaceAll(' ', '-')}`}><i />{person.status}</span><span className={`presence-label ${person.isOnline ? 'online' : 'offline'}`}><i />{person.isOnline ? 'Online' : 'Offline'}</span></td><td><div className="row-actions"><button className={`row-save ${savedAlumni.has(String(person._id)) ? 'saved' : ''}`} onClick={() => toggleSaved(person)} title={savedAlumni.has(String(person._id)) ? 'Remove from saved people' : 'Save this profile'} aria-label={`${savedAlumni.has(String(person._id)) ? 'Remove' : 'Save'} ${person.name} ${savedAlumni.has(String(person._id)) ? 'from' : 'to'} saved people`}><Bookmark size={14}/></button><button className="row-message" onClick={() => { setContactTarget(person); navigate('messages'); }} disabled={!person.userId || String(person.userId) === user.id} title={person.userId ? (String(person.userId) === user.id ? 'This is your own profile' : 'Message this alum') : 'This public profile has not joined the community yet'} aria-label={`Message ${person.name}`}><MessageCircle size={14}/><span>{person.userId ? 'Message' : 'Not joined'}</span></button>{user.role === 'admin' && <>{person.recordOrigin !== 'public' && <button className="row-action" onClick={() => openEdit(person)} title="Edit profile"><Ellipsis size={17} /></button>}<button className="row-delete" onClick={() => removePerson(person)} title="Delete profile"><X size={15} /></button></>}</div></td></tr>)}</tbody></table>{directoryLoading && <p role="status">Loading directory…</p>}{!directoryLoading && visible.length === 0 && <div className="empty-state"><div className="empty-icon"><Search size={19} /></div><strong>{activeTab === 'Saved' ? 'No saved profiles yet' : 'No alumni found'}</strong><span>{activeTab === 'Saved' ? 'Bookmark alumni you want to reconnect with and they’ll be easy to find here.' : user.role === 'admin' ? 'Add alumni records to get started.' : 'Ask your community admin to add alumni records.'}</span></div>}</div>
          <div className="table-footer"><span>Showing <strong>{total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)}</strong> of <strong>{total}</strong> alumni</span>{selected.length > 0 && <span className="selected-count">{selected.length} selected {user.role==='admin'&&<button className="delete-selected" onClick={deleteSelected}>Delete selected</button>}<button onClick={() => setSelected([])}>Clear</button></span>}<div className="pagination"><button disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}><ArrowLeft size={14} />Previous</button><div className="page-numbers">{Array.from({ length: pageCount }).map((_, i) => <button key={i} className={page === i + 1 ? 'current' : ''} onClick={() => setPage(i + 1)}>{i + 1}</button>)}</div><button disabled={page === pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>Next<ArrowRight size={14} /></button></div></div>
        </section>
        <footer className="footer"><span>© 2026 Digital Alumni Management</span><span>Made for the moments that bring us together <span className="footer-heart">♥</span></span><a href="/privacy.html">Privacy & security <ArrowUp /></a></footer>
       </> : workspaceView === 'members' ? <MemberReview/> : workspaceView === 'audit' ? <Audit/> : workspaceView === 'connections' ? <Connections user={user}/> : workspaceView === 'institution' ? <InstitutionSettings/> : workspaceView === 'overview' ? <OverviewPage user={user} onNavigate={navigate} /> : workspaceView === 'events' ? <EventsPage user={user} /> : workspaceView === 'opportunities' ? <OpportunitiesPage user={user} /> : workspaceView === 'messages' ? <ConversationsPage user={user} initialAlumni={contactTarget} onInitialHandled={()=>setContactTarget(null)} /> : workspaceView === 'mentorship' ? <MentorshipPage user={user} onProfile={() => navigate('profile')} /> : workspaceView === 'career' ? <CareerPage user={user} onNavigate={navigate} /> : workspaceView === 'analytics' ? <AnalyticsPage /> : workspaceView === 'verification'&&user.role==='admin' ? <VerificationPage /> : workspaceView === 'help' ? <HelpPage onNavigate={navigate} /> : <ProfilePage user={user} onUpdated={onUserUpdated} emailVerificationEnabled={emailVerificationEnabled} />}
      </div>
    </main>
    {preview && <div className="modal-backdrop"><section role="dialog" aria-modal="true" aria-label="CSV import preview" className="alumni-form"><h2>CSV import preview</h2><p>{preview.ready.length} ready · {preview.errors.length} skipped</p><ul style={{maxHeight:'40vh',overflow:'auto'}}>{preview.errors.map(r=><li key={r.row}>Row {r.row}: {r.message}</li>)}{preview.ready.map(r=><li key={r.row}>Row {r.row}: {r.name} · {r.email}</li>)}</ul><button disabled={importBusy} onClick={()=>setPreview(null)}>Cancel</button><button className="button button-primary" disabled={importBusy || !preview.ready.length} onClick={confirmImport}>Confirm import</button></section></div>}
    {viewing && <div className="modal-backdrop" onMouseDown={(event)=>{if(event.target===event.currentTarget)setViewing(null);}}><section className="alumni-form profile-detail-card"><div className="modal-head"><div><span className="section-overline">ALUMNI COMMUNITY PROFILE</span><h2>{viewing.name}</h2><p>{viewing.role||'Alumni'}{viewing.company?` at ${viewing.company}`:''}</p></div><button className="icon-button" onClick={()=>setViewing(null)} aria-label="Close profile"><X size={18}/></button></div><div className="profile-detail-grid"><div><span>EMAIL</span><strong>{viewing.email || 'Not published'}</strong></div><div><span>CLASS OF</span><strong>{viewing.cohort || viewing.graduationYear || '—'}</strong></div><div><span>DEPARTMENT</span><strong>{viewing.department||'—'}</strong></div><div><span>UNIVERSITY</span><strong>{viewing.institution||'—'}</strong></div><div><span>LOCATION</span><strong>{viewing.location||'—'}</strong></div></div>{viewing.recordOrigin==='sample'&&<div className="sample-profile-note">Illustrative sample profile — fictional person, not a verified alumnus.</div>}{viewing.recordOrigin==='public'&&<div className="public-profile-source">Public profile from {viewing.sourceName||'an institutional source'}{viewing.sourcePublishedYear?` · Published ${viewing.sourcePublishedYear}`:''}{viewing.sourceVerifiedAt?` · Checked ${new Date(viewing.sourceVerifiedAt).toLocaleDateString()}`:''}{viewing.sourceUrl&&<> · <a href={viewing.sourceUrl} target="_blank" rel="noreferrer">View source</a></>}</div>}<div className="modal-actions">{viewing.userId && String(viewing.userId)!==user.id && <button className="button button-primary" onClick={async()=>{try{await api.post('/connections',{userId:viewing.userId});flash('Connection request sent');setViewing(null);}catch(e){flash(requestError(e));}}}>Connect</button>}<button className="button button-secondary" onClick={()=>setViewing(null)}>Close</button><button className={`button ${savedAlumni.has(String(viewing._id))?'button-secondary':'button-primary'}`} onClick={()=>toggleSaved(viewing)}><Bookmark size={14}/>{savedAlumni.has(String(viewing._id))?'Saved':'Save profile'}</button>{viewing.userId&&String(viewing.userId)!==user.id&&<button className="button button-primary" onClick={()=>{setContactTarget(viewing);setViewing(null);navigate('messages');}}>Text alum <MessageCircle size={14}/></button>}{user.role==='admin'&&viewing.recordOrigin!=='public'&&<button className="button button-primary" onClick={()=>{const person=viewing;setViewing(null);openEdit(person);}}>Edit profile</button>}</div></section></div>}
    {showForm && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false); }}><form className="alumni-form" onSubmit={saveAlumni}><div className="modal-head"><div><span className="section-overline">COMMUNITY DIRECTORY</span><h2>{editing ? 'Edit alumni profile' : 'Add an alumnus'}</h2><p>Add a new face to your network.</p></div><button type="button" className="icon-button" onClick={() => setShowForm(false)}><X size={19} /></button></div><div className="form-grid"><label className="form-field full">Full name<input required autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Jordan Lee" /></label><label className="form-field full">Email address<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="jordan@alumni.edu" /></label><label className="form-field full">University or institution<input value={form.institution || ''} onChange={(e) => setForm({ ...form, institution: e.target.value })} placeholder="e.g. IIT Bombay" /></label><label className="form-field">Job title<input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="Product Designer" /></label><label className="form-field">Company<input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} placeholder="Company name" /></label><label className="form-field">Class of<input type="number" min="1950" max="2100" required value={form.graduationYear} onChange={(e) => setForm({ ...form, graduationYear: Number(e.target.value) })} /></label><label className="form-field">Department<select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>{[...new Set([...(config?.departments || []), form.department].filter(Boolean))].map((d) => <option key={d}>{d}</option>)}</select></label><label className="form-field">Location<input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="City, country" /></label><label className="form-field">Status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{['Connected', 'Invited', 'Pending'].map((s) => <option key={s}>{s}</option>)}</select></label></div><div className="modal-actions"><button type="button" className="button button-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="button button-primary" type="submit"><Check size={16} />{editing ? 'Save changes' : 'Add alumni'}</button></div></form></div>}
    {notice && <div className="toast"><span><Check size={15} /></span>{notice}<button onClick={() => setNotice('')}><X size={14} /></button></div>}
  </div>;
}

function ArrowUp() { return <ArrowRight size={13} />; }

function RouteNotice({ heading }) {
  return <main className="auth-loading"><h1>{heading}</h1><Link to="/">Return to the portal</Link></main>;
}

const authRoutes = { login: '/login', register: '/register', forgot: '/forgot-password', reset: '/reset-password', verify: '/verify-email' };
const loading = <div className="auth-loading" role="status">Loading alumni portal…</div>;

export default function App() {
  const [account, setAccount] = useState(null);
  const [checked, setChecked] = useState(false);
  const [authError, setAuthError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const user = account?.user;

  useEffect(() => {
    const controller = new AbortController();
    api.get('/auth/me', { signal: controller.signal }).then(({ data }) => setAccount(data)).catch((error) => {
      if (!controller.signal.aborted && error.response?.status !== 401) setAuthError(requestError(error));
    }).finally(() => { if (!controller.signal.aborted) setChecked(true); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const checkSession = () => {
      if (document.hidden) return;
      api.get('/auth/me', { signal: controller.signal }).then(({ data }) => {
        if (controller.signal.aborted) return;
        setAccount((current) => {
          if (current?.user.id !== data.user.id) return current;
          return current.user.emailVerified === data.user.emailVerified &&
            current.user.verificationStatus === data.user.verificationStatus &&
            current.emailVerificationEnabled === data.emailVerificationEnabled ? current : data;
        });
      }).catch((error) => {
        if (!controller.signal.aborted && error.response?.status === 401) {
          setAccount(null);
          setAuthError(requestError(error));
        }
      });
    };
    const interval = window.setInterval(checkSession, 60000);
    document.addEventListener('visibilitychange', checkSession);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', checkSession);
    };
  }, [user]);

  async function logout() {
    try {
      await api.post('/auth/logout');
      setAccount(null);
      setAuthError('');
      navigate('/login', { replace: true });
    } catch (error) {
      setAuthError(requestError(error));
    }
  }

  function onAuthenticated(data) {
    setAuthError('');
    setAccount(data);
  }

  if (!checked) return loading;
  const token = new URLSearchParams(location.hash.slice(1)).get('token');
  return <>
    {user && authError && <div className="inline-error portal-session-alert" role="alert">{authError}</div>}
    <Suspense fallback={loading}>
      <Routes>
        <Route path="/" element={user ? <Navigate to="/workspace" replace /> :
          <PublicLanding onLogin={() => navigate('/login')} onRegister={() => navigate('/register')} />} />
        {Object.entries(authRoutes).map(([mode, path]) => <Route key={mode} path={path} element={
          user && ['login', 'register'].includes(mode) ? <Navigate to="/workspace" replace /> :
          <AuthScreen key={mode} mode={mode} token={token} initialMessage={mode === 'login' ? authError : ''} onAuthenticated={onAuthenticated} />
        } />)}
        <Route path="/workspace/:view?" element={user ? <DirectoryWorkspace user={user}
          emailVerificationEnabled={account.emailVerificationEnabled} onLogout={logout}
          onUserUpdated={(next) => setAccount((current) => ({ ...current, user: next }))} /> : <Navigate to="/login" replace />} />
        <Route path="*" element={<RouteNotice heading="Page not found" />} />
      </Routes>
    </Suspense>
  </>;
}
