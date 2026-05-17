"use client";

import {
  CreditCardIcon,
  FolderOpenIcon,
  HistoryIcon,
  KeyIcon,
  LogOutIcon,
  StarIcon,
} from "lucide-react";

import Image from "next/image";
import Link from "next/link";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem
} from "./ui/sidebar";
import { useRouter, usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useHasActiveSubscription } from "@/features/subscriptions/hooks/use-subscription";

const menuItems = [
    {
        title: "Main",
        items: [
            {
                title: "Workflows",
                icon: FolderOpenIcon,
                url: "/workflows",
            },
            {
                title: "Credentials",
                icon: KeyIcon,
                url: "/credentials",
            },
            {
                title: "Executions",
                icon: HistoryIcon,
                url: "/executions",
            },
        ],
    }
]

const AppSidebar = () => {
  const router = useRouter();
  const pathname = usePathname();
  const { hasActiveSubscription, isLoading } = useHasActiveSubscription();
  const { data: session, isPending: isSessionPending } = authClient.useSession();

  const handleSignOut = async () => {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <Sidebar collapsible="icon" className="border-r bg-background">
      <SidebarHeader className="border-b">
        <SidebarMenuItem>
          <SidebarMenuButton asChild className="h-12 gap-x-3 px-3">
            <Link href="/" prefetch>
              <span className="flex size-9 items-center justify-center rounded-md bg-primary/10">
                <Image width={24} height={24} alt="nodebase" src="/logos/logo.svg" />
              </span>
              <span className="font-semibold text-sm">Nodebase</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarHeader>
            <SidebarContent>
                {menuItems.map((group)=>(
                    <SidebarGroup key={group.title}>
                        <SidebarGroupContent>
                            <SidebarMenu>
                            {group.items.map((item)=>(
                                <SidebarMenuItem key={item.title}>
                                    <SidebarMenuButton 
                                    tooltip={item.title}
                                    isActive={
                                        item.url === "/"
                                        ? pathname === "/"
                                        : pathname.startsWith(item.url)
                                    }
                                    asChild
                                    className="gap-x-4 h-10 px-4 data-[active=true]:bg-primary/10 data-[active=true]:text-primary"
                                    >
                                        <Link href={item.url} prefetch>
                                        <item.icon className="size-4"/>
                                        <span>{item.title}</span>
                                        </Link>

                                    </SidebarMenuButton>
                                </SidebarMenuItem>
                ))}
                </SidebarMenu>
                        </SidebarGroupContent>
                    </SidebarGroup>
                ))}
            </SidebarContent>
            <SidebarFooter>
                <SidebarMenu>
                 {session && !hasActiveSubscription && !isLoading && (<SidebarMenuItem>
                        <SidebarMenuButton
                        tooltip="Upgrade to pro"
                        className="gap-x-4 h-10 px-4"
                        onClick={()=> authClient.checkout({slug:"pro"}) }
                        >
                            <StarIcon className="h-4 w-4"/>
                            <span>Upgrade to Pro</span>
                        </SidebarMenuButton>
                    </SidebarMenuItem>)}
                    {session && <SidebarMenuItem>
                        <SidebarMenuButton
                        tooltip="Billing portal"
                        className="gap-x-4 h-10 px-4"
                        onClick={()=> authClient.customer.portal()}
                        >
                            <CreditCardIcon className="h-4 w-4"/>
                            <span>Billing portal</span>
                        </SidebarMenuButton>
                    </SidebarMenuItem>}
                    <SidebarMenuItem>
                        <SidebarMenuButton
                        tooltip={session ? "Sign out" : "Account"}
                        className="gap-x-4 h-10 px-4"
                        disabled={isSessionPending}
                        onClick={session ? handleSignOut : () => router.replace("/login")}
                        >
                            <LogOutIcon className="h-4 w-4"/>
                            <span>{session ? "Sign out" : "Account"}</span>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};

export default AppSidebar;
