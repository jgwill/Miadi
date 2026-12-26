"use client";

import { useId, useState, type ReactNode } from "react";
import { Ban, ChevronLeft, ChevronRight, CircleDot, House, Search, ShieldCheck, UserRound } from "lucide-react";

export type CircleMembership = {
  circle_id: string;
  name: string;
  role: string;
  own?: boolean;
};

export type ProfileToken = {
  id: string;
  label: string;
  created_at: string;
  last_used_at?: string | null;
  revoked_at?: string | null;
};

const circlesPerPage = 8;

export function CircleMemberships({
  circles,
  renderName,
  renderActions,
}: {
  circles: readonly CircleMembership[];
  renderName?: (circle: CircleMembership) => ReactNode;
  renderActions?: (circle: CircleMembership) => ReactNode;
}) {
  const searchId = useId();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const search = query.trim().toLocaleLowerCase();
  const matches = circles.filter((circle) => circle.name.toLocaleLowerCase().includes(search));
  matches.sort((a, b) => Number(Boolean(b.own)) - Number(Boolean(a.own)));

  const lastPage = Math.max(0, Math.ceil(matches.length / circlesPerPage) - 1);
  const currentPage = Math.min(page, lastPage);
  const start = currentPage * circlesPerPage;
  const visible = matches.slice(start, start + circlesPerPage);

  if (circles.length === 0) return <p className="miadi-profile-muted">You are in no circle yet.</p>;

  return (
    <div className="miadi-profile-stack">
      {(circles.length > circlesPerPage || query) && (
        <div className="miadi-profile-search">
          <label htmlFor={searchId}><Search size={16} strokeWidth={1.9} aria-hidden="true" /><span>Search circles</span></label>
          <input
            id={searchId}
            type="search"
            placeholder="Find a circle by name"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(0); }}
          />
        </div>
      )}
      {visible.length > 0 && (
        <ul className="miadi-profile-list" aria-label="Circle memberships">
          {visible.map((circle) => {
            const Role = circle.role === "facilitator" ? ShieldCheck : UserRound;
            return (
              <li className="miadi-profile-row miadi-profile-membership" key={circle.circle_id}>
                <div className="miadi-profile-name">
                  {circle.own && <House size={16} strokeWidth={1.9} role="img" aria-label="Your own circle"><title>Your own circle</title></House>}
                  {renderName ? renderName(circle) : circle.name}
                </div>
                <div className="miadi-profile-actions">
                  <span className="miadi-profile-role"><Role size={15} strokeWidth={1.9} aria-hidden="true" />{circle.role}</span>
                  {renderActions?.(circle)}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="miadi-profile-pagination">
        <p className="miadi-profile-muted" role="status">
          {matches.length ? `${start + 1}–${start + visible.length} of ${matches.length} circles` : "No circles match your search."}
        </p>
        {lastPage > 0 && (
          <div className="miadi-profile-actions">
            <button type="button" className="miadi-press miadi-profile-page-button" aria-label="Previous circles" title="Previous circles" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
              <ChevronLeft size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
            <button type="button" className="miadi-press miadi-profile-page-button" aria-label="Next circles" title="Next circles" disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>
              <ChevronRight size={17} strokeWidth={1.9} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function TokenList({
  tokens,
  renderActions,
  renderDetails,
}: {
  tokens: readonly ProfileToken[];
  renderActions?: (token: ProfileToken) => ReactNode;
  renderDetails?: (token: ProfileToken) => ReactNode;
}) {
  if (tokens.length === 0) return <p className="miadi-profile-muted">No tokens yet.</p>;

  return (
    <ul className="miadi-profile-list" aria-label="Token records">
      {tokens.map((token) => {
        const State = token.revoked_at ? Ban : CircleDot;
        return (
          <li className="miadi-profile-row" key={token.id}>
            <div className="miadi-profile-token">
              <div className="miadi-profile-name">
                <State size={16} strokeWidth={1.9} aria-hidden="true" />
                {token.label}
              </div>
              <p className="miadi-profile-muted">
                {token.revoked_at ? "Revoked" : token.last_used_at ? (
                  <>Last used <time dateTime={token.last_used_at} suppressHydrationWarning>{new Date(token.last_used_at).toLocaleString()}</time></>
                ) : "Never used"}
                {" · Issued "}
                <time dateTime={token.created_at} suppressHydrationWarning>{new Date(token.created_at).toLocaleDateString()}</time>
              </p>
            </div>
            {!token.revoked_at && renderActions?.(token)}
            {!token.revoked_at && renderDetails?.(token)}
          </li>
        );
      })}
    </ul>
  );
}
