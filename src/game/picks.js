// Picks a random question of a pool, avoiding the ids in `exclude`.
// When everything was already asked, the whole pool is used again and `recycled` is true.
export function pickQuestion(pool, exclude, rng = Math.random) {
  if (!pool?.length) return { item: null, recycled: false };
  let fresh = pool.filter((x) => !exclude.has(x.id));
  const recycled = fresh.length === 0;
  if (recycled) fresh = pool;
  return { item: fresh[Math.floor(rng() * fresh.length)], recycled };
}
