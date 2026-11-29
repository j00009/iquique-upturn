# App móvil Ionic Angular

Continuidad móvil para permisos de circulación. La app usa Angular standalone, Ionic UI y la misma API REST de `../backend`; no mantiene vehículos, montos ni pagos como datos locales. El único valor persistido es el JWT de sesión.

## Ejecutar

1. Arranca PostgreSQL y la API siguiendo `../backend/README.md`.
2. Confirma que `src/environments/environment.ts` tenga la URL alcanzable de la API. Para el navegador local se usa `http://localhost:3000`. El backend de este checkout permite CORS solo desde `http://localhost:4200`, así que desde un teléfono físico también se debe habilitar el origen LAN de Ionic en la configuración CORS del backend y usar la URL LAN de la API.
3. Desde `mobile/`, instala dependencias y arranca la app:

   ```bash
   npm install
   npm start
   ```

4. Abre la dirección local que muestra Angular CLI y entra con una cuenta `CLIENTE` del seed de desarrollo.

Para comprobar la compilación ejecuta `npm run build` desde `mobile/`.

## Pantallas

- Login y cierre de sesión, con restauración de la sesión mediante `GET /auth/me`.
- Mis vehículos y estado del permiso para el período actual.
- Mis compras con total, saldo y monto pagado; detalle con vehículos, cuotas y fechas.
- Historial de comprobantes de cada compra, vista completa y apertura/descarga del PDF.

La lista de compras usa `GET /clientes/:id/compras`. La API aplica los mismos permisos de cliente y municipalidad que las consultas de ficha y vehículos. Los errores 401, 403 y de conectividad se presentan mediante el servicio móvil de alertas; el interceptor de carga cierra el overlay en éxito o error.

La app no incluye Capacitor en este checkout, así que abre el PDF como Blob desde el navegador móvil y ofrece descarga como alternativa cuando el navegador bloquea la nueva pestaña.
