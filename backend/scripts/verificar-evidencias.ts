import 'dotenv/config';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';

const backendDir = path.resolve(__dirname, '..');
const workspaceDir = path.resolve(backendDir, '..');
const evidenciasDir = path.join(workspaceDir, 'docs', 'evidencias');
const pdfPath = path.join(evidenciasDir, 'comprobante-ejemplo.pdf');
const resultadoPath = path.join(evidenciasDir, 'resultado-verificacion.md');
const apiUrl = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const periodo = Number(process.env.PERIODO ?? new Date().getFullYear());
const prisma = new PrismaClient();

type Resultado = { nombre: string; pass: boolean; detalles: string[] };
const resultados: Resultado[] = [];
const erroresCapturados: unknown[] = [];
const comprasIds: number[] = [];
const foliosUsados: string[] = [];
const estadosPagos: string[] = [];

async function login(correo: string, nombreEnv: string): Promise<{ token: string; usuario: any }> {
  const password = await leerPassword(correo, nombreEnv);
  const r = await api('/auth/login', { method: 'POST', body: { correo, password } });
  if (r.status !== 200) throw new Error(`Login falló para ${correo}: HTTP ${r.status} (${mensajeError(r.body)})`);
  if (!r.body?.token) throw new Error(`Login de ${correo} no devolvió token.`);
  return { token: r.body.token, usuario: r.body.usuario };
}

async function leerPassword(correo: string, nombreEnv: string): Promise<string> {
  const desdeEnv = process.env[nombreEnv]?.trim();
  if (desdeEnv) return desdeEnv;
  try {
    const http = await readFile(path.join(backendDir, 'requests.http'), 'utf8');
    for (const bloque of http.matchAll(/POST[^\n]*\/auth\/login[\s\S]*?\{([\s\S]*?)\}/g)) {
      const correoEncontrado = bloque[1]?.match(/"correo"\s*:\s*"([^"]+)"/)?.[1];
      const password = bloque[1]?.match(/"password"\s*:\s*"([^"]+)"/)?.[1];
      if (correoEncontrado === correo && password) return password;
    }
  } catch { /* se informa como fallo en la ejecución */ }
  throw new Error(`No se encontró la contraseña documentada para ${correo}. Ejecute npm run db:seed y configure ${nombreEnv}.`);
}

async function api(route: string, options: { method?: string; token?: string; body?: any; key?: string } = {}) {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.key) headers['Idempotency-Key'] = options.key;
  const response = await fetch(apiUrl + route, { method: options.method ?? 'GET', headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) });
  const tipo = response.headers.get('content-type') ?? '';
  let body: any;
  if (tipo.includes('application/pdf')) body = Buffer.from(await response.arrayBuffer());
  else {
    const text = await response.text();
    try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  }
  if (response.status >= 400) erroresCapturados.push({ route, status: response.status, body });
  return { status: response.status, body, headers: response.headers };
}

function mensajeError(body: any): string {
  if (typeof body === 'string') return body;
  return body?.mensaje ?? body?.message ?? JSON.stringify(body);
}

function ok(nombre: string, detalles: string[] = []) { resultados.push({ nombre, pass: true, detalles }); console.log(`PASS ${nombre}`); detalles.forEach((d) => console.log(`  ${d}`)); }
function fail(nombre: string, detalles: string[]) { resultados.push({ nombre, pass: false, detalles }); console.log(`FAIL ${nombre}`); detalles.forEach((d) => console.log(`  ${d}`)); }

async function estadoCompra(id: number) {
  const c = await prisma.compra.findUnique({
    where: { id },
    include: { cuotas: { orderBy: { numero: 'asc' } }, pagos: { orderBy: { id: 'asc' } } },
  });
  if (!c) return null;
  return { id: c.id, estado: c.estado, total: c.totalCLP, pagado: c.montoPagadoCLP, saldo: c.totalCLP - c.montoPagadoCLP,
    cuotas: c.cuotas.map((q) => ({ numero: q.numero, monto: q.montoCLP, estado: q.estado })),
    pagos: c.pagos.map((p) => ({ id: p.id, folio: p.folio, monto: p.montoCLP, key: p.idempotencyKey })) };
}

