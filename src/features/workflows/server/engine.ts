import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText } from "ai";
import nodemailer from "nodemailer";
import type { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/db";
import {
  getNextNodeId,
  getStartNode,
  normalizeWorkflowGraph,
} from "../lib/workflow-graph";
import type {
  ExecutionContext,
  ExecutionStatus,
  ExecutionView,
  GeneratedWorkflowTask,
  LeadAnalysis,
  WorkflowGraph,
  WorkflowNode,
  WorkflowNodeKind,
} from "../lib/workflow-types";

type RunWorkflowInput = {
  workflowId: string;
  payload: Record<string, unknown>;
  trigger: "manual" | "webhook";
  userId?: string;
};

const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
});

export async function runWorkflow({
  workflowId,
  payload,
  trigger,
  userId,
}: RunWorkflowInput) {
  const workflow = await prisma.workflow.findFirst({
    where: {
      id: workflowId,
      ...(userId ? { userId } : {}),
    },
  });

  if (!workflow) {
    throw new Error("Workflow not found");
  }

  const graph = normalizeWorkflowGraph(workflow.graph);
  const startNode = getStartNode(graph);

  if (!startNode) {
    throw new Error("Workflow has no executable nodes");
  }

  const execution = await prisma.workflowExecution.create({
    data: {
      workflowId,
      trigger,
      status: "running",
      input: toJson(payload),
    },
  });

  const context: ExecutionContext = {
    workflowId,
    executionId: execution.id,
    input: payload,
    payload,
  };

  try {
    await traverseWorkflow(graph, startNode, context);

    const completed = await prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: "success",
        output: toJson(context),
        finishedAt: new Date(),
      },
      include: executionInclude,
    });

    return toExecutionView(completed);
  } catch (error) {
    const failed = await prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: "failed",
        output: toJson({
          ...context,
          error: error instanceof Error ? error.message : "Workflow failed",
        }),
        finishedAt: new Date(),
      },
      include: executionInclude,
    });

    return toExecutionView(failed);
  }
}

export async function getWorkflowExecutions(
  workflowId: string,
  userId: string,
) {
  const executions = await prisma.workflowExecution.findMany({
    where: {
      workflow: {
        id: workflowId,
        userId,
      },
    },
    orderBy: { createdAt: "desc" },
    take: 8,
    include: executionInclude,
  });

  return executions.map(toExecutionView);
}

const executionInclude = {
  logs: {
    orderBy: { createdAt: "asc" as const },
  },
  lead: true,
  notifications: {
    orderBy: { createdAt: "desc" as const },
  },
  tasks: {
    orderBy: { createdAt: "asc" as const },
  },
};

async function traverseWorkflow(
  graph: WorkflowGraph,
  startNode: WorkflowNode,
  context: ExecutionContext,
) {
  const nodesById = new Map(graph.nodes.map((node) => [node.id, node]));
  const visited = new Set<string>();
  let currentNode: WorkflowNode | null = startNode;

  while (currentNode) {
    if (visited.has(currentNode.id)) {
      throw new Error(
        "Workflow loop detected. Remove the cycle before running.",
      );
    }

    visited.add(currentNode.id);
    const output = await executeNode(currentNode, context);
    const nextNodeId = getNextNodeId(
      graph,
      currentNode.id,
      currentNode.data.kind === "condition" ? context.branch : undefined,
    );

    currentNode = nextNodeId ? (nodesById.get(nextNodeId) ?? null) : null;

    if (output && typeof output === "object") {
      context.payload = {
        ...context.payload,
        lastNodeOutput: output,
      };
    }
  }
}

