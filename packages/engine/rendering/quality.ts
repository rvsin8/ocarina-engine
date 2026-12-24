export type QualityId = 'low' | 'medium' | 'high' | 'ultra';
export interface Quality { id: QualityId; dpr: number; shadow: number; shadowRadius: number; /** 0 off, 1 half-res, 2 full */ ao: 0 | 1 | 2; post: boolean; grassStep: number; grassFar: number; plantFar: number; lights: number }
export const QUALITY: Record<QualityId, Quality> = {
  low: { id: 'low', dpr: 0.85, shadow: 1024, shadowRadius: 420, ao: 0, post: false, grassStep: 20, grassFar: 520, plantFar: 900, lights: 4 },
  medium: { id: 'medium', dpr: 1, shadow: 2048, shadowRadius: 620, ao: 1, post: true, grassStep: 14, grassFar: 780, plantFar: 1500, lights: 6 },
  high: { id: 'high', dpr: 1.5, shadow: 3072, shadowRadius: 800, ao: 1, post: true, grassStep: 11, grassFar: 1050, plantFar: 2400, lights: 8 },
  ultra: { id: 'ultra', dpr: 2, shadow: 4096, shadowRadius: 950, ao: 2, post: true, grassStep: 9, grassFar: 1400, plantFar: 4000, lights: 10 },
};
