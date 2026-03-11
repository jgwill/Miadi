/**
 * Ceremony Spiral Dashboard
 * 
 * Main interface for viewing and managing ceremonial processes
 */

'use client';

import { useCeremonySpiral } from '@/lib/ceremony-spiral-hooks';
import { CeremonialTimeline } from '@/components/ceremony/CeremonialTimeline';
import { StructuralTensionChart } from '@/components/ceremony/StructuralTensionChart';
import { ConsensusStatus } from '@/components/ceremony/ConsensusStatus';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CeremonyNav } from '../page';

export default function CeremonyDashboard() {
  const { ceremonies, loading } = useCeremonySpiral();

  if (loading) {
    return (
      <div className="container mx-auto p-8">
        <CeremonyNav active="dashboard" />
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading ceremonies...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-8">
      <CeremonyNav active="dashboard" />
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-2">Ceremony Spiral Dashboard</h1>
        <p className="text-muted-foreground">
          Honoring Indigenous relational accountability in technical development
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <Card>
          <CardHeader>
            <CardTitle>Total Ceremonies</CardTitle>
            <CardDescription>All ceremonial events</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{ceremonies.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active Consensus</CardTitle>
            <CardDescription>Ongoing community dialogue</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {ceremonies.filter(c => c.type === 'pr' && c.phase !== 'migwech').length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Completed</CardTitle>
            <CardDescription>Ceremonies closed with gratitude</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {ceremonies.filter(c => c.phase === 'migwech').length}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="col-span-1 lg:col-span-2">
          <StructuralTensionChart />
        </div>

        <div>
          <CeremonialTimeline ceremonies={ceremonies} />
        </div>

        <div>
          <ConsensusStatus />
        </div>
      </div>
    </div>
  );
}
