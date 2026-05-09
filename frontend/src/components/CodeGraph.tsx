import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge as FlowEdge,
  type Node as FlowNode,
  type NodeProps,
  type NodeTypes,
} from '@xyflow/react'
import { motion } from 'framer-motion'

import type { DigestEdge, DigestNode, DigestNodeType } from '../types'

interface CodeGraphProps {
  nodes: DigestNode[]
  edges: DigestEdge[]
  selectedNodeId: string | null
  currentTourNodeId: string | null
  tourOrder: string[]
  onNodeSelect: (nodeId: string) => void
}

const nodeTheme: Record<
  DigestNodeType,
  { color: string; icon: string; label: string }
> = {
  entry: { color: '#7c3aed', icon: '📄', label: 'entry' },
  module: { color: '#3b82f6', icon: '📦', label: 'module' },
  util: { color: '#6b7280', icon: '🔧', label: 'util' },
  config: { color: '#10b981', icon: '⚙️', label: 'config' },
  test: { color: '#f59e0b', icon: '🧪', label: 'test' },
}

interface FileNodeData extends Record<string, unknown> {
  label: string
  path: string
  type: DigestNodeType
  isSelected: boolean
  isTourCurrent: boolean
}

function FileNode({ data }: NodeProps<FlowNode<FileNodeData>>) {
  const theme = nodeTheme[data.type]
  const motionAnimation = data.isTourCurrent
    ? {
        scale: [1, 1.03, 1],
        boxShadow: [
          `0 0 0 0 ${theme.color}00`,
          `0 0 0 18px ${theme.color}12`,
          `0 0 0 0 ${theme.color}00`,
        ],
      }
    : { scale: 1, boxShadow: '0 20px 50px rgba(0, 0, 0, 0.24)' }

  return (
    <motion.div
      animate={motionAnimation}
      transition={
        data.isTourCurrent
          ? { repeat: Number.POSITIVE_INFINITY, duration: 1.8, ease: 'easeInOut' }
          : { duration: 0.2 }
      }
      className="min-w-[230px]"
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !border-0 !bg-white/25"
      />
      <div
        className="rounded-2xl border bg-bg-card/95 px-4 py-3 backdrop-blur-xl"
        style={{
          borderColor: data.isSelected ? `${theme.color}dd` : `${theme.color}55`,
          boxShadow: data.isSelected
            ? `0 0 0 1px ${theme.color}aa, 0 0 35px ${theme.color}25`
            : '0 20px 50px rgba(0, 0, 0, 0.24)',
        }}
      >
        <div className="mb-2 flex items-center gap-2">
          <span className="text-sm">{theme.icon}</span>
          <span className="truncate text-sm font-semibold text-white/92">
            {data.label}
          </span>
        </div>
        <div className="truncate font-mono text-[11px] text-white/40">
          {data.path}
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !border-0 !bg-white/25"
      />
    </motion.div>
  )
}

const nodeTypes: NodeTypes = {
  fileNode: FileNode,
}

const horizontalOffsets = [0, -48, 46, -26, 24]

function buildFlowNodes(
  nodes: DigestNode[],
  selectedNodeId: string | null,
  currentTourNodeId: string | null,
  tourOrder: string[],
): FlowNode<FileNodeData>[] {
  const order = new Map<string, number>()
  const baseOrder = tourOrder.length ? tourOrder : nodes.map((node) => node.id)

  baseOrder.forEach((nodeId, index) => {
    order.set(nodeId, index)
  })

  const orderedNodes = [...nodes].sort((left, right) => {
    const leftOrder = order.get(left.id) ?? Number.MAX_SAFE_INTEGER
    const rightOrder = order.get(right.id) ?? Number.MAX_SAFE_INTEGER
    if (leftOrder !== rightOrder) {
      return leftOrder - rightOrder
    }
    return left.label.localeCompare(right.label)
  })

  return orderedNodes.map((node, index) => ({
    id: node.id,
    type: 'fileNode',
    position: {
      x: 180 + horizontalOffsets[index % horizontalOffsets.length],
      y: 36 + index * 136,
    },
    draggable: false,
    selectable: true,
    data: {
      label: node.label,
      path: node.path,
      type: node.type,
      isSelected: selectedNodeId === node.id,
      isTourCurrent: currentTourNodeId === node.id,
    },
  }))
}

function buildFlowEdges(edges: DigestEdge[]): FlowEdge[] {
  return edges.map((edge, index) => ({
    id: `${edge.source}-${edge.target}-${index}`,
    source: edge.source,
    target: edge.target,
    animated: false,
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: 18,
      height: 18,
      color: 'rgba(255, 255, 255, 0.32)',
    },
    style: {
      stroke: 'rgba(255, 255, 255, 0.18)',
      strokeWidth: 1.3,
    },
  }))
}

export function CodeGraph({
  nodes,
  edges,
  selectedNodeId,
  currentTourNodeId,
  tourOrder,
  onNodeSelect,
}: CodeGraphProps) {
  const flowNodes = buildFlowNodes(
    nodes,
    selectedNodeId,
    currentTourNodeId,
    tourOrder,
  )
  const flowEdges = buildFlowEdges(edges)

  return (
    <motion.div
      initial={{ opacity: 0, x: -18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4 }}
      className="surface-card h-full overflow-hidden"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
          <div>
            <div className="text-sm font-semibold text-white/90">
              Project structure
            </div>
            <div className="text-xs text-white/40">
              Navigate imports and follow the digest path.
            </div>
          </div>
          <div className="rounded-full border border-white/8 bg-white/[0.03] px-3 py-1 text-[11px] uppercase tracking-[0.24em] text-white/45">
            {nodes.length} files
          </div>
        </div>
        <div className="min-h-0 flex-1">
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            minZoom={0.35}
            maxZoom={1.4}
            proOptions={{ hideAttribution: true }}
            onNodeClick={(_, node) => onNodeSelect(node.id)}
            nodesDraggable={false}
            nodesConnectable={false}
            className="bg-transparent"
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1.1}
              color="rgba(255,255,255,0.08)"
            />
            <Controls
              showInteractive={false}
              className="!border !border-white/8 !bg-[#101019] !shadow-none"
            />
          </ReactFlow>
        </div>
      </div>
    </motion.div>
  )
}
