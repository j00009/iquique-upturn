# Municipalidad de Iquique — Permiso de Circulación

Sistema de demostración para consulta, cotización, compra, pago y comprobantes de permisos de circulación municipales. Integra una aplicación web, una aplicación móvil y una API REST con persistencia centralizada en PostgreSQL.

Stack: Angular para la aplicación web, Ionic Angular para la aplicación móvil y API REST en Node.js, Express y TypeScript con Prisma. El backend usa Express, autorizado por el profesor, y no utiliza FastAPI.

## Estructura del repositorio

```text
backend/       API REST, Prisma, migraciones, seed y evidencias automatizadas
src/           aplicación web Angular
mobile/        aplicación móvil Ionic Angular
shared/        validadores compartidos
public/        recursos públicos web
docs/evidencias/ guía, resultado y PDF de comprobante
postman/       recursos de Postman
```

## Requisitos

- Node.js 24.19.0 o una versión compatible
- npm 11 o superior
- Docker 29 o superior con Docker Compose
- PostgreSQL 16 mediante Docker Compose

## Instalación y arranque

Desde la raíz:

```bash
npm install
npm start
```

La web queda disponible en `http://localhost:4200`.

En otra terminal:

```bash
cd backend
docker compose up -d db
npm install
cp .env.example .env
npm run prisma:generate
npm run db:migrate
npm run db:seed
npm run dev
```

PostgreSQL queda en `localhost:5433` y la API en `http://localhost:3000`.

Para levantar la aplicación móvil:

```bash
cd mobile
npm install
npm start
```

El móvil queda disponible en el puerto que indique Angular CLI y usa el proxy `/api` hacia `http://localhost:3000`.

Compilaciones disponibles:

```bash
npm run build
cd backend && npm run build
cd mobile && npm run build
```

## Variables de entorno

Usar `backend/.env.example` como plantilla local. No publicar archivos `.env` ni valores reales.

| Variable | Uso |
|---|---|
| `DATABASE_URL` | Conexión de Prisma a PostgreSQL. |
| `JWT_SECRET` | Firma y validación de tokens JWT. |
| `JWT_EXPIRES_IN` | Duración de las sesiones JWT. |
| `PORT` | Puerto HTTP del backend. |
| `NODE_ENV` | Entorno de ejecución; impide ejecutar el seed en producción. |
| `LOG_LEVEL` | Nivel de salida del logger. |
| `API_URL` | URL base del script de verificaciones. |
| `PERIODO` | Período usado por el script de verificaciones. |
| `POSTGRES_PORT` | Puerto publicado por Docker Compose. |

El frontend web usa `src/environments/environment.ts`. El móvil usa `mobile/src/environments/environment.ts` y `mobile/proxy.conf.json`.

## Usuarios de prueba

Todos usan `Demo-2026-Cambiar`. Solo para desarrollo.

| Rol | Correo | Municipalidad o cliente |
|---|---|---|
| ADMIN | `admin@muni.cl` | Iquique |
| FUNCIONARIO | `funcionario@muni.cl` | Iquique |
| FUNCIONARIO | `funcionario2@muni.cl` | Pica |
| CLIENTE | `cliente@muni.cl` | María González Rojas |
| CLIENTE | `cliente2@muni.cl` | Jorge Araya Díaz |
| CLIENTE | `cliente3@muni.cl` | Lucía Pérez Soto |
| CLIENTE | `cliente4@muni.cl` | Camilo Rojas Vera |
| CLIENTE | `cliente5@muni.cl` | Valentina Muñoz Paz |
| CLIENTE | `cliente6@muni.cl` | Felipe Contreras Lea |

## Carga de tarifas y cargos

Como ADMIN o FUNCIONARIO, iniciar sesión en la web y abrir:

- `Administración > Tarifas`: crear, editar y activar tarifas por municipalidad, período y categoría.
- `Administración > Cargos adicionales`: crear, editar y activar cargos o descuentos.

Alternativamente, usar `backend/requests.http` con las operaciones de `/tarifas` y `/cargos`. Es necesario obtener el JWT mediante `POST /auth/login`.

## Cómo probar el flujo

