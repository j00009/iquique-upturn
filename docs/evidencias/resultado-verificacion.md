# Resultado de verificación de evidencias

Fecha: 2026-11-29T22:49:34.446Z
API: http://localhost:3000
Período: 2026

## Resumen

- PASS — 1. Clientes desde BD
  - API: 3 clientes listados; María ID 3 con 3 vehículos.
  - BD directa: 3 clientes; 3 vehículos de María (KJBH45, BQ1234, WXYZ21).
- PASS — 2. Valores y cargos por municipalidad
  - Tarifas en 2 municipalidades: Municipalidad de Iquique, Municipalidad de Alto Hospicio.
  - Cargos en municipalidades: Municipalidad de Iquique, Municipalidad de Alto Hospicio.
  - Cotización: vehículo KJBH45: base $78.000, cargos $8.900, descuentos $3.000, total $83.900; vehículo BQ1234: base $42.000, cargos $7.100, descuentos $3.000, total $46.100.
- PASS — 3. Compra de dos vehículos
  - Compra ID 3; 2 vehículos; suma vehículos $130.000 = total compra $130.000; cuotas $130.000.
- PASS — 4. Pago total
  - Compra ID 4; antes PENDIENTE_DE_PAGO, pagado $0, saldo $105.950.
  - Después: PAGADO, pagado $105.950, saldo $0; folio MUN-2026-000004.
- PASS — 5. Dos cuotas
  - Compra ID 3; antes PENDIENTE_DE_PAGO.
  - Tras cuota 1: PARCIALMENTE_PAGADO, pagado $65.000, saldo $65.000.
  - Tras cuota 2: PAGADO, saldo $0; cuota1 $65.000 + cuota2 $65.000 = $130.000.
- PASS — 6. Duplicados
  - Reintento de clave: HTTP 409 (La solicitud de pago ya fue procesada. No se creó un segundo pago.).
  - Cuota ya pagada: HTTP 409 (La cuota ya fue pagada).
  - Recompra del período: HTTP 409 (Uno o más vehículos no están disponibles para la compra.).
  - Pagos antes=6, después=6: sin registros extra.
- PASS — 7. PDF
  - PDF guardado en docs/evidencias/comprobante-ejemplo.pdf.
  - Folio MUN-2026-000005; patentes KJBH45, BQ1234.
  - JSON/PDF: total $130.000, monto pagado $65.000, saldo $65.000.
- PASS — 8. Acceso cruzado
  - cliente2 recibió HTTP 403 al consultar el comprobante de María; pago ID 5.
  - Mensaje: No tiene permiso para acceder a esta compra..
- PASS — 9. Sin secretos
  - PDF revisado sin JWT ni contraseñas.
  - Respuestas de error capturadas sin JWT, contraseña ni datos de autenticación.

## Identificadores usados

- Compras: 3, 4
- Folios: MUN-2026-000004, MUN-2026-000005, MUN-2026-000006

## Estado en BD antes y después de pagos

- Pago total compra 4: antes=PENDIENTE_DE_PAGO/0/105950; después=PAGADO/105950/0
- Dos cuotas compra 3: antes=PENDIENTE_DE_PAGO/0/130000; tras cuota 1=PARCIALMENTE_PAGADO/65000/65000; final=PAGADO/130000/0

## Archivo PDF

- `docs/evidencias/comprobante-ejemplo.pdf` generado.
