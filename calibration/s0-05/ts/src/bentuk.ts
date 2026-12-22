export function takDipanggil(x: number): number {
  const y = x + 1;
  return y * 2;
}

export function bersarang(xs: number[]): number[] {
  const takJalan = () => {
    const z = 1;
    return z + 1;
  };
  if (xs.length > 100) return [takJalan()];
  return xs.filter((v) => v % 2 === 1);
}

export function satuBarisTakJalan(xs: number[]): number[] {
  return xs.length > 100 ? xs.map((v) => v + 1) : xs;
}
