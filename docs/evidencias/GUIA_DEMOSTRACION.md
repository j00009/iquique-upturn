# Guía de demostración — Evidencias punto 7

Usar solo la base Docker de demostración. Antes de presentar:

```bash
cd backend
docker compose up -d db
npm run db:deploy
npm run db:seed
npm run dev
npm run verificar:evidencias
```

La ejecución automática escribe `resultado-verificacion.md` y el PDF de ejemplo. Las cuentas locales están documentadas en `backend/requests.http`; no publicar contraseñas ni tokens. El período recomendado es el año indicado por el seed (normalmente 2026).

## Orden recomendado

1. Admin crea o revisa tarifas y cargos.
2. Admin busca clientes y abre a María.
3. Admin cotiza dos vehículos de María.
4. Compra total y pago total.
5. Compra de dos cuotas y pagos separados.
6. Pruebas duplicadas y acceso cruzado.
7. PDF JSON/PDF.
8. Flujo móvil y continuidad por API.

## Consultas SQL comunes

Ejecutar desde `backend/`:

```bash
docker compose exec db psql -U postgres -d permisos
```

### Clientes y vehículos

```sql
SELECT c.id, c.rut, c.nombre, m.nombre AS municipalidad,
       COUNT(v.id) AS cantidad_vehiculos
FROM "Cliente" c
JOIN "Municipalidad" m ON m.id = c."municipalidadId"
LEFT JOIN "Vehiculo" v ON v."clienteId" = c.id
GROUP BY c.id, c.rut, c.nombre, m.nombre
ORDER BY c.id;

SELECT v.id, v.patente, v.tipo, v.marca, v.modelo,
       c.id AS cliente_id, c.nombre AS cliente
FROM "Vehiculo" v JOIN "Cliente" c ON c.id = v."clienteId"
WHERE c.nombre LIKE '%María%'
ORDER BY v.id;
```

### Compras y detalles por vehículo

```sql
SELECT co.id, co.periodo, co.modalidad, co.estado,
       co."totalCLP", co."montoPagadoCLP",
       co."totalCLP" - co."montoPagadoCLP" AS saldo
FROM "Compra" co
ORDER BY co.id DESC;

SELECT d."compraId", d.patente, d.tipo,
       d."valorBaseCLP", d."totalCargosCLP",
       d."totalDescuentosCLP", d."totalCLP"
FROM "DetalleCompraVehiculo" d
WHERE d."compraId" IN (/* IDs obtenidos al presentar */)
ORDER BY d."compraId", d.id;
```

### Cuotas, estado y saldo

```sql
SELECT co.id AS compra_id, co.estado AS estado_compra,
       co."totalCLP", co."montoPagadoCLP",
       co."totalCLP" - co."montoPagadoCLP" AS saldo,
       q.numero, q."montoCLP", q.estado, q."fechaPago"
FROM "Compra" co JOIN "Cuota" q ON q."compraId" = co.id
WHERE co.id IN (/* ID compra total */, /* ID compra dos cuotas */)
ORDER BY co.id, q.numero;
```

### Pagos y comprobantes con folio

```sql
SELECT p.id, p."compraId", p."cuotaId", p.montoCLP,
       p.folio, p."fechaPago", p."idempotencyKey"
FROM "Pago" p
ORDER BY p.id DESC;
```

## Punto 1 — Clientes y vehículos desde API/BD

**Qué demuestra:** continuidad de datos y al menos dos clientes; María conserva dos vehículos o más. Pantallas: `/login`, `/clientes`, `/clientes/:id`; alternativas API `GET /clientes` y `GET /clientes/:id/vehiculos?periodo=2026`.

**Reproducción web:** 1) Iniciar sesión como ADMIN. 2) Abrir Clientes. 3) Buscar `María` o el RUT. 4) Abrir su ficha y mostrar vehículos. 5) Mantener visible el listado.

