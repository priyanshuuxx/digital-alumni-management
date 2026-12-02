import {useEffect,useState} from 'react';
import {api,requestError} from './services/api.js';
export default function Audit(){
  const [resource,setResource]=useState(''),[page,setPage]=useState(1),[data,setData]=useState(null),[error,setError]=useState('');
  useEffect(()=>{const controller=new AbortController();setError('');setData(null);
    api.get('/audit-logs',{params:{resource,page},signal:controller.signal}).then(r=>setData(r.data)).catch(e=>{if(!controller.signal.aborted)setError(requestError(e));});return ()=>controller.abort();},[page,resource]);
  return <section className="community-page"><h1>Administrative audit history</h1><label>Resource <select value={resource} onChange={e=>{setResource(e.target.value);setPage(1);}}><option value="">All resources</option>{['institution','users','alumni','events','opportunities'].map(r=><option key={r}>{r}</option>)}</select></label>
    {error&&<p role="alert">{error}</p>}{!data&&!error&&<p>Loading records…</p>}{data&&<><div className="table-wrap"><table><thead><tr>{['Time','Administrator','Action','Resource','Record'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{data.rows.map(row=><tr key={row._id}><td>{new Date(row.createdAt).toLocaleString()}</td><td>{row.actor?.name}</td><td>{row.method}</td><td>{row.resource}</td><td>{row.resourceId}</td></tr>)}</tbody></table></div>{!data.total&&<p>No matching administrative actions.</p>}<button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button> Page {page} <button disabled={page*25>=data.total} onClick={()=>setPage(page+1)}>Next</button></>}</section>;
}
