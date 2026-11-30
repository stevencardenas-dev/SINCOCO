-- HU-41 · fecha real en que se finaliza un servicio externo.
-- `fecha_fin` sigue siendo la pactada; `fecha_fin_real` la registra quien finaliza
-- el servicio y es la referencia de puntualidad al calificar al proveedor.
-- Idempotente.
--   mysql -u root -p sincoco < docs/migraciones/pendientes/migracion_servicios_externos_finalizacion.sql

SET @existe := (SELECT COUNT(*) FROM information_schema.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'servicios_externos' AND COLUMN_NAME = 'fecha_fin_real');
SET @sql := IF(@existe = 0,
  'ALTER TABLE `servicios_externos` ADD COLUMN `fecha_fin_real` date DEFAULT NULL AFTER `fecha_fin`',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
