import { headers } from "next/headers";
import { NextResponse } from "next/server";
import type { Prisma } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import prisma from "@/lib/db";

type RouteContext = {
  params: Promise<{
    workflowId: string;
  }>;
};

export async function PUT(request: Request, { params }: RouteContext) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { workflowId } = await params;
  const graph = await request.json();

  try {
    const workflow = await prisma.workflow.update({
      where: {
        id: workflowId,
        userId: session.user.id,
      },
      data: {
        graph: toJson(graph),
      },
    });

    return NextResponse.json({ workflow });
  } catch {
    return NextResponse.json(
      { error: "Unable to save workflow graph" },
      { status: 400 },
    );
  }
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value ?? {})) as Prisma.InputJsonValue;
}
