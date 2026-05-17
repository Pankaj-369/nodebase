import Link from "next/link";
import { AlertTriangleIcon, CheckCircle2Icon, Clock3Icon, PlayCircleIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const executions = [
  { id: "run-9128", workflow: "Lead enrichment pipeline", status: "Succeeded", duration: "1.4s", started: "4 min ago" },
  { id: "run-9127", workflow: "AI support triage", status: "Running", duration: "24s", started: "7 min ago" },
  { id: "run-9126", workflow: "Invoice reminder sequence", status: "Succeeded", duration: "2.1s", started: "18 min ago" },
  { id: "run-9125", workflow: "HubSpot sync", status: "Failed", duration: "0.9s", started: "32 min ago" },
  { id: "run-9124", workflow: "Daily Slack digest", status: "Succeeded", duration: "3.8s", started: "1 hour ago" },
];

const Page = () => {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-6">
      <section className="grid gap-4 md:grid-cols-3">
        {[
          { label: "Successful runs", value: "98.7%", icon: CheckCircle2Icon, tone: "text-emerald-600" },
          { label: "Running now", value: "3", icon: PlayCircleIcon, tone: "text-sky-600" },
          { label: "Needs attention", value: "1", icon: AlertTriangleIcon, tone: "text-amber-600" },
        ].map((stat) => (
          <Card key={stat.label} className="rounded-lg">
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm text-muted-foreground">{stat.label}</CardTitle>
              <stat.icon className={`size-5 ${stat.tone}`} />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </section>
      <Card className="rounded-lg">
        <CardHeader>
          <CardTitle>Execution history</CardTitle>
          <p className="text-sm text-muted-foreground">Recent workflow runs, timing, and operational status.</p>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Run</TableHead>
                <TableHead>Workflow</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Duration</TableHead>
                <TableHead>Started</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {executions.map((execution) => (
                <TableRow key={execution.id}>
                  <TableCell className="font-mono text-xs">
                    <Link href={`/executions/${execution.id}`} className="hover:text-primary">
                      {execution.id}
                    </Link>
                  </TableCell>
                  <TableCell className="font-medium">{execution.workflow}</TableCell>
                  <TableCell>
                    <Badge
                      variant={execution.status === "Failed" ? "destructive" : execution.status === "Running" ? "outline" : "secondary"}
                    >
                      {execution.status}
                    </Badge>
                  </TableCell>
                  <TableCell>{execution.duration}</TableCell>
                  <TableCell className="text-muted-foreground">
                    <Clock3Icon className="mr-1 inline size-3" />
                    {execution.started}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default Page;
