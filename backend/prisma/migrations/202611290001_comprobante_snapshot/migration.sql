ALTER TABLE "DetalleCompraVehiculo"
ADD COLUMN "patente" VARCHAR(6),
ADD COLUMN "tipo" VARCHAR(40);

UPDATE "DetalleCompraVehiculo" AS detalle
SET "patente" = vehiculo."patente",
    "tipo" = vehiculo."tipo"
FROM "Vehiculo" AS vehiculo
WHERE detalle."vehiculoId" = vehiculo."id";

ALTER TABLE "DetalleCompraVehiculo"
ALTER COLUMN "patente" SET NOT NULL,
ALTER COLUMN "tipo" SET NOT NULL;
