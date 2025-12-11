'use client';

import * as React from 'react';
import { Sidebar, SidebarProvider, SidebarInset, SidebarTrigger, SidebarHeader } from '@/components/ui/sidebar';
import type { AnalyzeFloorPlanImageOutput } from '@/ai/flows/analyze-floor-plan-image';
import { initialFloorplanData } from '@/lib/floorplan-data';
import FloorplanViewer from '@/components/floorplan-viewer';
import SidebarControls from '@/components/sidebar-controls';
import { AppLogo } from '@/components/icons';
import { useToast } from '@/hooks/use-toast';

export type FloorplanData = AnalyzeFloorPlanImageOutput['floorPlanData'];

export default function Home() {
  const [floorplanData, setFloorplanData] = React.useState<FloorplanData>(JSON.stringify(initialFloorplanData));
  const [isLoading, setIsLoading] = React.useState(false);
  const [viewerKey, setViewerKey] = React.useState(Date.now());
  const { toast } = useToast();

  const handleDataUpdate = (newData: FloorplanData, fromAI: boolean = false) => {
    try {
      JSON.parse(newData); // Validate JSON
      setFloorplanData(newData);
      setViewerKey(Date.now()); // Force re-mount of viewer
      if (fromAI) {
        toast({
          title: 'Analysis Complete',
          description: 'The floor plan has been successfully analyzed and rendered.',
        });
      }
    } catch (e) {
      console.error('Failed to parse floorplan data:', e);
      handleError('Failed to parse floor plan data. The format is invalid.');
    }
  };

  const handleError = (message: string) => {
    toast({
      variant: 'destructive',
      title: 'An error occurred',
      description: message,
    });
  };

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2">
            <AppLogo className="w-8 h-8 text-primary" />
            <h1 className="text-xl font-semibold">Visionary Spaces</h1>
          </div>
        </SidebarHeader>
        <SidebarControls
          floorplanData={floorplanData}
          onDataUpdate={handleDataUpdate}
          setIsLoading={setIsLoading}
          onError={handleError}
          onRoomSelect={(roomId, x, z) => {
            // Trigger teleportation via window function
            if ((window as any).__teleportToRoom) {
              (window as any).__teleportToRoom(roomId, x, z);
            }
          }}
        />
      </Sidebar>
      <SidebarInset>
        <main className="relative flex-1 h-screen overflow-hidden">
          <div className="absolute top-4 left-4 z-10">
            <SidebarTrigger />
          </div>
          <FloorplanViewer
            key={viewerKey}
            floorplanData={floorplanData}
            isLoading={isLoading}
          />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