**Reproducción API:** usar `Login ADMIN` y `Vehículos y estado del permiso` de `backend/requests.http`.

**Captura:** [ ] `01-clientes.png`: listado de clientes y ficha de María con sus vehículos visibles.

## Punto 2 — Valores y cargos por municipalidad

**Qué demuestra:** tarifas y cargos vigentes para dos municipalidades y desglose por vehículo. Pantallas `/administracion/tarifas`, `/administracion/cargos`, `/administracion/calculo`; API `GET /tarifas`, `GET /cargos`, `POST /cotizaciones`.

**Reproducción:** 1) Iniciar como ADMIN. 2) Crear/revisar una tarifa si falta el dato. 3) Abrir Tarifas y mostrar Iquique y Alto Hospicio. 4) Abrir Cargos y mostrar el cargo Iquique/Alto Hospicio. 5) Cotizar los dos primeros vehículos de María y copiar base, cargos, descuentos y total.

**Captura:** [ ] `02-tarifas-cargos.png`: dos municipalidades y la cotización con desglose por vehículo.

## Punto 3 — Compra de dos vehículos

**Qué demuestra:** transacción server-side; suma de detalles igual al total y dos cuotas si corresponde. Pantalla `/cotizacion` y `/compras/:id`; API `POST /compras`.

**Reproducción:** 1) Iniciar como ADMIN. 2) Cotizar los dos primeros vehículos disponibles de María. 3) Confirmar compra con modalidad DOS_CUOTAS y guardar el ID. 4) Ejecutar la consulta SQL de detalles y cuotas.

**Captura:** [ ] `03-compra-dos-vehiculos.png`: compra creada, vehículos, suma y total.

## Punto 4 — Pago total

**Qué demuestra:** compra TOTAL cambia a PAGADO, saldo cero y genera folio/comprobante. Pantalla detalle de compra web; API `POST /compras/:id/cuotas/1/pagar`.

**Reproducción:** 1) Usar un vehículo disponible distinto. 2) Crear compra con modalidad TOTAL. 3) Pagar la cuota única con el monto exacto. 4) Ver estado en interfaz/API y ejecutar consulta SQL. 5) Guardar folio e ID.

**Captura:** [ ] `04-pago-total.png`: estado PAGADO, pagado=total, saldo 0 y folio.

## Punto 5 — Pago en dos cuotas

**Qué demuestra:** cuota 1 deja PARCIALMENTE_PAGADO y saldo igual a cuota 2; cuota 2 deja PAGADO y saldo cero. Pantalla compra; API pagos de cuotas.

**Reproducción:** 1) Usar la compra de dos vehículos creada antes. 2) Pagar cuota 1 por separado. 3) Capturar estado y saldo. 4) Pagar cuota 2. 5) Capturar estado final. 6) Comparar cuota1 + cuota2 con el total.

**Capturas:** [ ] `05-cuota1.png`: estado parcial y saldo=cuota 2. [ ] `06-cuota2.png`: estado pagado y saldo 0.

## Punto 6 — Duplicados e integridad

**Qué demuestra:** la API rechaza reintentos e impide doble pago/recompra sin registros adicionales. API con `Idempotency-Key`.

**Reproducción:** 1) Repetir exactamente el pago de cuota 1 con la misma clave. 2) Intentar pagar otra vez la cuota ya pagada con clave nueva. 3) Intentar comprar nuevamente un vehículo pagado del período. 4) Todos deben responder 409 o 422 y el mensaje debe ser comprensible. 5) Contar pagos antes/después.

**Capturas:** [ ] `07-duplicado.png`: respuesta 409/422 visible y conteo SQL sin aumento.

## Punto 7 — PDF, autorización y secretos

**Qué demuestra:** el PDF deriva folio, vehículos, patentes, importes, monto pagado y saldo del comprobante persistido; cliente2 recibe 403; PDF y errores no contienen secretos.

