# App móvil — Permiso de Circulación

App para que un cliente revise sus vehículos, compras, cuotas y comprobantes. Es de consulta: desde aquí no se compra ni se paga. Solo entran cuentas `CLIENTE`.

Hecha con Ionic y Angular 22. Usa la misma API que la web.

## Cómo levantarla

Necesitas Node.js y npm compatibles con Angular 22, y el backend corriendo en `http://localhost:3000` con los datos del seed (ver [README del backend](../backend/README.md)).

Desde `mobile/`:

```bash
npm install
npm start
```

Normalmente queda en `http://localhost:8100`. Para compilar: `npm run build`.

**Cuenta de prueba:** `cliente@muni.cl` / `Demo-2026-Cambiar`

## Conexión con la API

La app llama a `/api` (`src/environments/environment.ts`) y `proxy.conf.json` reenvía esas llamadas a `http://localhost:3000`.

El CORS del backend admite `http://localhost:4200`. Para usar la app desde otro origen, por ejemplo un teléfono en la red local, hay que agregarlo.

## Pantallas

| Ruta | Pantalla |
|---|---|
| `/login` | Inicio de sesión |
| `/tabs/vehiculos` | Vehículos y disponibilidad por período |
| `/tabs/compras` | Historial de compras |
| `/tabs/compras/:id` | Detalle, cuotas y estado |
| `/tabs/comprobantes/:pagoId` | Comprobante del pago |
| `/tabs/cuenta` | Datos de sesión y cierre |

Las rutas internas están protegidas con `clienteGuard`. Cualquier ruta desconocida redirige a vehículos.

## Cómo funciona

- El token JWT se guarda en `localStorage`. Los datos de vehículos, compras y pagos no se guardan en el teléfono ni en el navegador.
- Tres interceptores en `src/app/core/` agregan el token, controlan el indicador de carga y muestran los errores.
- El PDF lo genera el backend. La app intenta abrirlo en una pestaña nueva y, si el navegador lo bloquea, ofrece descargarlo.

## Límites

No incluye Capacitor ni configuración para publicar en Android o iOS.