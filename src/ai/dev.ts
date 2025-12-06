import { config } from 'dotenv';
config();

import '@/ai/flows/analyze-floor-plan-image.ts';
import '@/ai/flows/suggest-furniture-placement.ts';
import '@/ai/flows/recommend-furniture-placement.ts';