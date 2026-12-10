import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const raw = await readFile(new URL('../tests/evaluation/requests.json', import.meta.url))
const cases = JSON.parse(raw)
const server = await createServer({ server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'error' })
try {
  const { analyse } = await server.ssrLoadModule('/src/domain/analyse.ts')
  const { canEnterLaunch, citationText } = await server.ssrLoadModule('/src/domain/model.ts')
  const { questions } = await server.ssrLoadModule('/src/domain/questions.ts')
  const tally = { expectedLaunch: 0, foundLaunch: 0, generatedLaunch: 0, unsupportedLaunch: 0, exactCitations: 0, citations: 0,
    blockersInTopThree: 0, requests: cases.length, expectedExclusions: 0, observedExclusions: 0, expectedConflicts: 0, observedConflicts: 0 }
  const results = cases.map(row => {
    const data = analyse({ name: '', category: 'auto', text: row.request })
    const launch = data.decisions.filter(canEnterLaunch).map(d => d.topic)
    const excluded = data.decisions.filter(d => d.kind === 'exclusion' && d.phase === 'launch').map(d => d.topic)
    const conflicts = data.decisions.filter(d => d.kind === 'conflict' && d.phase === 'launch').map(d => d.topic)
    const topThree = questions(data.decisions).map(q => data.decisions.find(d => d.id === q.decisionId).topic)
    const missing = row.launch.filter(t => !launch.includes(t))
    const unsupported = launch.filter(t => !row.launch.includes(t))
    const missingExclusions = row.excluded.filter(t => !excluded.includes(t))
    const missingConflicts = row.conflicts.filter(t => !conflicts.includes(t))
    const blockerFound = row.firstBlockers.some(t => topThree.includes(t))
    tally.expectedLaunch += row.launch.length
    tally.foundLaunch += row.launch.length - missing.length
    tally.generatedLaunch += launch.length
    tally.unsupportedLaunch += unsupported.length
    tally.expectedExclusions += row.excluded.length
    tally.observedExclusions += row.excluded.length - missingExclusions.length
    tally.expectedConflicts += row.conflicts.length
    tally.observedConflicts += row.conflicts.length - missingConflicts.length
    tally.blockersInTopThree += Number(blockerFound)
    const findings = data.decisions.map(d => {
      const quotes = d.citations.map(c => {
        tally.citations++
        const quote = citationText(c,[data.source])
        if (quote && c.sourceId === 'request' && row.request.slice(c.start,c.end) === quote) tally.exactCitations++
        return { start:c.start, end:c.end, quote }
      })
      return { topic:d.topic, value:d.value, status:d.status, kind:d.kind, phase:d.phase, quotes }
    })
    return { ...row, actual:{launch,excluded,conflicts,topThree,findings}, missing, unsupported, missingExclusions, missingConflicts, blockerFound,
      pass: !missing.length && !unsupported.length && !missingExclusions.length && !missingConflicts.length && blockerFound }
  })
  const report = { datasetSha256:createHash('sha256').update(raw).digest('hex'), capturedAt:new Date().toISOString(),
    labelling:'Single-author engineering labels. Independent human adjudication pending.', tally, passed:results.filter(r=>r.pass).length, results }
  if (process.argv[2]) await writeFile(process.argv[2],JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  console.log(JSON.stringify({datasetSha256:report.datasetSha256,passed:report.passed,tally,misses:results.filter(r=>!r.pass).map(r=>({id:r.id,missing:r.missing,unsupported:r.unsupported,blockerFound:r.blockerFound}))},null,2))
} finally { await server.close() }
