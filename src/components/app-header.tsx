import { SidebarTrigger } from "./ui/sidebar";

export const AppHeader = () =>{
    return (
        <header className="flex h-14 bg-background shrink-0 items-center gap-2 broder-b px-4">
            <SidebarTrigger/>
        </header>
    )
}