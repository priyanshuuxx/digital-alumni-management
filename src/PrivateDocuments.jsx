import {useState} from 'react';
import {api,requestError} from './services/api.js';
export default function PrivateDocuments({user}){
  const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  async function upload(event,kind){
    const file=event.target.files[0];event.target.value='';
    if(!file)return;
    if(!file.name.toLowerCase().endsWith('.pdf')||file.size>2097152){setMessage('Choose a PDF smaller than 2 MB.');return;}
    setBusy(true);
    try{await api.put('/documents/'+kind,file,{headers:{'Content-Type':'application/pdf'}});setMessage('Document saved.');}catch(e){setMessage(requestError(e));}finally{setBusy(false);}
  }
  return <section className="password-card"><h2>Private documents</h2><p>Your verification document is available to administrators. Alumni reviewing your active referrals can download your current resume.</p>
    {['verification',...(user.role==='student'?['resume']:[])].map(kind=><label key={kind} className="form-field">Upload {kind} PDF (2 MB maximum)<input type="file" accept="application/pdf" disabled={busy} onChange={e=>upload(e,kind)}/></label>)}<p role="status">{message}</p></section>;
}
