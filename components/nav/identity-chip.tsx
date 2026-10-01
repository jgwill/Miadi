"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, LogOut, ShieldCheck, UserRound, UserPlus, Users } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { api, can, initials, type Me } from "@/lib/community/client";
import { cn } from "@/lib/utils";
import { ReturnLink } from "@/components/community/return-link";

/**
 * Who is here, in the bar. Anonymous: a sign-in door and a register door.
 * Signed in: the person's initials, and a menu to the profile, the circles,
 * the admin (when the role carries it), and sign-out.
 */
export function IdentityChip() {
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    const refresh = () => {
      api<Me>("/api/identity/me").then((r) => { if (alive) setMe(r.ok ? r.data : null); }).catch(() => { if (alive) setMe(null); });
    };
    refresh();
    // Signing in or registering happens on a page without a route change; the
    // pages announce it and the chip listens. Focus covers a token issued in
    // another tab.
    window.addEventListener("miadi:identity", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      alive = false;
      window.removeEventListener("miadi:identity", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [pathname]);

  async function signOut() {
    await api("/api/identity/login", { method: "DELETE" });
    setMe(null);
    window.location.href = "/me";
  }

  if (me === undefined) return <span className="nav-icon-btn opacity-50" aria-hidden="true"><UserRound className="h-4 w-4" /></span>;

  if (!me) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="nav-icon-btn" aria-label="Sign in or register" title="Sign in or register">
            <UserRound aria-hidden="true" className="h-4 w-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Not signed in</DropdownMenuLabel>
          <DropdownMenuItem asChild><ReturnLink><LogIn className="mr-2 h-4 w-4" aria-hidden="true" />Sign in with a token</ReturnLink></DropdownMenuItem>
          <DropdownMenuItem asChild><ReturnLink door="register"><UserPlus className="mr-2 h-4 w-4" aria-hidden="true" />Register with a code</ReturnLink></DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link href="/circles"><Users className="mr-2 h-4 w-4" aria-hidden="true" />Circles</Link></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  const admin = can(me, "manage_people");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={cn("nav-icon-btn gap-2 px-1.5", pathname.startsWith("/me") && "nav-icon-btn--on")} aria-label={`Signed in as ${me.person.name}. Open your menu`} title={me.person.name}>
          <Avatar className="h-6 w-6">
            <AvatarFallback className="text-[11px] font-semibold">{initials(me.person.name)}</AvatarFallback>
          </Avatar>
          <span className="hidden max-w-[9rem] truncate text-sm font-medium 2xl:inline">{me.person.name}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="space-y-0.5">
          <div className="truncate">{me.person.name}</div>
          <div className="text-xs font-normal text-muted-foreground">{me.role_label}{me.system ? " · shared token" : ""}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/me"><UserRound className="mr-2 h-4 w-4" aria-hidden="true" />My profile &amp; tokens</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/circles"><Users className="mr-2 h-4 w-4" aria-hidden="true" />Circles</Link></DropdownMenuItem>
        {admin && <DropdownMenuItem asChild><Link href="/admin"><ShieldCheck className="mr-2 h-4 w-4" aria-hidden="true" />Admin</Link></DropdownMenuItem>}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => { void signOut(); }}><LogOut className="mr-2 h-4 w-4" aria-hidden="true" />Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
