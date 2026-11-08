import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/api-access";

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ owner: string; repo: string }> }
) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { owner, repo } = await params;
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const filterLabel = searchParams.get("label");

    const key = `labels:applied:${owner}:${repo}`;

    // Redis LIST stores newest first (LPUSH), so we read from the head
    const rawEvents = await redis.lrange(key, 0, limit - 1);

    const events = rawEvents
      .map((eventStr) => JSON.parse(eventStr))
      .filter((event) => (filterLabel ? event.label === filterLabel : true));

    return NextResponse.json({
      repository: `${owner}/${repo}`,
      events,
      total: events.length, // This is the total for the filtered/limited set
    });
  } catch (error) {
    console.error("Error fetching label application history:", error);
    return NextResponse.json(
      { error: "Internal Server Error", message: (error as Error).message },
      { status: 500 }
    );
  }
}
