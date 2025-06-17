"use client";
import App from "@/agent-system/App";
import { AgentProvider } from "@/agent-system/contexts/AgentContext";
import { MessageProvider } from "@/agent-system/contexts/MessageContext";

export default function AgentCommunicationPage() {
  return (
    <MessageProvider>
      <AgentProvider>
        <App />
      </AgentProvider>
    </MessageProvider>
  );
}
