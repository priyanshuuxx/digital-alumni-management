import { useEffect,useState } from 'react';
import { api,requestError } from './services/api.js';
export default function Connections({user}) {
  const [rows,setRows]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function load(){try{setRows((await api.get('/connections')).data);setError('');}catch(e){setError(requestError(e));}}
  useEffect(()=>{load();},[]);
  async function act(row,accept){setBusy(true);try{await api[accept?'patch':'delete']('/connections/'+row._id);await load();}catch(e){setError(requestError(e));}finally{setBusy(false);}}
  return <section className="community-page"><h1>Connections</h1>{error&&<p role="alert">{error} <button onClick={load}>Retry</button></p>}
    {rows===null&&!error&&<p>Loading connections…</p>}{rows?.length===0&&<p>Send a connection request from an alumni profile in the directory.</p>}
    {rows?.map(row=>{const fromId=String(row.from?._id ?? row.from?.id ?? row.from ?? '');const incoming=fromId!==String(user.id);return <article className="request-row" key={row._id}><strong>{(incoming?row.from:row.to)?.name || 'Former member'}</strong><span>{row.status}</span>
      {incoming&&row.status==='pending'&&<button disabled={busy} onClick={()=>act(row,true)}>Accept</button>}
      <button disabled={busy} onClick={()=>act(row,false)}>{row.status==='accepted'?'Remove connection':incoming?'Decline':'Cancel request'}</button></article>;})}</section>;
}
