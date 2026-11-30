-- HU-41: las calificaciones son históricas; borrar un proveedor, servicio u orden
-- no debe eliminarlas en cascada. Se cambian las FK a RESTRICT.
ALTER TABLE `calificaciones_proveedor`
  DROP FOREIGN KEY `fk_calificacion_proveedor`,
  DROP FOREIGN KEY `fk_calificacion_servicio`,
  DROP FOREIGN KEY `fk_calificacion_orden`;
ALTER TABLE `calificaciones_proveedor`
  ADD CONSTRAINT `fk_calificacion_proveedor` FOREIGN KEY (`proveedor_id`) REFERENCES `proveedores` (`id`) ON DELETE RESTRICT,
  ADD CONSTRAINT `fk_calificacion_servicio` FOREIGN KEY (`servicio_externo_id`) REFERENCES `servicios_externos` (`id`) ON DELETE RESTRICT,
  ADD CONSTRAINT `fk_calificacion_orden` FOREIGN KEY (`orden_compra_id`) REFERENCES `ordenes_compra` (`id`) ON DELETE RESTRICT;
