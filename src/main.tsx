import React,{useMemo,useState,useRef,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import data from './companies.json';
import {makeSearch,matchesFilters,MAX_QUERY,type Result,type Company,type Filters,type PreviousNameFilter} from './search';
import {makeDuplicateIndex,selectedRegistration} from './duplicates';
import './style.css';
const search=makeSearch(data);
const previousNameLabels: Record<PreviousNameFilter,string> = {
 all:'All companies', has:'Has previous name', none:'No previous name'
};
const states=[...new Set(data.map(c=>c.state))].sort();
const statuses=[...new Set(data.map(c=>c.status))].sort();
const duplicates=makeDuplicateIndex(data);
const examples=['Aarohan Agro','Everline Foods','U67246MH2007PTC135483'];
const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0});
const date=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
function Icon({name,size=20}:{name:string;size?:number}){const paths:Record<string,React.ReactNode>={
 search:<><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.4 4.4"/></>,
 building:<><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h.01M15 7h.01M9 11h.01M15 11h.01M9 15h.01M15 15h.01M10 21v-3h4v3"/></>,
 filter:<><path d="M4 7h16M7 12h10M10 17h4"/><circle cx="8" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/></>,
 close:<path d="m6 6 12 12M18 6 6 18"/>, copy:<><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>,
 chev:<path d="m9 18 6-6-6-6"/>,check:<path d="m5 12 4 4L19 6"/>, info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7h.01"/></>};return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>}
function ResultCard({r,onCompare}:{r:Result;onCompare:(company:Company,trigger:HTMLButtonElement)=>void}){
 const c=r.company;const group=duplicates(c);const shared=group.length>1;const [copied,setCopied]=useState(false);const [error,setError]=useState(false);
 async function copy(){try{await navigator.clipboard.writeText(c.company_number);setCopied(true);setError(false);setTimeout(()=>setCopied(false),1800)}catch{setError(true)}}
 return <article className="company-card"><div className="card-top"><div className="building"><Icon name="building" size={23}/></div><div className="company-name"><h3>{c.name}</h3><div className="cin"><span>{c.company_number}</span><button className="icon-button" onClick={shared?e=>onCompare(c,e.currentTarget):copy} aria-label={shared?'Compare registrations before copying CIN':copied?'CIN copied':'Copy CIN'} title={shared?'Compare registrations before copying CIN':copied?'Copied':'Copy CIN'}><Icon name={copied?'check':'copy'} size={15}/></button><span role="status">{copied?'Copied':error?'Copy unavailable':''}</span></div></div><span className={'status '+c.status.toLowerCase().replaceAll(' ','-')}><i/>{c.status}</span></div>
 <div className="tags">{r.kind!=='Browse'&&<span className={'match '+r.kind.toLowerCase()}>{r.kind} · {r.match}</span>}{shared&&<span className="duplicate">{group.length} registrations share this name</span>}</div>
 {c.old_name&&<p className="old"><span>Previously</span> {c.old_name}</p>}
 <dl className="details"><div><dt>Registered state</dt><dd>{c.state}</dd></div><div><dt>Incorporated</dt><dd>{date.format(new Date(c.incorporated))}</dd></div><div><dt>Paid-up capital</dt><dd>{currency.format(c.paid_up_capital_inr)}</dd></div></dl>{shared&&<div className="compare-action"><span><Icon name="info" size={17}/> Confirm the CIN to distinguish these companies.</span><button className="compare-button" onClick={e=>onCompare(c,e.currentTarget)}>Compare {group.length} registrations</button></div>}</article>
}
function CompareDialog({company,onClose,filters}:{company:Company;onClose:()=>void;filters:Filters}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [chosen,setChosen]=useState('');
 const [copied,setCopied]=useState(false);
 const [error,setError]=useState(false);
 const group=duplicates(company);
 const selected=selectedRegistration(group,chosen);
 useEffect(()=>{const el=dialog.current;el?.showModal();return()=>{if(el?.open)el.close()}},[]);
 // Close the native modal before restoring focus, so the background is no longer inert.
 function dismiss(){dialog.current?.close();onClose()}
 async function copySelected(){
  if(!selected)return;
  try{await navigator.clipboard.writeText(selected.company_number);setCopied(true);setError(false)}
  catch{setError(true)}
 }
 return <dialog ref={dialog} className="compare-dialog" aria-labelledby="compare-title" onCancel={e=>{e.preventDefault();dismiss()}} onClick={e=>{if(e.target===dialog.current)dismiss()}}>
  <section className="compare-content">
   <div className="compare-head"><div><span className="compare-kicker">Duplicate-name check</span><h2 id="compare-title">Compare registrations</h2><p>{company.name} · {group.length} distinct CINs</p></div><button className="icon-button close-dialog" onClick={dismiss} aria-label="Close comparison"><Icon name="close" size={24}/></button></div>
   <div className="compare-warning"><Icon name="info"/><p><strong>The name alone is not enough.</strong> Match the CIN against your client's documents. State and incorporation date help distinguish records; this is the supplied dataset, not a live registry.</p></div>
   {(filters.state||filters.status||(filters.previousName&&filters.previousName!=='all'))&&<p className="compare-scope">Showing all registrations with this name, including those outside your active search filters.</p>}
   <div className="compare-grid" role="radiogroup" aria-label="Choose the client's registration">
    {group.map(c=>{const outside=!matchesFilters(c,filters);return <label key={c.company_number} className={'compare-card '+(chosen===c.company_number?'chosen':'')}>
     <div className="compare-option"><input type="radio" name="registration" value={c.company_number} checked={chosen===c.company_number} onChange={()=>{setChosen(c.company_number);setCopied(false);setError(false)}}/><strong>{c.state}</strong><span className={'status '+c.status.toLowerCase().replaceAll(' ','-')}><i/>{c.status}</span></div>
     <p className="compare-name">{c.name}</p>
     <dl><div><dt>Unique CIN</dt><dd className="compare-cin">{c.company_number}</dd></div><div><dt>Incorporation date</dt><dd>{date.format(new Date(c.incorporated))}</dd></div><div><dt>Paid-up capital</dt><dd>{currency.format(c.paid_up_capital_inr)}</dd></div>{c.old_name&&<div><dt>Previous name</dt><dd>{c.old_name}</dd></div>}</dl>
     {outside&&<span className="outside-filter">Outside active filters</span>}
    </label>})}
   </div>
   <div className="compare-footer"><div role="status">{selected?<><strong>Selected: {selected.state}</strong><span className="selected-cin">{selected.company_number}</span>{copied&&<span className="copy-feedback">CIN copied</span>}{error&&<span className="copy-feedback">Clipboard unavailable — select and copy the CIN manually.</span>}</>:<span>No registration selected. Choose one after checking its details.</span>}</div><button className="search-button" disabled={!selected||copied} onClick={copySelected}>{copied?'CIN copied':'Copy selected CIN'}</button></div>
  </section>
 </dialog>
}
function App(){
 const [query,setQuery]=useState(''),[state,setState]=useState(''),[status,setStatus]=useState(''),[page,setPage]=useState(1);
 const [previousName,setPreviousName]=useState<PreviousNameFilter>('all');
 const input=useRef<HTMLInputElement>(null);
 const [comparison,setComparison]=useState<Company|null>(null);
 const comparisonTrigger=useRef<HTMLButtonElement|null>(null);
 function openComparison(company:Company,trigger:HTMLButtonElement){
  comparisonTrigger.current=trigger;
  setComparison(company);
 }
 function closeComparison(){
  setComparison(null);
  const trigger=comparisonTrigger.current;
  if(trigger?.isConnected)trigger.focus({preventScroll:true});
  else input.current?.focus();
  comparisonTrigger.current=null;
 }
 const rows=useMemo(()=>search(query,{state,status,previousName}),[query,state,status,previousName]);
 const pages=Math.max(1,Math.ceil(rows.length/12));
 const invalid=query.length>MAX_QUERY;const punctuation=!!query.trim()&&!/[a-z0-9]/i.test(query);
 const update=(value:string)=>{setQuery(value);setPage(1)};
 const reset=()=>{setState('');setStatus('');setPreviousName('all');setPage(1)};
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();input.current?.focus()}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler)},[]);
 return <><header><div className="header-inner"><a className="brand" href="./" aria-label="FileSure company search home"><span className="logo"><svg width="25" height="25" viewBox="0 0 25 25" fill="none"><path d="M5 3h11l4 4v15H5z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="M15 3v6h5M9 13h7M9 17h5" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></span><span>FileSure<small>COMPANY SEARCH</small></span></a><span className="header-label"><span className="online"/> Directory · 600 records</span></div></header>
 <main><section className="hero"><div className="hero-inner"><div className="eyebrow"><span/> COMPANY DIRECTORY</div><h1>Find the right company.</h1><p>Search registered companies by name, previous name or CIN.</p>
 <form className={'search-box '+(invalid?'invalid':'')} onSubmit={e=>{e.preventDefault();input.current?.blur()}}><Icon name="search" size={25}/><input ref={input} value={query} onChange={e=>update(e.target.value)} aria-label="Search company name, previous name or CIN" placeholder="Enter company name or CIN" aria-invalid={invalid||punctuation}/>{query&&<button type="button" className="icon-button" aria-label="Clear search" onClick={()=>{update('');input.current?.focus()}}><Icon name="close"/></button>}<kbd>Ctrl K</kbd><button className="search-button" type="submit">Search</button></form>
 <div className="examples"><span>Try:</span>{examples.map(e=><button key={e} onClick={()=>update(e)}>{e}</button>)}</div></div></section>
 <section className="workspace"><aside><div className="filter-heading"><Icon name="filter"/><h2>Filters</h2><button className="text-button" onClick={reset}>Reset</button></div><label>Registered state<select value={state} onChange={e=>{setState(e.target.value);setPage(1)}}><option value="">All states</option>{states.map(s=><option key={s}>{s}</option>)}</select></label><label>Company status<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label>Previous company name<select value={previousName} onChange={e=>{setPreviousName(e.target.value as PreviousNameFilter);setPage(1)}}><option value="all">{previousNameLabels.all}</option><option value="has">{previousNameLabels.has}</option><option value="none">{previousNameLabels.none}</option></select></label><div className="filter-note"><Icon name="info" size={17}/><p>Company names may be shared. Use the unique CIN to confirm the right registration.</p></div></aside>
 <section className="results" aria-label="Company results"><div className="result-heading"><div><h2>{query.trim()?'Search results':'All companies'}</h2><p role="status">{rows.length} {rows.length===1?'company':'companies'} found{query.trim()&&!invalid?<span> for “{query.length>45?query.slice(0,45)+'…':query}”</span>:null}</p></div><span className="sort">{query.trim()?'Sorted by relevance':'Sorted by name'}</span></div>
 {(state||status||previousName!=='all')&&<div className="active-filters">{state&&<button onClick={()=>{setState('');setPage(1)}}>{state} <Icon name="close" size={14}/></button>}{status&&<button onClick={()=>{setStatus('');setPage(1)}}>{status} <Icon name="close" size={14}/></button>}{previousName!=='all'&&<button onClick={()=>{setPreviousName('all');setPage(1)}}>{previousNameLabels[previousName]} <Icon name="close" size={14}/></button>}</div>}
 {rows.length?<><div className="cards">{rows.slice((page-1)*12,page*12).map(r=><ResultCard key={r.company.company_number} r={r} onCompare={openComparison}/>)}</div><nav className="pagination" aria-label="Result pages"><span>Showing {(page-1)*12+1}–{Math.min(page*12,rows.length)} of {rows.length}</span><div><button disabled={page===1} onClick={()=>{setPage(p=>p-1);document.querySelector('.result-heading')?.scrollIntoView({block:'start'})}}>Previous</button><span>{page} / {pages}</span><button disabled={page===pages} onClick={()=>{setPage(p=>p+1);document.querySelector('.result-heading')?.scrollIntoView({block:'start'})}}>Next</button></div></nav></>:<div className="empty"><div className="empty-icon"><Icon name="search" size={34}/></div><h3>{invalid?'Search is too long':punctuation?'Enter a valid search': 'No matching companies'}</h3><p>{invalid?'Use up to 120 characters.':punctuation?'Enter a company name or alphanumeric CIN.':'Check the spelling, try a shorter name, or broaden your filters.'}</p><button className="outline" onClick={()=>{update('');reset();input.current?.focus()}}>Clear search and filters</button></div>}</section></section></main><footer><span>FileSure Company Search · Assessment directory</span><span>Source: supplied company dataset · Not a live registry</span></footer>{comparison&&<CompareDialog key={comparison.company_number} company={comparison} filters={{state,status,previousName}} onClose={closeComparison}/>}</>
}
createRoot(document.getElementById('root')!).render(<App/>);