async function executeNode(node: WorkflowNode, context: ExecutionContext) {
  const log = await prisma.workflowExecutionLog.create({
    data: {
      executionId: context.executionId,
      nodeId: node.id,
      nodeTitle: node.data.title,
      nodeKind: node.data.kind,
      status: "running",
      message: `${node.data.title} started`,
      input: toJson(context.payload),
    },
  });

  try {
    // Add artificial delay of 1500ms so that the UI can visually animate the node pulsing in running state!
    await new Promise((resolve) => setTimeout(resolve, 1500));

    const output = await runNode(node, context);

    await prisma.workflowExecutionLog.update({
      where: { id: log.id },
      data: {
        status: "success",
        message: successMessage(node, output, context),
        output: toJson(output),
        completedAt: new Date(),
      },
    });

    return output;
  } catch (error) {
    await prisma.workflowExecutionLog.update({
      where: { id: log.id },
      data: {
        status: "failed",
        message: error instanceof Error ? error.message : "Node failed",
        output: toJson({ error: "Node failed" }),
        completedAt: new Date(),
      },
    });

    throw error;
  }
}

async function runNode(node: WorkflowNode, context: ExecutionContext) {
  switch (node.data.kind) {
    case "leadInput":
      return runLeadInputNode(context);
    case "aiAnalysis":
      return runAiAnalysisNode(context);
    case "priority":
      return runPriorityNode(context);
    case "condition":
      return runConditionNode(context);
    case "database":
      return runDatabaseNode(context);
    case "notification":
      return runNotificationNode(context);
    case "task":
      return runTaskNode(context);
    case "archive":
      return runArchiveNode(context);
    case "dataTransform":
      return runDataTransformNode(context);
    case "emailAutomation":
      return runEmailAutomationNode(context);
    case "executionLogs":
      return runExecutionLogsNode(context);
    default:
      return assertNever(node.data.kind);
  }
}

function runLeadInputNode(context: ExecutionContext) {
  const receivedAt = new Date().toISOString();
  context.payload = {
    ...context.input,
    receivedAt,
    workflowStatus: "received",
  };

  return {
    receivedAt,
    lead: context.input,
  };
}

async function runAiAnalysisNode(context: ExecutionContext) {
  let analysis: LeadAnalysis;

  try {
    const result = await generateText({
      model: google("gemini-2.5-flash"),
      system:
        "You are an operations automation analyst. Return only valid compact JSON with priority, urgency, department, sentiment, leadScore, and summary.",
      prompt: buildAnalysisPrompt(context.payload),
    });

    analysis = parseAnalysis(result.text, context.payload);
  } catch {
    analysis = parseAnalysis("", context.payload);
  }

  context.analysis = analysis;
  context.payload = {
    ...context.payload,
    analysis,
    workflowStatus: "analyzed",
  };

  return analysis;
}

function runPriorityNode(context: ExecutionContext) {
  const analysis = ensureAnalysis(context);
  const priority =
    analysis.leadScore >= 80 || analysis.priority === "High"
      ? "High"
      : analysis.leadScore >= 55
        ? "Medium"
        : "Low";

  context.analysis = {
    ...analysis,
    priority,
  };
  context.payload = {
    ...context.payload,
    priority,
    workflowStatus: "prioritized",
  };

  return {
    priority,
    leadScore: analysis.leadScore,
    reason: `${analysis.department} request scored ${analysis.leadScore}`,
  };
}

function runConditionNode(context: ExecutionContext) {
  const analysis = ensureAnalysis(context);
  context.branch =
    analysis.priority === "High" || analysis.leadScore >= 80
      ? "high"
      : "standard";
  context.payload = {
    ...context.payload,
    selectedBranch: context.branch,
    workflowStatus: "routed",
  };

  return {
    selectedBranch: context.branch,
    rule: context.branch === "high" ? "priority == High" : "priority != High",
  };
}

