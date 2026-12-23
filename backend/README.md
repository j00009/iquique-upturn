# API de Permiso de Circulación

API REST del sistema de permisos de circulación de la Municipalidad de Iquique. La usan la web y la app móvil para consultar clientes y vehículos, cotizar, comprar, pagar cuotas y emitir comprobantes.

Hecha con Node.js, Express, TypeScript, Prisma y PostgreSQL. Se usó Express en lugar de FastAPI, con autorización del profesor.

## Cómo levantarla

Necesitas Node.js 24.19.0 o compatible, npm 11 o superior y Docker 29 o superior con Docker Compose.

Desde `backend/`:

```bash
npm install
cp .env.example .env
npm run prisma:generate
docker compose up -d db
npm run db:deploy
npm run db:seed
npm run dev
```

La API queda en `http://localhost:3000` y PostgreSQL en `localhost:5433`.

Las cuentas de prueba están en el [README principal](../README.md).

## Variables de entorno

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Conexión de Prisma a PostgreSQL |
| `JWT_SECRET` | Firma y validación de tokens |
| `JWT_EXPIRES_IN` | Duración de la sesión |
| `PORT` | Puerto de la API |
| `NODE_ENV` | Entorno; en producción el seed queda bloqueado |
| `LOG_LEVEL` | Nivel de los logs |
| `API_URL` | URL que usa el script de verificación |
| `PERIODO` | Período que usa el script de verificación |
| `POSTGRES_PORT` | Puerto publicado de PostgreSQL |

No subas el archivo `.env`.

## Rutas

El token se obtiene con `POST /auth/login`. Hay ejemplos de solicitudes en `requests.http`.

**Sesión y estado**

| Método y ruta | Acceso |
|---|---|
| `GET /health`, `GET /ping` | Público |
| `POST /auth/login` | Público |
| `GET /auth/me` | Con token |

**Clientes** (con token, según rol y alcance)

| Método y ruta | Qué devuelve |
|---|---|
| `GET /clientes` | Búsqueda de clientes |
| `GET /clientes/:id` | Ficha |
| `GET /clientes/:id/vehiculos` | Vehículos y disponibilidad por período |
| `GET /clientes/:id/compras` | Historial de compras |

**Tarifas y cargos** (`ADMIN` o `FUNCIONARIO`)

| Método y ruta | Qué hace |
|---|---|
| `GET`, `POST /tarifas` | Listar y crear |
| `PUT /tarifas/:id` | Editar |
| `PATCH /tarifas/:id/estado` | Activar o desactivar |
| `GET`, `POST /cargos` | Listar y crear cargos o descuentos |
| `PUT /cargos/:id` | Editar |
| `PATCH /cargos/:id/estado` | Activar o desactivar |
| `POST /tarifas/calcular` | Vista previa sin guardar |

**Compras y pagos** (según rol y alcance)

| Método y ruta | Qué hace |
|---|---|
| `POST /cotizaciones` | Cotiza sin guardar |
| `POST /compras` | Crea la compra y sus cuotas |
| `GET /compras/:id` | Detalle |
| `GET /compras/:id/estado` | Estado, monto pagado y saldo |
| `POST /compras/:id/cuotas/:numero/pagar` | Paga una cuota |
| `GET /compras/:id/comprobantes` | Lista los comprobantes |
| `GET /pagos/:pagoId/comprobante` | Comprobante en JSON |
| `GET /pagos/:pagoId/comprobante/pdf` | Comprobante en PDF |

## Pruebas

```bash
npm test
npm run verificar:evidencias
```

El resultado queda en `docs/evidencias/resultado-verificacion.md` y hay un PDF de ejemplo en `docs/evidencias/comprobante-ejemplo.pdf`, ambos en la raíz del repositorio.