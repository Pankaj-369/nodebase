import { CheckCircle2Icon, Code2Icon, DatabaseIcon, MailIcon, WebhookIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PageProps{
    params : Promise<{
        executionId:string;
    }>
};

const page = async({params}: PageProps) => {
  const {executionId} = await params;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
      <section className="rounded-lg border bg-background p-6">
        <Badge variant="secondary" className="mb-3">Execution trace</Badge>
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-mono text-3xl font-semibold">{executionId}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Lead enrichment pipeline completed in 1.4 seconds.
            </p>
          </div>
          <Badge className="w-fit gap-1">
            <CheckCircle2Icon className="size-3" />
            Succeeded
          </Badge>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle>Step timeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { icon: WebhookIcon, title: "Webhook received", meta: "POST /lead-created - 84ms" },
              { icon: DatabaseIcon, title: "Find contact in CRM", meta: "HubSpot search - 221ms" },
              { icon: Code2Icon, title: "AI enrichment", meta: "OpenAI response - 803ms" },
              { icon: MailIcon, title: "Notify sales owner", meta: "Slack message - 146ms" },
            ].map((step) => (
              <div key={step.title} className="flex gap-4 rounded-md border bg-muted/20 p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <step.icon className="size-5" />
                </span>
                <div>
                  <p className="font-medium">{step.title}</p>
                  <p className="text-sm text-muted-foreground">{step.meta}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle>Payload preview</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="overflow-hidden rounded-md bg-slate-950 p-4 text-xs leading-6 text-slate-100">
{`{
  "lead": "Acme Operations",
  "score": 92,
  "intent": "high",
  "owner": "Priya Sharma",
  "next_action": "book_demo"
}`}
            </pre>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default page
