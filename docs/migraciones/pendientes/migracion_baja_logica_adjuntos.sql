-- HU-18 · baja lógica de evidencias de avance (HU-22) y documentos de proveedor (HU-13).
-- Quitar una evidencia o un documento ya no borra la fila: se marca inactiva con
-- la fecha y el usuario de la baja, y deja de mostrarse.
--
-- Idempotente: cada columna se agrega solo si falta.
--   mysql -u root -p sincoco < docs/migraciones/pendientes/migracion_baja_logica_adjuntos.sql

DROP PROCEDURE IF EXISTS `sincoco_baja_logica_adjuntos`;
DELIMITER //
CREATE PROCEDURE `sincoco_baja_logica_adjuntos`()
BEGIN
  DECLARE v_tabla VARCHAR(64);
  DECLARE v_i INT DEFAULT 0;

  WHILE v_i < 2 DO
    SET v_tabla = IF(v_i = 0, 'evidencias_avance', 'proveedor_documentos');

    -- Una base a la que aún le falta la tabla se salta; su migración la crea después.
    IF EXISTS (SELECT 1 FROM information_schema.TABLES
                WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = v_tabla) THEN

    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = v_tabla AND COLUMN_NAME = 'activo') THEN
      SET @sql = CONCAT('ALTER TABLE `', v_tabla, '` ADD COLUMN `activo` tinyint(1) NOT NULL DEFAULT 1');
      PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = v_tabla AND COLUMN_NAME = 'fecha_baja') THEN
      SET @sql = CONCAT('ALTER TABLE `', v_tabla, '` ADD COLUMN `fecha_baja` datetime DEFAULT NULL');
      PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS
                    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = v_tabla AND COLUMN_NAME = 'baja_por_usuario_id') THEN
      SET @sql = CONCAT('ALTER TABLE `', v_tabla, '` ADD COLUMN `baja_por_usuario_id` bigint DEFAULT NULL');
      PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
    END IF;

    END IF;

    SET v_i = v_i + 1;
  END WHILE;
END //
DELIMITER ;

CALL `sincoco_baja_logica_adjuntos`();
DROP PROCEDURE `sincoco_baja_logica_adjuntos`;
