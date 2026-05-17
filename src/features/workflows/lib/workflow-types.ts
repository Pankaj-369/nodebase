import type { Edge, Node } from "@xyflow/react";

export type WorkflowNodeKind =
  | "leadInput"
  | "aiAnalysis"
  | "priority"
  | "condition"
  | "database"
  | "notification"
  | "task"
  | "archive"
  | "dataTransform"
  | "emailAutomation"
  | "executionLogs";
export type ExecutionStatus =
  | "idle"
  | "queued"
  | "running"
  | "success"
  | "failed";

export type WorkflowNodeData = {
  kind: WorkflowNodeKind;
  title: string;
  subtitle: string;
  description: string;
  executionStatus?: ExecutionStatus;
};

export type WorkflowNode = Node<WorkflowNodeData, "workflowNode">;
export type WorkflowEdge = Edge;

export type WorkflowGraph = {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
};

export type ExecutionContext = {
  workflowId: string;
  executionId: string;
  input: Record<string, unknown>;
  payload: Record<string, unknown>;
  analysis?: LeadAnalysis;
  branch?: "high" | "standard";
  leadId?: string;
  notificationId?: string;
  tasks?: GeneratedWorkflowTask[];
};

export type LeadAnalysis = {
  priority: "High" | "Medium" | "Low";
  urgency: string;
  department: string;
  sentiment: string;
  leadScore: number;
  summary: string;
  response: string;
};

export type GeneratedWorkflowTask = {
  title: string;
  owner: string;
  due: string;
};

export type ExecutionLogView = {
  id: string;
  nodeId: string;
  nodeTitle: string;
  nodeKind: WorkflowNodeKind;
  status: ExecutionStatus;
  message: string;
  input?: unknown;
  output?: unknown;
  startedAt: string;
  completedAt: string | null;
};

export type ExecutionView = {
  id: string;
  workflowId: string;
  trigger: string;
  status: ExecutionStatus;
  input?: unknown;
  output?: unknown;
  startedAt: string;
  finishedAt: string | null;
  logs: ExecutionLogView[];
};
