# Arquitectura del proyecto

## 1. Vista general

El proyecto separa la experiencia de usuario de la persistencia y las reglas de negocio. Una aplicación Angular atiende la navegación administrativa y general del sitio; una aplicación Ionic Angular ofrece la experiencia de cliente en móvil; ambas consumen la misma API REST. La API está escrita en Node.js con Express y TypeScript, usa Prisma como capa de acceso y PostgreSQL como base de datos. Express fue autorizado por el profesor y reemplaza una implementación FastAPI.

```mermaid
flowchart LR
  W[Angular web] -->|HTTP y JWT| API[API REST Express]
  M[Ionic Angular móvil] -->|HTTP y JWT| API
  API -->|Prisma| DB[(PostgreSQL)]
```

Angular concentra las vistas administrativas y el detalle de compras; también conserva algunas rutas heredadas que funcionan con datos locales. Ionic ofrece la consulta de vehículos, compras y comprobantes para cuentas de cliente. La API valida identidad, permisos y reglas de negocio, recalcula importes y escribe todas las entidades persistentes en PostgreSQL.

## 2. Estructura del repositorio

```text
backend/       API Express, Prisma, migraciones, seed y scripts de evidencia
src/           aplicación web Angular
mobile/        aplicación móvil Ionic Angular
shared/        validadores compartidos
public/        recursos públicos de la aplicación web
docs/          documentación y evidencias de demostración
postman/       recursos de trabajo con Postman
```

Las migraciones y el modelo viven en `backend/prisma/`; las rutas HTTP, controladores y servicios en `backend/src/`. Las rutas web están declaradas en `src/app/app.routes.ts` y las móviles en `mobile/src/app/app.routes.ts`.

## 3. Backend por capas

Una solicitud sigue normalmente esta secuencia:

1. El montaje de la aplicación recibe la ruta. `backend/src/app.ts` registra el parser JSON, CORS, rutas públicas y rutas protegidas, y termina con el manejador de errores.
2. El router decide el endpoint. Por ejemplo, `backend/src/routes/compras.routes.ts` conecta `/compras/:id/cuotas/:numero/pagar` con `PagosController`, y `backend/src/routes/valores.routes.ts` aplica autenticación y roles a tarifas y cargos.
3. Los middlewares `authRequired` y `requireRole` de `backend/src/middlewares/autenticar.ts` verifican el Bearer JWT y el rol. Después, los servicios pueden comprobar el alcance por cliente o por municipalidad.
4. El controlador valida el cuerpo o los parámetros con esquemas Zod y traduce la entrada al servicio. `backend/src/controllers/compras.controller.ts` tiene el ejemplo de compra y cotización; `backend/src/controllers/pagos.controller.ts` valida el monto y el `Idempotency-Key` del pago.
5. El servicio contiene las reglas de negocio y usa Prisma. `backend/src/services/compras.service.ts` recalcula y crea una compra; `backend/src/services/pagos.service.ts` bloquea filas y registra pagos; `backend/src/services/comprobante.service.ts` arma el comprobante y genera el PDF.
6. Prisma ejecuta consultas y transacciones sobre PostgreSQL según `backend/prisma/schema.prisma` y `backend/prisma/migrations/`.

La validación tiene dos niveles. Zod valida formato, tipos y rangos en controladores y esquemas como `backend/src/schemas/compras.schema.ts`. Las reglas que dependen de datos persistidos se realizan en servicios, por ejemplo existencia de tarifa, vehículos disponibles, cuota 1 pagada antes de cuota 2 y permiso sobre el recurso.

Los errores controlados usan `AppError`, definido en `backend/src/errors/app-error.ts`. El manejador final está en `backend/src/middlewares/error-handler.ts`; conserva los códigos HTTP, devuelve `{ codigo, mensaje, detalle }` y registra rechazos o errores internos sin imprimir el cuerpo completo de la solicitud.

