-- HU-18: baja lógica de roles (antes DELETE físico). Idempotente.
SET @c := (SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'roles' AND COLUMN_NAME = 'activo');
SET @s := IF(@c = 0,
  'ALTER TABLE roles ADD COLUMN activo TINYINT(1) NOT NULL DEFAULT 1, ADD COLUMN fecha_baja DATETIME NULL, ADD COLUMN baja_por_usuario_id INT NULL',
  'SELECT 1');
PREPARE st FROM @s; EXECUTE st; DEALLOCATE PREPARE st;
