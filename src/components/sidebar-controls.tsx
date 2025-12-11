'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { handleAnalyzeImage, type FormState } from '@/app/actions';
import type { FloorplanData } from '@/app/page';
import { initialFloorplanData } from '@/lib/floorplan-data';
import { UploadCloud, FileImage, Wand2 } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';
import { Separator } from './ui/separator';
import { suggestFurniturePlacement, SuggestFurniturePlacementInput } from '@/ai/flows/suggest-furniture-placement';
import { recommendFurniturePlacement, RecommendFurniturePlacementInput } from '@/ai/flows/recommend-furniture-placement';
import { useToast } from '@/hooks/use-toast';
import RoomNavigation from './room-navigation';

interface SidebarControlsProps {
  floorplanData: FloorplanData;
  onDataUpdate: (data: FloorplanData, fromAI?: boolean) => void;
  setIsLoading: (loading: boolean) => void;
  onError: (message: string) => void;
  onRoomSelect?: (roomId: string, x: number, z: number) => void;
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" className="w-full" disabled={pending}>
      <Wand2 className="mr-2 h-4 w-4" />
      {pending ? 'Analyzing...' : 'Analyze with AI'}
    </Button>
  );
}

export default function SidebarControls({ floorplanData, onDataUpdate, setIsLoading, onError, onRoomSelect }: SidebarControlsProps) {
  const [initialState, setInitialState] = React.useState<FormState>({ message: '' });
  const [formState, formAction, isPending] = useActionState(handleAnalyzeImage, initialState);
  const [imagePreview, setImagePreview] = React.useState<string | null>(null);
  const formRef = React.useRef<HTMLFormElement>(null);
  const processedFormStateRef = React.useRef<string | null>(null);
  const { toast } = useToast();

  React.useEffect(() => {
    setIsLoading(isPending);
    
    // Create a unique key for this form state to prevent reprocessing
    const formStateKey = formState?.message + (formState?.data || '');
    
    // Only process if this is a new form state we haven't seen before
    if (!isPending && formStateKey !== processedFormStateRef.current) {
      if (formState?.message === 'success' && formState.data) {
        try {
          // Validate JSON before passing to onDataUpdate
          JSON.parse(formState.data);
          onDataUpdate(formState.data, true);
          formRef.current?.reset();
          setImagePreview(null);
          processedFormStateRef.current = formStateKey;
        } catch (error) {
          console.error('Invalid JSON from AI response:', error);
          onError('The AI returned invalid data. Please try again.');
          processedFormStateRef.current = formStateKey;
        }
      } else if (formState?.message && formState.message !== 'success') {
        onError(formState.message);
        processedFormStateRef.current = formStateKey;
      }
    }
  }, [formState, isPending, onDataUpdate, onError, setIsLoading]);

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setImagePreview(null);
    }
  };
  
  const handleSuggestFurniture = async () => {
    setIsLoading(true);
    toast({ title: "Thinking...", description: "Generating furniture suggestions..." });
    try {
      const currentData = JSON.parse(floorplanData);
      const suggestionsPromises = currentData.rooms.map((room: any) => {
        const roomPolygon = room.polygon;
        const minX = Math.min(...roomPolygon.map((p: number[]) => p[0]));
        const maxX = Math.max(...roomPolygon.map((p: number[]) => p[0]));
        const minY = Math.min(...roomPolygon.map((p: number[]) => p[1]));
        const maxY = Math.max(...roomPolygon.map((p: number[]) => p[1]));

        const input: SuggestFurniturePlacementInput = {
          roomType: room.name,
          roomDimensions: {
            width: maxX - minX,
            depth: maxY - minY,
          }
        };
        return suggestFurniturePlacement(input);
      });

      const results = await Promise.all(suggestionsPromises);
      const newFurniture = results.flatMap(res => res.furnitureSuggestions);
      
      const updatedData = { ...currentData, furniture: newFurniture };
      onDataUpdate(JSON.stringify(updatedData), true);
      toast({ title: "Success!", description: "New furniture layout has been generated." });

    } catch (error) {
      console.error("Failed to suggest furniture:", error);
      onError("An error occurred while suggesting furniture.");
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleRecommendFurniture = async () => {
    setIsLoading(true);
    toast({ title: "Thinking...", description: "Generating furniture recommendations..." });
    try {
      const currentData = JSON.parse(floorplanData);
      const recommendationsPromises = currentData.rooms.map((room: any) => {
        const roomPolygon = room.polygon;
        const minX = Math.min(...roomPolygon.map((p: number[]) => p[0]));
        const maxX = Math.max(...roomPolygon.map((p: number[]) => p[0]));
        const minY = Math.min(...roomPolygon.map((p: number[]) => p[1]));
        const maxY = Math.max(...roomPolygon.map((p: number[]) => p[1]));
        
        const input: RecommendFurniturePlacementInput = {
            roomType: room.name,
            roomDimensions: {
                width: maxX - minX,
                depth: maxY - minY,
            },
            floorPlanData: floorplanData,
        };
        return recommendFurniturePlacement(input);
      });
      
      const results = await Promise.all(recommendationsPromises);
      const newFurniture = results.flatMap(res => res.furnitureRecommendations);
      
      const updatedData = { ...currentData, furniture: newFurniture };
      onDataUpdate(JSON.stringify(updatedData), true);
      toast({ title: "Success!", description: "New furniture recommendations have been generated." });

    } catch (error) {
      console.error("Failed to recommend furniture:", error);
      onError("An error occurred while recommending furniture.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollArea className="h-full">
      <div className="flex flex-col h-full p-4 gap-6">
        <Accordion type="single" collapsible defaultValue="item-1" className="w-full">
          <AccordionItem value="item-1">
            <AccordionTrigger className="text-base font-semibold">Upload Your Plan</AccordionTrigger>
            <AccordionContent>
              <form ref={formRef} action={formAction} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="floorPlanImage">Floor Plan Image</Label>
                  <div
                    className="relative flex flex-col justify-center items-center w-full h-48 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted transition-colors"
                    onClick={() => document.getElementById('floorPlanImage')?.click()}
                  >
                    {imagePreview ? (
                      <img src={imagePreview} alt="Preview" className="h-full w-full object-contain rounded-lg" />
                    ) : (
                      <div className="text-center p-4 text-muted-foreground">
                        <UploadCloud className="mx-auto h-10 w-10" />
                        <p className="mt-2 text-sm">Click to upload or drag & drop</p>
                        <p className="text-xs">PNG, JPG, WEBP</p>
                      </div>
                    )}
                    <Input
                      id="floorPlanImage"
                      name="floorPlanImage"
                      type="file"
                      className="sr-only"
                      accept="image/png, image/jpeg, image/webp"
                      onChange={handleImageChange}
                      required
                    />
                  </div>
                   {formState?.message && !formState.data && formState.message !== 'success' && <p className="text-sm font-medium text-destructive">{formState.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description (Optional)</Label>
                  <Textarea
                    id="description"
                    name="description"
                    placeholder="e.g., 'A modern apartment with an open kitchen. Make the living room cozy.'"
                    className="resize-none"
                  />
                </div>
                <SubmitButton />
              </form>
            </AccordionContent>
          </AccordionItem>
           <AccordionItem value="item-3">
              <AccordionTrigger className="text-base font-semibold">AI Furniture Designer</AccordionTrigger>
              <AccordionContent className="space-y-3">
                <p className="text-sm text-muted-foreground">Let AI automatically furnish your space.</p>
                <Button variant="outline" className="w-full" onClick={handleSuggestFurniture} disabled={isPending}>
                  <Wand2 className="mr-2 h-4 w-4" />
                  Auto-Furnish
                </Button>
                 <Button variant="outline" className="w-full" onClick={handleRecommendFurniture} disabled={isPending}>
                  <Wand2 className="mr-2 h-4 w-4" />
                  Re-Furnish
                </Button>
              </AccordionContent>
            </AccordionItem>
          <AccordionItem value="item-2">
            <AccordionTrigger className="text-base font-semibold">Load a Sample</AccordionTrigger>
            <AccordionContent>
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Don't have a floor plan? Try our sample project.</p>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => onDataUpdate(JSON.stringify(initialFloorplanData))}
                >
                  <FileImage className="mr-2 h-4 w-4" />
                  Load Sample Project
                </Button>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        <Separator className="my-4" />
        <RoomNavigation floorplanData={floorplanData} onRoomSelect={onRoomSelect || (() => {})} />
      </div>
    </ScrollArea>
  );
}
