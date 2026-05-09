export type DigestNodeType = 'entry' | 'module' | 'util' | 'config' | 'test'
export type DigestLanguage = 'python' | 'javascript' | 'typescript' | 'other'

export interface DigestNode {
  id: string
  label: string
  type: DigestNodeType
  path: string
  code_content: string
  language: DigestLanguage
  explanation: string
  audio_url: string
}

export interface DigestEdge {
  source: string
  target: string
  label: string
}

export interface DigestResponse {
  project_name: string
  nodes: DigestNode[]
  edges: DigestEdge[]
  entry_point: string | null
  tour_order: string[]
  summary: string
  summary_audio_url: string
}

export interface AskResponse {
  answer: string
  audio_url: string
}

export interface AskExchange {
  id: string
  question: string
  answer: string
  audioUrl: string
}
