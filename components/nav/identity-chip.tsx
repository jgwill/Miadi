"use client";

import Link from "next/link";
import { useAppPathname } from "@/lib/use-app-pathname";
import { CircleDashed, LoaderCircle, LogIn, LogOut, UserPlus, UserRound } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ReturnLink } from "@/components/community/return-link";
import { BarPanel } from "@/components/nav/bar-panel";
import { useViewer } from "@/components/nav/viewer";
import { api, initials } from "@/lib/community/client";
import { cn } from "@/lib/utils";
import { mountedPath } from "@/lib/public-mount";

/**
 * Who is here, in the bar. Not signed in: a sign-in door and a register door. Signed in: the person,
 * and a panel to the profile and sign-out; what else they may reach is in the bar's menus. While the
 * site cannot say who this is, it shows that, never a sign-in door to someone already signed in.
 */
export function IdentityChip() {
  const pathname = useAppPathname();
  const { person, pending } = useViewer();

  async function signOut() {
    await api("/api/identity/login", { method: "DELETE" });
    window.location.href = mountedPath("/me");
  }

  if (pending === "asking") {
    return <span role="img" className="nav-icon-btn" aria-label="Reading who you are" title="Reading who you are"><LoaderCircle size={16} strokeWidth={1.9} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /></span>;
  }
  if (pending === "unreadable") {
    return <span role="status" className="nav-unknown" title="This tries again when you come back to the tab."><CircleDashed size={16} strokeWidth={1.9} aria-hidden="true" className="shrink-0" /><span className="sr-only lg:not-sr-only">Who you are cannot be read right now</span></span>;
  }

  if (!person) {
    return (
      <BarPanel
        button={(props) => (
          <button {...props} className="nav-door miadi-press" title="Sign in or register">
            <LogIn size={16} strokeWidth={1.9} aria-hidden="true" className="nav-accent shrink-0" />
            Sign in
          </button>
        )}
      >
        {() => (
          <>
            <ReturnLink className="nav-row miadi-press">
              <LogIn size={17} strokeWidth={1.9} aria-hidden="true" className="nav-row-icon" />
              <span className="nav-row-label">Sign in with a token</span>
            </ReturnLink>
            <ReturnLink door="register" className="nav-row miadi-press">
              <UserPlus size={17} strokeWidth={1.9} aria-hidden="true" className="nav-row-icon" />
              <span className="nav-row-label">Register with a code</span>
            </ReturnLink>
          </>
        )}
      </BarPanel>
    );
  }

  return (
    <BarPanel
      button={(props, open) => (
        <button
          {...props}
          className={cn("nav-icon-btn miadi-press gap-2 px-1.5", pathname.startsWith("/me") && "nav-icon-btn--on")}
          aria-label={open ? "Close your menu" : `Signed in as ${person.name}. Open your menu`}
          title={person.name}
        >
          <Avatar className="nav-avatar h-6 w-6">
            <AvatarFallback className="bg-transparent text-[11px] font-semibold text-foreground">{initials(person.name)}</AvatarFallback>
          </Avatar>
          <span className="hidden max-w-[9rem] truncate text-sm font-medium text-foreground xl:inline">{person.name}</span>
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="nav-panel-who">
            <p className="nav-row-label truncate">{person.name}</p>
            <p className="nav-row-description">{person.roleLabel}{person.shared ? " · shared token" : ""}</p>
          </div>
          {/* A shared token has no profile and no tokens of its own (/me says so). */}
          {!person.shared && (
            <Link href="/me" onClick={close} className="nav-row miadi-press">
              <UserRound size={17} strokeWidth={1.9} aria-hidden="true" className="nav-row-icon" />
              <span className="nav-row-label">My profile &amp; tokens</span>
            </Link>
          )}
          <button type="button" onClick={() => { void signOut(); }} className="nav-row miadi-press w-full text-left">
            <LogOut size={17} strokeWidth={1.9} aria-hidden="true" className="nav-row-icon" />
            <span className="nav-row-label">Sign out</span>
          </button>
        </>
      )}
    </BarPanel>
  );
}
