import Link from "next/link";
import { CheckCircle2Icon, KeyIcon, PlusIcon, ShieldCheckIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const credentials = [
  { id: "slack-prod", app: "Slack", scope: "chat:write, users:read", status: "Connected", updated: "2 hours ago" },
  { id: "openai-main", app: "OpenAI", scope: "responses, embeddings", status: "Connected", updated: "Yesterday" },
  { id: "hubspot-sales", app: "HubSpot", scope: "contacts, deals", status: "Needs review", updated: "Mar 18" },
  { id: "gmail-ops", app: "Gmail", scope: "mail.readonly", status: "Connected", updated: "Mar 16" },
];

const Page = () => {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-6">
      <section className="flex flex-col gap-4 rounded-lg border bg-background p-6 md:flex-row md:items-center md:justify-between">
        <div>
          <Badge variant="secondary" className="mb-3 gap-1">
            <ShieldCheckIcon className="size-3" />
            Encrypted vault
          </Badge>
          <h2 className="text-3xl font-semibold">Credentials</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Manage OAuth tokens and API keys used by workflow steps across Nodebase.
          </p>
        </div>
        <Button>
          <PlusIcon className="size-4" />
          Add credential
        </Button>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {credentials.map((credential) => (
          <Link href={`/credentials/${credential.id}`} key={credential.id}>
            <Card className="h-full rounded-lg transition hover:border-primary/40 hover:shadow-md">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <KeyIcon className="size-5" />
                  </span>
                  <Badge variant={credential.status === "Connected" ? "secondary" : "outline"}>
                    {credential.status}
                  </Badge>
                </div>
                <CardTitle>{credential.app}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">{credential.scope}</p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <CheckCircle2Icon className="size-4 text-emerald-600" />
                  Rotated {credential.updated}
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default Page;