1. Iniciar la API y la web como ADMIN.
2. Buscar a María González Rojas y abrir su ficha.
3. Seleccionar dos vehículos disponibles y abrir la cotización.
4. Crear una compra con modalidad `TOTAL` y pagar la cuota única con el monto exacto.
5. Verificar estado `PAGADO`, monto pagado igual al total y saldo cero.
6. Crear una segunda compra con dos vehículos disponibles y modalidad `DOS_CUOTAS`.
7. Pagar la cuota 1 y verificar `PARCIALMENTE_PAGADO` y saldo igual a la cuota 2.
8. Pagar la cuota 2 y verificar `PAGADO`, monto pagado igual al total y saldo cero.
9. Descargar el PDF del comprobante y verificar folio, patentes, montos y saldo.

## Endpoints principales

| Método | Ruta | Rol requerido | Descripción |
|---|---|---|---|
| `GET` | `/health` | Público | Estado de la API. |
| `GET` | `/ping` | Público | Prueba de disponibilidad. |
| `POST` | `/auth/login` | Público | Obtiene JWT y datos de sesión. |
| `GET` | `/auth/me` | Autenticado | Identidad actual. |
| `GET` | `/clientes` | Autenticado | Busca clientes dentro del alcance permitido. |
| `GET` | `/clientes/:id` | Autenticado | Obtiene la ficha del cliente. |
| `GET` | `/clientes/:id/vehiculos` | Autenticado | Lista vehículos y disponibilidad por período. |
| `GET` | `/clientes/:id/compras` | Autenticado | Historial de compras del cliente. |
| `GET` | `/tarifas` | ADMIN o FUNCIONARIO | Lista tarifas. |
| `POST` | `/tarifas` | ADMIN o FUNCIONARIO | Crea una tarifa. |
| `PUT` | `/tarifas/:id` | ADMIN o FUNCIONARIO | Actualiza una tarifa. |
| `PATCH` | `/tarifas/:id/estado` | ADMIN o FUNCIONARIO | Activa o desactiva una tarifa. |
| `GET` | `/cargos` | ADMIN o FUNCIONARIO | Lista cargos. |
| `POST` | `/cargos` | ADMIN o FUNCIONARIO | Crea un cargo o descuento. |
| `PUT` | `/cargos/:id` | ADMIN o FUNCIONARIO | Actualiza un cargo o descuento. |
| `PATCH` | `/cargos/:id/estado` | ADMIN o FUNCIONARIO | Activa o desactiva un cargo. |
| `POST` | `/tarifas/calcular` | ADMIN o FUNCIONARIO | Calcula una vista previa. |
| `POST` | `/cotizaciones` | Según alcance | Calcula una cotización transitoria. |
| `POST` | `/compras` | Según alcance | Crea una compra y sus cuotas. |
| `GET` | `/compras/:id` | Autenticado | Obtiene el detalle de una compra. |
| `GET` | `/compras/:id/estado` | Autenticado | Obtiene estado, pagado y saldo. |
| `POST` | `/compras/:id/cuotas/:numero/pagar` | Según alcance | Registra el pago de una cuota. |
| `GET` | `/pagos/:pagoId/comprobante` | Autenticado | Obtiene el comprobante JSON. |
| `GET` | `/pagos/:pagoId/comprobante/pdf` | Autenticado | Descarga el comprobante PDF. |
| `GET` | `/compras/:id/comprobantes` | Autenticado | Lista comprobantes de una compra. |

La documentación específica de la API continúa en [`backend/README.md`](backend/README.md).

## Pruebas y evidencias

Desde `backend/`:

```bash
npm test
npm run verificar:evidencias
```

Seguir [`docs/evidencias/GUIA_DEMOSTRACION.md`](docs/evidencias/GUIA_DEMOSTRACION.md). El resultado automático queda en `docs/evidencias/resultado-verificacion.md` y el PDF en `docs/evidencias/comprobante-ejemplo.pdf`.

## Limitaciones conocidas

- Parte del recorrido heredado de la Evaluación 2 conserva datos locales en `localStorage`; no forma parte del flujo persistente nuevo.
- La cobertura móvil no fue ejecutada automáticamente en esta entrega y debe verificarse manualmente.
- El CORS local admite únicamente `http://localhost:4200`; el acceso desde una red LAN requiere configurar el origen correspondiente.
- Las rutas heredadas `/busqueda`, `/permiso/:patente`, `/pago/:permisoId`, `/comprobante/:pagoId` y `/historial` usan datos locales y no forman parte del flujo nuevo.
