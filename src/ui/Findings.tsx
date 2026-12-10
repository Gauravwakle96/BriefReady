import { useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, FileSearch, ListFilter, MessageSquarePlus, Pencil, Search, TextQuote } from 'lucide-react'
import { canEnterLaunch, citationText, kindLabels, phaseLabels, statusLabels } from '../domain/model'
import type { Citation, Decision, Kind, Phase, Status } from '../domain/model'
import { checkedValue, correctDecision, visibleDecisions } from '../domain/review'
import type { Correction, Review } from '../domain/review'
import { origin, related, typeLabel } from '../domain/output'
import { Badge, EmptyState, Highlight, Modal } from './common'

export type Update = (change: (state: Review) => Review) => void
export type SelectEvidence = (d: Decision, citation?: Citation) => void

export function SourcePanel({ state, selected, citation, edit }: { state: Review; selected?: Decision; citation?: Citation; edit: () => void }) {
  const [choice, setChoice] = useState('')
  const source = state.sources.find(s => s.id === choice) ?? state.sources.find(s => s.id === citation?.sourceId) ?? state.analysis.source
  return <section className="panel source-panel" aria-label="Source viewer"><div className="panel-heading"><div className="panel-title"><TextQuote size={17}/><h2>Source</h2></div><button onClick={edit} className="icon-button" aria-label="Edit original input" title="Edit original input"><Pencil size={15}/></button></div>
    <div className="panel-inner"><label className="mini-label">Source document<select value={source.id} onChange={e=>setChoice(e.target.value)}>{state.sources.map((s,i) => <option key={s.id} value={s.id}>{s.type === 'request' ? 'Original request' : 'Client reply ' + i}</option>)}</select></label>
      <div className="source-sheet" tabIndex={0} aria-label="Source text"><Highlight source={source} citation={citation}/></div>
      <div className="source-meta"><FileSearch size={13}/>{source.text.length} characters · {source.type === 'request' ? 'Original wording' : 'Reply evidence'}</div>
      {selected && <div className="evidence-note"><strong>{selected.label}</strong><p>{citation ? citation.sourceId === source.id ? 'The highlighted words support the selected finding.' : 'Select its source document to see the highlighted words.' : 'This finding has no recorded source quote.'}</p></div>}
    </div></section>
}
function EditFinding({ state, d, update, close }: { state: Review; d: Decision; update: Update; close: () => void }) {
  const [draft, setDraft] = useState<Correction>({ value:checkedValue(state,d), status:d.status, kind:d.kind, phase:d.phase })
  return <Modal title="Correct finding" close={close}><form className="stack-form" onSubmit={e => { e.preventDefault(); update(s => correctDecision(s,d.id,draft)); close() }}>
    <label>Reviewed wording<textarea required value={draft.value} onChange={e=>setDraft({...draft,value:e.target.value})}/></label>
    <div className="form-meta"><label>Status<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value as Status})}>{Object.entries(statusLabels).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
    <label>Category<select value={draft.kind} onChange={e=>setDraft({...draft,kind:e.target.value as Kind})}>{Object.entries(kindLabels).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label></div>
    <label>Phase<select value={draft.phase} onChange={e=>setDraft({...draft,phase:e.target.value as Phase})}>{Object.entries(phaseLabels).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
    <p className="hint">Your changes are labelled as reviewer wording. The original source stays available.</p>
    <div className="actions"><button type="button" className="button secondary" onClick={close}>Cancel</button><button className="button primary" disabled={!draft.value.trim()}><Check size={15}/>Save correction</button></div></form></Modal>
}
export function Findings({ state, update, selected, select, openReply }: {state:Review; update:Update; selected?:Decision; select:SelectEvidence; openReply:(d:Decision)=>void}) {
  const [search,setSearch] = useState('')
  const [filter,setFilter] = useState('all')
  const [edit,setEdit] = useState<Decision|null>(null)
  const [closed,setClosed] = useState('')
  const all = visibleDecisions(state)
  const results = all.filter(d => (filter==='all' || d.status===filter || d.kind===filter || filter==='future' && d.phase!=='launch')
    && (d.label+' '+checkedValue(state,d)+' '+typeLabel(d)+' '+d.citations.map(c=>citationText(c,state.sources)).join(' ')).toLowerCase().includes(search.toLowerCase().trim()))
  return <section className="panel findings-panel" aria-label="Requirements"><div className="panel-heading"><div className="panel-title"><FileSearch size={17}/><h2>Findings</h2></div><span className="count">{all.length}</span></div>
    <div className="find-tools"><label className="search-wrap"><Search size={15}/><input placeholder="Search findings" aria-label="Search findings" value={search} onChange={e=>setSearch(e.target.value)}/></label>
    <label className="filter-wrap"><ListFilter size={15}/><select aria-label="Filter findings" value={filter} onChange={e=>setFilter(e.target.value)}>{Object.entries({all:'All findings',...statusLabels,conflict:'Conflicts',exclusion:'Exclusions',future:'Future phases',conditional:'Conditional'}).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label></div>
    <div className="finding-list">{!results.length && <EmptyState title="No matching findings">Change the search or filter to see more.</EmptyState>}
    {results.map(d => {
      const open = selected?.id===d.id && closed!==d.id
      return <article key={d.id} className={'finding '+(open?'active':'')}><button className="finding-toggle" aria-label={'Inspect '+d.label} aria-expanded={open} onClick={()=>{ setClosed(open?d.id:''); select(d,d.citations[0]) }}>
        <span className="finding-top"><span className="finding-type">{typeLabel(d)}</span><Badge status={d.status}/></span><span className="finding-line">{d.label}<ChevronDown size={15}/></span></button>
        {open && <div className="finding-detail"><strong>{checkedValue(state,d)}</strong><p>{d.explanation}</p><div className="finding-meta">{origin(state,d)} · {canEnterLaunch(d) ? 'Launch checklist' : 'Outside launch checklist'}</div>
          {d.citations.map((c,i)=><button className="quote-link" key={c.sourceId+'-'+c.start} aria-label={'Highlight evidence '+(i+1)+' for '+d.label} onClick={()=>select(d,c)}><TextQuote size={13}/><span>“{citationText(c,state.sources)}”</span><ArrowUpRight size={13}/></button>)}
          {!!related(state,d).length && <p className="hint">Related: {related(state,d).map(other=>other.label).join(', ')}</p>}
          <div className="actions"><button className="text-action" onClick={()=>setEdit(d)}><Pencil size={13}/>Correct finding</button><button className="text-action" onClick={()=>openReply(d)}><MessageSquarePlus size={14}/>Record reply</button></div>
        </div>}</article>
    })}</div>{edit && <EditFinding state={state} d={edit} update={update} close={()=>setEdit(null)}/>}</section>
}
