'use server';

import { analyzeFloorPlanImage } from '@/ai/flows/analyze-floor-plan-image';

export interface FormState {
  message: string;
  data?: string;
}

export async function handleAnalyzeImage(prevState: FormState, formData: FormData): Promise<FormState> {
  const floorPlanImage = formData.get('floorPlanImage') as File;
  const description = formData.get('description') as string;

  if (!floorPlanImage || floorPlanImage.size === 0) {
    return { message: 'Floor plan image is required.' };
  }

  try {
    const buffer = await floorPlanImage.arrayBuffer();
    const base64Image = Buffer.from(buffer).toString('base64');
    const mimeType = floorPlanImage.type;
    const dataUri = `data:${mimeType};base64,${base64Image}`;

    const result = await analyzeFloorPlanImage({
      floorPlanDataUri: dataUri,
      description: description || 'A 2D floor plan.',
    });

    return {
      message: 'success',
      data: result.floorPlanData,
    };
  } catch (error) {
    console.error('Error analyzing image:', error);
    return {
      message: 'An error occurred during AI analysis. Please check the image format or try again later.',
    };
  }
}
