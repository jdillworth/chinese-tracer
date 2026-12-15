import labels from './Labels.json';

export type Label = {en: string; pinyin: string; hanzi: string; hanziTrad: string};
export type LabelKey = keyof typeof labels;

export const LABELS: Record<LabelKey, Label> = labels;
