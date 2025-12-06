'use server';

/**
 * @fileOverview Suggests furniture placement based on detected room types using GenAI.
 *
 * - suggestFurniturePlacement - A function that suggests furniture placement.
 * - SuggestFurniturePlacementInput - The input type for the suggestFurniturePlacement function.
 * - SuggestFurniturePlacementOutput - The return type for the suggestFurniturePlacement function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestFurniturePlacementInputSchema = z.object({
  roomType: z.string().describe('The type of room to suggest furniture placement for.'),
  roomDimensions: z
    .object({
      width: z.number().describe('The width of the room in meters.'),
      depth: z.number().describe('The depth of the room in meters.'),
    })
    .describe('The dimensions of the room.'),
});
export type SuggestFurniturePlacementInput = z.infer<typeof SuggestFurniturePlacementInputSchema>;

const SuggestFurniturePlacementOutputSchema = z.object({
  furnitureSuggestions: z
    .array(
      z.object({
        category: z.string().describe('The category of furniture to place.'),
        position: z.array(z.number()).length(2).describe('The suggested position of the furniture in [x, y] coordinates.'),
        dimensions: z
          .array(z.number())
          .length(2)
          .describe('The dimensions of the furniture in [width, depth] in meters.'),
        rotation: z.number().describe('The rotation of the furniture in degrees.'),
        height: z.number().describe('The height of the furniture in meters.'),
      })
    )
    .describe('The list of suggested furniture placements for the room.'),
});
export type SuggestFurniturePlacementOutput = z.infer<typeof SuggestFurniturePlacementOutputSchema>;

export async function suggestFurniturePlacement(input: SuggestFurniturePlacementInput): Promise<SuggestFurniturePlacementOutput> {
  return suggestFurniturePlacementFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestFurniturePlacementPrompt',
  input: {schema: SuggestFurniturePlacementInputSchema},
  output: {schema: SuggestFurniturePlacementOutputSchema},
  prompt: `You are an expert interior designer specializing in suggesting furniture placement based on room type and dimensions.

  Based on the provided room type and dimensions, suggest a JSON list of furniture placements.

  Follow the following format for the furniture suggestions:
  {
    "furnitureSuggestions": [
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

  Consider standard furniture arrangements and provide a practical and aesthetically pleasing layout.
  The position should be in meters.
  The available furniture categories are:
   - Living: sofa, chair, table, tv_stand, electronics, shelf, plant, vase, lamp, artwork, rug
   - Kitchen: refrigerator, stove, kitchen_cabinet, kitchen_counter, sink, table, chair, plant, vase
   - Bedroom: bed, nightstand, wardrobe, dresser, chair, lamp, plant, artwork, rug
   - Bathroom: toilet, bathtub, bathroom_sink, shower, bathroom_cabinet, plant, vase
   - Universal: door, window
`,
});

const suggestFurniturePlacementFlow = ai.defineFlow(
  {
    name: 'suggestFurniturePlacementFlow',
    inputSchema: SuggestFurniturePlacementInputSchema,
    outputSchema: SuggestFurniturePlacementOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
