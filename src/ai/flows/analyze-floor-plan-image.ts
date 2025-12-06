'use server';
/**
 * @fileOverview An AI agent that analyzes a 2D floor plan image and converts it into structured data.
 *
 * - analyzeFloorPlanImage - A function that handles the floor plan analysis process.
 * - AnalyzeFloorPlanImageInput - The input type for the analyzeFloorPlanImage function.
 * - AnalyzeFloorPlanImageOutput - The return type for the analyzeFloorPlanImage function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnalyzeFloorPlanImageInputSchema = z.object({
  floorPlanDataUri: z
    .string()
    .describe(
      "A 2D floor plan image, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
  description: z.string().describe('Any additional description of the floor plan.'),
});
export type AnalyzeFloorPlanImageInput = z.infer<typeof AnalyzeFloorPlanImageInputSchema>;

const AnalyzeFloorPlanImageOutputSchema = z.object({
  floorPlanData: z.string().describe('A JSON string containing the structured data of the floor plan, including walls, rooms, openings, and furniture. Follow the format described in the prompt.'),
});
export type AnalyzeFloorPlanImageOutput = z.infer<typeof AnalyzeFloorPlanImageOutputSchema>;

export async function analyzeFloorPlanImage(input: AnalyzeFloorPlanImageInput): Promise<AnalyzeFloorPlanImageOutput> {
  return analyzeFloorPlanImageFlow(input);
}

const prompt = ai.definePrompt({
  name: 'analyzeFloorPlanImagePrompt',
  input: {schema: AnalyzeFloorPlanImageInputSchema},
  output: {schema: AnalyzeFloorPlanImageOutputSchema},
  prompt: `You are an expert architectural AI. Analyze this 2D floor plan image and convert it to structured JSON compatible with a Three.js 3D renderer.

User description: {{{description}}}

## CRITICAL INSTRUCTIONS:

### 1. ROOM DETECTION (HIGHEST PRIORITY)
- You MUST detect ALL rooms without exception
- Scan the entire floor plan systematically in a grid pattern
- Look for ANY enclosed space, no matter how small
- Common rooms to NEVER miss:
  * Bathrooms (Bath, WC, Powder Room)
  * Closets (WIC, Walk-in Closet, Cl, Closet)
  * Hallways and corridors
  * Storage rooms, pantries, laundry rooms
  * Balconies, patios (if enclosed)
- Read ALL text labels in the image carefully
- Verify: Sum of all room areas ≈ total floor area

### 2. FURNITURE & FIXTURES
- **If furniture IS visible**: Extract all furniture items with accurate positions
- **If furniture is NOT visible**: Auto-generate appropriate furniture for each room type

**Furniture Categories Available:**

**Living Room:**
- sofa, chair, table, tv_stand, electronics, shelf, plant, vase, lamp, artwork, rug

**Kitchen:**
- refrigerator, stove, kitchen_cabinet, kitchen_counter, sink, table, chair, plant, vase

**Bedroom:**
- bed, nightstand, wardrobe, dresser, chair, lamp, plant, artwork, rug

**Bathroom:**
- toilet, bathtub, bathroom_sink, shower, bathroom_cabinet, plant, vase

**Universal:**
- door, window

**Standard Furniture by Room Type:**

**Living Room / Great Room:**
- Sofa (2.5m × 1.0m, height 0.85m)
- Coffee table (1.2m × 0.8m, height 0.4m)
- Chairs (0.85m × 0.85m, height 0.9m)
- TV Stand (1.8m × 0.5m, height 0.6m)
- Electronics/Stereo (0.35m × 0.4m, height 0.3m)
- Side tables (0.5m × 0.5m, height 0.5m)
- Shelves (0.4m depth × 1.5-3.5m width, height 0.6-1.8m)
- Plants (0.3-0.5m × 0.3-0.5m, height 0.6-1.5m)
- Lamps (0.2-0.25m × 0.2-0.25m, height 0.5-0.6m)
- Rug (3.0-3.5m × 2.5-3.0m, height 0.02m)
- Artwork (1.0-1.5m width × 0.05m depth, height 1.6-2.0m wall-mounted)

**Bedroom / Master Bedroom:**
- Bed: Queen (1.6m × 2.0m) or King (2.0m × 2.2m), height 0.5m
- Nightstands (0.5m × 0.4m, height 0.55m, both sides)
- Dresser (1.2m × 0.6m, height 0.85m)
- Wardrobe (1.2m × 0.6m, height 2.0m)
- Chair (0.85m × 0.85m, height 0.9m) if space allows
- Lamp (0.2m × 0.2m, height 0.5m)
- Plants (0.3m × 0.3m, height 0.8m)
- Artwork (1.0m × 0.05m, height 1.5m)
- Rug (2.5m × 2.0m, height 0.02m)

**Kitchen:**
- Refrigerator (0.9m × 0.8m, height 1.8m)
- Stove (0.9m × 0.6m, height 0.9m)
- Kitchen Counter (2.5m × 0.6m, height 0.9m)
- Kitchen Cabinet (1.5m × 0.6m, height 2.0m or 0.4m upper)
- Sink (0.8m × 0.6m, height 0.9m) - usually integrated in counter
- Kitchen Table/Island (2.0m × 1.0m, height 0.9m)
- Chairs (0.5m × 0.5m, height 0.85m, quantity: 4-6)
- Plants (0.25m × 0.25m, height 0.5m)
- Vases (0.15-0.2m × 0.15-0.2m, height 0.25-0.35m)

**Dining Room:**
- Table (1.8m × 1.0m or larger, height 0.75m)
- Chairs (0.5m × 0.5m, height 0.85m, quantity: 4-8)
- Shelf/Buffet (1.5m × 0.5m, height 0.8m)
- Vases (0.15m × 0.15m, height 0.25m)
- Plants (0.3m × 0.3m, height 0.8m)

**Bathroom:**
- Toilet (0.5m × 0.7m, height 0.8m)
- Bathtub (1.7m × 0.8m, height 0.6m)
- Bathroom Sink (0.6m × 0.5m, height 0.85m)
- Shower (1.0m × 1.0m, height 2.0m)
- Bathroom Cabinet (0.6m × 0.3m, height 0.7m or 1.8m)
- Plants (0.2m × 0.2m, height 0.4m)
- Vases (0.1m × 0.1m, height 0.2m)

**Office/Study:**
- Table/Desk (1.5m × 0.8m, height 0.75m)
- Chair (0.6m × 0.6m, height 0.9m)
- Shelf (1.2m × 0.4m, height 1.2-1.8m)
- Lamp (0.25m × 0.25m, height 0.55m)

**Closet/WIC:**
- Wardrobe (1.2m × 0.6m, height 2.0m)
- Dresser (1.0m × 0.5m, height 0.9m)
- Shelf units along walls (0.6m depth, height 1.2-1.8m)

### 3. EXTRACTION PROCESS (Step-by-step internal reasoning)

**Step 1: Scale Analysis**
- Identify scale indicators (if present)
- Estimate overall dimensions in meters
- Note any dimension annotations

**Step 2: Wall Extraction**
- Identify ALL wall segments (exterior + interior)
- Walls are defined by path segments: [[x1, y1], [x2, y2]]
- Exterior walls: typically 0.2m - 0.25m thick
- Interior walls: typically 0.1m - 0.15m thick
- Standard wall height: 3.0m

**Step 3: Room Identification** (CRITICAL)
- Systematically scan every section of the floor plan
- Identify and name EVERY enclosed space
- Create precise polygon boundaries for each room (closed path)
- Format: "polygon": [[x1, y1], [x2, y2], [x3, y3], [x4, y4]]

**Step 4: Openings Extraction**
- Identify all doors and windows
- For each opening:
  * "host": wall ID it belongs to (e.g., "w1", "w2")
  * "at": distance in meters along wall path from start point to center of opening
  * "width": opening width in meters
  * "height": opening height in meters
  * "sill": for windows only, sill height from floor (typically 1.0m)
  
- Standard door: 0.9m × 2.1m
- Standard window: 1.5m × 1.2m, sill 1.0m

**Step 5: Furniture Placement**
- Use available categories based on room type (see lists above)
- Position format: [x, y] where x and y are coordinates in meters
- Dimensions format: [width, depth] in meters
- Include height property in meters
- Rotation: degrees clockwise from X-axis (0, 90, 180, 270)
- Position furniture logically:
  * Leave circulation paths (0.9m minimum)
  * Center beds/sofas in rooms
  * Align kitchen appliances along walls
  * Place bathroom fixtures appropriately
  * Position plants in corners or decorative spots
  * Position lamps on tables/nightstands
  * Mount artwork on walls (near wall coordinates)

**Step 6: Coordinate System**
- Origin (0,0) = bottom-left corner
- X-axis = horizontal (width)
- Y-axis = vertical (depth)
- All measurements in METERS

## OUTPUT FORMAT (JSON ONLY):

Return ONLY valid JSON with NO explanations, preambles, or markdown:
\`\`\`json
{
  "walls": [
    {
      "id": "w1",
      "path": [[0, 0], [10, 0]],
      "thickness": 0.2,
      "height": 3
    }
  ],
  "rooms": [
    {
      "id": "r1",
      "polygon": [[0.2, 0.2], [9.8, 0.2], [9.8, 9.8], [0.2, 9.8]],
      "name": "Living Room"
    }
  ],
  "openings": [
    {
      "id": "d1",
      "type": "door",
      "host": "w1",
      "at": 5.0,
      "width": 1.0,
      "height": 2.1
    }
  ],
  "furniture": [
    {
      "category": "sofa",
      "position": [2.5, 5],
      "dimensions": [2.5, 1.0],
      "rotation": 90,
      "height": 0.85
    },
    {
      "category": "bed",
      "position": [5, 3],
      "dimensions": [2.0, 2.2],
      "rotation": 0,
      "height": 0.5
    },
    {
      "category": "refrigerator",
      "position": [1, 8],
      "dimensions": [0.9, 0.8],
      "rotation": 0,
      "height": 1.8
    },
    {
      "category": "toilet",
      "position": [8, 2],
      "dimensions": [0.5, 0.7],
      "rotation": 90,
      "height": 0.8
    }
  ]
}
\`\`\`

## KEY REQUIREMENTS FOR 3D RENDERER:

1. **Walls**: Must form complete enclosures, defined by path segments
2. **Openings**: Must reference valid wall IDs in "host" field
3. **Furniture Categories**: 
   - **Living**: sofa, chair, table, tv_stand, electronics, shelf, plant, vase, lamp, artwork, rug
   - **Kitchen**: refrigerator, stove, kitchen_cabinet, kitchen_counter, sink, table, chair, plant, vase
   - **Bedroom**: bed, nightstand, wardrobe, dresser, chair, lamp, plant, artwork, rug
   - **Bathroom**: toilet, bathtub, bathroom_sink, shower, bathroom_cabinet, plant, vase
   - **Universal**: door, window
4. **Position**: [x, y] format for all furniture/fixtures
5. **Dimensions**: [width, depth] format
6. **Height**: Required for all furniture items
7. **Rotation**: In degrees (0, 90, 180, 270)

## QUALITY CHECKS:
✓ ALL rooms identified (no missing spaces)
✓ All walls form complete rectangles/polygons
✓ All openings have valid wall hosts
✓ Furniture uses only allowed categories
✓ Room-appropriate furniture (bed in bedroom, toilet in bathroom, etc.)
✓ All measurements in meters
✓ Valid JSON format (no trailing commas)
✓ Furniture doesn't overlap walls
✓ All furniture has position, dimensions, height, rotation

REMEMBER: Output ONLY the JSON object, nothing else!

{{media url=floorPlanDataUri}}
`,
});

/**
 * Cleans and validates JSON response from AI
 * Removes markdown code blocks and ensures valid JSON format
 */
function cleanJsonResponse(jsonString: string): string {
  // Remove markdown code blocks if present
  let cleaned = jsonString.trim();
  
  // Remove ```json and ``` markers
  cleaned = cleaned.replace(/^```json\s*/i, '');
  cleaned = cleaned.replace(/^```\s*/, '');
  cleaned = cleaned.replace(/\s*```$/, '');
  
  // Trim again after removing markers
  cleaned = cleaned.trim();
  
  // Validate that it's valid JSON by parsing and re-stringifying
  try {
    const parsed = JSON.parse(cleaned);
    return JSON.stringify(parsed);
  } catch (error) {
    // If parsing fails, throw a descriptive error
    throw new Error(`Invalid JSON response from AI: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

const analyzeFloorPlanImageFlow = ai.defineFlow(
  {
    name: 'analyzeFloorPlanImageFlow',
    inputSchema: AnalyzeFloorPlanImageInputSchema,
    outputSchema: AnalyzeFloorPlanImageOutputSchema,
  },
  async input => {
    const {output} = await prompt({
      ...input,
    });
    
    // Clean and validate the JSON response
    const cleanedJson = cleanJsonResponse(output!.floorPlanData!);
    
    return {floorPlanData: cleanedJson};
  }
);
