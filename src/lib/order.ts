/** The order of the arguments on a topic page: the ones it names first, then the ones that belong there most. */
export function inOrder<T extends { id: string; data: { aspects: string[] } }>(
  aspect: { id: string; first?: string[] | undefined },
  claims: T[],
): T[] {
  const lead = aspect.first ?? [];
  const rank = ({ id, data }: T) => {
    const place = lead.indexOf(id);
    // An argument filed under this topic first belongs here more than one that only touches on it.
    return place >= 0 ? place : lead.length + data.aspects.indexOf(aspect.id);
  };
  return claims.toSorted((a, b) => rank(a) - rank(b));
}
