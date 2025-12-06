'use client';

import React from 'react';
import { Button } from './ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';
import { Glasses, PersonStanding, MousePointer2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type ControlMode = 'orbit' | 'walk' | 'vr';

interface ViewerToolbarProps {
  currentMode: ControlMode;
  onModeChange: (mode: ControlMode) => void;
  isVRAvailable: boolean;
}

const ViewerToolbar: React.FC<ViewerToolbarProps> = ({ currentMode, onModeChange, isVRAvailable }) => {
  const modes = [
    { id: 'orbit', icon: MousePointer2, label: 'Orbit View' },
    { id: 'walk', icon: PersonStanding, label: 'First-Person' },
    { id: 'vr', icon: Glasses, label: 'Enter VR', available: isVRAvailable },
  ];

  return (
    <TooltipProvider>
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 bg-background/80 backdrop-blur-sm p-2 rounded-lg shadow-lg flex gap-2 border">
        {modes.map(mode => {
          if (mode.available === false) return null;
          return (
            <Tooltip key={mode.id}>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant={currentMode === mode.id ? 'default' : 'ghost'}
                  className="w-12 h-12"
                  onClick={() => onModeChange(mode.id as ControlMode)}
                >
                  <mode.icon className="h-6 w-6" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">
                <p>{mode.label}</p>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
};

export default ViewerToolbar;