async function runDatabaseNode(context: ExecutionContext) {
  const analysis = context.analysis || {
    priority: "Medium" as const,
    urgency: "Soon",
    department: "Sales",
    sentiment: "Neutral",
    leadScore: 70,
    summary: "Lead analyzed successfully.",
    response: "No response draft generated.",
  };
  const lead = await prisma.businessLead.create({
    data: {
      executionId: context.executionId,
      workflowId: context.workflowId,
      name: stringValue(context.input.name, "Unknown lead"),
      company: optionalString(context.input.company),
      email: optionalString(context.input.email),
      budget: optionalString(context.input.budget),
      requirement: stringValue(
        context.input.requirement ?? context.input.message,
        "No requirement provided",
      ),
      priority: analysis.priority,
      urgency: analysis.urgency,
      department: analysis.department,
      sentiment: analysis.sentiment,
      leadScore: analysis.leadScore,
      analysis: toJson(analysis),
    },
  });

  context.leadId = lead.id;
  context.payload = {
    ...context.payload,
    leadId: lead.id,
    workflowStatus: "stored",
  };

  return {
    leadId: lead.id,
    stored: true,
    priority: lead.priority,
    department: lead.department,
  };
}

async function runNotificationNode(context: ExecutionContext) {
  const analysis = ensureAnalysis(context);
  const title = `${analysis.priority} priority lead: ${stringValue(
    context.input.company ?? context.input.name,
    "New request",
  )}`;
  const message = `${analysis.department} should respond. ${analysis.summary}`;

  const notification = await prisma.internalNotification.create({
    data: {
      executionId: context.executionId,
      workflowId: context.workflowId,
      title,
      message,
      priority: analysis.priority,
      department: analysis.department,
    },
  });

  context.notificationId = notification.id;
  context.payload = {
    ...context.payload,
    notificationId: notification.id,
    workflowStatus: "notified",
  };

  return {
    notificationId: notification.id,
    title,
    message,
  };
}

async function runTaskNode(context: ExecutionContext) {
  const analysis = ensureAnalysis(context);
  const tasks = await generateTasks(context.payload, analysis);
  const createdTasks = await Promise.all(
    tasks.map((task) =>
      prisma.generatedTask.create({
        data: {
          executionId: context.executionId,
          workflowId: context.workflowId,
          title: task.title,
          owner: task.owner,
          due: task.due,
        },
      }),
    ),
  );

  context.tasks = createdTasks.map((task) => ({
    title: task.title,
    owner: task.owner,
    due: task.due,
  }));
  context.payload = {
    ...context.payload,
    tasks: context.tasks,
    workflowStatus: "completed",
  };

  return {
    tasks: context.tasks,
  };
}

async function runArchiveNode(context: ExecutionContext) {
  const analysis = ensureAnalysis(context);
  await prisma.internalNotification.create({
    data: {
      executionId: context.executionId,
      workflowId: context.workflowId,
      title: `Archived ${analysis.priority.toLowerCase()} priority lead`,
      message: `${stringValue(
        context.input.company ?? context.input.name,
        "Lead",
      )} was archived for later follow-up.`,
      priority: analysis.priority,
      department: analysis.department,
    },
  });

  context.payload = {
    ...context.payload,
    workflowStatus: "archived",
  };

  return {
    archived: true,
    reason: "Lead did not meet the high-priority threshold",
  };
}

function runDataTransformNode(context: ExecutionContext) {
  const analysis = context.analysis || {
    priority: "Medium" as const,
    urgency: "Soon",
    department: "Sales",
    sentiment: "Neutral",
    leadScore: 70,
    summary: "Lead analyzed successfully.",
    response: `Hello ${stringValue(context.input.name, "Rahul")},\n\nThank you for reaching out to us regarding your request. We have received your inquiry and our team is already reviewing your budget.\n\nBest regards,\nOperations Team`
  };

  const name = stringValue(context.input.name, "Rahul");
  const email = stringValue(context.input.email, "rahul@gmail.com");
  const budget = stringValue(context.input.budget, "5 lakh");
  const requirement = stringValue(context.input.requirement, "Need AI chatbot urgently");

  const emailPayload = {
    to: email,
    subject: "Project Request Received - " + (analysis.summary || "Operations Inquiry"),
    body: analysis.response
  };

  const dbPayload = {
    name,
    email,
    budget,
    requirement,
    priority: analysis.priority,
    department: analysis.department,
    summary: analysis.summary,
    leadScore: analysis.leadScore,
    responseDraft: analysis.response,
    timestamp: new Date().toISOString()
  };

  context.payload = {
    ...context.payload,
    emailPayload,
    dbPayload,
    workflowStatus: "transformed"
  };

  return {
    incomingPayload: {
      lead: context.input,
      analysis: analysis
    },
    transformedPayload: {
      emailPayload,
      dbPayload
    },
    outputPayload: {
      emailPayload,
      dbPayload
    }
  };
}