**Reproducción:** 1) Abrir/descargar PDF del último pago desde `/pagos/:id/comprobante/pdf` o la interfaz. 2) Contrastar JSON con PDF. 3) Guardar `docs/evidencias/comprobante-ejemplo.pdf`. 4) Iniciar como cliente2 y pedir el comprobante de María: 403. 5) Ejecutar `npm run verificar:evidencias` para comprobar ausencia de JWT y contraseñas.

**Capturas:** [ ] `08-pdf.png`: PDF abierto con folio/patentes/importes/saldo visibles. [ ] `09-acceso-cruzado.png`: cliente2 con alerta 403 y sin datos de María.

## Logs, overlay y alertas

Iniciar el backend en una terminal visible para el jurado.

### Flujo exitoso

1. Crear/cotizar la compra y pagar.
2. Esperar el overlay de carga de Ionic o web mientras la petición está activa.
3. Confirmar que el overlay se cierra al recibir respuesta.
4. Debe aparecer la alerta de éxito con operación y comprobante/folio.
5. En la terminal backend deben aparecer líneas con operación, fecha ISO y `usuario_id`, por ejemplo `compras.crear`, `pagos.registrar`, `comprobantes.pdf`. No deben aparecer tokens ni contraseñas.

Filtrar logs:

```bash
cd backend
npm run dev 2>&1 | grep -E 'compras\.|pagos\.|comprobantes\.|auth\.'
```

Si el logger no usa la salida estándar del proceso, conservar igualmente la terminal de `npm run dev` y señalar las líneas registradas.

### Flujo con error

Seleccionar RUT inválido, un vehículo ya pagado o detener la API.

- RUT inválido/vehículo ya pagado: el overlay aparece durante la solicitud y se cierra; el frontend muestra la alerta con el mensaje comprensible recibido (`400`, `409` o `422`).
- API apagada: el overlay aparece y se cierra; la alerta indica que no fue posible contactar al servicio, sin mostrar un JWT ni credenciales.
- Backend: las líneas deben incluir operación, ISO, `usuario_id` cuando haya sesión y resultado/código sin cuerpo completo ni cabeceras secretas.

**Capturas:** [ ] `10-overlay-exito.png`: overlay cerrado o abierto y alerta de éxito. [ ] `11-error-validacion.png`: alerta de error comprensible. [ ] `12-log-backend.png`: terminal con líneas limpias de operación/fecha/usuario y sin secretos.

## Continuidad web, móvil y API

### Mismo cliente en las tres superficies

1. Web: iniciar con `cliente@muni.cl`, abrir `/mis-compras` y `/clientes/:id/vehiculos`.
2. Móvil: iniciar con la cuenta María, abrir Vehículos y Compras. Deben verse las mismas compras, vehículos y patentes.
3. API: ejecutar login cliente, `GET /clientes/:id/vehiculos?periodo=2026` y `GET /clientes/:id/compras` desde `backend/requests.http`.

### Cliente2 no puede ver datos de María

1. Iniciar en cliente2 en web o móvil.
2. Intentar abrir la ficha/compra/comprobante de María; debe mostrarse acceso denegado o 403.
3. En API, usar `Acceso denegado: el CLIENTE intenta ver otro cliente` y `Cliente 2 no puede leer el comprobante de María` de `requests.http`; ambos deben responder 403.

**Capturas:** [ ] `13-web-maria.png`: compras/vehículos de María en web. [ ] `14-mobile-maria.png`: mismo cliente María en Ionic. [ ] `15-api-continuidad.png`: respuestas API del mismo cliente. [ ] `16-cliente2-denegado.png`: cliente2 sin datos de María.

## Verificación antes de la presentación

```bash
cd backend
npm run verificar:evidencias
npx tsc --noEmit
npm test
```

Criterio final: los nueve casos del script deben terminar PASS, el PDF debe existir y las capturas pendientes deben marcarse [x] al completarse sin incluir tokens ni contraseñas.
