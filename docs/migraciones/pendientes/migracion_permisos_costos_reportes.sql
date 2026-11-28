-- HU-15 · HU-25 · HU-39: permisos propios para costos y reportes.
--
-- Hasta ahora /api/costos y /api/reportes exigían `proyectos.listar` (y
-- consolidar, `proyectos.editar`), que el maestro de obra también tiene para
-- llenar sus selectores: podía consultar costos y reportes llamando a la API
-- aunque la interfaz se los ocultara. Estos permisos se conceden al
-- administrador y al gerente, los dos roles que ven esos módulos. Es idempotente.
--
-- Uso:
--   mysql -u root -p sincoco < docs/migraciones/pendientes/migracion_permisos_costos_reportes.sql

INSERT INTO `permisos` (`nombre`, `descripcion`, `modulo`)
VALUES ('costos.listar',     'Consultar costos consolidados y desviaciones', 'costos'),
       ('costos.consolidar', 'Ejecutar la consolidación de costos de un proyecto', 'costos'),
       ('reportes.generar',  'Generar y exportar reportes', 'reportes')
ON DUPLICATE KEY UPDATE
  `descripcion` = VALUES(`descripcion`),
  `modulo` = VALUES(`modulo`);

INSERT IGNORE INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT r.`id`, p.`id`
  FROM `roles` r
  JOIN `permisos` p ON p.`nombre` IN ('costos.listar', 'costos.consolidar', 'reportes.generar')
 WHERE r.`nombre` IN ('ADMINISTRADOR', 'GERENTE');

SELECT 'permisos' tabla, COUNT(*) filas FROM `permisos`
UNION ALL SELECT 'roles_permisos', COUNT(*) FROM `roles_permisos`;
