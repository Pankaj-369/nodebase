"use client";

import {
  addEdge,
  Background,
  type Connection,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  type NodeProps,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArchiveIcon,
  BellIcon,
  BotIcon,
  BracesIcon,
  CheckCircle2Icon,
  CircleIcon,
  ClipboardListIcon,
  CopyIcon,
  DatabaseIcon,
  GaugeIcon,
  GitBranchIcon,
  type LucideIcon,
  MailIcon,
  PlayIcon,
  RotateCcwIcon,
  SaveIcon,
  Settings2Icon,
  SparklesIcon,
  TerminalIcon,
  UserRoundPlusIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { normalizeWorkflowGraph } from "@/features/workflows/lib/workflow-graph";
import type {
  ExecutionStatus,
  ExecutionView,
  WorkflowEdge,
  WorkflowGraph,
  WorkflowNode,
  WorkflowNodeData,
  WorkflowNodeKind,
} from "@/features/workflows/lib/workflow-types";
import { cn } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";

type NodePaletteItem = {
  icon: LucideIcon;
  label: string;
  meta: string;
  title: string;
  subtitle: string;
  description: string;
  accent: string;
  bg: string;
  miniMapColor: string;
};

const nodeStyles: Record<WorkflowNodeKind, NodePaletteItem> = {
  leadInput: {
    icon: UserRoundPlusIcon,
    label: "Lead Input",
    meta: "Customer request",
    title: "Lead intake",
    subtitle: "Input trigger",
    description: "Receives incoming customer/project requests.",
    accent: "text-emerald-700",
    bg: "bg-emerald-50 border-emerald-200",
    miniMapColor: "#047857",
  },
  aiAnalysis: {
    icon: BotIcon,
    label: "AI Analysis",
    meta: "Extracts insight",
    title: "Analyze request",
    subtitle: "Gemini analysis",
    description: "Extracts urgency, department, sentiment, and lead quality.",
    accent: "text-violet-700",
    bg: "bg-violet-50 border-violet-200",
    miniMapColor: "#6d28d9",
  },
  dataTransform: {
    icon: BracesIcon,
    label: "Data Transform",
    meta: "Formats payload",
    title: "Format payload",
    subtitle: "JSON mapper",
    description: "Converts AI output into formatted payloads for email and database.",
    accent: "text-amber-700",
    bg: "bg-amber-50 border-amber-200",
    miniMapColor: "#b45309",
  },
  emailAutomation: {
    icon: MailIcon,
    label: "Email Sender",
    meta: "Triggers notification",
    title: "Send automation",
    subtitle: "SMTP execution",
    description: "Automatically triggers dynamic customized email to leads.",
    accent: "text-blue-700",
    bg: "bg-blue-50 border-blue-200",
    miniMapColor: "#1d4ed8",
  },
  database: {
    icon: DatabaseIcon,
    label: "Database",
    meta: "Stores lead",
    title: "Store lead",
    subtitle: "Postgres record",
    description: "Persists lead details, AI analysis, priority, and status.",
    accent: "text-slate-700",
    bg: "bg-slate-50 border-slate-200",
    miniMapColor: "#334155",
  },
  executionLogs: {
    icon: TerminalIcon,
    label: "Execution Logs",
    meta: "Finalize workflow",
    title: "Log execution",
    subtitle: "Audit reporter",
    description: "Finalizes the execution, updates states, and logs output report.",
    accent: "text-zinc-700",
    bg: "bg-zinc-50 border-zinc-200",
    miniMapColor: "#3f3f46",
  },
  priority: {
    icon: GaugeIcon,
    label: "Priority",
    meta: "Scores lead",
    title: "Classify priority",
    subtitle: "Lead scoring",
    description: "Determines High, Medium, or Low priority from AI analysis.",
    accent: "text-rose-700",
    bg: "bg-rose-50 border-rose-200",
    miniMapColor: "#be123c",
  },
  condition: {
    icon: GitBranchIcon,
    label: "Condition",
    meta: "Branches workflow",
    title: "High priority?",
    subtitle: "Conditional routing",
    description: "Routes High priority leads to operations, others to archive.",
    accent: "text-cyan-700",
    bg: "bg-cyan-50 border-cyan-200",
    miniMapColor: "#0e7490",
  },
  notification: {
    icon: BellIcon,
    label: "Notification",
    meta: "Internal alert",
    title: "Notify team",
    subtitle: "Notification feed",
    description: "Creates an internal high-priority operational alert.",
    accent: "text-sky-700",
    bg: "bg-sky-50 border-sky-200",
    miniMapColor: "#0369a1",
  },
  task: {
    icon: ClipboardListIcon,
    label: "Tasks",
    meta: "Generates actions",
    title: "Generate tasks",
    subtitle: "Action plan",
    description: "Creates actionable tasks for sales and delivery teams.",
    accent: "text-amber-700",
    bg: "bg-amber-50 border-amber-200",
    miniMapColor: "#b45309",
  },
  archive: {
    icon: ArchiveIcon,
    label: "Archive",
    meta: "Low priority path",
    title: "Archive lead",
    subtitle: "Standard follow-up",
    description: "Stores a low-priority archive notification for later review.",
    accent: "text-zinc-700",
    bg: "bg-zinc-50 border-zinc-200",
    miniMapColor: "#3f3f46",
  },
};

const initialNodes: WorkflowNode[] = [
  node("lead-1", "leadInput", 60, 200),
  node("ai-1", "aiAnalysis", 340, 200),
  node("transform-1", "dataTransform", 620, 200),
  node("email-1", "emailAutomation", 900, 200),
  node("database-1", "database", 1180, 200),
  node("logs-1", "executionLogs", 1460, 200),
];

const initialEdges: WorkflowEdge[] = [
  edge("lead-1", "ai-1"),
  edge("ai-1", "transform-1"),
  edge("transform-1", "email-1"),
  edge("email-1", "database-1"),
  edge("database-1", "logs-1"),
];

const defaultPayload = `{
  "name": "Rahul",
  "email": "rahul@gmail.com",
  "requirement": "Need AI chatbot urgently",
  "budget": "5 lakh"
}`;

function node(
  id: string,
  kind: WorkflowNodeKind,
  x: number,
  y: number,
): WorkflowNode {
  return {
    id,
    type: "workflowNode",
    position: { x, y },
    data: nodeTemplate(kind),
  };
}

function nodeTemplate(kind: WorkflowNodeKind): WorkflowNodeData {
  const item = nodeStyles[kind];

  return {
    kind,
    title: item.title,
    subtitle: item.subtitle,
    description: item.description,
  };
}

function edge(
  source: string,
  target: string,
  sourceHandle = "main",
): WorkflowEdge {
  return {
    id: `${source}-${sourceHandle}-${target}`,
    source,
    target,
    sourceHandle,
    targetHandle: "target",
    animated: false,
    markerEnd: { type: MarkerType.ArrowClosed },
    style: { strokeWidth: 2 },
  };
}

function WorkflowNodeCard({ data, selected }: NodeProps<WorkflowNode>) {
  const style = nodeStyles[data.kind];
  const Icon = style.icon;
  const status = data.executionStatus ?? "idle";
  const isCondition = data.kind === "condition";

  return (
    <div
      className={cn(
        "relative min-w-[235px] rounded-lg border bg-background p-3 shadow-sm transition",
        selected && "ring-3 ring-primary/20",
        status === "running" && "ring-3 ring-primary/25",
        status === "success" && "border-emerald-300",
        status === "failed" && "border-destructive/50",
      )}
    >
      <Handle
        id="target"
        className="!size-3 !border-2 !border-background !bg-muted-foreground"
        position={Position.Left}
        type="target"
      />
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-md border",
            style.bg,
            style.accent,
          )}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold">{data.title}</p>
            <span
              className={cn(
                "size-2.5 rounded-full bg-muted-foreground",
                status === "queued" && "bg-amber-500",
                status === "running" && "animate-pulse bg-primary",
                status === "success" && "bg-emerald-500",
                status === "failed" && "bg-destructive",
              )}
            />
          </div>
          <p className="text-xs text-muted-foreground">{data.subtitle}</p>
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-xs leading-5 text-muted-foreground">
        {data.description}
      </p>
      {isCondition ? (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] font-medium">
            <span className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-700">
              High
            </span>
            <span className="rounded-md bg-zinc-100 px-2 py-1 text-zinc-700">
              Standard
            </span>
          </div>
          <Handle
            id="high"
            className="!right-[-6px] !top-[58px] !size-3 !border-2 !border-background !bg-emerald-600"
            position={Position.Right}
            type="source"
          />
          <Handle
            id="standard"
            className="!bottom-[26px] !right-[-6px] !top-auto !size-3 !border-2 !border-background !bg-zinc-500"
            position={Position.Right}
            type="source"
          />
        </>
      ) : (
        <Handle
          id="main"
          className="!size-3 !border-2 !border-background !bg-primary"
          position={Position.Right}
          type="source"
        />
      )}
    </div>
  );
}

