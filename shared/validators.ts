export function normalizarRut(valor: string): string {
  const compacto = valor.replace(/[.\s-]/g, '').toUpperCase();
  return /^\d{7,8}[0-9K]$/.test(compacto) ? `${compacto.slice(0, -1)}-${compacto.slice(-1)}` : compacto;
}

export function validarRut(valor: string): boolean {
  const rut = valor.replace(/[.\s-]/g, '').toUpperCase();
  if (!/^\d{7,8}[0-9K]$/.test(rut)) return false;
  let suma = 0;
  let factor = 2;
  for (let index = rut.length - 2; index >= 0; index -= 1) {
    suma += Number(rut[index]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const resto = 11 - (suma % 11);
  return rut.endsWith(resto === 11 ? '0' : resto === 10 ? 'K' : String(resto));
}

export function normalizarPatente(valor: string): string {
  return valor.toUpperCase().replace(/[\s.-]/g, '');
}

export function validarPatente(valor: string): boolean {
  return /^(?:[A-Z]{4}\d{2}|[A-Z]{2}\d{4})$/.test(normalizarPatente(valor));
}

export function validarCorreo(valor: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor.trim());
}

export function validarMontoCLP(valor: unknown, maximo = 100_000_000): boolean {
  const monto = typeof valor === 'number' ? valor : Number(valor);
  return Number.isSafeInteger(monto) && monto > 0 && monto <= maximo;
}