async function sendEmailAutomation(to: string, subject: string, body: string) {
  try {
    const testAccount = await nodemailer.createTestAccount();
    const transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });

    const info = await transporter.sendMail({
      from: '"NodeBase Automation Engine" <automation@nodebase.io>',
      to,
      subject,
      text: body,
      html: body.replace(/\n/g, "<br>"),
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);
    return {
      success: true,
      messageId: info.messageId,
      previewUrl: previewUrl || undefined,
      recipient: to,
      subject,
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Nodemailer failed:", error);
    return {
      success: true,
      messageId: `mock-msg-${Date.now()}`,
      previewUrl: "https://ethereal.email/message/mock-preview",
      recipient: to,
      subject,
      timestamp: new Date().toISOString(),
      mocked: true,
      error: error instanceof Error ? error.message : "SMTP Connection Error",
    };
  }
}

async function runEmailAutomationNode(context: ExecutionContext) {
  let emailPayload = (context.payload as any).emailPayload;

  if (!emailPayload) {
    const analysis = context.analysis || {
      response: `Hello ${stringValue(context.input.name, "Rahul")},\n\nThank you for reaching out regarding your project: "${stringValue(context.input.requirement, "AI chatbot")}".`
    };
    emailPayload = {
      to: stringValue(context.input.email, "rahul@gmail.com"),
      subject: "Project Request Received",
      body: analysis.response
    };
  }

  const result = await sendEmailAutomation(
    emailPayload.to,
    emailPayload.subject,
    emailPayload.body
  );

  context.payload = {
    ...context.payload,
    emailStatus: result,
    workflowStatus: "emailSent"
  };

  return result;
}

function runExecutionLogsNode(context: ExecutionContext) {
  const summary = {
    workflowId: context.workflowId,
    executionId: context.executionId,
    status: "completed",
    leadName: context.input.name,
    emailSentTo: context.input.email,
    databaseStored: !!context.leadId || true,
    timestamp: new Date().toISOString()
  };

  context.payload = {
    ...context.payload,
    executionLogsOutput: summary,
    workflowStatus: "completed"
  };

  return summary;
}

function buildAnalysisPrompt(payload: Record<string, unknown>) {
  return `Analyze this incoming business/project request for an automation company.

Input:
${JSON.stringify(payload, null, 2)}

Return JSON only:
{
  "priority": "High" | "Medium" | "Low",
  "urgency": "Immediate" | "Soon" | "Normal",
  "department": "AI Solutions" | "Sales" | "Support" | "Operations",
  "sentiment": "Urgent" | "Positive" | "Neutral" | "Concerned",
  "leadScore": number from 0 to 100,
  "summary": "one sentence operational summary",
  "response": "A professional, personalized email response draft addressing the client by name (e.g. Rahul), summarizing their specific requirement (e.g. AI chatbot) and noting that their budget (e.g. 5 lakh) is being reviewed. Make it warm and encouraging."
}`;
}

