import { installPublicMount } from "@/lib/public-mount";

// Before the app starts, so its first request and first link already carry the mount.
installPublicMount();
