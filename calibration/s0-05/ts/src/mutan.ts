// Mutant kontrol: `>=` -> `>` lolos dari tes awal karena batas 18 tidak diuji.
export function dewasa(usia: number): boolean {
  return usia >= 18;
}