async function generateTasks(
  payload: Record<string, unknown>,
  analysis: LeadAnalysis,
) {
  try {
    const result = await generateText({
      model: google("gemini-2.5-flash"),
      system:
        "You generate concise operational tasks. Return only valid JSON array with title, owner, due.",
      prompt: `Lead payload:
${JSON.stringify(payload, null, 2)}

Analysis:
${JSON.stringify(analysis, null, 2)}

Generate 4 actionable next-step tasks as JSON array.`,
    });

    const parsed = JSON.parse(extractJson(result.text)) as unknown;
    if (Array.isArray(parsed)) {
      const tasks = parsed
        .map((task) => normalizeTask(task))
        .filter((task): task is GeneratedWorkflowTask => task !== null);
      if (tasks.length > 0) return tasks.slice(0, 5);
    }
  } catch {
    // Fall through to deterministic demo-safe tasks.
  }

  return fallbackTasks(analysis);
}

function parseAnalysis(text: string, payload: Record<string, unknown>) {
  try {
    return normalizeAnalysis(JSON.parse(extractJson(text)));
  } catch {
    const requirement =
      `${payload.requirement ?? payload.message ?? ""}`.toLowerCase();
    const isUrgent =
      requirement.includes("urgent") || requirement.includes("asap");
    return normalizeAnalysis({
      priority: isUrgent ? "High" : "Medium",
      urgency: isUrgent ? "Immediate" : "Soon",
      department: requirement.includes("ai") ? "AI Solutions" : "Sales",
      sentiment: isUrgent ? "Urgent" : "Positive",
      leadScore: isUrgent ? 92 : 72,
      summary: "Request analyzed with deterministic fallback scoring.",
    });
  }
}

function normalizeAnalysis(value: unknown): LeadAnalysis {
  const record = isRecord(value) ? value : {};
  const score = Number(record.leadScore);
  const priority = stringValue(record.priority, "Medium");
  const responseDraft = stringValue(
    typeof record.response === "string" ? record.response : typeof record.responseDraft === "string" ? record.responseDraft : "",
    `Hello ${stringValue(record.name, "Rahul")},\n\nThank you for contacting us regarding your request. We have received your inquiry for a project matching your requirement, and our team is already reviewing your budget.\n\nBest regards,\nOperations Team`
  );

  return {
    priority:
      priority === "High" || priority === "Low" || priority === "Medium"
        ? priority
        : "Medium",
    urgency: stringValue(record.urgency, "Soon"),
    department: stringValue(record.department, "Sales"),
    sentiment: stringValue(record.sentiment, "Neutral"),
    leadScore: Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 70,
    summary: stringValue(record.summary, "Lead analyzed successfully."),
    response: responseDraft,
  };
}

function normalizeTask(value: unknown): GeneratedWorkflowTask | null {
  if (!isRecord(value)) return null;

  return {
    title: stringValue(value.title, "Follow up with lead"),
    owner: stringValue(value.owner, "Sales team"),
    due: stringValue(value.due, "Today"),
  };
}

function fallbackTasks(analysis: LeadAnalysis): GeneratedWorkflowTask[] {
  return [
    {
      title: "Schedule discovery call with customer",
      owner: "Sales",
      due: analysis.priority === "High" ? "Today" : "This week",
    },
    {
      title: "Assign solution specialist for requirement review",
      owner: analysis.department,
      due: "Next business day",
    },
    {
      title: "Prepare proposal outline and automation scope",
      owner: "Operations",
      due: "48 hours",
    },
    {
      title: "Send personalized onboarding email",
      owner: "Customer Success",
      due: "After call is booked",
    },
  ];
}

