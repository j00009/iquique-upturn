# API municipal — Evaluación 3

Backend REST independiente para permisos de circulación. Usa Node.js, Express, TypeScript, Prisma y PostgreSQL. La BD es la fuente de verdad de clientes, vehículos, valores, compras, cuotas y pagos. El JWT autentica las solicitudes; bcrypt verifica las claves.

## Inicio desde una base vacía

Requisitos: Docker y Node.js/npm. Desde `backend/`:

```bash
npm install
cp .env.example .env
# Configura JWT_SECRET y DATABASE_URL=postgresql://postgres:postgres@localhost:5433/permisos?schema=public
docker compose up -d db
npm run prisma:generate
npm run db:deploy
npm run db:seed
npm run dev
```

`db:seed` es idempotente y no borra compras existentes. Crea las cuentas y datos de demostración solo en una BD de desarrollo; no lo ejecutes en producción. El usuario `cliente@muni.cl` (María) conserva vehículos disponibles; `cliente2@muni.cl` tiene una compra parcialmente pagada y otra pagada para revisar estados y comprobantes. Credenciales locales de prueba: están en `requests.http`; no se deben usar fuera del entorno local.

Para verificar compilación y pruebas sin iniciar PostgreSQL:

```bash
npm run build
npx tsc --noEmit
npm test
```

## Autenticación, roles y errores

`POST /auth/login` entrega un JWT. Envíalo en `Authorization: Bearer <token>`. `CLIENTE` solo accede a sus datos; `FUNCIONARIO` opera sobre su municipalidad; `ADMIN` no tiene ese límite. Tarifas y cargos solo los administran `ADMIN` y `FUNCIONARIO`.

Los errores tienen el formato `{ "codigo": number, "mensaje": string, "detalle": unknown }`. Se usan 400 para entradas inválidas, 401 para sesión ausente/inválida, 403 para alcance insuficiente, 404 para recursos inexistentes, 409 para conflictos/duplicados, 422 para reglas de negocio y 500 para errores internos. El middleware no expone trazas en la respuesta. `LogService` registra operación, fecha ISO y `usuario_id`, y redacta credenciales, tokens y cabeceras.

## Rutas REST

