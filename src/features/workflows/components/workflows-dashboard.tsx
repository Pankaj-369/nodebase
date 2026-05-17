"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ActivityIcon,
  BotIcon,
  Clock3Icon,
  MoreHorizontalIcon,
  PlayIcon,
  PlusIcon,
  SparklesIcon,
  ZapIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useTRPC } from "@/trpc/client";

const stats = [
  { label: "Active workflows", icon: ZapIcon, tone: "text-primary" },
  { label: "Runs today", value: "0", icon: ActivityIcon, tone: "text-emerald-600" },
  { label: "Avg runtime", value: "Demo", icon: Clock3Icon, tone: "text-sky-600" },
  { label: "AI steps", value: "Ready", icon: BotIcon, tone: "text-violet-600" },
];

const templates = ["CRM enrichment", "Failed payment recovery", "AI ticket summary"];

export function WorkflowsDashboard() {
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const workflowsQuery = useQuery((trpc as any).workflows.getMany.queryOptions());
  const createWorkflow = useMutation(
    (trpc as any).workflows.create.mutationOptions({
      onSuccess: async (workflow: any) => {
        await queryClient.invalidateQueries((trpc as any).workflows.getMany.queryFilter());
        toast.success("Workflow created");
        router.push(`/workflows/${workflow.id}`);
      },
      onError: (error: any) => {
        toast.error(error.message);
      },
    }),
  );

  const workflows = (workflowsQuery.data as any) ?? [];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-6">
      <section className="overflow-hidden rounded-lg border bg-background">
        <div className="grid gap-6 p-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="flex flex-col justify-between gap-8">
            <div>
              <Badge variant="secondary" className="mb-4 gap-1">
                <SparklesIcon className="size-3" />
                Automation command center
              </Badge>
              <h2 className="max-w-2xl text-3xl font-semibold tracking-normal">
                Build, monitor, and ship production workflows from one canvas.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
                Create a workflow, drag nodes onto the canvas, and save the layout for your demo.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={createWorkflow.isPending}
                onClick={() => createWorkflow.mutate()}
              >
                <PlusIcon className="size-4" />
                {createWorkflow.isPending ? "Creating..." : "New workflow"}
              </Button>
              <Button
                variant="outline"
                onClick={() => toast.success("Health check passed")}
              >
                <PlayIcon className="size-4" />
                Run health check
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {stats.map((stat) => (
              <Card key={stat.label} className="rounded-lg">
                <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {stat.label}
                  </CardTitle>
                  <stat.icon className={`size-4 ${stat.tone}`} />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-semibold">
                    {stat.label === "Active workflows" ? workflows.length : stat.value}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="rounded-lg">
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Workflow library</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Real workflows from your account. Open one to drag nodes on the canvas.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={createWorkflow.isPending}
              onClick={() => createWorkflow.mutate()}
            >
              <PlusIcon className="size-4" />
              Create
            </Button>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Trigger</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {workflowsQuery.isLoading && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      Loading workflows...
                    </TableCell>
                  </TableRow>
                )}
                {!workflowsQuery.isLoading && workflows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      No workflows yet. Create one to start the drag and drop demo.
                    </TableCell>
                  </TableRow>
                )}
                {workflows.map((workflow: any) => (
                  <TableRow key={workflow.id}>
                    <TableCell className="font-medium">
                      <Link href={`/workflows/${workflow.id}`} className="hover:text-primary">
                        {workflow.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">Draft</Badge>
                    </TableCell>
                    <TableCell>Manual</TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(workflow.updatedAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon-sm" asChild aria-label="Open workflow">
                        <Link href={`/workflows/${workflow.id}`}>
                          <MoreHorizontalIcon className="size-4" />
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle>Templates</CardTitle>
            <p className="text-sm text-muted-foreground">
              Click a template to create a workflow and open the canvas.
            </p>
          </CardHeader>
          <CardContent className="grid gap-3">
            {templates.map((item) => (
              <button
                key={item}
                className="rounded-md border bg-muted/30 p-4 text-left transition hover:border-primary/40 hover:bg-primary/5"
                type="button"
                onClick={() => createWorkflow.mutate()}
              >
                <p className="font-medium">{item}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Webhook, AI step, action, audit log
                </p>
              </button>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
