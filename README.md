# Municipalidad de Iquique — Permiso de Circulación

Sistema de demostración para cotizar y pagar permisos de circulación. Un funcionario o administrador busca al cliente, elige sus vehículos, genera la cotización y confirma la compra, al contado o en dos cuotas. Cada pago tiene su comprobante en PDF, y el cliente puede revisar sus permisos desde una app móvil.

Los pagos son simulados: no hay integración bancaria.

## Stack

- Web: Angular 22
- Móvil: Ionic con Angular 22 (solo cuentas `CLIENTE`)
- API: Node.js, Express 5 y TypeScript
- Datos: PostgreSQL 16 en Docker y Prisma 6
- Pruebas: Jest, Supertest, Vitest y Angular testing

```text
Web Angular ──┐
              ├── API Express (JWT) ── Prisma ── PostgreSQL
App Ionic ────┘
```

| Carpeta | Contenido |
|---|---|
| `src/` | Aplicación web |
| `mobile/` | Aplicación móvil |
| `backend/` | API, servicios, Prisma y migraciones |
| `shared/` | Validadores compartidos del frontend |
| `docs/` | Arquitectura, guía de demostración y evidencias |
| `postman/` | Solicitudes para Postman |

El detalle está en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).

## Cómo levantarlo

Necesitas Docker con Docker Compose, y versiones de Node.js y npm compatibles con Angular 22 y TypeScript 6.

**API y base de datos**

```bash
cd backend
npm install
cp .env.example .env
npm run prisma:generate
docker compose up -d db
npm run db:deploy
npm run db:seed
npm run dev
```

La API queda en `http://localhost:3000` y PostgreSQL en `localhost:5433`. `db:deploy` aplica las migraciones existentes; `db:migrate` también sirve en una base nueva.

**Web** (otra terminal, desde la raíz)

```bash
npm install
npm start
```

Abre `http://localhost:4200`.

**Móvil** (otra terminal, desde la raíz)

```bash
cd mobile
npm install
npm start
```

Normalmente queda en `http://localhost:8100`. Las llamadas a `/api` pasan por `mobile/proxy.conf.json` hacia el puerto 3000.

## Cuentas de prueba

Las crea `npm run db:seed`. Todas usan la clave `Demo-2026-Cambiar`.

| Rol | Correo | Alcance |
|---|---|---|
| `ADMIN` | `admin@muni.cl` | Acceso general |
| `FUNCIONARIO` | `funcionario@muni.cl` | Municipalidad de Iquique |
| `FUNCIONARIO` | `funcionario2@muni.cl` | Municipalidad de Pica |
| `CLIENTE` | `cliente@muni.cl` | María González Rojas |

Hay cinco clientes más, de `cliente2@muni.cl` a `cliente6@muni.cl`. El seed incluye compras pagadas y parcialmente pagadas.

## Flujo para probar

1. Entra como `ADMIN` o `FUNCIONARIO`.
2. Busca un cliente y abre su ficha.
3. Elige los vehículos disponibles para el período y genera la cotización.
4. Confirma la compra como `TOTAL` o `DOS_CUOTAS`.
5. Paga las cuotas y descarga el comprobante.

## Decisiones técnicas

- El backend recalcula tarifas y cargos al confirmar; no usa los montos que envía el navegador.
- Los pagos usan `Idempotency-Key`, bloqueo de cuotas y restricción de unicidad para evitar cobros duplicados.
- Los comprobantes se generan desde los datos guardados al momento de la operación.
- Cada rol accede solo a lo que le corresponde por cliente o municipalidad.

## Configuración

Las variables del backend están en [`backend/.env.example`](backend/.env.example). No subas el archivo `.env`. La web se configura en `src/environments/environment.ts`.

## API y pruebas

