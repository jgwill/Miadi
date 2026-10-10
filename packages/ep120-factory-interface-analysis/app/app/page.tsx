import { EpisodeExperience } from '@/components/episode-experience'
import { getEpisodeEvidence } from '@/lib/episode-data'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const evidence = await getEpisodeEvidence()
  return <EpisodeExperience evidence={evidence} />
}
