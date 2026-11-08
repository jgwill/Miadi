import { LiveStoryMonitor } from "@/components/live-story-monitor"
import { pageTitle } from "@/lib/page-title"

export default function LiveStoryMonitorPage() {
  return <LiveStoryMonitor />
}

export const metadata = {
  title: pageTitle("Live Story"),
  description: "Real-time narrative dashboard transforming development work into immersive story scenes from three perspectives"
}
