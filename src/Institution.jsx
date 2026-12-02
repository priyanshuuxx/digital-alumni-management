import { createContext, useContext, useEffect, useState } from 'react';
import { api, requestError } from './services/api.js';
const Context = createContext(null);
export const useInstitution = () => useContext(Context);
export function InstitutionProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState('');
  function load() { setError(''); api.get('/institution').then(({data}) => setConfig(data)).catch(err => setError(requestError(err))); }
  useEffect(load, []);
  return <Context.Provider value={{ config, setConfig, error, load }}>{children}</Context.Provider>;
}
export function InstitutionSettings() {
  const { config, setConfig, error, load } = useInstitution();
  if (!config) return <p>{error || 'Loading institution settings…'} {error && <button onClick={load}>Retry</button>}</p>;
  return <Editor initial={config} saved={setConfig}/>;
}
function Editor({ initial, saved }) {
  const [draft,setDraft] = useState({...initial, departments:initial.departments.join('\n'), programs:initial.programs.join('\n'), batches:initial.batches.join('\n')});
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const update = (key,value) => setDraft(prev=>({...prev,[key]:value}));
  const list = key => draft[key].split(/\n|,/).map(v=>v.trim()).filter(Boolean);
  async function save(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    try { const {data} = await api.put('/institution',{...draft,departments:list('departments'),programs:list('programs'),batches:list('batches').map(Number)}); saved(data); setMessage('Institution settings saved.'); }
    catch(err) { setMessage(requestError(err)); } finally {setBusy(false);}
  }
  async function logo(file) {
    if (!file) return;
    if(file.type!=='image/png' || file.size>20000) {setMessage('Choose a PNG smaller than 20 KB.');return;}
    const reader=new FileReader();reader.onload=()=>update('logo',reader.result);reader.onerror=()=>setMessage('Could not read the file.');reader.readAsDataURL(file);
  }
  return <section className="community-page"><h1>Institution settings</h1><form className="profile-editor" onSubmit={save}><div className="form-grid profile-fields">
    {Object.entries({name:'Institution name',contactEmail:'Official email',contactPhone:'Official phone'}).map(([key,label])=><label className="form-field" key={key}>{label}<input type={key==='contactEmail'?'email':'text'} value={draft[key]} onChange={e=>update(key,e.target.value)}/></label>)}
    <label className="form-field">Institution logo (PNG, 20 KB)<input type="file" accept="image/png" onChange={e=>logo(e.target.files[0])}/></label>
    {draft.logo && <div><img src={draft.logo} width="48" alt="Institution logo preview"/><button type="button" onClick={()=>update('logo','')}>Remove logo</button></div>}
    {Object.entries({departments:'Departments',programs:'Academic programs',batches:'Graduation batches'}).map(([key,label])=><label key={key} className="form-field">{label} (one per line)<textarea rows="5" required={key==='departments'} value={draft[key]} onChange={e=>update(key,e.target.value)}/></label>)}
    {Object.entries({studentReview:'Require administrator review for new students',alumniEnrollment:'Require enrollment number for alumni'}).map(([key,label])=><label key={key}><input type="checkbox" checked={draft[key]} onChange={e=>update(key,e.target.checked)}/> {label}</label>)}
    </div><button className="button button-primary" disabled={busy}>Save settings</button><p role="status">{message}</p></form></section>;
}
