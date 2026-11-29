-- HU-22 · evidencias de avance: quién SUBIÓ el archivo.
-- La lista mostraba como autor a quien registró el corte de avance, que puede ser
-- otra persona. Las filas anteriores se completan con la bitácora; si no hay
-- registro quedan en NULL y se sigue mostrando a quien registró el corte.
--
-- Idempotente: MySQL 8 no admite `ADD COLUMN IF NOT EXISTS`, por eso se consulta information_schema.
--   mysql -u root -p sincoco < docs/migraciones/pendientes/migracion_evidencias_subido_por.sql

SET @agregar_subido_por := (
  SELECT IF(
    COUNT(*) = 0,
    'ALTER TABLE `evidencias_avance` ADD COLUMN `subido_por_usuario_id` bigint DEFAULT NULL',
    'SELECT ''subido_por_usuario_id ya existe'' '
  )
    FROM information_schema.columns
   WHERE table_schema = DATABASE()
     AND table_name = 'evidencias_avance'
     AND column_name = 'subido_por_usuario_id'
);
PREPARE stmt FROM @agregar_subido_por;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE `evidencias_avance` e
  JOIN `bitacora_trazabilidad` b
    ON b.`tabla_afectada` = 'evidencias_avance' AND b.`accion` = 'SUBIR' AND b.`registro_id` = e.`id`
   SET e.`subido_por_usuario_id` = b.`usuario_id`
 WHERE e.`subido_por_usuario_id` IS NULL;