Las rutas y los cuerpos de las solicitudes están en [`backend/README.md`](backend/README.# Municipalidad de Iquique — Permiso de Circulación

Sistema demostrativo integral para consultar clientes y vehículos, cotizar permisos, confirmar compras, pagar cuotas y emitir comprobantes PDF.

El repositorio incluye:

- una aplicación web Angular 22;
- una aplicación móvil Ionic + Angular 22;
- una API REST en Node.js, Express 5 y TypeScript;
- PostgreSQL 16 administrado con Docker Compose;
- Prisma 6 como ORM;
- pruebas automatizadas con Jest, Supertest, Vitest y Angular testing;
- scripts de evidencia para validar el flujo de punta a punta.

## Arquitectura

```text
Navegador web ── JWT ──┐
                      ├── Express API ── Prisma ── PostgreSQL
App Ionic móvil ─ JWT ─┘
```

- `src/`: aplicación web Angular.
- `mobile/`: aplicación móvil Ionic Angular.
- `backend/`: API, controladores, servicios, Prisma y migraciones.
- `shared/`: validadores compartidos para el frontend.
- `docs/`: arquitectura y guía/evidencias de demostración.
- `postman/`: recursos para importar o ejecutar solicitudes Postman.

Documentación técnica detallada: [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).

## Requisitos

- Node.js y npm compatibles con Angular 22 y TypeScript 6.
- Docker con Docker Compose.
- PostgreSQL 16 se ejecutará dentro de Docker Compose.

## Arranque rápido

### 1. Base de datos y API

```bash
cd backend
npm install
cp .env.example .env
npm run prisma:generate
docker compose up -d db
npm run db:deploy
npm run db:seed
npm run dev
```

La API queda en `http://localhost:3000` y PostgreSQL en `localhost:5433`.

Para una base nueva también puede usarse `npm run db:migrate` en lugar de `db:deploy`. Usa `db:deploy` para aplicar migraciones ya existentes sin crear nuevas.

### 2. Aplicación web

En otra terminal:

```bash
npm install
npm start
```

Abre `http://localhost:4200`.

### 3. Aplicación móvil

En otra terminal:

```bash
cd mobile
npm install
npm start
```

Angular/Ionic sirve la aplicación móvil en el puerto indicado por la CLI, normalmente `http://localhost:8100`. El proxy `/api` reenviará las solicitudes a `http://localhost:3000`.

## Configuración

La configuración local del backend está documentada en [`backend/.env.example`](backend/.env.example):

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Conexión Prisma a PostgreSQL. |
| `JWT_SECRET` | Secreto usado para firmar tokens JWT. |
| `JWT_EXPIRES_IN` | Vigencia de los tokens; por ejemplo `8h`. |
| `PORT` | Puerto HTTP de la API. |
| `NODE_ENV` | Entorno de ejecución. |
| `LOG_LEVEL` | Nivel de Pino. |
| `API_URL` | URL usada por las verificaciones. |
| `PERIODO` | Período usado por las verificaciones. |
| `POSTGRES_PORT` | Puerto publicado de PostgreSQL. |

La web usa `src/environments/environment.ts`. La app móvil usa `/api` y `mobile/proxy.conf.json` durante el desarrollo local.

## Usuarios de demostración

Ejecutar `npm run db:seed` crea datos de desarrollo. Todos los usuarios demostrativos usan:

```text
Demo-2026-Cambiar
```

| Rol | Correo | Alcance |
|---|---|---|
| `ADMIN` | `admin@muni.cl` | Acceso administrativo general |
| `FUNCIONARIO` | `funcionario@muni.cl` | Municipalidad de Iquique |
| `FUNCIONARIO` | `funcionario2@muni.cl` | Municipalidad de Pica |
| `CLIENTE` | `cliente@muni.cl` | María González Rojas |
| `CLIENTE` | `cliente2@muni.cl` | Jorge Araya Díaz |
| `CLIENTE` | `cliente3@muni.cl` | Lucía Pérez Soto |
| `CLIENTE` | `cliente4@muni.cl` | Camilo Rojas Vera |
| `CLIENTE` | `cliente5@muni.cl` | Valentina Muñoz Paz |
| `CLIENTE` | `cliente6@muni.cl` | Felipe Contreras Lea |

## Funcionalidades implementadas

### Web

- Inicio de sesión con JWT y restauración de sesión.
- Guardas de autenticación y autorización por rol.
- Búsqueda y ficha de clientes para `ADMIN` y `FUNCIONARIO`.
- Consulta de vehículos y disponibilidad por período.
- Cotización transitoria sin persistir montos enviados por el navegador.
- Compra en modalidad `TOTAL` o `DOS_CUOTAS`.
- Pago de cuotas con cabecera `Idempotency-Key`.
- Consulta de estado, monto pagado y saldo.
- Comprobante JSON e impresión/descarga de comprobante PDF.
- Administración de tarifas y cargos adicionales.
- Interceptores para JWT, carga y errores HTTP.
- Recorrido heredado local en `localStorage` para las pantallas de evaluación anteriores.

### API

- Autenticación bcrypt + JWT.
- Control de roles y alcance por cliente o municipalidad.
- Listado, ficha e vehículos de clientes.
- CRUD y activación de tarifas y cargos.
- Cálculo previo y cotizaciones transitorias.
- Recalculación de importes al confirmar la compra.
- Transacciones Prisma para compras y pagos.
- Bloqueo concurrente de cuotas y unicidad de pago.
- Folios únicos y comprobantes construidos desde snapshots persistidos.
- Errores JSON estructurados y trazabilidad Pino.

### Aplicación móvil

- Acceso exclusivo para cuentas `CLIENTE`.
- Login, restauración de sesión y cierre de sesión.
- Vehículos del cliente y estado de permisos.
- Historial y detalle de compras.
- Cuotas, montos pagados y saldo.
- Comprobantes JSON y apertura/descarga de PDF.
- Alertas, carga global e interceptores HTTP.

## Flujo principal

1. Inicia sesión como `ADMIN` o `FUNCIONARIO`.
2. Busca un cliente y abre su ficha.
3. Selecciona vehículos disponibles para el período.
4. Genera la cotización.
5. Confirma la compra como `TOTAL` o `DOS_CUOTAS`.
6. El backend recalcula tarifas y cargos y crea las cuotas.
7. Paga las cuotas con montos exactos e claves idempotentes.
8. Abre el comprobante JSON o descarga el PDF.

El seed incluye compras pagadas y parcialmente pagadas para revisar estados y comprobantes sin tener que crear datos manualmente.

## Endpoints principales

| Método | Ruta | Acceso |
|---|---|---|
| `GET` | `/health` | Público |
| `GET` | `/ping` | Público |
| `POST` | `/auth/login` | Público |
| `GET` | `/auth/me` | JWT |
| `GET` | `/clientes` | JWT por rol y alcance |
| `GET` | `/clientes/:id` | JWT por rol y alcance |
| `GET` | `/clientes/:id/vehiculos` | JWT por rol y alcance |
| `GET` | `/clientes/:id/compras` | JWT por rol y alcance |
| `GET/POST` | `/tarifas` | `ADMIN` o `FUNCIONARIO` |
| `PUT/PATCH` | `/tarifas/:id`, `/tarifas/:id/estado` | `ADMIN` o `FUNCIONARIO` |
| `GET/POST` | `/cargos` | `ADMIN` o `FUNCIONARIO` |
| `PUT/PATCH` | `/cargos/:id`, `/cargos/:id/estado` | `ADMIN` o `FUNCIONARIO` |
| `POST` | `/tarifas/calcular` | `ADMIN` o `FUNCIONARIO` |
| `POST` | `/cotizaciones` | Usuario dentro de su alcance |
| `POST` | `/compras` | Usuario dentro de su alcance |
| `GET` | `/compras/:id` | JWT por rol y alcance |
| `GET` | `/compras/:id/estado` | JWT por rol y alcance |
| `POST` | `/compras/:id/cuotas/:numero/pagar` | Usuario dentro de su alcance |
| `GET` | `/pagos/:pagoId/comprobante` | JWT por rol y alcance |
| `GET` | `/pagos/:pagoId/comprobante/pdf` | JWT por rol y alcance |
| `GET` | `/compras/:id/comprobantes` | JWT por rol y alcance |

La referencia detallada de rutas y cuerpos está en [`backend/README.md`](backend/README.md).

## Compilación y pruebas

Desde la raíz:

```bash
npm run build
npm test
```

Desde el backend:

```bash
cd backend
npm run build
npm test
npm run verificar:evidencias
```

Desde la app móvil:

```bash
cd mobile
npm run build
```

Las evidencias y su guía están en:

- [`docs/evidencias/GUIA_DEMOSTRACION.md`](docs/evidencias/GUIA_DEMOSTRACION.md)
- [`docs/evidencias/resultado-verificacion.md`](docs/evidencias/resultado-verificacion.md)

## Límites conocidos

- Los pagos son demostrativos; no existe integración con proveedores bancarios reales.
- Las rutas heredadas `/busqueda`, `/permiso/:patente`, `/pago/:permisoId`, `/comprobante/:pagoId` y `/historial` usan datos locales y no forman parte del flujo persistente principal.
- CORS en el backend está configurado para desarrollo web local (`http://localhost:4200`). Para móviles físicas o red LAN debe configurarse el origen correspondiente.
- El proyecto no incluye integración Capacitor ni publicación en stores.
- No debes publicar credenciales reales ni el archivo `.env`.
md).

| Dónde | Comandos |
|---|---|
| Raíz | `npm run build`, `npm test` |
| `backend/` | `npm run build`, `npm test`, `npm run verificar:evidencias` |
| `mobile/` | `npm run build` |

Evidencias: [guía de demostración](docs/evidencias/GUIA_DEMOSTRACION.md) y [resultado de la verificación](docs/evidencias/resultado-verificacion.md).

## Límites conocidos

- Las rutas antiguas `/busqueda`, `/permiso/:patente`, `/pago/:permisoId`, `/comprobante/:pagoId` y `/historial` usan `localStorage` y quedan fuera del flujo principal.
- CORS solo permite `http://localhost:4200`. Para probar en un teléfono o en red local hay que agregar ese origen.
- No incluye Capacitor ni publicación en tiendas.