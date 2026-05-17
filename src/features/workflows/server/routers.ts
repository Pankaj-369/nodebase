import { generateSlug } from "random-word-slugs";
import z from "zod";
import type { Prisma } from "@/generated/prisma/client";
import prisma from "@/lib/db";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { getWorkflowExecutions, runWorkflow } from "./engine";

const workflowGraphSchema = z.object({
  nodes: z.array(z.unknown()),
  edges: z.array(z.unknown()),
});

export const workflowsRouter = createTRPCRouter({
  create: protectedProcedure.mutation(({ ctx }) => {
    return prisma.workflow.create({
      data: {
        name: generateSlug(3),
        userId: ctx.auth.user.id,
      },
    });
  }),
  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(({ ctx, input }) => {
      return prisma.workflow.delete({
        where: {
          id: input.id,
          userId: ctx.auth.user.id,
        },
      });
    }),
  updateName: protectedProcedure
    .input(z.object({ id: z.string(), name: z.string().min(1) }))
    .mutation(({ ctx, input }) => {
      return prisma.workflow.update({
        where: { id: input.id, userId: ctx.auth.user.id },
        data: { name: input.name },
      });
    }),
  saveGraph: protectedProcedure
    .input(z.object({ id: z.string(), graph: workflowGraphSchema }))
    .mutation(({ ctx, input }) => {
      return prisma.workflow.update({
        where: { id: input.id, userId: ctx.auth.user.id },
        data: { graph: toJson(input.graph) },
      });
    }),
  execute: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        payload: z.record(z.string(), z.unknown()).default({
          name: "Demo Lead",
          email: "demo@example.com",
          message: "Generate a short welcome email",
        }),
      }),
    )
    .mutation(({ ctx, input }) => {
      return runWorkflow({
        workflowId: input.id,
        payload: input.payload,
        trigger: "manual",
        userId: ctx.auth.user.id,
      });
    }),
  getExecutions: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(({ ctx, input }) => {
      return getWorkflowExecutions(input.id, ctx.auth.user.id);
    }),
  getOne: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(({ ctx, input }) => {
      return prisma.workflow.findUnique({
        where: { id: input.id, userId: ctx.auth.user.id },
      });
    }),
  getMany: protectedProcedure.query(({ ctx }) => {
    return prisma.workflow.findMany({
      where: { userId: ctx.auth.user.id },
    });
  }),
});

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value ?? {})) as Prisma.InputJsonValue;
}
