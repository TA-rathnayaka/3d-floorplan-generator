'use client';

import React from 'react';
import { Button } from './ui/button';
import { X, Move, MousePointer2, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';

interface WalkInstructionsProps {
  onStart: () => void;
  onClose: () => void;
}

const WalkInstructions: React.FC<WalkInstructionsProps> = ({ onStart, onClose }) => {
  return (
    <div 
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={onStart}
    >
      <div 
        className="relative text-center text-white bg-black/50 p-8 rounded-xl max-w-md mx-auto shadow-2xl border border-white/20"
        onClick={e => e.stopPropagation()}
      >
        <Button 
          variant="ghost" 
          size="icon" 
          className="absolute top-2 right-2 text-white hover:bg-white/20" 
          onClick={onClose}
        >
          <X />
          <span className="sr-only">Close instructions</span>
        </Button>
        <h3 className="text-2xl font-bold mb-4">First-Person Mode</h3>
        <p className="text-muted-foreground mb-6">Click the screen to begin, then use your mouse and keyboard to explore.</p>
        
        <div className="grid grid-cols-2 gap-4 text-lg mb-8">
          <div className="flex flex-col items-center justify-center gap-2">
            <MousePointer2 size={32} />
            <p>Look Around</p>
          </div>
          <div className="flex flex-col items-center justify-center gap-2">
            <Move size={32}/>
            <p>Move</p>
            <div className="flex items-center gap-1 mt-1">
              <span className="p-2 border rounded-md">W</span>
              <span className="p-2 border rounded-md">A</span>
              <span className="p-2 border rounded-md">S</span>
              <span className="p-2 border rounded-md">D</span>
            </div>
             <div className="flex items-center gap-1 mt-1">
              <span className="p-2 border rounded-md"><ArrowUp/></span>
              <span className="p-2 border rounded-md"><ArrowLeft/></span>
              <span className="p-2 border rounded-md"><ArrowDown/></span>
              <span className="p-2 border rounded-md"><ArrowRight/></span>
            </div>
          </div>
        </div>

        <p className="text-sm text-muted-foreground mb-4">Press ESC to exit first-person mode.</p>
        
        <Button className="w-full" variant="secondary" onClick={onStart}>
          Start Exploring
        </Button>
      </div>
    </div>
  );
};

export default WalkInstructions;
