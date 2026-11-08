// /voice — the Listening Portal. Server component: reads the (non-secret)
// SSH/pwd display config from the environment and hands it to the client
// portal. Never exposes tokens or secrets.
import { sanitizePwd } from "@miadi/voice";

import { accessDoor } from "@/components/community/access-door";

import VoicePortal from "./components/VoicePortal";
import { pageTitle } from "@/lib/page-title";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
  title: pageTitle("Voice"),
};

export default async function VoicePage() {
  // The ledger is agents speaking to the operator: admins only (jgwill/Miadi#712).
  const door = await accessDoor("admin", "The listening portal is for the people who run this host.");
  if (door) return door;

  const config = {
    host: process.env.ASSEMBLY_VOICE_HOST || "",
    user: process.env.ASSEMBLY_VOICE_SSH_USER || "",
    // Sanitized: defaultPwd feeds `cd <pwd>` / `ssh … "cd <pwd>"` copy strings.
    // A value with shell metacharacters is dropped (→ "") rather than shipped.
    defaultPwd: sanitizePwd(process.env.ASSEMBLY_VOICE_DEFAULT_PWD) || "",
  };
  return <VoicePortal config={config} />;
}
