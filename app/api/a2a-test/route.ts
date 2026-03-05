/**
 * A2A Test Endpoint
 *
 * Simple isolated test for agent-to-agent communication
 *
 * GET /api/a2a-test
 *   Returns status and examples
 *
 * POST /api/a2a-test
 *   Runs the full A2A flow:
 *   1. Agent A executes a task
 *   2. Agent A sends message to Agent B
 *   3. Agent B receives and processes message
 *   4. Both log to shared trace
 */

import { NextRequest, NextResponse } from "next/server"
import { sendMessage, getMessages, markMessageAsRead } from "@/lib/a2a-message-broker"
import {
  initializeTrace,
  logAgentStart,
  logAgentComplete,
  logMessageSend,
  logMessageReceive,
  logTraceComplete
} from "@/lib/a2a-tracer"
import { randomUUID } from "crypto"

// For now: simple simulation without actual agent execution
// Once you confirm this works, we'll integrate AgentExecutor

async function simulateAgentExecution(
  agentId: string,
  task: string,
  context?: any
): Promise<any> {
  // Simulate agent thinking time
  await new Promise(resolve => setTimeout(resolve, 300))

  return {
    agentId,
    executionTime: 300,
    output: `Agent ${agentId} processed: "${task}"`,
    context,
    timestamp: new Date().toISOString(),
  }
}

export async function GET(request: NextRequest) {
  return NextResponse.json({
    status: "ready",
    message: "A2A Test Endpoint",
    endpoints: {
      POST: {
        description: "Run full A2A flow: Agent A → Message → Agent B",
        example: "curl -X POST http://localhost:3335/api/a2a-test",
      },
    },
    trace: {
      location: process.env.TRACE_LOG_PATH || "/src/logs.miadi.log",
      note: "All A2A interactions logged here with traceId prefix",
    },
  })
}

export async function POST(request: NextRequest) {
  try {
    // Generate unique trace ID for this A2A flow
    const traceId = `a2a-${randomUUID()}`

    // Initialize trace
    initializeTrace(traceId, "system")

    // Step 1: Agent A executes a task
    const agentAId = "agent-alpha"
    const taskForA = "Analyze this narrative beat and extract key tensions"

    logAgentStart(traceId, agentAId, "analysis", taskForA)

    const resultA = await simulateAgentExecution(agentAId, taskForA, {
      phase: "yellow",
      narrative: "Initial inquiry phase",
    })

    logAgentComplete(traceId, agentAId, resultA)

    // Step 2: Agent A sends message to Agent B
    const agentBId = "agent-beta"
    const messagePayload = {
      analysisResult: resultA.output,
      tensionsFound: [
        "Desire for clarity vs current confusion",
        "Vision for system vs current limitations",
      ],
      recommendation: "Proceed to reflection phase",
    }

    const message = await sendMessage(
      agentAId,
      agentBId,
      "analysis_complete",
      messagePayload
    )

    logMessageSend(traceId, agentAId, agentBId, "analysis_complete", messagePayload)

    // Step 3: Agent B retrieves messages
    const messages = await getMessages(agentBId)

    if (messages.length === 0) {
      throw new Error("Agent B has no messages!")
    }

    const receivedMessage = messages[0]
    logMessageReceive(traceId, agentBId, receivedMessage.id, receivedMessage.type)

    // Step 4: Agent B executes based on received message
    const taskForB = `Validate and reflect on tensions: ${messagePayload.tensionsFound.join(", ")}`

    logAgentStart(traceId, agentBId, "reflection", taskForB)

    const resultB = await simulateAgentExecution(agentBId, taskForB, {
      phase: "violet",
      priorAnalysis: messagePayload,
    })

    logAgentComplete(traceId, agentBId, resultB)

    // Mark message as read
    await markMessageAsRead(receivedMessage.id)

    // Trace complete
    logTraceComplete(traceId, "success", {
      agentAResult: resultA.output,
      messageTransfer: receivedMessage.type,
      agentBResult: resultB.output,
    })

    // Return flow summary
    return NextResponse.json({
      success: true,
      traceId,
      flow: [
        {
          step: 1,
          actor: agentAId,
          action: "execute",
          task: taskForA,
          result: resultA.output,
        },
        {
          step: 2,
          actor: agentAId,
          action: "send_message",
          recipient: agentBId,
          messageType: "analysis_complete",
          payloadSize: JSON.stringify(messagePayload).length,
        },
        {
          step: 3,
          actor: agentBId,
          action: "receive_message",
          messageId: receivedMessage.id,
          messageType: receivedMessage.type,
        },
        {
          step: 4,
          actor: agentBId,
          action: "execute",
          task: taskForB,
          result: resultB.output,
        },
      ],
      traceLocation: process.env.TRACE_LOG_PATH || "/src/logs.miadi.log",
      tracePrefix: `a2a.${traceId}.*`,
      nextStep: "Integrate with AgentExecutor for real agent execution",
    })
  } catch (error: any) {
    logTraceComplete("a2a-error", "error", {
      error: error.message,
    })

    return NextResponse.json(
      {
        success: false,
        error: error.message,
        stack: error.stack,
      },
      { status: 500 }
    )
  }
}