`backend/src/services/log.service.ts` genera eventos Pino con operación, fecha ISO, identificador de usuario y nivel. Operaciones reales incluyen `auth.login_exitoso`, `compras.crear`, `pagos.registrar`, `pagos.registrar` en error y `comprobantes.pdf`.

## 4. Modelo de datos

La entidad central es `Municipalidad`. Tiene clientes, vehículos, usuarios, tarifas, cargos y compras. `Cliente` pertenece a una municipalidad y puede tener vehículos, compras y un usuario. `Usuario` contiene el rol y puede apuntar a un cliente o a una municipalidad.

`TarifaPermiso` guarda una base por municipalidad, período y categoría. `CargoAdicional` guarda cargos o descuentos con naturaleza, tipo, valor y vigencia. `Vehiculo` pertenece a un cliente y una municipalidad y queda identificado por patente única.

`Compra` pertenece a un cliente, municipalidad y usuario creador. Tiene período, modalidad, estado, total y monto pagado. Sus detalles representan cada vehículo y conservan la patente, tipo, valor base, cargos, descuentos y total calculado al confirmar. `CargoAplicado` guarda una copia de cada cargo aplicado al detalle. `Cuota` divide el total y tiene estado y fecha de pago. `Pago` se vincula con una compra y una cuota única, contiene folio e `Idempotency-Key` y guarda quién lo registró.

```mermaid
erDiagram
  MUNICIPALIDAD ||--o{ CLIENTE : tiene
  MUNICIPALIDAD ||--o{ VEHICULO : tiene
  MUNICIPALIDAD ||--o{ TARIFA_PERMISO : configura
  MUNICIPALIDAD ||--o{ CARGO_ADICIONAL : configura
  CLIENTE ||--o{ VEHICULO : posee
  CLIENTE ||--o{ COMPRA : realiza
  USUARIO o|--o| CLIENTE : representa
  COMPRA ||--o{ DETALLE_COMPRA_VEHICULO : incluye
  DETALLE_COMPRA_VEHICULO ||--o{ CARGO_APLICADO : conserva
  COMPRA ||--o{ CUOTA : divide
  COMPRA ||--o{ PAGO : recibe
  CUOTA ||--o| PAGO : genera
```

Las entidades se definen en `backend/prisma/schema.prisma`. La copia histórica es necesaria porque una tarifa o un cargo puede cambiar después de crear la compra. `DetalleCompraVehiculo` guarda los montos usados en ese momento y `CargoAplicado` guarda la descripción y el importe aplicado. El PDF y el comprobante se construyen a partir de esas copias, no recalculando con los valores actuales.

Las migraciones conservan restricciones restrictivas. `202611300001_inmutabilidad_compras/migration.sql` impide borrar compras que tengan detalles o cuotas, y `202611280003_pagos_cuotas/migration.sql` establece el folio único y la relación única cuota-pago.

## 5. Recorrido de una compra de punta a punta

La siguiente secuencia usa dos vehículos y modalidad `DOS_CUOTAS`, paga primero la cuota 1 y luego la cuota 2, y termina descargando el PDF.

1. **Seleccionar el cliente y los vehículos.** Un usuario ADMIN o FUNCIONARIO abre la ficha de María desde `src/app/pages/cliente-detalle/cliente-detalle.ts`. El componente usa `ClientesApiService` o los servicios relacionados para consultar el cliente y sus vehículos. La API responde mediante `GET /clientes/:id` y `GET /clientes/:id/vehiculos`; `backend/src/services/clientes.service.ts` valida el alcance y consulta Prisma. No se crea todavía ninguna compra.

2. **Cotizar los dos vehículos.** En la ficha se navega a cotización. `src/app/pages/cotizacion/cotizacion.ts` llama a `ComprasApiService.cotizar()` en `src/app/services/compras-api.ts`, que usa `POST /cotizaciones` con cliente, vehículos y período. `backend/src/controllers/compras.controller.ts` valida el cuerpo y `ComprasService.crearCotizacion()` calcula tarifas y cargos vigentes. La cotización es una respuesta transitoria y no escribe una compra ni una fila de cotización nueva en el flujo principal.

