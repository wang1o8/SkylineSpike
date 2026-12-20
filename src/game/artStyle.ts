export type RigStyle = 'realistic';
export const ART_STYLE_STORAGE_KEY = 'spikegirls_artstyle';

// Default style constant: athletic realistic anime (~7.25 head ratio, tall sleek volleyball proportions)
export const RIG_STYLE: RigStyle = 'realistic';

// Anatomical head ratios for the match rig (tall athletic ~130px at 170cm)
export const HEAD_RATIO_REALISTIC = 7.25;

export const HEAD_RATIO = HEAD_RATIO_REALISTIC;

// Reference average character height (cm) for linear heightCm display scaling (159–183cm)
export const REALISTIC_BASE_HEIGHT_CM = 170;
export const REALISTIC_BASE_HEIGHT_PX = 130;

// Ignore obsolete saved values even when browser storage is unavailable.
export function getArtStyle(): RigStyle { return RIG_STYLE; }
