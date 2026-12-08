// ========== Mot de passe provisoire aléatoire, sans caractères ambigus (0/O, 1/l), transmis de vive voix ou par message ==========
export function temporaryPassword(): string {
  const sets = ['abcdefghjkmnpqrstuvwxyz', 'ABCDEFGHJKMNPQRSTUVWXYZ', '23456789'];
  const all = sets.join('');
  const rnd = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0]! % n;
  const chars = [...sets.map((s) => s[rnd(s.length)]!), ...Array.from({ length: 9 }, () => all[rnd(all.length)]!)];
  for (let i = chars.length - 1; i > 0; i--) { const j = rnd(i + 1); [chars[i], chars[j]] = [chars[j]!, chars[i]!]; }
  return chars.join('');
}
