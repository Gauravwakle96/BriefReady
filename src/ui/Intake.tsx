import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, FlaskConical, LockKeyhole, ScanText, Settings2, Trash2 } from 'lucide-react'
import { categoryLabels, MAX_REQUEST_LENGTH } from '../domain/model'
import type { Analysis, Category, ProjectInput } from '../domain/model'
import { emptyProject, pottery } from '../domain/sample'
import { Modal } from './common'

export function Intake({ input, setInput, onDone, hasReview }: { input: ProjectInput; setInput: (v: ProjectInput) => void; onDone: (a: Analysis) => void; hasReview: boolean }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<'clear'|'example'|'replace'|null>(null)
  const worker = useRef<Worker | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => () => { worker.current?.terminate() }, [])
  function run() {
    setPending(null); setError(''); setBusy(true)
    function stop() { worker.current?.terminate(); worker.current = null; setBusy(false) }
    try {
      worker.current = new Worker(new URL('../domain/analysis.worker.ts', import.meta.url), { type: 'module' })
      worker.current.onmessage = (event: MessageEvent<{analysis?: Analysis; error?: string}>) => {
        stop()
        if (event.data.analysis) onDone(event.data.analysis)
        else setError(event.data.error || 'Analysis failed. Your input is still here. Try again.')
      }
      worker.current.onerror = () => { stop(); setError('Analysis could not finish. Your input is still here. Try again.') }
      worker.current.postMessage(input)
    } catch { stop(); setError('The local analyser could not start. Reload this page or try a current browser.') }
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!input.text.trim() || input.text.length > MAX_REQUEST_LENGTH) {
      setError(!input.text.trim() ? 'Paste a client request to begin.' : 'Shorten the request to 20,000 characters or less.')
      field.current?.focus(); return
    }
    if (hasReview) setPending('replace'); else run()
  }
  function draft(v: ProjectInput) { setInput({...v}); setError(''); setPending(null); field.current?.focus() }
  return <main id="main" className="shell single-page"><div className="eyebrow accent"><span className="line"/> New brief</div><h1 className="page-title">Start with the request.</h1><p className="page-intro">Paste the original message. Its exact wording stays available throughout the review.</p>
    <form className="intake-form" onSubmit={submit}><fieldset disabled={busy}><div className="form-meta"><label>Project name <small>Optional</small><input value={input.name} maxLength={100} placeholder="e.g. Pottery workshop" onChange={e => setInput({...input, name:e.target.value})}/></label>
      <label>Project category<select value={input.category} onChange={e => setInput({...input, category:e.target.value as Category})}>{Object.entries(categoryLabels).map(([v,label]) => <option key={v} value={v}>{label}</option>)}</select></label></div>
      <div className="field-top"><label htmlFor="request-text">Original client request</label><button type="button" className="text-action" onClick={() => input.text || input.name ? setPending('example') : draft(pottery)}><FlaskConical size={15}/> Load pottery example</button></div>
      <textarea ref={field} id="request-text" value={input.text} aria-describedby="input-help input-count" aria-invalid={!!error} placeholder="Paste the email, chat message or project request here…" onChange={e=> { setInput({...input, text:e.target.value}); setError('') }}/>
      <div className="field-meta"><span id="input-help"><LockKeyhole size={13}/> Processed in this tab. Reload clears your work.</span><span id="input-count">{input.text.length.toLocaleString()} / 20,000</span></div>
      {error && <p role="alert" className="error-text">{error}</p>}
      <div className="intake-actions"><button className="button secondary" type="button" disabled={!input.text && !input.name && input.category === 'auto'} onClick={() => setPending('clear')}><Trash2 size={14}/> Clear input</button>
        <button className="button primary" type="submit">{busy ? <><Settings2 className="spin" size={15}/> Analysing…</> : <><ScanText size={16}/> Analyse request <ArrowRight size={15}/></>}</button></div></fieldset>
      {busy && <div className="loading-block" role="status">Reading your request in this browser…<span/></div>}</form>
      {pending && <Modal title={pending === 'clear' ? 'Clear this input?' : pending === 'example' ? 'Load the example?' : 'Replace the current review?'} close={() => setPending(null)}>
        <p>{pending === 'replace' ? 'Starting this review clears the previous brief, edits and reply history from this tab.' : 'This replaces the text in the input form.'}</p><div className="actions"><button className="button secondary" onClick={()=>setPending(null)}>Cancel</button><button className="button primary" onClick={() => pending === 'replace' ? run() : draft(pending === 'example' ? pottery : emptyProject)}>{pending === 'replace' ? 'Replace and analyse' : pending === 'example' ? 'Load example' : 'Clear input'}</button></div></Modal>}
  </main>
}
