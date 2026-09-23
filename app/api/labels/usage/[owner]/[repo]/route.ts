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
    const pattern = `labels:usage:${owner}:${repo}:*`; // Pattern to scan for all usage counters

    let cursor = 0;
    let allKeys: string[] = [];
    do {
      const [nextCursor, keys] = await redis.scan(cursor, { match: pattern, count: 100 });
      allKeys = allKeys.concat(keys);
      cursor = nextCursor;
    } while (cursor !== 0);

    const usage: { [label: string]: number } = {};
    if (allKeys.length > 0) {
      const values = await redis.mget(...allKeys); // Get all values in one go
      allKeys.forEach((key, index) => {
        const labelName = key.split(':').pop(); // Extract label name from key
        if (labelName) {
          usage[labelName] = parseInt(values[index] || '0', 10);
        }
      });
    }

    return NextResponse.json({
      repository: `${owner}/${repo}`,
      usage,
    });
  } catch (error) {
    console.error("Error fetching label usage statistics:", error);
    return NextResponse.json(
      { error: "Internal Server Error", message: (error as Error).message },
      { status: 500 }
    );
  }
}
