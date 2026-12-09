export function selectFeaturedRecords<
  T extends { id: string; featured?: boolean },
>(records: readonly T[], ids?: readonly string[]): T[] {
  if (!ids?.length) return records.filter(({ featured }) => featured !== false);
  const recordsById = new Map(records.map((record) => [record.id, record]));
  return ids.flatMap((id) => {
    const record = recordsById.get(id);
    return record ? [record] : [];
  });
}
