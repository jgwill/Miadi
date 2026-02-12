import { NextResponse } from "next/server";
import { trace } from "@/lib/tracer"; // Assuming tracer is available

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const headers = Object.fromEntries(request.headers.entries());

    trace("multiverse.ceremony.log.received", { body, headers });

    return NextResponse.json({
      message: "Ceremony World log received",
      status: "success",
      receivedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error in Ceremony World log:", error);
    trace("multiverse.ceremony.log.error", { error: (error as Error).message, headers: Object.fromEntries(request.headers.entries()) });
    return NextResponse.json(
      { error: "Internal Server Error", message: (error as Error).message },
      { status: 500 }
    );
  }
}