function pesos(monto: number): string {
  return `$${new Intl.NumberFormat('es-CL').format(monto)}`;
}

function extraerTextoPdf(pdf: Buffer): string {
  const tmp = `/tmp/comprobante-evidencia-${process.pid}.pdf`;
  require('node:fs').writeFileSync(tmp, pdf);
  if (existsSync('/usr/bin/pdftotext')) {
    const r = spawnSync('/usr/bin/pdftotext', ['-enc', 'UTF-8', tmp, '-'], { encoding: 'utf8' });
    if (r.status === 0) return r.stdout;
  }
  return pdf.toString('latin1');
}

async function main() {
  await mkdir(evidenciasDir, { recursive: true });
  let adminToken = '';
  let clienteToken = '';
  let cliente2Token = '';

  try {
    const health = await api('/health');
    if (health.status !== 200) throw new Error(`API no saludable: HTTP ${health.status}. Levante el backend con npm run dev.`);
    await prisma.$queryRaw`SELECT 1`;

    const admin = await login('admin@muni.cl', 'DEMO_ADMIN_PASSWORD');
    const maria = await login('cliente@muni.cl', 'DEMO_CLIENT_PASSWORD');
    const cliente2 = await login('cliente2@muni.cl', 'DEMO_CLIENT2_PASSWORD');
    adminToken = admin.token;
    clienteToken = maria.token;
    cliente2Token = cliente2.token;

    // 1. Clientes desde BD
    let mariaId = maria.usuario?.clienteId as number | undefined;
    const me = await api('/auth/me', { token: clienteToken });
    mariaId ??= me.body?.usuario?.clienteId;
    const clientesApi = await api('/clientes?limit=50', { token: adminToken });
    const totalClientesApi = clientesApi.body?.data?.length ?? 0;
    const clientesBd = await prisma.cliente.count();
    if (mariaId) {
      const directa = await prisma.cliente.findUnique({ where: { id: mariaId }, include: { vehiculos: true } });
      const vehiculosApi = await api(`/clientes/${mariaId}/vehiculos?periodo=${periodo}`, { token: adminToken });
      if (clientesBd >= 2 && directa && directa.vehiculos.length >= 2 && vehiculosApi.status === 200 && (vehiculosApi.body?.length ?? 0) >= 2) {
        ok('1. Clientes desde BD', [`API: ${totalClientesApi} clientes listados; María ID ${mariaId} con ${(vehiculosApi.body as any[]).length} vehículos.`, `BD directa: ${clientesBd} clientes; ${directa.vehiculos.length} vehículos de María (${directa.vehiculos.map((v) => v.patente).join(', ')}).`]);
      } else fail('1. Clientes desde BD', [`Datos insuficientes o no coinciden. BD=${clientesBd}, vehículos API=${vehiculosApi.status === 200 ? vehiculosApi.body?.length : 'error'}. Ejecute npm run db:seed.`]);
    } else fail('1. Clientes desde BD', ['No se pudo resolver el cliente de María desde /auth/me. Ejecute npm run db:seed.']);

    mariaId ??= (await prisma.usuario.findUnique({ where: { correo: 'cliente@muni.cl' } }))?.clienteId ?? undefined;
    if (!mariaId) throw new Error('No existe la cuenta cliente@muni.cl. Ejecute npm run db:seed.');

    // Vehículos disponibles de María; reutiliza la compra fija al reejecutar.
    const keyDosPrevista = `evidencia-dos-cuotas-${periodo}-001`;
    const dosCuotasExistente = await prisma.compra.findFirst({
      where: { creadaPorId: admin.usuario?.id, idempotencyKey: keyDosPrevista },
      include: { detalles: { orderBy: { id: 'asc' } } },
    });
    let vehiculosMaria = dosCuotasExistente?.detalles.map((d) => d.vehiculoId) ?? [];
    if (vehiculosMaria.length < 2) {
      const disponibles = await prisma.vehiculo.findMany({
        where: { clienteId: mariaId, detallesCompra: { none: { activo: true, periodo, compra: { estado: { not: 'ANULADO' } } } } },
        orderBy: { id: 'asc' }, take: 2,
      });
      vehiculosMaria = disponibles.map((v) => v.id);
    }
    if (vehiculosMaria.length < 2) throw new Error('María necesita al menos dos vehículos disponibles o una compra fija previa. Ejecute npm run db:seed en una BD demostrativa limpia.');

    // 2. Valores y cargos por municipalidad
    const tarifas = await api(`/tarifas?periodo=${periodo}`, { token: adminToken });
    const cargos = await api('/cargos', { token: adminToken });
    const municipiosTarifa = new Set((tarifas.body ?? []).map((t: any) => t.municipalidad?.nombre).filter(Boolean));
    const municipiosCargo = new Set((cargos.body ?? []).map((c: any) => c.municipalidad?.nombre).filter(Boolean));
    const cotizacion = await api('/cotizaciones', { method: 'POST', token: adminToken, body: { clienteId: mariaId, vehiculoIds: vehiculosMaria.slice(0, 2), periodo } });
    if (tarifas.status === 200 && cargos.status === 200 && municipiosTarifa.size >= 2 && municipiosCargo.size >= 1) {
      if (cotizacion.status === 201) {
        const desglose = (cotizacion.body.vehiculos ?? []).map((v: any) => `vehículo ${v.patente}: base ${pesos(v.valorBaseCLP)}, cargos ${pesos(v.totalCargosCLP)}, descuentos ${pesos(v.totalDescuentosCLP)}, total ${pesos(v.totalCLP)}`).join('; ');
        ok('2. Valores y cargos por municipalidad', [`Tarifas en ${municipiosTarifa.size} municipalidades: ${[...municipiosTarifa].join(', ')}.`, `Cargos en municipalidades: ${[...municipiosCargo].join(', ')}.`, `Cotización: ${desglose}.`]);
      } else {
        const detallesExistentes = await prisma.detalleCompraVehiculo.findMany({
          where: { compra: { clienteId: mariaId, estado: { not: 'ANULADO' } }, activo: true }, orderBy: { id: 'asc' }, take: 2,
        });
        if (detallesExistentes.length >= 2) {
          const desglose = detallesExistentes.map((v) => `vehículo ${v.patente}: base ${pesos(v.valorBaseCLP)}, cargos ${pesos(v.totalCargosCLP)}, descuentos ${pesos(v.totalDescuentosCLP)}, total ${pesos(v.totalCLP)}`).join('; ');
          ok('2. Valores y cargos por municipalidad', [`Tarifas en ${municipiosTarifa.size} municipalidades: ${[...municipiosTarifa].join(', ')}.`, `Cargos en municipalidades: ${[...municipiosCargo].join(', ')}.`, `Reejecución idempotente; desglose persistido: ${desglose}.`]);
        } else fail('2. Valores y cargos por municipalidad', [`Tarifas=${tarifas.status}, cargos=${cargos.status}, cotización=${cotizacion.status}, sin dos detalles persistidos. Ejecute npm run db:seed.`]);
      }
    } else fail('2. Valores y cargos por municipalidad', [`Tarifas=${tarifas.status}, cargos=${cargos.status}, cotización=${cotizacion.status}, municipalidades tarifa=${municipiosTarifa.size}. Ejecute npm run db:seed.`]);

    // 3. Compra de dos vehículos
    const keyDos = `evidencia-dos-cuotas-${periodo}-001`;
    const compraDos = await api('/compras', { method: 'POST', token: adminToken, key: keyDos, body: { clienteId: mariaId, vehiculoIds: vehiculosMaria.slice(0, 2), periodo, modalidad: 'DOS_CUOTAS' } });
    let compraDosId: number | undefined = compraDos.body?.id;
    if (!compraDosId) {
      compraDosId = (await prisma.compra.findFirst({ where: { creadaPorId: admin.usuario?.id, idempotencyKey: keyDos } }))?.id;
    }
    if ([200, 201].includes(compraDos.status) && compraDosId) {
      const bd = await estadoCompra(compraDosId);
      const suma = bd?.cuotas.reduce((s, q) => s + q.monto, 0) ?? 0;
      const detalles = await prisma.detalleCompraVehiculo.findMany({ where: { compraId: compraDosId, activo: true } });
      const sumaVehiculos = detalles.reduce((s, d) => s + d.totalCLP, 0);
      comprasIds.push(compraDosId);
      if (bd && sumaVehiculos === bd.total && suma === bd.total) {
        ok('3. Compra de dos vehículos', [`Compra ID ${compraDosId}; ${detalles.length} vehículos; suma vehículos ${pesos(sumaVehiculos)} = total compra ${pesos(bd.total)}; cuotas ${pesos(suma)}.`]);
      } else fail('3. Compra de dos vehículos', [`Inconsistencia en compra ID ${compraDosId}: vehículos=${sumaVehiculos}, total=${bd?.total}, cuotas=${suma}.`]);
    } else fail('3. Compra de dos vehículos', [`HTTP ${compraDos.status}: ${mensajeError(compraDos.body)}. Ejecute npm run db:seed en una BD demostrativa si faltan vehículos.`]);

    // 4. Pago total
    const adminDb = await prisma.usuario.findUnique({ where: { correo: 'admin@muni.cl' } });
    let vehiculoTotal = await prisma.vehiculo.findFirst({
      where: { clienteId: mariaId, detallesCompra: { none: { activo: true, periodo, compra: { estado: { not: 'ANULADO' } } } } }, orderBy: { id: 'asc' },
    });
    if (!vehiculoTotal) {
      vehiculoTotal = await prisma.vehiculo.findFirst({
        where: { clienteId: mariaId, patente: 'WXYZ21' },
      });
      if (vehiculoTotal) {
        const activo = await prisma.detalleCompraVehiculo.findFirst({
          where: { vehiculoId: vehiculoTotal.id, periodo, activo: true, compra: { estado: { not: 'ANULADO' } } },
          select: { id: true },
        });
        if (activo) vehiculoTotal = null;
      }
    }
    let compraTotal = await prisma.compra.findFirst({
      where: { creadaPorId: adminDb?.id, idempotencyKey: `evidencia-pago-total-${periodo}-001` }, include: { cuotas: true, pagos: true },
    });
    if (!compraTotal && vehiculoTotal) {
      await api('/tarifas', { method: 'POST', token: adminToken, body: { municipalidadId: vehiculoTotal.municipalidadId, periodo, categoria: vehiculoTotal.tipo, valorBaseCLP: 99000 } });
      const keyCompraTotal = `evidencia-pago-total-${periodo}-001`;
      const creada = await api('/compras', { method: 'POST', token: adminToken, key: keyCompraTotal, body: { clienteId: mariaId, vehiculoIds: [vehiculoTotal.id], periodo, modalidad: 'TOTAL' } });
      compraTotal = creada.body?.id ? await prisma.compra.findUnique({ where: { id: creada.body.id }, include: { cuotas: true, pagos: true } }) : null;
    }
    let compraTotalId = compraTotal?.id;
    if (compraTotalId) {
      comprasIds.push(compraTotalId);
      const antes = await estadoCompra(compraTotalId);
      const keyPagoTotal = `evidencia-pago-total-cuota-${periodo}-001`;
      const cuota = compraTotal?.cuotas.find((q) => q.numero === 1);
      let pagoTotal: any;
      if (antes?.estado !== 'PAGADO' && cuota) {
        pagoTotal = await api(`/compras/${compraTotalId}/cuotas/1/pagar`, { method: 'POST', token: adminToken, key: keyPagoTotal, body: { montoCLP: cuota.montoCLP } });
      } else {
        pagoTotal = await prisma.pago.findUnique({ where: { idempotencyKey: keyPagoTotal } });
      }
      const despues = await estadoCompra(compraTotalId);
      const pagoDb = await prisma.pago.findFirst({ where: { compraId: compraTotalId }, orderBy: { id: 'desc' } });
      estadosPagos.push(`Pago total compra ${compraTotalId}: antes=${antes?.estado}/${antes?.pagado}/${antes?.saldo}; después=${despues?.estado}/${despues?.pagado}/${despues?.saldo}`);
      if (despues?.estado === 'PAGADO' && despues.saldo === 0 && pagoDb?.folio) {
        foliosUsados.push(pagoDb.folio);
        ok('4. Pago total', [`Compra ID ${compraTotalId}; antes ${antes?.estado}, pagado ${pesos(antes?.pagado ?? 0)}, saldo ${pesos(antes?.saldo ?? 0)}.`, `Después: PAGADO, pagado ${pesos(despues.pagado)}, saldo $0; folio ${pagoDb.folio}.`]);
      } else fail('4. Pago total', [`No se confirmó la compra total ID ${compraTotalId}. Estado=${despues?.estado}, saldo=${despues?.saldo}, pago=${pagoDb?.id ?? 'ausente'}.`]);
    } else fail('4. Pago total', ['No quedó un vehículo disponible para crear el pago total. Ejecute npm run db:seed en una BD demostrativa.']);

    // 5. Dos cuotas
    const keyC1 = `evidencia-dos-cuotas-pago1-${periodo}-001`;
    const keyC2 = `evidencia-dos-cuotas-pago2-${periodo}-001`;
    if (compraDosId) {
      const antesCuotas = await estadoCompra(compraDosId);
      const cuota1 = await prisma.cuota.findUnique({ where: { compraId_numero: { compraId: compraDosId, numero: 1 } } });
      const cuota2 = await prisma.cuota.findUnique({ where: { compraId_numero: { compraId: compraDosId, numero: 2 } } });
      if (cuota1 && cuota1.estado !== 'PAGADA') {
        await api(`/compras/${compraDosId}/cuotas/1/pagar`, { method: 'POST', token: adminToken, key: keyC1, body: { montoCLP: cuota1.montoCLP } });
      }
      const estadoTrasC1 = await estadoCompra(compraDosId);
      if (cuota2 && cuota2.estado !== 'PAGADA') {
        await api(`/compras/${compraDosId}/cuotas/2/pagar`, { method: 'POST', token: adminToken, key: keyC2, body: { montoCLP: cuota2.montoCLP } });
      }
      const finalCuotas = await estadoCompra(compraDosId);
      const pagos = await prisma.pago.findMany({ where: { compraId: compraDosId }, orderBy: { fechaPago: 'asc' } });
      pagos.forEach((p) => foliosUsados.push(p.folio));
      const sumaCuotas = (cuota1?.montoCLP ?? 0) + (cuota2?.montoCLP ?? 0);
      estadosPagos.push(`Dos cuotas compra ${compraDosId}: antes=${antesCuotas?.estado}/${antesCuotas?.pagado}/${antesCuotas?.saldo}; tras cuota 1=${estadoTrasC1?.estado}/${estadoTrasC1?.pagado}/${estadoTrasC1?.saldo}; final=${finalCuotas?.estado}/${finalCuotas?.pagado}/${finalCuotas?.saldo}`);
      if (finalCuotas?.estado === 'PAGADO' && finalCuotas.saldo === 0 && finalCuotas.cuotas.every((q) => q.estado === 'PAGADA') && sumaCuotas === finalCuotas.total) {
        ok('5. Dos cuotas', [`Compra ID ${compraDosId}; antes ${antesCuotas?.estado}.`, `Tras cuota 1: ${estadoTrasC1?.estado}, pagado ${pesos(estadoTrasC1?.pagado ?? 0)}, saldo ${pesos(estadoTrasC1?.saldo ?? 0)}.`, `Tras cuota 2: PAGADO, saldo $0; cuota1 ${pesos(cuota1?.montoCLP ?? 0)} + cuota2 ${pesos(cuota2?.montoCLP ?? 0)} = ${pesos(finalCuotas.total)}.`]);
      } else fail('5. Dos cuotas', [`Compra ${compraDosId} no llegó a PAGADO o las cuotas no suman el total. Ejecute npm run db:seed en una BD demostrativa limpia.`]);
    } else fail('5. Dos cuotas', ['Falta la compra de dos cuotas del caso 3.']);

    // 6. Duplicados
    if (compraDosId) {
      const pagosAntes = await prisma.pago.count();
      const cuota1 = await prisma.cuota.findUnique({ where: { compraId_numero: { compraId: compraDosId, numero: 1 } } });
      const dupKey = await api(`/compras/${compraDosId}/cuotas/1/pagar`, { method: 'POST', token: adminToken, key: keyC1, body: { montoCLP: cuota1?.montoCLP } });
      const dupPaid = await api(`/compras/${compraDosId}/cuotas/1/pagar`, { method: 'POST', token: adminToken, key: `evidencia-cuota-pagada-${periodo}-${Date.now()}`, body: { montoCLP: cuota1?.montoCLP } });
      const detallePagado = await prisma.detalleCompraVehiculo.findFirst({ where: { compraId: compraDosId, activo: true }, orderBy: { id: 'asc' } });
      const recompra = detallePagado ? await api('/compras', { method: 'POST', token: adminToken, key: `evidencia-recompra-${periodo}-${Date.now()}`, body: { clienteId: mariaId, vehiculoIds: [detallePagado.vehiculoId], periodo, modalidad: 'TOTAL' } }) : null;
      const pagosDespues = await prisma.pago.count();
      const cas1 = dupKey.status === 409 || dupKey.status === 422;
      const cas2 = dupPaid.status === 409 || dupPaid.status === 422;
      const cas3 = recompra !== null && (recompra.status === 409 || recompra.status === 422);
      if (cas1 && cas2 && cas3 && pagosAntes === pagosDespues) {
        ok('6. Duplicados', [`Reintento de clave: HTTP ${dupKey.status} (${mensajeError(dupKey.body)}).`, `Cuota ya pagada: HTTP ${dupPaid.status} (${mensajeError(dupPaid.body)}).`, `Recompra del período: HTTP ${recompra?.status} (${mensajeError(recompra?.body)}).`, `Pagos antes=${pagosAntes}, después=${pagosDespues}: sin registros extra.`]);
      } else fail('6. Duplicados', [`Claves=${dupKey.status}/${dupPaid.status}, recompra=${recompra?.status}, pagos antes/después=${pagosAntes}/${pagosDespues}; se esperaba 409/422 sin pagos extra.`]);
    } else fail('6. Duplicados', ['No existe la compra usada para probar duplicados.']);

    // 7. PDF y contraste JSON
    let pagoPdf = null as any;
    if (compraDosId) pagoPdf = await prisma.pago.findFirst({ where: { compraId: compraDosId }, orderBy: { id: 'asc' } });
    if (pagoPdf) {
      const json = await api(`/pagos/${pagoPdf.id}/comprobante`, { token: adminToken });
      const pdf = await api(`/pagos/${pagoPdf.id}/comprobante/pdf`, { token: adminToken });
      if (json.status === 200 && pdf.status === 200 && Buffer.isBuffer(pdf.body)) {
        await writeFile(pdfPath, pdf.body);
        const texto = extraerTextoPdf(pdf.body);
        const comprobante = json.body;
        const chequeos = [
          texto.includes(comprobante.folio),
          ...(comprobante.vehiculos ?? []).map((v: any) => texto.includes(v.patente)),
          texto.includes(pesos(comprobante.totalCompraCLP)),
          texto.includes(pesos(comprobante.montoPagadoCLP)),
          texto.includes(pesos(comprobante.saldoCLP)),
        ];
        if (chequeos.every(Boolean)) {
          ok('7. PDF', [`PDF guardado en docs/evidencias/comprobante-ejemplo.pdf.`, `Folio ${comprobante.folio}; patentes ${(comprobante.vehiculos ?? []).map((v: any) => v.patente).join(', ')}.`, `JSON/PDF: total ${pesos(comprobante.totalCompraCLP)}, monto pagado ${pesos(comprobante.montoPagadoCLP)}, saldo ${pesos(comprobante.saldoCLP)}.`]);
        } else fail('7. PDF', [`El texto no contrasta todos los datos del JSON. Folio/patentes/importes revisados=${chequeos.join('/')}.`]);
      } else fail('7. PDF', [`JSON HTTP ${json.status}; PDF HTTP ${pdf.status}; no se pudo descargar.`]);
    } else fail('7. PDF', ['No hay un pago disponible para generar el PDF.']);

    // 8. Acceso cruzado
    if (pagoPdf) {
      const intento = await api(`/pagos/${pagoPdf.id}/comprobante`, { token: cliente2Token });
      if (intento.status === 403) ok('8. Acceso cruzado', [`cliente2 recibió HTTP 403 al consultar el comprobante de María; pago ID ${pagoPdf.id}.`, `Mensaje: ${mensajeError(intento.body)}.`]);
      else fail('8. Acceso cruzado', [`Se esperaba 403 y se recibió ${intento.status}: ${mensajeError(intento.body)}.`]);
    } else fail('8. Acceso cruzado', ['No existe un pago de María para comprobar acceso cruzado.']);

    // 9. Sin secretos
    const pdfSecret = existsSync(pdfPath) ? await readFile(pdfPath) : Buffer.alloc(0);
    const pdfTexto = pdfSecret.length ? extraerTextoPdf(pdfSecret) : '';
    const respuestasTexto = erroresCapturados.map((e) => JSON.stringify(e)).join('\n');
    const jwtRegex = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/;
    const passwordRegex = /(password|contrase(?:ñ|n)a|hashContrasena)/i;
    const pdfSinSecretos = !jwtRegex.test(pdfTexto) && !passwordRegex.test(pdfTexto) && !pdfTexto.includes('Demo-2026-Cambiar');
    const erroresSinSecretos = !jwtRegex.test(respuestasTexto) && !passwordRegex.test(respuestasTexto) && !respuestasTexto.includes('Demo-2026-Cambiar');
    if (pdfSinSecretos && erroresSinSecretos) {
      ok('9. Sin secretos', ['PDF revisado sin JWT ni contraseñas.', 'Respuestas de error capturadas sin JWT, contraseña ni datos de autenticación.']);
    } else fail('9. Sin secretos', [`PDF sin secretos=${pdfSinSecretos}; respuestas de error sin secretos=${erroresSinSecretos}.`]);

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const pendientes = 9 - resultados.length;
    if (pendientes > 0) fail(`Precondición / ejecución`, [`${message}`, 'Ejecute npm run db:seed y levante API con npm run dev.']);
  }

  await prisma.$disconnect();
  await escribirResultado();
  const fallos = resultados.filter((r) => !r.pass);
  console.log('\nResumen:');
  console.log(`PASS ${resultados.filter((r) => r.pass).length}/${resultados.length}`);
  console.log(`FAIL ${fallos.length}/${resultados.length}`);
  if (fallos.length) process.exitCode = 1;
}

