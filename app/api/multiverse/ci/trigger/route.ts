import { NextResponse } from "next/server";
import { trace } from "@/lib/tracer"; // Assuming tracer is available

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const headers = Object.fromEntries(request.headers.entries());

    trace("multiverse.ci.trigger.received", { body, headers });

    return NextResponse.json({
      message: "Engineer World CI trigger received",
      status: "success",
      receivedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error in Engineer World CI trigger:", error);
    trace("multiverse.ci.trigger.error", { error: (error as Error).message, headers: Object.fromEntries(request.headers.entries()) });
    return NextResponse.json(
      { error: "Internal Server Error", message: (error as Error).message },
      { status: 500 }
    );
  }
}
