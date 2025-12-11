'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { DoorOpen } from 'lucide-react';
import type { FloorplanData } from '@/app/page';

interface RoomNavigationProps {
  floorplanData: FloorplanData;
  onRoomSelect: (roomId: string, x: number, z: number) => void;
}

export default function RoomNavigation({ floorplanData, onRoomSelect }: RoomNavigationProps) {
  const [rooms, setRooms] = React.useState<any[]>([]);

  React.useEffect(() => {
    try {
      const data = JSON.parse(floorplanData);
      const roomList = data.rooms || [];
      setRooms(roomList);
    } catch (e) {
      console.error('Failed to parse floorplan data for rooms:', e);
      setRooms([]);
    }
  }, [floorplanData]);

  const handleRoomClick = (room: any) => {
    if (!room.polygon || room.polygon.length === 0) {
      console.warn('Room has no polygon:', room);
      return;
    }

    // Calculate center of room polygon
    let sumX = 0;
    let sumZ = 0;
    room.polygon.forEach((point: number[]) => {
      sumX += point[0];
      sumZ += point[1];
    });
    const centerX = sumX / room.polygon.length;
    const centerZ = sumZ / room.polygon.length;

    console.log('Teleporting to room:', room.name || room.id, 'at', centerX, centerZ);
    onRoomSelect(room.id, centerX, centerZ);
    
    // Also try direct window call as backup
    if ((window as any).__teleportToRoom) {
      (window as any).__teleportToRoom(room.id, centerX, centerZ);
    }
  };

  if (rooms.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div className="px-3 py-2">
        <h3 className="text-sm font-semibold text-sidebar-foreground/80">Room Navigation</h3>
        <p className="text-xs text-sidebar-foreground/60 mt-1">Click to teleport to a room</p>
      </div>
      <Separator />
      <ScrollArea className="h-[calc(100vh-200px)]">
        <div className="px-2 space-y-1">
          {rooms.map((room) => (
            <Button
              key={room.id}
              variant="ghost"
              className="w-full justify-start text-left"
              onClick={() => handleRoomClick(room)}
            >
              <DoorOpen className="mr-2 h-4 w-4" />
              <span className="truncate">{room.name || `Room ${room.id}`}</span>
            </Button>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}

