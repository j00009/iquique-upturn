ALTER TABLE "DetalleCompraVehiculo"
  DROP CONSTRAINT "DetalleCompraVehiculo_compraId_fkey",
  ADD CONSTRAINT "DetalleCompraVehiculo_compraId_fkey"
    FOREIGN KEY ("compraId") REFERENCES "Compra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Cuota"
  DROP CONSTRAINT "Cuota_compraId_fkey",
  ADD CONSTRAINT "Cuota_compraId_fkey"
    FOREIGN KEY ("compraId") REFERENCES "Compra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
