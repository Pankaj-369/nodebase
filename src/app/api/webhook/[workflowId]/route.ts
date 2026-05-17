import { NextResponse } from "next/server";
import { runWorkflow } from "@/features/workflows/server/engine";

type RouteContext = {
  params: Promise<{
    workflowId: string;
  }>;
};

export async function POST(request: Request, { params }: RouteContext) {
  const { workflowId } = await params;

  try {
    const payload = (await request.json()) as Record<string, unknown>;
    const execution = await runWorkflow({
      workflowId,
      payload,
      trigger: "webhook",
    });

    return NextResponse.json({
      ok: execution.status === "success",
      execution,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Webhook execution failed",
      },
      { status: 400 },
    );
  }
}
