/**
 * Ceremonial Timeline Component
 * 
 * Displays ceremonies in circular/spiral time pattern
 */

'use client';

import type { CeremonyData } from '@/types/ceremony';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

interface CeremonialTimelineProps {
  ceremonies: CeremonyData[];
}

const phaseColors: Record<string, string> = {
  miigwechiwendam: 'bg-purple-500',
  nindokendaan: 'bg-blue-500',
  ningwaab: 'bg-green-500',
  nindoodam: 'bg-yellow-500',
  migwech: 'bg-pink-500',
};

const phaseNames: Record<string, string> = {
  miigwechiwendam: 'Sacred Space',
  nindokendaan: 'Two-Eyed Research',
  ningwaab: 'Knowledge Integration',
  nindoodam: 'Creative Expression',
  migwech: 'Ceremonial Closing',
};

export function CeremonialTimeline({ ceremonies }: CeremonialTimelineProps) {
  // Sort ceremonies by timestamp (most recent first)
  const sortedCeremonies = [...ceremonies].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ceremonial Timeline</CardTitle>
        <CardDescription>
          Recent ceremonies in circular time
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[600px] pr-4">
          <div className="space-y-4">
            {sortedCeremonies.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No ceremonies yet</p>
                <p className="text-sm mt-2">Create your first ceremonial event</p>
              </div>
            ) : (
              sortedCeremonies.map((ceremony) => (
                <div
                  key={ceremony.spiralKey}
                  className="border-l-4 pl-4 pb-4"
                  style={{
                    borderColor: phaseColors[ceremony.phase] || '#888',
                  }}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <Badge
                        variant="outline"
                        className="mb-2"
                        style={{
                          backgroundColor: `color-mix(in srgb, ${phaseColors[ceremony.phase]} 20%, transparent)`,
                          borderColor: phaseColors[ceremony.phase],
                        }}
                      >
                        {phaseNames[ceremony.phase] || ceremony.phase}
                      </Badge>
                      <h4 className="font-semibold">{ceremony.type.toUpperCase()}: {ceremony.id}</h4>
                      <p className="text-sm text-muted-foreground">
                        {new Date(ceremony.timestamp).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div>
                      <span className="font-medium">Participants: </span>
                      <span className="text-muted-foreground">
                        {ceremony.participants.map(p => p.name).join(', ')}
                      </span>
                    </div>

                    {ceremony.relationshipImpacts.length > 0 && (
                      <div>
                        <span className="font-medium">Relationship Impacts: </span>
                        <ul className="text-muted-foreground ml-4 mt-1">
                          {ceremony.relationshipImpacts.map((impact, i) => (
                            <li key={i} className="list-disc">{impact}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {ceremony.consensusStatus && (
                      <div>
                        <span className="font-medium">Consensus: </span>
                        <span className="text-muted-foreground">
                          {ceremony.consensusStatus.reached ? '✓ Reached' : '⋯ In Progress'}
                          {' '}({ceremony.consensusStatus.phase})
                        </span>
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
