import { useState } from 'react'
import { BookOpen, Check, ChevronDown, ListChecks, Pencil, Plus, Quote, RotateCcw, X } from 'lucide-react'
import { canEnterLaunch, PENDING } from '../domain/model'
import type { Decision } from '../domain/model'
import { addManual, checkedValue, editLine, editNote, setChecklistFlag } from '../domain/review'
import type { Review } from '../domain/review'
import { checklist, exportBrief, exportChecklist, lineText, origin, sectionDecisions, sections } from '../domain/output'
import type { Section } from '../domain/output'
import { CopyButton, EmptyState, Modal } from './common'
import type { SelectEvidence, Update } from './Findings'

type Editing = { mode: 'line'|'note'|'add'; id: string; title: string; value: string }
export function Outputs({ state, update, select, notify }: {state:Review; update:Update; select:SelectEvidence; notify:(s:string)=>void}) {
  const [tab,setTab] = useState<'brief'|'checklist'>('brief')
  const [edit,setEdit] = useState<Editing|null>(null)
  const [expanded,setExpanded] = useState<Partial<Record<Section,boolean>>>({Overview:true,Deliverables:true,Features:true})
  const items=checklist(state)
  const last=state.history[state.history.length-1]
  const changedIds = new Set(last.patches?.map(p=>p.id) ?? [])
  function editItem(d:Decision) {setEdit({mode:'line', id:d.id, title:'Edit wording', value:checkedValue(state,d)})}
  function controls(d:Decision) {
    return <span className="line-actions">{!!d.citations.length && <button className="icon-button" aria-label={'Show source for '+d.label} title="Show source" onClick={()=>select(d,d.citations[d.citations.length-1])}><Quote size={13}/></button>}
      {d.status==='confirmed' && <button className="icon-button" aria-label={'Edit '+d.label} title="Edit wording" onClick={()=>editItem(d)}><Pencil size={13}/></button>}</span>
  }
  return <section className="panel outputs-panel" aria-label="Review outputs"><div className="panel-heading"><div className="panel-title"><BookOpen size={17}/><h2>Project output</h2></div></div>
    <div className="segmented"><button aria-pressed={tab==='brief'} onClick={()=>setTab('brief')}><BookOpen size={14}/>Brief</button><button aria-pressed={tab==='checklist'} onClick={()=>setTab('checklist')}><ListChecks size={14}/>Checklist</button></div>
    <div className="output-body" key={tab}>{tab==='brief' ? <><div className="output-head"><h3>Project brief</h3><CopyButton label="Copy brief" value={exportBrief(state)} notify={notify}/></div>
    {sections.map(section=>{
      const lines=sectionDecisions(state,section)
      return <div className="brief-section" key={section}><button className="section-toggle" aria-expanded={!!expanded[section]} onClick={()=>setExpanded({...expanded,[section]:!expanded[section]})}>{section}<ChevronDown size={14}/></button>
        {expanded[section] && <div className="section-body">{!lines.length && !state.notes[section] && <p className="unresolved">{PENDING}</p>}
        {lines.map(d=><div className={'output-row '+(changedIds.has(d.id)?'changed':'')} key={d.id+'-'+(changedIds.has(d.id)?last.seq:'')}><span>{lineText(state,d)}{origin(state,d)!=='Original request' && <small>{origin(state,d)}</small>}</span>{controls(d)}</div>)}
        {state.notes[section] && <p className="reviewer-note">{state.notes[section]} <small>Reviewer note</small></p>}
        <button className="text-action muted" onClick={()=>setEdit({mode:'note',id:section,title:section+' note',value:state.notes[section]??''})}><Pencil size={12}/>{state.notes[section]?'Edit note':'Add note'}</button></div>}</div>
    })}</> : <><div className="output-head"><h3>Launch checklist</h3><CopyButton label="Copy checklist" value={exportChecklist(state)} notify={notify}/></div>
      <p className="hint">{items.filter(d=>state.done[d.id]).length} of {items.length} complete</p>
      {!items.length && <EmptyState title="No launch items yet">Confirm a supported deliverable or add your own item.</EmptyState>}
      {items.map(d=><div key={d.id+'-'+(changedIds.has(d.id)?last.seq:'')} className={'check-row '+(state.done[d.id]?'done ':'')+(changedIds.has(d.id)?'changed':'')}><label><input type="checkbox" checked={!!state.done[d.id]} onChange={e=>{const v=e.target.checked;update(s=>setChecklistFlag(s,d.id,'done',v))}}/><span>{checkedValue(state,d)}<small>{origin(state,d)}</small></span></label><div className="line-actions">{controls(d)}<button className="icon-button" title="Remove from checklist" aria-label={'Remove '+d.label+' from checklist'} onClick={()=>update(s=>setChecklistFlag(s,d.id,'removed',true))}><X size={13}/></button></div></div>)}
      <button className="text-action add-item" onClick={()=>setEdit({mode:'add',id:'',title:'Add a checklist item',value:''})}><Plus size={15}/>Add item</button>
      {state.decisions.filter(d=>canEnterLaunch(d)&&state.removed[d.id]).map(d=><button className="text-action muted removed" key={d.id} onClick={()=>update(s=>setChecklistFlag(s,d.id,'removed',false))}><RotateCcw size={13}/>Restore {d.label}</button>)}
    </>}</div>
    {edit && <Modal title={edit.title} close={()=>setEdit(null)}><form className="stack-form" onSubmit={e=>{e.preventDefault();update(s=>edit.mode==='line'?editLine(s,edit.id,edit.value):edit.mode==='add'?addManual(s,edit.value):editNote(s,edit.id,edit.value));setEdit(null);notify('Reviewer changes saved.')}}><label>Reviewer wording<textarea autoFocus required={edit.mode!=='note'} value={edit.value} onChange={e=>setEdit({...edit,value:e.target.value})}/></label><div className="actions"><button type="button" className="button secondary" onClick={()=>setEdit(null)}>Cancel</button><button className="button primary" disabled={edit.mode!=='note'&&!edit.value.trim()}><Check size={14}/>Save changes</button></div></form></Modal>}
  </section>
}