3. **Seleccionar dos cuotas y confirmar.** `CotizacionPage.confirmar()` genera una clave aleatoria con `crypto.randomUUID()` y llama a `ComprasApiService.comprar()` con modalidad `DOS_CUOTAS`. La cabecera lleva `Idempotency-Key`. `comprar()` define `POST /compras` en `src/app/services/compras-api.ts`.

4. **Persistir la compra.** `POST /compras` pasa por el controlador Zod y `ComprasService.crearCompra()` en `backend/src/services/compras.service.ts`. Dentro de una transacción Prisma se valida el cliente y los vehículos, se recalculan tarifa y cargos, se crean `Compra`, dos `Cuota`, los detalles por vehículo y los `CargoAplicado`. Para dos cuotas se divide el total con `floor(total/2)` y se asigna el resto a la cuota 2. La compra queda `PENDIENTE_DE_PAGO` y con monto pagado cero. Se registra `compras.crear` con el identificador de usuario.

5. **Mostrar el detalle.** Angular navega a `/compras/:id`. `src/app/pages/compra/compra.ts` carga la compra y su estado mediante `ComprasApiService`, y la plantilla `src/app/pages/compra/compra.html` muestra vehículos, totales y cuotas. El usuario puede pagar solo la cuota habilitada según el estado de las cuotas anteriores. Ionic, si se usa, realiza el mismo recorrido desde `mobile/src/app/pages/purchase-detail/purchase-detail.page.ts` y `mobile/src/app/core/api.service.ts`.

6. **Pagar la cuota 1.** `CompraPage.pagar()` conserva una clave por cuota y envía el monto exacto a `POST /compras/:id/cuotas/1/pagar`. `PagosController` valida parámetros, monto y cabecera; `PagosService.pagarCuota()` de `backend/src/services/pagos.service.ts` ejecuta el pago en transacción. Bloquea la fila de cuota y compra con `FOR UPDATE OF q, c`, verifica que la cuota esté pendiente, que el monto coincida y que el saldo alcance. Después reserva un folio, crea el `Pago`, marca la cuota como `PAGADA` y cambia la compra a `PARCIALMENTE_PAGADO` si queda saldo. Se registra `pagos.registrar` con éxito o advertencia con código de error.

7. **Pagar la cuota 2.** El detalle vuelve a habilitar cuota 2 solo después de que cuota 1 está pagada. La web crea o reutiliza otra clave y llama al mismo endpoint con número `2`. El backend vuelve a bloquear cuota y compra, verifica la cuota 1, el monto exacto y el saldo, crea el segundo pago y actualiza la compra a `PAGADO` y el monto pagado al total. Los folios provienen de la secuencia PostgreSQL `pago_folio_seq` declarada en `backend/prisma/migrations/202611280003_pagos_cuotas/migration.sql`; el servicio los arma como `MUN-año-secuencia`.

8. **Abrir y descargar el comprobante.** El navegador navega a `/comprobante/:pagoId`. `src/app/pages/comprobante/comprobante.ts` usa `ComprobantesApiService` para obtener `GET /pagos/:pagoId/comprobante` y descargar `GET /pagos/:pagoId/comprobante/pdf`. `backend/src/services/comprobante.service.ts` verifica que el usuario tenga acceso, arma el comprobante desde `Pago`, `Compra`, detalles, cuotas y cargos persistidos, y genera el PDF con PDFKit. El PDF contiene folio, cliente, período, vehículos, importes, modalidad, pagado y saldo. `ComprobantesApiService.guardarPdf()` inicia la descarga. El backend registra `comprobantes.pdf` con el resultado.

## 6. Decisiones de diseño y por qué

