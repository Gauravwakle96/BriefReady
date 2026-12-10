import { chromium } from '@playwright/test'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'

const url = process.argv[2] || 'http://127.0.0.1:4178/'
const videoDir = await mkdtemp(join(tmpdir(), 'briefready-demo-'))
const browser = await chromium.launch({ channel: process.env.BRIEFREADY_BROWSER || 'chrome' })
const viewport = { width: 1440, height: 960 }
const context = await browser.newContext({ viewport, permissions: ['clipboard-read','clipboard-write'], recordVideo: { dir:videoDir, size:viewport } })
const page = await context.newPage()
const video = page.video()
const start = Date.now()
const cues = []
const button = name => page.getByRole('button', { name, exact:true })
const tab = name => page.getByRole('navigation', {name:'Workspace views'}).getByRole('button', {name})
const outputs = page.getByRole('region', {name:'Review outputs'})
async function show(at, caption, action) {
  // Pacing is for this recording only. The product and automated tests never wait on these cues.
  await pause(Math.max(0, at * 1000 - (Date.now()-start)))
  if (action) await action()
  cues.push({ time: (Date.now()-start)/1000, caption })
}
try {
  await page.goto(url)
  await show(0, 'BriefReady turns a client message into a brief you can quote.')
  await show(5, 'Start with the original message. You can also paste your own request.', async()=>{
    await page.getByRole('link',{name:'New brief',exact:true}).click()
    await button('Load pottery example').click()
  })
  await show(12, 'The analyser identifies confirmed work, unclear wording and missing decisions.', ()=>button('Analyse request').click())
  await show(17, 'Online payments are excluded at launch. The source panel highlights the exact quote.', ()=>button('Inspect Online payments').click())
  await show(23, 'Only the workshop page, schedule and reservations enter the launch checklist.', ()=>outputs.getByRole('button',{name:'Checklist',exact:true}).click())
  await show(30, 'The first question asks how visitors should reserve. A link and a custom form have different estimates.', ()=>tab(/Client questions/).click())
  await show(37, 'Record the answer under the reservation decision.', async()=>{
    await button('Record client reply').first().click()
    await page.getByRole('textbox',{name:'Client reply',exact:true}).pressSequentially('Use our existing booking link.',{delay:45})
  })
  await show(43, 'Preview shows the before and after, the supporting reply and the missing booking URL.', ()=>button('Preview change').click())
  await show(51, 'Apply resolves the method. The exact URL is now an open question.', ()=>button('Apply change').click())
  await show(56, 'The brief and checklist both use the existing booking link.', async()=>{
    await tab(/^Review$/).click()
    await outputs.getByRole('button',{name:'Checklist',exact:true}).click()
  })
  await show(62, 'Undo restores the previous reservation wording. Other project work stays in place.', ()=>button('Undo').click())
  await show(67, 'Reapply the same answer from the reopened client question.', async()=>{
    await tab(/Client questions/).click()
    await button('Record client reply').first().click()
    await page.getByRole('textbox',{name:'Client reply',exact:true}).fill('Use our existing booking link.')
    await button('Preview change').click()
    await button('Apply change').click()
  })
  await show(74, 'Copy the reviewed brief, including source references, from Project output.', async()=>{
    await tab(/^Review$/).click()
    await outputs.getByRole('button',{name:'Brief',exact:true}).click()
    await button('Copy brief').click()
  })
  await show(80, 'A fresh request uses the same analysis and evidence workflow.', async()=>{
    await page.getByRole('link',{name:'New brief',exact:true}).click()
    await page.getByLabel(/Project name/).fill('Print studio')
    await page.getByLabel('Original client request').fill('Build a portfolio for our print studio. Include a gallery. No contact form at launch.')
    await button('Analyse request').click()
    await button('Replace and analyse').click()
    await button('Inspect Contact form').click()
  })
  await pause(Math.max(0,90000-(Date.now()-start)))
  const duration=(Date.now()-start)/1000
  await context.close()
  await mkdir('public/demo',{recursive:true})
  await video.saveAs('public/demo/walkthrough.webm')
  const stamp = seconds => new Date(Math.round(seconds*1000)).toISOString().slice(11,23)
  const vtt = cues.map((c,i)=>stamp(c.time)+' --> '+stamp(cues[i+1]?.time ?? duration)+'\n'+c.caption).join('\n\n')
  await writeFile('public/demo/captions.vtt','WEBVTT\n\n'+vtt+'\n')
  console.log('Recorded '+Math.round(duration)+' seconds from '+url+' with '+cues.length+' caption cues.')
} finally { await browser.close() }
