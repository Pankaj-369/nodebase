import type {
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
  WorkflowNodeKind,
} from "./workflow-types";

const nodeKinds: WorkflowNodeKind[] = [
  "leadInput",
  "aiAnalysis",
  "priority",
  "condition",
  "database",
  "notification",
  "task",
  "archive",
  "dataTransform",
  "emailAutomation",
  "executionLogs",
];

export function isWorkflowNodeKind(value: unknown): value is WorkflowNodeKind {
  return (
    typeof value === "string" && nodeKinds.includes(value as WorkflowNodeKind)
  );
}

export function normalizeWorkflowGraph(value: unknown): WorkflowGraph {
  if (!value || typeof value !== "object") {
    return { nodes: [], edges: [] };
  }

  const graph = value as Partial<WorkflowGraph>;
  const nodes = Array.isArray(graph.nodes)
    ? graph.nodes.filter(isWorkflowNode)
    : [];
  const edges = Array.isArray(graph.edges)
    ? graph.edges.filter(isWorkflowEdge)
    : [];

  return { nodes, edges };
}

export function getExecutionOrder(graph: WorkflowGraph) {
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const outgoing = new Map<string, string[]>();

  for (const edge of graph.edges) {
    outgoing.set(edge.source, [
      ...(outgoing.get(edge.source) ?? []),
      edge.target,
    ]);
  }

  const startNode =
    graph.nodes.find((node) => node.data.kind === "leadInput") ??
    graph.nodes[0];
  if (!startNode) return [];

  const ordered: WorkflowNode[] = [];
  const visited = new Set<string>();
  const queue = [startNode.id];

  while (queue.length > 0) {
    const nodeId = queue.shift();
    if (!nodeId || visited.has(nodeId)) continue;

    const node = byId.get(nodeId);
    if (!node) continue;

    visited.add(nodeId);
    ordered.push(node);
    queue.push(...(outgoing.get(nodeId) ?? []));
  }

  return ordered;
}

export function getStartNode(graph: WorkflowGraph) {
  return (
    graph.nodes.find((node) => node.data.kind === "leadInput") ??
    graph.nodes[0] ??
    null
  );
}

export function getNextNodeId(
  graph: WorkflowGraph,
  nodeId: string,
  branch?: "high" | "standard",
) {
  const outgoing = graph.edges.filter((edge) => edge.source === nodeId);
  if (outgoing.length === 0) return null;

  if (branch) {
    const branchEdge = outgoing.find((edge) => edge.sourceHandle === branch);
    if (branchEdge) return branchEdge.target;
  }

  return outgoing[0]?.target ?? null;
}

function isWorkflowNode(value: unknown): value is WorkflowNode {
  if (!value || typeof value !== "object") return false;
  const node = value as WorkflowNode;

  return (
    typeof node.id === "string" &&
    typeof node.position?.x === "number" &&
    typeof node.position?.y === "number" &&
    (node.type === "workflowNode" || typeof node.type === "undefined") &&
    isWorkflowNodeKind(node.data?.kind)
  );
}

function isWorkflowEdge(value: unknown): value is WorkflowEdge {
  if (!value || typeof value !== "object") return false;
  const edge = value as WorkflowEdge;

  return (
    typeof edge.id === "string" &&
    typeof edge.source === "string" &&
    typeof edge.target === "string"
  );
}
