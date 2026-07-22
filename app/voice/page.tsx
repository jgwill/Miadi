// /voice — the Listening Portal. Server component: reads the (non-secret)
// SSH/pwd display config from the environment and hands it to the client
// portal. Never exposes tokens or secrets.
import VoicePortal from "./components/VoicePortal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Miadi Voice — Listening Portal",
};

export default function VoicePage() {
  const config = {
    host: process.env.ASSEMBLY_VOICE_HOST || "",
    user: process.env.ASSEMBLY_VOICE_SSH_USER || "",
    defaultPwd: process.env.ASSEMBLY_VOICE_DEFAULT_PWD || "",
  };
  return <VoicePortal config={config} />;
}
