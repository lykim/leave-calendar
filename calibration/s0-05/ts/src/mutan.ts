// Mutant kontrol: `>` -> `>=` lolos dari tes awal karena batas 17 tidak diuji.
export function dewasa(usia: number): boolean {
  return usia > 17;
}
