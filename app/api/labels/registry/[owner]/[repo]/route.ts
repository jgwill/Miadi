import { Redis } from "@upstash/redis";
import { NextResponse } from "next/server";

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ owner: string; repo: string }> }
) {
  try {
    const { owner, repo } = await params;
    const key = `labels:registry:${owner}:${repo}`;

    const labelsData = await redis.hgetall(key);

    const labels = Object.entries(labelsData || {}).map(([name, jsonString]) =>
      JSON.parse(jsonString as string)
    );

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