| Método y ruta | Rol | Cuerpo/consulta | Respuesta y errores relevantes |
|---|---|---|---|
| `GET /health` | Público | — | `{ estado: "ok" }` |
| `GET /ping` | Público | — | Texto `pong`; registra operación. |
| `POST /auth/login` | Público | `{ correo, password }` | `{ token, usuario }`; 400/401. No registra la clave ni devuelve hash. |
| `GET /auth/me` | Autenticado | — | `{ usuario }`; 401. |
| `GET /clientes?q=&page=1&limit=10` | Autenticado | Búsqueda parcial por RUT, nombre o ID; máximo 50 por página. Acepta RUT con o sin puntos. | `{ data, total, page, limit }`; limitado por propiedad/municipalidad. |
| `GET /clientes/:id` | Autenticado | — | Ficha de cliente y municipalidad; 403/404. |
| `GET /clientes/:id/vehiculos?periodo=2026` | Autenticado | Período opcional | Vehículos y estado del permiso; 403/404. |
| `GET /clientes/:id/compras` | Autenticado | — | Historial de compras, desglose, cuotas y saldo; 403/404. |
| `GET /tarifas?municipalidadId=&periodo=` | ADMIN/FUNCIONARIO | Filtros opcionales | Lista según alcance municipal. |
| `POST /tarifas` | ADMIN/FUNCIONARIO | `{ municipalidadId, periodo, categoria, valorBaseCLP, activo? }` | Tarifa creada; 400/403/409. |
| `PUT /tarifas/:id` | ADMIN/FUNCIONARIO | Los mismos campos de tarifa | Tarifa modificada; 400/403/404/409. |
| `PATCH /tarifas/:id/estado` | ADMIN/FUNCIONARIO | `{ activo: boolean }` | Tarifa activada/desactivada; 400/403/404. |
| `GET /cargos?municipalidadId=` | ADMIN/FUNCIONARIO | Filtro opcional | Lista según alcance municipal. |
| `POST /cargos` | ADMIN/FUNCIONARIO | `{ municipalidadId, descripcion, naturaleza, tipo, valor, vigenciaDesde, vigenciaHasta, activo? }` | Cargo creado; 400/403. Naturaleza `CARGO`/`DESCUENTO`; tipo `MONTO_FIJO`/`PORCENTAJE`. |
| `PUT /cargos/:id` | ADMIN/FUNCIONARIO | Los mismos campos de cargo | Cargo modificado; 400/403/404. |
| `PATCH /cargos/:id/estado` | ADMIN/FUNCIONARIO | `{ activo: boolean }` | Cargo activado/desactivado; 400/403/404. |
| `POST /tarifas/calcular` | ADMIN/FUNCIONARIO | `{ clienteId, vehiculoIds: number[], periodo }` | Vista previa calculada desde tarifa/cargos vigentes, sin crear filas; 400/403/409. |
| `POST /cotizaciones` | ADMIN/FUNCIONARIO/CLIENTE según alcance | `{ clienteId, vehiculoIds: number[], periodo }` | Vista previa de cargos, descuentos y total, sin persistir la cotización; 400/403/409. |
| `POST /compras` | ADMIN/FUNCIONARIO/CLIENTE según alcance | `{ clienteId, vehiculoIds: number[], periodo, modalidad: "TOTAL" | "DOS_CUOTAS" }` y cabecera `Idempotency-Key` | Compra persistida con importes recalculados por el servidor, snapshots, cuotas y estado; 400/403/409. |
| `GET /compras/:id` | Autenticado | — | Compra con vehículos, montos históricos, cuotas y saldo; 403/404. |
| `GET /compras/:id/estado` | Autenticado | — | Estado, total, pagado, saldo y cuotas; 403/404. |
| `POST /compras/:id/cuotas/:numero/pagar` | Autenticado según alcance | `{ montoCLP: integer positivo }` y `Idempotency-Key` | Pago y folio; 400/403/404/409/422. El monto debe coincidir con la cuota y no exceder el saldo. |
| `GET /pagos/:pagoId/comprobante` | Autenticado | — | JSON armado desde Pago y snapshots persistidos; 403/404. |
| `GET /pagos/:pagoId/comprobante/pdf` | Autenticado | — | `application/pdf`, descarga con `Content-Disposition`; 403/404. |
| `GET /compras/:id/comprobantes` | Autenticado | — | Historial de comprobantes de la compra; 403/404. |

`POST /cotizaciones` devuelve una vista previa transitoria. Al confirmar compra, se envían únicamente cliente, vehículos, período y modalidad: el backend vuelve a comprobar elegibilidad y recalcúla los importes dentro de la transacción. Nunca confía en montos enviados por el navegador.

## Persistencia e integridad

- PostgreSQL guarda todos los datos de negocio. La cotización actual es transitoria; las tablas de cotizaciones históricas de migraciones anteriores se conservan por compatibilidad, pero no participan del flujo nuevo.
- `Compra`, `DetalleCompraVehiculo`, `CargoAplicado`, `Cuota` y `Pago` conservan totales y datos usados al confirmar. Las compras y pagos no se borran en cascada. FKs de cliente, municipalidad, creador y registrador son restrictivas.
- `Pago` es el comprobante: tiene folio único en BD y relación única con la cuota. Cada pago genera un folio y un PDF derivados de los datos persistidos.
- Los montos CLP son `INTEGER`. Las cuotas se calculan como `floor(total / 2)` y `total - cuota1`.
- Un índice único parcial de PostgreSQL impide dos detalles activos para el mismo vehículo/período. `Idempotency-Key`, el bloqueo `FOR UPDATE` y la unicidad de cuota impiden doble pago; el reintento duplicado responde 409.
- La compra recalcula y crea detalles, cargos aplicados y cuotas en una transacción. El pago bloquea cuota y compra, registra el pago, marca cuota y actualiza saldo/estado en una transacción.
- Migraciones nuevas son aditivas. No edites una migración ya aplicada.

Las solicitudes de demostración y sus valores de ejemplo están en [`requests.http`](requests.http). Ajusta los IDs de cliente/vehículo si tu BD no es nueva.
