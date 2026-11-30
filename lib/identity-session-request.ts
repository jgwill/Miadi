/** The portal changes browser sessions through same-origin JSON requests. */
export function sessionRequestDenied(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") {
    return Response.json({ error: "Session changes require a same-origin request" }, { status: 403 });
  }

  // Clients without Fetch Metadata can use JSON. Browsers must preflight
  // cross-origin JSON and DELETE requests, even when Fetch Metadata is absent.
  if (request.method === "POST") {
    const mediaType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
    if (mediaType !== "application/json") {
      return Response.json({ error: "Expected application/json" }, { status: 415 });
    }
  }
  return null;
}
