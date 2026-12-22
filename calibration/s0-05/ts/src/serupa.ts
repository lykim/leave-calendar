export function ringkasCuti(hari: number[]): [number, number, number] {
  let total = 0;
  let maksimum = 0;
  let jumlah = 0;
  for (const h of hari) {
    if (h > 0) {
      total += h;
      jumlah += 1;
    }
    if (h > maksimum) {
      maksimum = h;
    }
  }
  return [total, maksimum, jumlah];
}

export function ringkasLibur(hari: number[]): [number, number, number] {
  let total = 0;
  let maksimum = 0;
  let jumlah = 0;
  for (const h of hari) {
    if (h > 0) {
      total += h;
      jumlah += 1;
    }
    if (h > maksimum) {
      maksimum = h;
    }
  }
  return [total, maksimum, jumlah];
}

