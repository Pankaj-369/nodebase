import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { runWorkflow } from "@/features/workflows/server/engine";
import { auth } from "@/lib/auth";

type RouteContext = {
  params: Promise<{
    workflowId: string;
  }>;
};

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { workflowId } = await params;

  try {
    const payload = (await request.json()) as Record<string, unknown>;
    const execution = await runWorkflow({
      workflowId,
      payload,
      trigger: "manual",
      userId: session.user.id,
    });

    return NextResponse.json({ execution });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Workflow execution failed",
      },
      { status: 400 },
    );
  }
}