- **Recálculo en el servidor.** Angular puede mostrar una cotización, pero `ComprasService.crearCompra()` vuelve a calcular tarifas y cargos al confirmar. Esto evita que el navegador envíe o altere los totales finales. Referencia: `backend/src/services/compras.service.ts` y `backend/src/services/valores.service.ts`.
- **Transacciones.** La creación de compra y el registro de pagos agrupan todos los cambios relacionados. Si falla una operación, Prisma revierte el conjunto. Referencia: `backend/src/services/compras.service.ts` y `backend/src/services/pagos.service.ts`.
- **Idempotencia y bloqueo de cuota.** Comprar y pagar exigen `Idempotency-Key`. El pago consulta claves previas y ejecuta `FOR UPDATE OF q, c`, impidiendo pagos concurrentes o dobles. Referencia: `backend/src/controllers/compras.controller.ts`, `backend/src/controllers/pagos.controller.ts` y `backend/src/services/pagos.service.ts`.
- **Folio único.** PostgreSQL posee la secuencia de folios y los índices únicos del pago. La secuencia evita folios repetidos al pagarse una cuota. Referencia: `backend/prisma/migrations/202611280003_pagos_cuotas/migration.sql` y `backend/src/services/pagos.service.ts`.
- **Comprobante desde datos persistidos.** El PDF no confía en montos enviados por el frontend. `ComprobanteService` lee los snapshots de la compra y del pago. Referencia: `backend/src/services/comprobante.service.ts` y `backend/prisma/schema.prisma`.
- **Montos enteros en CLP.** Los importes y cuotas se representan como enteros. Las cuotas se dividen por piso y el resto se asigna a cuota 2. Referencia: `backend/prisma/schema.prisma` y `backend/src/services/compras.service.ts`.
- **Autorización por rol y propiedad.** El middleware verifica rol y los servicios verifican que un cliente acceda solo a su cliente y que un funcionario opere dentro de su municipalidad. Referencia: `backend/src/middlewares/autenticar.ts`, `backend/src/services/clientes.service.ts` y `backend/src/services/pagos.service.ts`.

## 7. Frontend

La web Angular usa componentes standalone y rutas declaradas en `src/app/app.routes.ts`. `roleGuard` limita rutas por lista de roles y `clienteFichaGuard` protege el acceso a fichas; `authGuard` exige sesión. El ejemplo de compra está en `/cotizacion` y `/compras/:id`, mientras que `/administracion/tarifas`, `/administracion/cargos` y `/administracion/calculo` son rutas administrativas.

Tres interceptores HTTP completan el flujo web: `auth.interceptor.ts` agrega el Bearer JWT, `loading.interceptor.ts` activa el contador de carga y `error.interceptor.ts` presenta mensajes y redirige ante 401 o 403. `AlertService` muestra alertas temporales y `LoadingService` mantiene el estado global de carga; `LogService` registra eventos locales sin identificar usuario en el navegador.

Ionic usa componentes standalone y tabs declarados en `mobile/src/app/app.routes.ts`. Solo permite cuentas con rol `CLIENTE` mediante `clienteGuard`. La aplicación móvil tiene los mismos tres conceptos separados en interceptores, además de `AlertService`, `LoadingService` y `LogService` bajo `mobile/src/app/core/`.

Ambas aplicaciones hablan con el mismo API a través de servicios inyectables y almacenan el JWT en `localStorage`. Web e Ionic tienen modelos TypeScript propios para respuestas de compra, pago y comprobante. La web usa `src/environments/environment.ts`, mientras el móvil usa `/api` y `mobile/proxy.conf.json` para reenviar las solicitudes al backend local.

`shared/validators.ts` contiene validaciones de RUT, patente, correo y monto usadas por el frontend compartido. En el backend existen validadores equivalentes en `backend/src/utils/rut.ts` y `backend/src/utils/patente.ts`, además de Zod para las entradas HTTP.

## 8. Seguridad y trazabilidad

