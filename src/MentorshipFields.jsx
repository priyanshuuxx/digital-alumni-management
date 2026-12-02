import {useState} from 'react';
import {api,requestError} from './services/api.js';
export function Slots({value,onChange}){
  const [date,setDate]=useState(''),[error,setError]=useState('');
  const upcoming=value.filter(v=>Date.parse(v)>Date.now());
  function add(){
    if(!date||Date.parse(date)<=Date.now()){setError('Choose a future time.');return;}
    onChange([...new Set([...upcoming,new Date(date).toISOString()])].sort());setDate('');setError('');
  }
  return <fieldset className="profile-editor"><legend>Available mentorship appointments</legend><label className="form-field">Appointment time (local)<input type="datetime-local" value={date} onChange={e=>setDate(e.target.value)}/></label><button type="button" onClick={add}>Add appointment</button>{error&&<p role="alert">{error}</p>}<ul>{upcoming.map(v=><li key={v}>{new Date(v).toLocaleString()} <button type="button" onClick={()=>onChange(upcoming.filter(t=>t!==v))}>Remove</button></li>)}</ul></fieldset>;
}
export function Progress({request}){
  const [goal,setGoal]=useState(request.goal||request.topic),[progress,setProgress]=useState(request.progress||''),[message,setMessage]=useState('');
  async function save(e){e.preventDefault();try{await api.patch('/mentorship/requests/'+request._id+'/progress',{goal,progress});setMessage('Progress saved.');}catch(err){setMessage(requestError(err));}}
  return <details><summary>Goals and progress</summary><form onSubmit={save}><label className="form-field">Goal<input required maxLength={300} value={goal} onChange={e=>setGoal(e.target.value)}/></label><label className="form-field">Progress<textarea maxLength={1000} value={progress} onChange={e=>setProgress(e.target.value)}/></label><button>Save progress</button><small role="status">{message}</small></form></details>;
}
