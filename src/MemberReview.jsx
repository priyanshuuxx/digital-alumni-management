import {useEffect,useState} from 'react';
import {api,requestError} from './services/api.js';
export function Resubmit({user,onUpdated}){
  const [institution,setInstitution]=useState(user.institution || ''),[enrollment,setEnrollment]=useState(''),[message,setMessage]=useState('');
  async function submit(event){event.preventDefault();try{const {data}=await api.post('/auth/resubmit',{institution,enrollmentNumber:enrollment});onUpdated(data.user);}catch(e){setMessage(requestError(e));}}
  return <form onSubmit={submit} className="profile-editor"><h2>Resubmit verification</h2><p>{user.verificationNote}</p><label className="form-field">Institution<input required value={institution} onChange={e=>setInstitution(e.target.value)}/></label><label className="form-field">Enrollment number<input value={enrollment} onChange={e=>setEnrollment(e.target.value)}/></label><button>Resubmit for review</button><p role="alert">{message}</p></form>;
}
export function MemberReview(){
  const [page,setPage]=useState(1),[refresh,setRefresh]=useState(0),[data,setData]=useState(null),[error,setError]=useState('');
  useEffect(()=>{const c=new AbortController();api.get('/users/accounts',{params:{page},signal:c.signal}).then(r=>setData(r.data)).catch(e=>{if(!c.signal.aborted)setError(requestError(e));});return ()=>c.abort();},[page,refresh]);
  async function toggle(row){if(!window.confirm((row.suspended?'Restore ':'Suspend ')+row.name+'?'))return;
    try{await api.patch('/users/'+row._id+'/suspension',{suspended:!row.suspended});setRefresh(n=>n+1);setError('');}catch(e){setError(requestError(e));}}
  return <section className="community-page"><h1>Member accounts</h1>{error&&<p role="alert">{error}</p>}{data&&<><div className="table-wrap"><table><thead><tr><th>Name</th><th>Role</th><th>Verification history</th><th>Account</th></tr></thead><tbody>{data.rows.map(row=><tr key={row._id}><td>{row.name}<br/>{row.email}</td><td>{row.role}</td><td>{row.verificationStatus}<details><summary>Review notes</summary>{row.verificationHistory?.map(v=><p key={v._id}>{v.decision} · {new Date(v.at).toLocaleDateString()} {v.note}</p>)}</details></td><td><button onClick={()=>toggle(row)}>{row.suspended?'Restore':'Suspend'}</button></td></tr>)}</tbody></table></div><button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button> Page {page} <button disabled={page*25>=data.total} onClick={()=>setPage(page+1)}>Next</button></>}</section>;
}
