import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/api-access";

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ label: string }> }
) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { label } = await params;
    const key = `labels:index:${label}`;

    const repositories = await redis.smembers(key); // Get all members from the SET

    let totalApplications = 0;
    // For a more accurate total_applications, we would need to iterate through
    // each repository and query its labels:usage:{owner}:{repo}:{label} STRING key.
    // For now, we'll return 0 as the architecture document example does not show how this is computed easily.

    return NextResponse.json({
      label: label,
      repositories: repositories,
      total_repos: repositories.length,
      total_applications: totalApplications, // Placeholder for now, can be enhanced
    });
  } catch (error) {
    console.error("Error fetching cross-repo label index:", error);
    return NextResponse.json(
      { error: "Internal Server Error", message: (error as Error).message },
      { status: 500 }
    );
  }
}
