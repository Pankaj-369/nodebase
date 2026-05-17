
import Image from "next/image";
import Link from "next/link";

const AuthLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="grid min-h-svh bg-[#f6f7f9] lg:grid-cols-[1fr_480px]">
      <section className="hidden border-r bg-background p-10 lg:flex lg:flex-col lg:justify-between">
        <Link href="/" className="flex items-center gap-3 font-semibold">
          <span className="flex size-10 items-center justify-center rounded-md bg-primary/10">
            <Image src="/logos/logo.svg" alt="Nodebase" width={26} height={26} />
          </span>
          Nodebase
        </Link>
        <div className="max-w-2xl">
          <p className="mb-4 w-fit rounded-full border bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
            Workflow automation workspace
          </p>
          <h1 className="text-4xl font-semibold leading-tight">
            Connect your stack, automate busywork, and keep every run visible.
          </h1>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {["Webhook", "AI step", "Slack"].map((item) => (
              <div key={item} className="rounded-lg border bg-muted/30 p-4">
                <p className="text-sm font-medium">{item}</p>
                <p className="mt-2 h-2 rounded bg-primary/20" />
              </div>
            ))}
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Built for operations, support, sales, and engineering teams.
        </p>
      </section>
      <div className="flex items-center justify-center p-6 md:p-10">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <Link href="/" className="flex items-center gap-2 self-center font-medium lg:hidden">
            <Image src="/logos/logo.svg" alt="Nodebase" width={30} height={30} />
            Nodebase
          </Link>
          {children}
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