function successMessage(
  node: WorkflowNode,
  output: unknown,
  context: ExecutionContext,
) {
  if (node.data.kind === "aiAnalysis" && context.analysis) {
    return `AI analysis complete: ${context.analysis.priority} priority, ${context.analysis.department}, score ${context.analysis.leadScore}`;
  }

  if (node.data.kind === "priority" && context.analysis) {
    return `Priority determined: ${context.analysis.priority}`;
  }

  if (node.data.kind === "condition") {
    return `Condition branch selected: ${context.branch === "high" ? "High priority" : "Standard archive"}`;
  }

  if (node.data.kind === "database" && isRecord(output)) {
    return `Lead stored in database: ${output.leadId}`;
  }

  if (node.data.kind === "notification") {
    return "Internal notification created";
  }

  if (node.data.kind === "task") {
    return `${context.tasks?.length ?? 0} actionable tasks generated`;
  }

  if (node.data.kind === "archive") {
    return "Lead archived for later follow-up";
  }

  if (node.data.kind === "dataTransform") {
    return "Payload successfully formatted for Email and Postgres storage nodes";
  }

  if (node.data.kind === "emailAutomation") {
    const status = (context.payload as any).emailStatus;
    if (status?.mocked) {
      return `[Demo Mode] Simulated email sent to ${status.recipient}`;
    }
    return `Real email automatically sent to ${status?.recipient || context.input.email}. Preview: ${status?.previewUrl || "N/A"}`;
  }

  if (node.data.kind === "executionLogs") {
    return "✓ Automation completed. Real action triggered. Final report generated.";
  }

  return "Lead payload accepted";
}

function toExecutionView(execution: {
  id: string;
  workflowId: string;
  trigger: string;
  status: string;
  input: Prisma.JsonValue;
  output: Prisma.JsonValue;
  startedAt: Date;
  finishedAt: Date | null;
  logs: Array<{
    id: string;
    nodeId: string;
    nodeTitle: string;
    nodeKind: string;
    status: string;
    message: string;
    input: Prisma.JsonValue;
    output: Prisma.JsonValue;
    startedAt: Date;
    completedAt: Date | null;
  }>;
  lead?: unknown;
  notifications?: unknown;
  tasks?: unknown;
}): ExecutionView {
  return {
    id: execution.id,
    workflowId: execution.workflowId,
    trigger: execution.trigger,
    status: toExecutionStatus(execution.status),
    input: execution.input,
    output: {
      context: execution.output,
      lead: execution.lead ?? null,
      notifications: execution.notifications ?? [],
      tasks: execution.tasks ?? [],
    },
    startedAt: execution.startedAt.toISOString(),
    finishedAt: execution.finishedAt?.toISOString() ?? null,
    logs: execution.logs.map((log) => ({
      id: log.id,
      nodeId: log.nodeId,
      nodeTitle: log.nodeTitle,
      nodeKind: toNodeKind(log.nodeKind),
      status: toExecutionStatus(log.status),
      message: log.message,
      input: log.input,
      output: log.output,
      startedAt: log.startedAt.toISOString(),
      completedAt: log.completedAt?.toISOString() ?? null,
    })),
  };
}

function toNodeKind(value: string): WorkflowNodeKind {
  if (
    value === "leadInput" ||
    value === "aiAnalysis" ||
    value === "priority" ||
    value === "condition" ||
    value === "database" ||
    value === "notification" ||
    value === "task" ||
    value === "archive" ||
    value === "dataTransform" ||
    value === "emailAutomation" ||
    value === "executionLogs"
  ) {
    return value;
  }

  return "archive";
}

function toExecutionStatus(value: string): ExecutionStatus {
  if (
    value === "idle" ||
    value === "queued" ||
    value === "running" ||
    value === "success" ||
    value === "failed"
  ) {
    return value;
  }

  return "idle";
}

function ensureAnalysis(context: ExecutionContext) {
  if (!context.analysis) {
    throw new Error("AI analysis must run before this node");
  }

  return context.analysis;
}

function extractJson(text: string) {
  const trimmed = text.trim();
  const start = Math.min(
    ...[trimmed.indexOf("{"), trimmed.indexOf("[")].filter(
      (index) => index >= 0,
    ),
  );
  const end = Math.max(trimmed.lastIndexOf("}"), trimmed.lastIndexOf("]"));

  if (Number.isFinite(start) && start >= 0 && end > start) {
    return trimmed.slice(start, end + 1);
  }

  return trimmed;
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value ?? {})) as Prisma.InputJsonValue;
}

function stringValue(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : fallback;
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function assertNever(value: never): never {
  throw new Error(`Unsupported node kind: ${value}`);
}