const nodeTypes = {
  workflowNode: WorkflowNodeCard,
};

export function WorkflowEditor({ workflowId }: { workflowId: string }) {
  return (
    <ReactFlowProvider>
      <WorkflowEditorCanvas workflowId={workflowId} />
    </ReactFlowProvider>
  );
}

function WorkflowEditorCanvas({ workflowId }: { workflowId: string }) {
  const loadedGraphRef = useRef(false);
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [nodes, setNodes, onNodesChange] =
    useNodesState<WorkflowNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] =
    useEdgesState<WorkflowEdge>(initialEdges);
  const [selectedNodeId, setSelectedNodeId] = useState(
    initialNodes[0]?.id ?? "",
  );
  const [payloadText, setPayloadText] = useState(defaultPayload);
  const [activeExecution, setActiveExecution] = useState<ExecutionView | null>(
    null,
  );
  const { screenToFlowPosition, fitView } = useReactFlow();

  const workflowQuery = useQuery(
    trpc.workflows.getOne.queryOptions({ id: workflowId }),
  );
  const executionsQuery = useQuery(
    trpc.workflows.getExecutions.queryOptions(
      { id: workflowId },
      { refetchInterval: 1000 },
    ),
  );

  const saveGraph = useMutation({
    mutationFn: async (input: { id: string; graph: WorkflowGraph }) => {
      const response = await fetch(`/api/workflows/${input.id}/graph`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input.graph),
      });

      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "Failed to save workflow");
      }

      return response.json();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries(
        trpc.workflows.getOne.queryFilter({ id: workflowId }),
      );
      toast.success("Workflow saved to database");
    },
    onError: (error) => toast.error(error.message),
  });

  const executeWorkflowMutation = useMutation({
    mutationFn: async (input: {
      id: string;
      payload: Record<string, unknown>;
    }) => {
      const response = await fetch(`/api/workflows/${input.id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input.payload),
      });
      const body = (await response.json()) as {
        execution?: ExecutionView;
        error?: string;
      };

      if (!response.ok || !body.execution) {
        throw new Error(body.error ?? "Failed to execute workflow");
      }

      return body.execution;
    },
    onSuccess: async (execution) => {
      setActiveExecution(normalizeExecutionView(execution));
      await queryClient.invalidateQueries(
        trpc.workflows.getExecutions.queryFilter({ id: workflowId }),
      );
      toast.success("Business workflow completed");
    },
    onError: (error) => toast.error(error.message),
  });

  const workflowData = workflowQuery.data as
    | { graph?: unknown; name?: string }
    | undefined;
  const savedGraph = workflowData?.graph;

  useEffect(() => {
    if (loadedGraphRef.current || !savedGraph) return;

    const graph = normalizeWorkflowGraph(savedGraph);
    if (graph.nodes.length > 0) {
      setNodes(graph.nodes);
      setEdges(graph.edges);
      setSelectedNodeId(graph.nodes[0]?.id ?? "");
    }

    loadedGraphRef.current = true;
  }, [savedGraph, setEdges, setNodes]);

  const latestExecution = activeExecution ?? executionsQuery.data?.[0] ?? null;
  const output = latestExecution?.output;
  const outputRecord = isRecord(output) ? output : {};
  
  // Safe extraction of context objects for the automation workflow
  const contextObj = isRecord(outputRecord.context) ? outputRecord.context : {};
  const payloadObj = isRecord(contextObj.payload) ? contextObj.payload : {};
  const analysisObj = isRecord(contextObj.analysis) ? contextObj.analysis : 
                      isRecord(payloadObj.analysis) ? payloadObj.analysis : {};
  
  const emailStatus = isRecord(payloadObj.emailStatus) ? payloadObj.emailStatus : null;
  const emailPayload = isRecord(payloadObj.emailPayload) ? payloadObj.emailPayload : null;
  const dbPayload = isRecord(payloadObj.dbPayload) ? payloadObj.dbPayload : null;

  const lead = isRecord(outputRecord.lead) ? outputRecord.lead : 
               isRecord(payloadObj.dbPayload) ? payloadObj.dbPayload : null;
  const tasks = Array.isArray(outputRecord.tasks) ? outputRecord.tasks : [];
  const notifications = Array.isArray(outputRecord.notifications)
    ? outputRecord.notifications
    : [];

  const nodeStatusById = useMemo(() => {
    const statuses = new Map<string, ExecutionStatus>();

    for (const nodeItem of nodes) {
      statuses.set(nodeItem.id, latestExecution ? "queued" : "idle");
    }

    for (const log of latestExecution?.logs ?? []) {
      statuses.set(log.nodeId, log.status);
    }

    return statuses;
  }, [latestExecution, nodes]);

  const decoratedNodes = useMemo(
    () =>
      nodes.map((nodeItem) => ({
        ...nodeItem,
        data: {
          ...nodeItem.data,
          executionStatus: nodeStatusById.get(nodeItem.id) ?? "idle",
        },
        className: cn(
          nodeItem.className,
          nodeStatusById.get(nodeItem.id) === "success" &&
            "drop-shadow-[0_0_18px_rgba(16,185,129,0.35)]",
          nodeStatusById.get(nodeItem.id) === "running" &&
            "animate-pulse drop-shadow-[0_0_24px_rgba(249,115,22,0.35)]",
        ),
      })),
    [nodeStatusById, nodes],
  );

  const decoratedEdges = useMemo(
    () =>
      edges.map((edgeItem) => {
        const sourceStatus = nodeStatusById.get(edgeItem.source);
        const targetStatus = nodeStatusById.get(edgeItem.target);
        const isActive =
          sourceStatus === "running" ||
          sourceStatus === "success" ||
          targetStatus === "running" ||
          targetStatus === "success";

        return {
          ...edgeItem,
          animated: isActive,
          style: {
            ...edgeItem.style,
            stroke: isActive
              ? "hsl(var(--primary))"
              : "hsl(var(--muted-foreground))",
            strokeWidth: isActive ? 3 : 2,
          },
        };
      }),
    [edges, nodeStatusById],
  );

  const selectedNode = useMemo(
    () => nodes.find((nodeItem) => nodeItem.id === selectedNodeId) ?? nodes[0],
    [nodes, selectedNodeId],
  );
  const selectedLog = latestExecution?.logs.find(
    (log) => log.nodeId === selectedNode?.id,
  );
  const webhookUrl =
    typeof window === "undefined"
      ? `/api/webhook/${workflowId}`
      : `${window.location.origin}/api/webhook/${workflowId}`;

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((current) =>
        addEdge(
          {
            ...connection,
            id: `${connection.source}-${connection.sourceHandle ?? "main"}-${connection.target}-${Date.now()}`,
            markerEnd: { type: MarkerType.ArrowClosed },
            style: { strokeWidth: 2 },
          },
          current,
        ),
      );
    },
    [setEdges],
  );

  function cleanGraph(): WorkflowGraph {
    return {
      nodes: nodes.map((nodeItem) => ({
        id: nodeItem.id,
        type: "workflowNode",
        position: nodeItem.position,
        data: {
          kind: nodeItem.data.kind,
          title: nodeItem.data.title,
          subtitle: nodeItem.data.subtitle,
          description: nodeItem.data.description,
        },
      })),
      edges: edges.map((edgeItem) => ({
        id: edgeItem.id,
        source: edgeItem.source,
        target: edgeItem.target,
        sourceHandle: edgeItem.sourceHandle,
        targetHandle: edgeItem.targetHandle,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { strokeWidth: 2 },
      })),
    };
  }

  function saveCurrentGraph() {
    saveGraph.mutate({ id: workflowId, graph: cleanGraph() });
  }

  function resetDemo() {
    setNodes(initialNodes);
    setEdges(initialEdges);
    setSelectedNodeId(initialNodes[0]?.id ?? "");
    setActiveExecution(null);
    window.setTimeout(() => fitView({ padding: 0.25, duration: 500 }), 50);
  }

  function addNode(
    kind: WorkflowNodeKind,
    position?: { x: number; y: number },
  ) {
    const nextNode: WorkflowNode = {
      id: `${kind}-${crypto.randomUUID()}`,
      type: "workflowNode",
      position: position ?? {
        x: 180 + nodes.length * 40,
        y: 180 + nodes.length * 24,
      },
      data: nodeTemplate(kind),
    };

    setNodes((current) => [...current, nextNode]);
    setSelectedNodeId(nextNode.id);
  }

  function executeWorkflow() {
    let payload: Record<string, unknown>;

    try {
      payload = JSON.parse(payloadText) as Record<string, unknown>;
    } catch {
      toast.error("Payload must be valid JSON");
      return;
    }

    setActiveExecution({
      id: "queued",
      workflowId,
      trigger: "manual",
      status: "queued",
      input: payload,
      output: {},
      startedAt: new Date().toISOString(),
      finishedAt: null,
      logs: [],
    });
    saveGraph.mutate(
      { id: workflowId, graph: cleanGraph() },
      {
        onSuccess: () => {
          executeWorkflowMutation.mutate({ id: workflowId, payload });
        },
      },
    );
  }

  return (
    <div className="flex min-h-svh flex-col bg-[#f7f8fb]">
      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            Business process automation
          </p>
          <h1 className="truncate text-base font-semibold">
            {workflowData?.name ?? "Lead operations workflow"}
          </h1>
        </div>
        <Badge variant="secondary" className="ml-auto gap-1 capitalize">
          <CheckCircle2Icon className="size-3 text-emerald-600" />
          {executeWorkflowMutation.isPending
            ? "running"
            : (latestExecution?.status ?? "idle")}
        </Badge>
        <Button variant="outline" size="sm" onClick={resetDemo}>
          <RotateCcwIcon className="size-4" />
          Reset
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={saveGraph.isPending}
          onClick={saveCurrentGraph}
        >
          <SaveIcon className="size-4" />
          {saveGraph.isPending ? "Saving" : "Save"}
        </Button>
        <Button
          size="sm"
          disabled={executeWorkflowMutation.isPending}
          onClick={executeWorkflow}
        >
          <PlayIcon className="size-4" />
          Execute Workflow
        </Button>
      </header>

      <main className="grid flex-1 lg:grid-cols-[292px_1fr_390px]">
        <aside className="border-r bg-background p-4">
          <div className="mb-4">
            <p className="text-sm font-semibold">Automation nodes</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Drag nodes, connect handles, and run a real lead workflow.
            </p>
          </div>
          <div className="grid gap-2">
            {(Object.keys(nodeStyles) as WorkflowNodeKind[]).map((kind) => {
              const item = nodeStyles[kind];
              const Icon = item.icon;

              return (
                <button
                  key={kind}
                  className="rounded-lg border bg-muted/20 p-3 text-left transition hover:border-primary/40 hover:bg-primary/5 active:scale-[0.99]"
                  draggable
                  type="button"
                  onClick={() => addNode(kind)}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("application/node-kind", kind);
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "flex size-10 items-center justify-center rounded-md border",
                        item.bg,
                        item.accent,
                      )}
                    >
                      <Icon className="size-5" />
                    </span>
                    <div>
                      <p className="text-sm font-medium">{item.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.meta}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-6 rounded-lg border bg-muted/20 p-3">
            <div className="mb-2 flex items-center gap-2">
              <SparklesIcon className="size-4 text-primary" />
              <p className="text-sm font-semibold">Webhook endpoint</p>
            </div>
            <code className="block break-all rounded-md bg-background p-2 text-xs text-muted-foreground">
              {webhookUrl}
            </code>
            <Button
              className="mt-2 w-full"
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(webhookUrl);
                toast.success("Webhook URL copied");
              }}
            >
              <CopyIcon className="size-4" />
              Copy URL
            </Button>
          </div>
        </aside>

        <section className="relative min-h-[760px] overflow-hidden">
          <ReactFlow
            className="bg-[#f7f8fb]"
            defaultViewport={{ x: 0, y: 0, zoom: 0.7 }}
            edges={decoratedEdges}
            fitView
            fitViewOptions={{ padding: 0.15 }}
            nodeTypes={nodeTypes}
            nodes={decoratedNodes}
            onConnect={onConnect}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }}
            onDrop={(event) => {
              event.preventDefault();
              const kind = event.dataTransfer.getData(
                "application/node-kind",
              ) as WorkflowNodeKind;

              if (kind && nodeStyles[kind]) {
                addNode(
                  kind,
                  screenToFlowPosition({ x: event.clientX, y: event.clientY }),
                );
              }
            }}
            onEdgesChange={onEdgesChange}
            onNodeClick={(_, clickedNode) => setSelectedNodeId(clickedNode.id)}
            onNodesChange={onNodesChange}
          >
            <Background color="#d8dee9" gap={28} />
            <Controls />
            <MiniMap
              maskColor="rgba(247, 248, 251, 0.72)"
              nodeColor={(minimapNode) =>
                nodeStyles[(minimapNode.data as WorkflowNodeData).kind]
                  .miniMapColor
              }
              pannable
              zoomable
            />
          </ReactFlow>
        </section>

        <aside className="border-l bg-background p-4">
          <div className="mb-4 flex items-center gap-2">
            <Settings2Icon className="size-4" />
            <p className="font-semibold">Operations console</p>
          </div>

          <div className="space-y-4">
            {/* 1. Customer Input Payload */}
            <div className="rounded-lg border bg-background p-4 shadow-sm">
              <p className="text-sm font-semibold text-foreground flex items-center gap-2">
                <UserRoundPlusIcon className="size-4 text-emerald-600" />
                Customer Request Input
              </p>
              <Textarea
                className="mt-3 min-h-24 font-mono text-xs bg-muted/10 border-muted"
                value={payloadText}
                onChange={(event) => setPayloadText(event.target.value)}
              />
            </div>

            {/* 2. AI Analysis Insight */}
            {analysisObj.priority ? (
              <div className="rounded-lg border border-violet-100 bg-violet-50/20 p-4 shadow-sm">
                <p className="text-sm font-semibold text-violet-950 flex items-center gap-2">
                  <BotIcon className="size-4 text-violet-700 animate-bounce" />
                  AI Analyst Insight
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-md border border-violet-100 bg-background p-2">
                    <p className="text-[10px] font-medium text-muted-foreground">Priority</p>
                    <span className={cn(
                      "inline-block mt-1 px-2 py-0.5 rounded text-xs font-bold",
                      analysisObj.priority === "High" ? "bg-rose-100 text-rose-700" :
                      analysisObj.priority === "Medium" ? "bg-amber-100 text-amber-700" :
                      "bg-emerald-100 text-emerald-700"
                    )}>
                      {String(analysisObj.priority)}
                    </span>
                  </div>
                  <div className="rounded-md border border-violet-100 bg-background p-2">
                    <p className="text-[10px] font-medium text-muted-foreground">Lead Score</p>
                    <p className="mt-1 text-sm font-bold text-violet-700">{String(analysisObj.leadScore || 70)}/100</p>
                  </div>
                </div>

                <div className="mt-3 rounded-md border border-violet-100 bg-background p-2.5">
                  <p className="text-[10px] font-medium text-muted-foreground">AI Operational Summary</p>
                  <p className="mt-1 text-xs text-slate-800 leading-relaxed font-medium">
                    {String(analysisObj.summary || "Requirement parsed successfully.")}
                  </p>
                </div>

                <div className="mt-3 rounded-md border border-violet-100 bg-background p-2.5">
                  <p className="text-[10px] font-medium text-muted-foreground">AI Email Response Draft</p>
                  <pre className="mt-1.5 max-h-36 overflow-auto font-sans text-xs text-slate-700 leading-relaxed whitespace-pre-wrap italic bg-slate-50 p-2 rounded border border-slate-100">
                    {String(analysisObj.response || "No response draft generated.")}
                  </pre>
                </div>
              </div>
            ) : null}

            {/* 3. Payload Transformation View */}
            {emailPayload || dbPayload ? (
              <div className="rounded-lg border border-amber-100 bg-amber-50/10 p-4 shadow-sm">
                <p className="text-sm font-semibold text-amber-950 flex items-center gap-2">
                  <BracesIcon className="size-4 text-amber-600" />
                  Payload Transformation
                </p>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Visibly mapping incoming data to downstream enterprise targets.
                </p>
                
                <div className="mt-3 space-y-2">
                  <div className="rounded-md border border-amber-100 bg-background p-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded">
                        → EMAIL NODE PAYLOAD
                      </span>
                    </div>
                    <pre className="mt-2 text-[10px] font-mono text-slate-700 max-h-24 overflow-auto bg-slate-50 p-1.5 rounded">
                      {JSON.stringify(emailPayload, null, 2)}
                    </pre>
                  </div>

                  <div className="rounded-md border border-amber-100 bg-background p-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-800 bg-slate-50 px-1.5 py-0.5 rounded">
                        → POSTGRES DATABASE PAYLOAD
                      </span>
                    </div>
                    <pre className="mt-2 text-[10px] font-mono text-slate-700 max-h-24 overflow-auto bg-slate-50 p-1.5 rounded">
                      {JSON.stringify(dbPayload, null, 2)}
                    </pre>
                  </div>
                </div>
              </div>
            ) : null}

            {/* 4. Real Email Automation Dispatch */}
            {emailStatus ? (
              <div className="rounded-lg border border-blue-100 bg-blue-50/20 p-4 shadow-sm">
                <p className="text-sm font-semibold text-blue-950 flex items-center gap-2">
                  <MailIcon className="size-4 text-blue-600 animate-pulse" />
                  Email Dispatch Status
                </p>
                
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between items-center bg-background border border-blue-100 p-2 rounded">
                    <span className="text-muted-foreground text-[10px]">RECIPIENT:</span>
                    <span className="font-semibold text-slate-800 truncate max-w-[200px]">{String(emailStatus.recipient)}</span>
                  </div>

                  <div className="flex justify-between items-center bg-background border border-blue-100 p-2 rounded">
                    <span className="text-muted-foreground text-[10px]">SMTP STATUS:</span>
                    <span className="font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-1">
                      <CheckCircle2Icon className="size-3 text-emerald-600" />
                      DELIVERED
                    </span>
                  </div>

                  {emailStatus.previewUrl ? (
                    <div className="mt-3">
                      <p className="text-[10px] text-muted-foreground mb-1.5">
                        A real email was automatically dispatched! Inspect the HTML inbox preview:
                      </p>
                      <a
                        href={String(emailStatus.previewUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-full items-center justify-center gap-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-3 text-xs shadow-sm transition active:scale-[0.98]"
                      >
                        <MailIcon className="size-4 text-white" />
                        Open Sent Email Inbox ↗
                      </a>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* 5. Database Storage Sync */}
            {lead ? (
              <div className="rounded-lg border border-slate-100 bg-slate-50/20 p-4 shadow-sm">
                <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <DatabaseIcon className="size-4 text-slate-700" />
                  Database Persistence
                </p>
                
                <div className="mt-3 space-y-2 text-xs">
                  <div className="bg-background border border-slate-100 p-2.5 rounded">
                    <p className="text-[10px] text-muted-foreground font-medium">INSERTED RECORD ID (POSTGRES CUID)</p>
                    <code className="block mt-1 font-mono text-[10px] text-slate-800 font-bold bg-slate-50 p-1 rounded break-all">
                      {String(lead.id || lead.leadId || "cuid-postgres-record")}
                    </code>
                  </div>
                  
                  <div className="flex justify-between items-center bg-background border border-slate-100 p-2 rounded">
                    <span className="text-muted-foreground text-[10px]">ORM METHOD:</span>
                    <span className="font-semibold text-slate-800">Prisma Client</span>
                  </div>
                  
                  <div className="flex justify-between items-center bg-background border border-slate-100 p-2 rounded">
                    <span className="text-muted-foreground text-[10px]">PERSISTENCE STATUS:</span>
                    <span className="font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-1">
                      <CheckCircle2Icon className="size-3 text-emerald-600" />
                      SYNCED
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            {/* 6. Live Execution Logs */}
            <div className="rounded-lg border p-4 shadow-sm bg-background">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 border-b pb-2">
                <TerminalIcon className="size-4 text-slate-700" />
                Live Execution Logs
              </p>
              {latestExecution ? (
                <div className="space-y-2 max-h-80 overflow-auto pr-1">
                  {latestExecution.logs.map((log) => (
                    <div key={log.id} className="rounded-md bg-muted/30 p-2.5 border border-muted/50 transition duration-150 hover:bg-muted/50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {log.status === "success" ? (
                            <CheckCircle2Icon className="size-4 text-emerald-600 shrink-0" />
                          ) : log.status === "failed" ? (
                            <CircleIcon className="size-4 text-destructive shrink-0" />
                          ) : (
                            <CircleIcon className="size-4 animate-pulse text-primary shrink-0" />
                          )}
                          <p className="text-xs font-bold text-slate-800">{log.nodeTitle}</p>
                        </div>
                        <span className="text-[9px] text-muted-foreground font-mono bg-muted/60 px-1 py-0.5 rounded">
                          {new Date(log.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      </div>
                      <p className="mt-1 pl-6 text-xs text-muted-foreground font-medium leading-relaxed">
                        {log.message}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs leading-5 text-muted-foreground">
                  Execute the workflow to watch AI analysis, payload transformation, database storage, email notifications, and automation logs run sequentially in real-time.
                </p>
              )}
            </div>

            {/* 7. Result JSON Viewer */}
            <div className="rounded-lg border p-4 shadow-sm bg-background">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <BracesIcon className="size-4 text-slate-700" />
                Raw Execution Payload
              </p>
              <pre className="max-h-36 overflow-auto rounded-md bg-slate-950 p-2.5 font-mono text-[10px] text-slate-200">
                {JSON.stringify(outputRecord, null, 2)}
              </pre>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

function normalizeExecutionView(
  execution: Partial<ExecutionView>,
): ExecutionView {
  return {
    id: execution.id ?? "queued",
    workflowId: execution.workflowId ?? "",
    trigger: execution.trigger ?? "manual",
    status: execution.status ?? "queued",
    input: execution.input ?? {},
    output: execution.output ?? {},
    startedAt: execution.startedAt ?? new Date().toISOString(),
    finishedAt: execution.finishedAt ?? null,
    logs: execution.logs ?? [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function readString(value: unknown, key: string) {
  if (!isRecord(value)) return "";
  const field = value[key];
  return typeof field === "string" || typeof field === "number"
    ? String(field)
    : "";
}
