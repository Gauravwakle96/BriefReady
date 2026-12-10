import { analyse } from './analyse'
import type { ProjectInput } from './model'

self.onmessage = (event: MessageEvent<ProjectInput>) => {
  try {
    self.postMessage({ analysis: analyse(event.data) })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'The request could not be analysed.' })
  }
}
