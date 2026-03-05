/**
 * Structural Tension Chart Component
 * 
 * Visualizes collective progress toward shared vision
 */

'use client';

import { useCeremonyTension } from '@/lib/ceremony-spiral-hooks';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function StructuralTensionChart() {
  const { tensionData, loading } = useCeremonyTension();

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Structural Tension Chart</CardTitle>
          <CardDescription>Loading collective progress...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!tensionData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Structural Tension Chart</CardTitle>
          <CardDescription>No tension data available</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] flex items-center justify-center text-muted-foreground">
            <p>Begin ceremonies to track collective progress</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const currentPercentage = tensionData.structuralTension.currentState.completionPercentage;
  const tensionGap = tensionData.structuralTension.tensionGap;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Structural Tension Chart</CardTitle>
        <CardDescription>
          Collective progress toward shared vision
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* Progress Bar */}
          <div>
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium">Current State</span>
              <span className="font-medium">{currentPercentage}%</span>
            </div>
            <div className="w-full bg-secondary rounded-full h-4">
              <div
                className="bg-primary h-4 rounded-full transition-all duration-500"
                style={{ width: `${currentPercentage}%` }}
              />
            </div>
          </div>

          {/* States Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 border rounded-lg">
              <h3 className="font-semibold mb-2 text-sm text-muted-foreground">
                Current State
              </h3>
              <p className="text-sm mb-3">
                {tensionData.structuralTension.currentState.description}
              </p>
              <div className="space-y-1">
                <p className="text-xs font-medium">Gaps:</p>
                <ul className="text-xs text-muted-foreground space-y-1">
                  {tensionData.structuralTension.currentState.gaps.map((gap, i) => (
                    <li key={i} className="flex items-start">
                      <span className="mr-2">•</span>
                      <span>{gap}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="p-4 border rounded-lg bg-primary/5">
              <h3 className="font-semibold mb-2 text-sm text-primary">
                Desired State
              </h3>
              <p className="text-sm mb-3">
                {tensionData.structuralTension.desiredState.vision}
              </p>
              <div className="space-y-1">
                <p className="text-xs font-medium">Milestones:</p>
                <ul className="text-xs text-muted-foreground space-y-1">
                  {tensionData.structuralTension.desiredState.milestones.map((milestone, i) => (
                    <li key={i} className="flex items-start">
                      <span className="mr-2">✓</span>
                      <span>{milestone}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Collective Contributions */}
          <div className="p-4 border rounded-lg bg-secondary/20">
            <h3 className="font-semibold mb-3">Collective Contributions</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-2xl font-bold">
                  {tensionData.structuralTension.collectiveContributions.totalParticipants}
                </p>
                <p className="text-xs text-muted-foreground">Participants</p>
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {tensionData.structuralTension.collectiveContributions.ceremonies}
                </p>
                <p className="text-xs text-muted-foreground">Ceremonies</p>
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {tensionData.structuralTension.collectiveContributions.consensusReached}
                </p>
                <p className="text-xs text-muted-foreground">Consensus Reached</p>
              </div>
              <div>
                <p className="text-2xl font-bold">
                  {tensionData.structuralTension.collectiveContributions.relationshipStrength}
                </p>
                <p className="text-xs text-muted-foreground">Relationship</p>
              </div>
            </div>
          </div>

          {/* Tension Gap */}
          <div className="text-center p-4 border rounded-lg">
            <p className="text-sm text-muted-foreground mb-2">
              Tension Gap to Vision
            </p>
            <p className="text-4xl font-bold text-primary">{tensionGap}%</p>
            <p className="text-xs text-muted-foreground mt-2">
              This tension creates the creative force for advancement
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
