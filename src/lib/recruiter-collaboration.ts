export function canCollaborate(role: string): boolean {
  return ['SUPER_ADMIN','ADMIN','TEAM_MEMBER'].includes(role);
}
export function comparisonIds(raw: string): string[] {
  const ids = raw.split(',');
  if (ids.length < 2 || ids.length > 4 || new Set(ids).size !== ids.length || ids.some(id => !/^[a-zA-Z0-9_-]{1,100}$/.test(id))) return [];
  return ids;
}
