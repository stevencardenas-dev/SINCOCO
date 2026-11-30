-- Órdenes de compra: motivo con el que gerencia devuelve una orden a borrador.
-- Idempotente.
SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ordenes_compra' AND COLUMN_NAME = 'motivo_devolucion');
SET @s := IF(@c = 0,
  'ALTER TABLE `ordenes_compra` ADD COLUMN `motivo_devolucion` varchar(500) DEFAULT NULL AFTER `observaciones`',
  'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
