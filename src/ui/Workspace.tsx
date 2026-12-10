import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, BookOpen, FileSearch, GitBranch, History, Layers, MessageSquareText, RotateCcw, TextQuote } from 'lucide-react'
import { categoryLabels } from '../domain/model'
import type { Citation, Decision } from '../domain/model'
import { canUndo, undoReply, visibleDecisions } from '../domain/review'
import type { Review } from '../domain/review'
import { questions } from '../domain/questions'
import { Findings, SourcePanel } from './Findings'
import type { Update } from './Findings'
import { Outputs } from './Outputs'
import { HistoryList, QuestionList, ReplyStudio, Scope } from './Decisions'

const views = [{id:'review', name:'Review', icon:Layers},{id:'scope',name:'Scope intelligence',icon:GitBranch},{id:'questions',name:'Client questions',icon:MessageSquareText},{id:'history',name:'History',icon:History}] as const
export function Workspace({ state, update, edit, notify }: { state:Review; update:Update; edit:()=>void; notify:(s:string)=>void }) {
  const [view,setView]=useState<typeof views[number]['id']>('review')
  const [panel,setPanel]=useState('findings')
  const [selectedId,setSelectedId]=useState('')
  const [evidence,setEvidence]=useState<Citation>()
  const [pick,setPick]=useState(0)
  const [replyId,setReplyId]=useState('')
  const holder=useRef<HTMLDivElement>(null)
  const all=visibleDecisions(state), selected=all.find(d=>d.id===selectedId)
  const currentEvidence=selected?.citations.find(c=>c.sourceId===evidence?.sourceId && c.start===evidence.start && c.end===evidence.end) ?? selected?.citations[0]
  const reply=all.find(d=>d.id===replyId)
  const lastReply=[...state.history].reverse().find(h=>canUndo(state,h))
  const [showUpdate,setShowUpdate]=useState(false)
  useEffect(()=>{
    const mark=holder.current?.querySelector('.source-sheet mark')
    const box=holder.current?.querySelector('.source-sheet')
    if (mark instanceof HTMLElement && box instanceof HTMLElement && box.clientHeight) {
      const b=box.getBoundingClientRect(), m=mark.getBoundingClientRect()
      if (m.top < b.top || m.bottom > b.bottom) box.scrollTop += m.top-b.top-box.clientHeight/3
    }
  },[pick,panel,currentEvidence])
  function select(d:Decision,c?:Citation) {
    setSelectedId(d.id);setEvidence(c);setPick(p=>p+1)
    if(view!=='review') {setView('review');setPanel('findings')}
  }
  function notice(message:string) {notify(message);setShowUpdate(true)}
  return <main id="main" className="workspace shell"><a className="breadcrumb" href="#dashboard"><ArrowLeft size={13}/>Dashboard</a>
    <div className="workspace-head"><div><div className="eyebrow accent"><span className="line"/> Project workspace</div><h1 className="workspace-title">{state.analysis.input.name.trim()||'Untitled project'}</h1></div>
      <div className="workspace-meta"><span className="live-dot"/> In this tab <span className="meta-divider"/> {categoryLabels[state.analysis.category]}</div></div>
    <nav className="workspace-tabs" aria-label="Workspace views">{views.map(v=><button aria-current={view===v.id?'page':undefined} key={v.id} onClick={()=>setView(v.id)}><v.icon size={15}/>{v.name}{v.id==='questions'&&<span>{questions(all).length}</span>}</button>)}</nav>
    {showUpdate && lastReply && <div className="update-banner"><span>{lastReply.title}</span><button className="text-action" onClick={()=>{update(s=>undoReply(s,lastReply.seq));notify('Client reply undone. Previous wording restored.')}}><RotateCcw size={14}/>Undo</button></div>}
    {view==='review' ? <><nav className="panel-switch" aria-label="Review panels">{[{id:'source',l:'Source',icon:TextQuote},{id:'findings',l:'Findings',icon:FileSearch},{id:'output',l:'Output',icon:BookOpen}].map(v=><button key={v.id} aria-pressed={panel===v.id} onClick={()=>setPanel(v.id)}><v.icon size={14}/>{v.l}</button>)}</nav>
      <div className={'workspace-grid show-'+panel} ref={holder}><SourcePanel key={pick} state={state} selected={selected} citation={currentEvidence} edit={edit}/>
        <Findings state={state} update={update} selected={selected} select={select} openReply={d=>setReplyId(d.id)}/>
        <Outputs state={state} update={update} select={(d,c)=>{select(d,c);setPanel('source')}} notify={notify}/></div></>:
      view==='scope'?<Scope state={state} select={select}/>:view==='questions'?<QuestionList state={state} update={update} openReply={d=>setReplyId(d.id)} notify={notify}/>:<HistoryList state={state} update={update} notify={notify}/>}
    {reply && <ReplyStudio state={state} target={reply} update={update} close={()=>setReplyId('')} notify={notice}/>}</main>
}
