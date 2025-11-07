/**
 * Consensus Status Component
 * 
 * Displays active consensus-building processes
 */

'use client';

import { useConsensus } from '@/lib/ceremony-spiral-hooks';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

const phaseColors: Record<string, string> = {
  Review: 'bg-blue-500',
  Dialogue: 'bg-purple-500',
  Synthesis: 'bg-green-500',
  Agreement: 'bg-pink-500',
};

export function ConsensusStatus() {
  const { activeCeremonies, loading } = useConsensus();

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Active Consensus Building</CardTitle>
          <CardDescription>Loading active ceremonies...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Active Consensus Building</CardTitle>
        <CardDescription>
          Ongoing community dialogue processes
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[600px] pr-4">
          <div className="space-y-4">
            {activeCeremonies.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No active consensus processes</p>
                <p className="text-sm mt-2">All ceremonies are in harmony</p>
              </div>
            ) : (
              activeCeremonies.map((ceremony) => (
                <div
                  key={ceremony.id}
                  className="border-l-4 pl-4 pb-4"
                  style={{
                    borderColor: phaseColors[ceremony.phase] || '#888',
                  }}
                >
                  <div className="mb-2">
                    <Badge
                      variant="outline"
                      className="mb-2"
                      style={{
                        backgroundColor: `color-mix(in srgb, ${phaseColors[ceremony.phase] || '#888'} 20%, transparent)`,
                        borderColor: phaseColors[ceremony.phase] || '#888',
                      }}
                    >
                      {ceremony.phase}
                    </Badge>
                    <h4 className="font-semibold">{ceremony.title}</h4>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-muted-foreground">Participation</span>
                        <span className="font-medium">{ceremony.participationRate}</span>
                      </div>
                      <div className="w-full bg-secondary rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full transition-all duration-300"
                          style={{ width: ceremony.participationRate }}
                        />
                      </div>
                    </div>

                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Perspectives Engaged</span>
                      <span className="font-medium">{ceremony.perspectivesEngaged}</span>
                    </div>

                    {ceremony.phase === 'Agreement' && (
                      <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded text-sm text-green-700 dark:text-green-300">
                        ✓ Ready for ceremonial merge
                      </div>
                    )}

                    {ceremony.phase === 'Review' && (
                      <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded text-sm text-blue-700 dark:text-blue-300">
                        ⋯ Awaiting community review
                      </div>
                    )}

                    {ceremony.phase === 'Dialogue' && (
                      <div className="p-2 bg-purple-50 dark:bg-purple-900/20 rounded text-sm text-purple-700 dark:text-purple-300">
                        💬 Community dialogue in progress
                      </div>
                    )}

                    {ceremony.phase === 'Synthesis' && (
                      <div className="p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded text-sm text-yellow-700 dark:text-yellow-300">
                        🔄 Synthesizing perspectives
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
