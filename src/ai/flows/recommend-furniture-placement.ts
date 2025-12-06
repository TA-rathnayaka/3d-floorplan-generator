'use server';

/**
 * @fileOverview Recommends optimal furniture placements within the 3D environment based on the room type and dimensions.
 *
 * - recommendFurniturePlacement - A function that recommends furniture placement.
 * - RecommendFurniturePlacementInput - The input type for the recommendFurniturePlacement function.
 * - RecommendFurniturePlacementOutput - The return type for the recommendFurniturePlacement function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const RecommendFurniturePlacementInputSchema = z.object({
  roomType: z.string().describe('The type of room to suggest furniture placement for.'),
  roomDimensions:
    z.object({
      width: z.number().describe('The width of the room in meters.'),
      depth: z.number().describe('The depth of the room in meters.'),
    }).describe('The dimensions of the room.'),
  floorPlanData: z.string().describe('The JSON string containing the structured data of the floor plan.')
});
export type RecommendFurniturePlacementInput = z.infer<typeof RecommendFurniturePlacementInputSchema>;

const RecommendFurniturePlacementOutputSchema = z.object({
  furnitureRecommendations:
    z.array(
      z.object({
        category: z.string().describe('The category of furniture to place.'),
        position: z.array(z.number()).length(2).describe('The suggested position of the furniture in [x, y] coordinates.'),
        dimensions:
          z.array(z.number())
            .length(2)
            .describe('The dimensions of the furniture in [width, depth] in meters.'),
        rotation: z.number().describe('The rotation of the furniture in degrees.'),
        height: z.number().describe('The height of the furniture in meters.'),
      })
    ).describe('The list of recommended furniture placements for the room.'),
});
export type RecommendFurniturePlacementOutput = z.infer<typeof RecommendFurniturePlacementOutputSchema>;

export async function recommendFurniturePlacement(input: RecommendFurniturePlacementInput): Promise<RecommendFurniturePlacementOutput> {
  return recommendFurniturePlacementFlow(input);
}

const prompt = ai.definePrompt({
  name: 'recommendFurniturePlacementPrompt',
  input: {schema: RecommendFurniturePlacementInputSchema},
  output: {schema: RecommendFurniturePlacementOutputSchema},
  prompt: `You are an expert interior designer specializing in recommending optimal furniture placements within a 3D environment based on the room type, dimensions, and existing floor plan data.

  Based on the provided room type, dimensions, and floor plan data, suggest a JSON list of furniture placements that are practical and aesthetically pleasing.  Consider the existing elements in the floor plan when making your recommendations.

  Follow the following format for the furniture suggestions:
  {
    "furnitureRecommendations": [
      {
        "category": "sofa",
        "position": [x, y],
        "dimensions": [width, depth],
        "rotation": rotation,
        "height": height
      },
      ...
    ]
  }

  Room Type: {{{roomType}}}
  Room Dimensions: {{{roomDimensions.width}}}m x {{{roomDimensions.depth}}}m
  Floor Plan Data: {{{floorPlanData}}}

  Consider standard furniture arrangements, circulation paths (0.9m minimum), and provide a layout that maximizes space and functionality. Ensure that the furniture placements do not overlap with walls or other fixed elements.
  The position should be in meters.
  The available furniture categories are:
   - Living: sofa, chair, table, tv_stand, electronics, shelf, plant, vase, lamp, artwork, rug
   - Kitchen: refrigerator, stove, kitchen_cabinet, kitchen_counter, sink, table, chair, plant, vase
   - Bedroom: bed, nightstand, wardrobe, dresser, chair, lamp, artwork, rug
   - Bathroom: toilet, bathtub, bathroom_sink, shower, bathroom_cabinet, plant, vase
   - Universal: door, window
`,
});

const recommendFurniturePlacementFlow = ai.defineFlow(
  {
    name: 'recommendFurniturePlacementFlow',
    inputSchema: RecommendFurniturePlacementInputSchema,
    outputSchema: RecommendFurniturePlacementOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
