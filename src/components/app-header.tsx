"use client";

import { BellIcon, CommandIcon, SearchIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { SidebarTrigger } from "./ui/sidebar";

const titles: Record<string, string> = {
  workflows: "Workflows",
  credentials: "Credentials",
  executions: "Executions",
};

function getTitle(pathname: string) {
  const segment = pathname.split("/").filter(Boolean)[0] ?? "workflows";
  return titles[segment] ?? "Nodebase";
}

export const AppHeader = () => {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
      <SidebarTrigger />
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">Nodebase</p>
        <h1 className="truncate text-base font-semibold">{getTitle(pathname)}</h1>
      </div>
      <div className="ml-auto hidden w-full max-w-md items-center gap-2 rounded-md border bg-muted/40 px-3 md:flex">
        <SearchIcon className="size-4 text-muted-foreground" />
        <Input
          className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
          placeholder="Search workflows, runs, credentials"
        />
        <kbd className="rounded border bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground">
          <CommandIcon className="mr-1 inline size-3" />K
        </kbd>
      </div>
      <Button variant="outline" size="icon" aria-label="Notifications">
        <BellIcon className="size-4" />
      </Button>
    </header>
  );
};