El login se realiza en `backend/src/controllers/auth.controller.ts`. El usuario se busca por correo, la contraseña se compara con `bcrypt.compare()` contra el hash guardado en `Usuario.hashContrasena`, y las credenciales válidas generan un JWT firmado con `JWT_SECRET`. El payload contiene id, correo, rol, cliente y municipalidad.

El middleware `backend/src/middlewares/autenticar.ts` exige `Authorization: Bearer`, valida el payload con Zod y agrega la identidad a `req.usuario`. Los servicios aplican además autorización por propiedad. Un cliente no puede leer otro cliente ni compra ajena; un funcionario queda limitado a su municipalidad.

`LogService` registra operaciones estructuradas y fecha ISO. Pino redacta password, token, authorization y cabeceras relacionadas. `redactar()` reemplaza además Bearer, secretos nombrados y URLs PostgreSQL dentro de los mensajes. Los logs no reciben parámetros, RUT ni datos personales, salvo el identificador técnico de usuario y operaciones como `pagoId` o resultado.

## 9. Límites conocidos

El proyecto no procesa pagos reales ni integra proveedores bancarios. Los pagos son registros locales y comprobantes PDF demostrativos. No incluye integración con Capacitor ni distribución a stores.

Las rutas heredadas de la Evaluación 2 como `/busqueda`, `/permiso/:patente`, `/pago/:permisoId`, `/comprobante/:pagoId` y `/historial` usan `localStorage` y servicios locales. No forman parte del flujo de compra persistente nuevo descrito en este documento. Tampoco se presentan como una continuación automática de datos del servidor.

## 10. Preguntas probables de una defensa

**¿Por qué se usa Express y no FastAPI?**
El backend está implementado en Node.js, Express y TypeScript con Prisma. La ruta y la configuración están en `backend/src/app.ts`; el uso de Express fue autorizado por el profesor.

**¿Qué impide que el navegador cambie el total?**
La cotización puede mostrar un total, pero al confirmar `ComprasService` vuelve a consultar tarifas y cargos y crea los montos históricos desde el servidor. Véase `backend/src/services/compras.service.ts` y `backend/src/services/valores.service.ts`.

**¿Cómo se evita pagar dos veces la misma cuota?**
La transacción bloquea cuota y compra, verifica el estado de la cuota y usa además una clave única en `Pago` e `Idempotency-Key`. Véase `backend/src/services/pagos.service.ts` y `backend/prisma/migrations/202611280003_pagos_cuotas/migration.sql`.

**¿Qué pasa si dos solicitudes usan la misma clave de pago?**
El servicio consulta primero el pago por clave; si ya existe, valida el acceso y responde 409 sin crear un segundo registro. Véase `backend/src/services/pagos.service.ts`.

**¿Por qué se guardan montos en detalles y cargos aplicados?**
Los valores vigentes pueden cambiar después. Las copias históricas permiten que una compra y su comprobante sigan mostrando los importes usados al momento de confirmar. Véase `backend/prisma/schema.prisma` y `backend/src/services/comprobante.service.ts`.

**¿Cómo se separan los permisos por rol y por recurso?**
El middleware valida rol y el JWT. Los servicios revisan además que el cliente coincida con `clienteId` o que el funcionario coincida con `municipalidadId`. Véanse `backend/src/middlewares/autenticar.ts`, `backend/src/services/compras.service.ts` y `backend/src/services/pagos.service.ts`.

**¿Qué contiene el PDF y de dónde salen los datos?**
Los datos salen de `Pago`, `Compra`, cliente, municipalidad, detalles, cuotas y cargos persistidos. `ComprobanteService` arma primero el objeto comprobante y después renderiza el PDF con PDFKit. Véase `backend/src/services/comprobante.service.ts`.

**¿Por qué los montos son enteros y no decimales?**
Los pesos chilenos se representan como números enteros. Las cuotas usan división entera y el resto se asigna a cuota 2, evitando importes fraccionarios. Véanse `backend/prisma/schema.prisma` y `backend/src/services/compras.service.ts`.
