const LINES = 50_000;

/** Un TypeScript de 50.000 líneas (unos 2 MB), variado para que haya sintaxis que colorear. */
export function bigTypeScriptFile(): string {
  const lines: string[] = [];
  for (let n = 1; lines.length < LINES; n++) {
    lines.push(
      `/** Pedido ${n}: importe, líneas, estado y fecha del último cambio. */`,
      `export interface Pedido${n} {`,
      `  readonly id: number;`,
      `  readonly lineas: { producto: string; unidades: number; precio: number }[];`,
      `  estado: 'nuevo' | 'enviado' | 'cerrado';`,
      `}`,
      ``,
      `export function total${n}(pedido: Pedido${n}, iva = 0.21): number {`,
      `  const base = pedido.lineas.reduce((suma, linea) => suma + linea.unidades * linea.precio, 0);`,
      `  if (pedido.estado === 'cerrado') {`,
      `    return Math.round(base * (1 + iva) * 100) / 100;`,
      `  }`,
      `  console.log(\`Pedido \${pedido.id} pendiente de envío\`, base.toFixed(2));`,
      `  return base;`,
      `}`,
      ``,
    );
  }
  lines.length = LINES - 1;
  lines.push('// Fin del archivo.');
  return lines.join('\n');
}
