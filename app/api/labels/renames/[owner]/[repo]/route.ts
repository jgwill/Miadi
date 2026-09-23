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
    const key = `labels:renames:${owner}:${repo}`;

    const rawRenames = await redis.lrange(key, 0, -1); // Get all renames

    const renames = rawRenames.map((renameStr) => JSON.parse(renameStr));

    return NextResponse.json({
      repository: `${owner}/${repo}`,
      renames,
      total: renames.length,
    });
  } catch (error) {
    console.error("Error fetching label rename history:", error);
    return NextResponse.json(
      { error: "Internal Server Error", message: (error as Error).message },
      { status: 500 }
    );
  }
}
