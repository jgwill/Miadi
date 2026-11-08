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
    const key = `labels:registry:${owner}:${repo}`;

    const labelsData = await redis.hgetall(key);

    const labels = Object.entries(labelsData || {}).map(([name, jsonString]) => {
      try {
        if (typeof jsonString === 'string' && jsonString.length > 0) {
          return JSON.parse(jsonString);
        }
        // If jsonString is not a valid string or is empty, return null or an empty object
        return null;
      } catch (e) {
        console.error(`Error parsing JSON for label '${name}':`, jsonString, e);
        return null; // Skip malformed entry
      }
    }).filter(label => label !== null); // Remove any null entries resulting from parsing errors

    return NextResponse.json({
      repository: `${owner}/${repo}`,
      labels,
      count: labels.length,
    });

    return NextResponse.json({
      repository: `${owner}/${repo}`,
      labels,
      count: labels.length,
    });
  } catch (error) {
    console.error("Error fetching label registry:", error);
    return NextResponse.json(
      { error: "Internal Server Error", message: (error as Error).message },
      { status: 500 }
    );
  }
}
