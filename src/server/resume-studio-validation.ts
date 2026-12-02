import { isResumeTemplate } from '@/lib/resume-studio-templates';
export function parseResumeDraft(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.title !== 'string' || !v.title.trim() || v.title.length > 100 || !isResumeTemplate(v.template) || !Array.isArray(v.sections) || v.sections.length > 40) return null;
  const sections: {title:string;content:string}[] = [];
  let total = 0;
  for (const item of v.sections) {
    if (!item || typeof item !== 'object' || typeof item.title !== 'string' || typeof item.content !== 'string' || item.title.length > 100 || item.content.length > 20000) return null;
    total += item.content.length;
    if (total > 100000) return null;
    sections.push({title:item.title.trim(),content:item.content});
  }
  return {title:v.title.trim(),template:v.template,sections};
}