async function escribirResultado() {
  const fecha = new Date().toISOString();
  const ids = [...new Set(comprasIds)].join(', ') || 'ninguno generado';
  const folios = [...new Set(foliosUsados)].join(', ') || 'ninguno generado';
  const lineas = [
    '# Resultado de verificación de evidencias', '', `Fecha: ${fecha}`, `API: ${apiUrl}`, `Período: ${periodo}`, '', '## Resumen', '',
  ];
  for (const r of resultados) {
    lineas.push(`- ${r.pass ? 'PASS' : 'FAIL'} — ${r.nombre}`);
    r.detalles.forEach((d) => lineas.push(`  - ${d}`));
  }
  if (!resultados.length) lineas.push('- FAIL — No pudo iniciar la verificación.', '  - Ejecute `npm run db:seed` y levante la API con `npm run dev`.');
  lineas.push('', '## Identificadores usados', '', `- Compras: ${ids}`, `- Folios: ${folios}`);
  if (estadosPagos.length) {
    lineas.push('', '## Estado en BD antes y después de pagos', '');
    estadosPagos.forEach((e) => lineas.push(`- ${e}`));
  }
  lineas.push('', '## Archivo PDF', '', existsSync(pdfPath) ? '- `docs/evidencias/comprobante-ejemplo.pdf` generado.' : '- PDF pendiente: no se pudo generar durante esta ejecución.');
  await writeFile(resultadoPath, lineas.join('\n') + '\n', 'utf8');
}

main().catch(async (error) => {
  console.error(`FAIL ejecución del script: ${error instanceof Error ? error.message : String(error)}`);
  await prisma.$disconnect();
  await mkdir(evidenciasDir, { recursive: true });
  await writeFile(resultadoPath, `# Resultado de verificación de evidencias\n\nFecha: ${new Date().toISOString()}\n\n- FAIL — Ejecución interrumpida: ${error instanceof Error ? error.message : String(error)}\n`, 'utf8');
  process.exitCode = 1;
});
