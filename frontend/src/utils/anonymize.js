export function makeAnonymousId(userId) {
  if (!userId) return 'ANO-INCONNU';
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = ((hash << 5) - hash) + userId.charCodeAt(i);
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).toUpperCase().padStart(8, '0').slice(0, 8);
  return `ANO-${hex}`;
}

export function displayStudentName(row) {
  return row?.anonymous_id || row?.display_name || makeAnonymousId(row?.student_id || row?.user_id);
}
