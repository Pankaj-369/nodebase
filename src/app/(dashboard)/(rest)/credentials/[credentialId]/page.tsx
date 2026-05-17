import { CheckCircle2Icon, CopyIcon, KeyRoundIcon, RefreshCcwIcon, ShieldIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PageProps{
    params : Promise<{
        credentialId:string;
    }>
};

const page = async({params}: PageProps) => {
  const {credentialId} = await params;
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 p-4 md:p-6">
      <section className="rounded-lg border bg-background p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Badge variant="secondary" className="mb-3 gap-1">
              <ShieldIcon className="size-3" />
              Credential detail
            </Badge>
            <h2 className="text-3xl font-semibold">{credentialId}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Secure token used by workflow actions and triggers.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline">
              <CopyIcon className="size-4" />
              Copy ID
            </Button>
            <Button>
              <RefreshCcwIcon className="size-4" />
              Rotate key
            </Button>
          </div>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle>Access details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            {[
              ["Provider", "Slack OAuth"],
              ["Scopes", "chat:write, channels:read, users:read"],
              ["Environment", "Production"],
              ["Last used", "4 minutes ago by Lead enrichment pipeline"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md border bg-muted/20 p-4">
                <p className="text-xs font-medium text-muted-foreground">{label}</p>
                <p className="mt-1 font-medium">{value}</p>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="rounded-lg">
          <CardHeader>
            <CardTitle>Security</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {["AES-256 encrypted at rest", "Scoped to workspace", "Rotation policy active"].map((item) => (
              <div className="flex items-center gap-2" key={item}>
                <CheckCircle2Icon className="size-4 text-emerald-600" />
                <span>{item}</span>
              </div>
            ))}
            <div className="rounded-md bg-muted p-4 font-mono text-xs text-muted-foreground">
              <KeyRoundIcon className="mb-2 size-4" />
              nb_live_************9f3a
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default page
