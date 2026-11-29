-- HU-38: permiso propio para cambiar el estado de un proyecto.
--
-- Iniciar, congelar, reanudar y finalizar exigían `proyectos.editar`, que el
-- maestro de obra también tiene: podía finalizar un proyecto, algo irreversible.
-- La historia es del gerente; se concede a él y al administrador. Es idempotente.
--
-- Uso:
--   mysql -u root -p sincoco < docs/migraciones/pendientes/migracion_permisos_estado_proyecto.sql

INSERT INTO `permisos` (`nombre`, `descripcion`, `modulo`)
VALUES ('proyectos.cambiar_estado', 'Iniciar, congelar, reanudar y finalizar proyectos', 'proyectos')
ON DUPLICATE KEY UPDATE
  `descripcion` = VALUES(`descripcion`),
  `modulo` = VALUES(`modulo`);

INSERT IGNORE INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT r.`id`, p.`id`
  FROM `roles` r
  JOIN `permisos` p ON p.`nombre` = 'proyectos.cambiar_estado'
 WHERE r.`nombre` IN ('ADMINISTRADOR', 'GERENTE');
