import { useState } from 'react'

import type {
  AskExchange,
  AskResponse,
  DigestNode,
  DigestResponse,
} from '../types'

const API_BASE_URL = 'http://localhost:8000'

function resolveAudioUrl(audioUrl: string): string {
  if (!audioUrl) {
    return ''
  }

  return new URL(audioUrl, API_BASE_URL).toString()
}

function normalizeDigestResponse(data: DigestResponse): DigestResponse {
  return {
    ...data,
    nodes: data.nodes.map((node) => ({
      ...node,
      audio_url: resolveAudioUrl(node.audio_url),
    })),
    summary_audio_url: resolveAudioUrl(data.summary_audio_url),
  }
}

function buildErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  return 'Something went wrong while talking to the API.'
}

export function useDigest() {
  const [projectData, setProjectData] = useState<DigestResponse | null>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isAsking, setIsAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [qaByNode, setQaByNode] = useState<Record<string, AskExchange[]>>({})

  const selectedNode =
    projectData?.nodes.find((node) => node.id === selectedNodeId) ?? null

  async function digestProject(projectPath: string) {
    if (!projectPath.trim()) {
      setError('Project path is required.')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch(`${API_BASE_URL}/api/digest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ project_path: projectPath.trim() }),
      })

      if (!response.ok) {
        const payload = await response.json().catch(() => null)
        throw new Error(payload?.detail ?? 'Digest request failed.')
      }

      const data = normalizeDigestResponse(
        (await response.json()) as DigestResponse,
      )
      setProjectData(data)
      setQaByNode({})
      setSelectedNodeId(data.entry_point ?? data.nodes[0]?.id ?? null)
    } catch (error) {
      setProjectData(null)
      setSelectedNodeId(null)
      setError(buildErrorMessage(error))
      throw error
    } finally {
      setIsLoading(false)
    }
  }

  function selectNode(nodeId: string | null) {
    setSelectedNodeId(nodeId)
  }

  async function askQuestion(
    question: string,
    contextNodeId?: string,
  ): Promise<AskExchange | null> {
    const targetNodeId = contextNodeId ?? selectedNodeId
    if (!targetNodeId) {
      setError('Pick a file before asking a question.')
      return null
    }

    const targetNode =
      projectData?.nodes.find((node) => node.id === targetNodeId) ?? null
    if (!targetNode) {
      setError('The selected file is no longer available.')
      return null
    }

    const cleanQuestion = question.trim()
    if (!cleanQuestion) {
      return null
    }

    setIsAsking(true)
    setError(null)

    try {
      const response = await fetch(`${API_BASE_URL}/api/ask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question: cleanQuestion,
          context_node: targetNode.id,
        }),
      })

      if (!response.ok) {
        const payload = await response.json().catch(() => null)
        throw new Error(payload?.detail ?? 'Ask request failed.')
      }

      const payload = (await response.json()) as AskResponse
      const exchange: AskExchange = {
        id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`,
        question: cleanQuestion,
        answer: payload.answer,
        audioUrl: resolveAudioUrl(payload.audio_url),
      }

      setQaByNode((current) => ({
        ...current,
        [targetNode.id]: [...(current[targetNode.id] ?? []), exchange],
      }))

      return exchange
    } catch (error) {
      setError(buildErrorMessage(error))
      throw error
    } finally {
      setIsAsking(false)
    }
  }

  return {
    projectData,
    selectedNode,
    selectedNodeId,
    isLoading,
    isAsking,
    error,
    qaByNode,
    digestProject,
    selectNode,
    askQuestion,
  }
}

export type UseDigestResult = ReturnType<typeof useDigest>
export type SelectedDigestNode = DigestNode
