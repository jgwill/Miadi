import { NextResponse } from "next/server";
import { trace } from "@/lib/tracer"; // Assuming tracer is available

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const headers = Object.fromEntries(request.headers.entries());

    trace("multiverse.story.beat.received", { body, headers });

    return NextResponse.json({
      message: "Story Engine World beat received",
      status: "success",
      receivedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error in Story Engine World beat:", error);
    trace("multiverse.story.beat.error", { error: (error as Error).message, headers: Object.fromEntries(request.headers.entries()) });
    return NextResponse.json(
      { error: "Internal Server Error", message: (error as Error).message },
      { status: 500 }
    );
  }
}
