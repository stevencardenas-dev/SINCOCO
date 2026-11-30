-- Plantillas de etapas: además del administrador, el gerente y el maestro de obra
-- (solo sobre los proyectos que lidera; lo valida verificarGestionPlan).
-- Extensión de asignaciones (HU-31): además del administrador, el gerente.
-- Idempotente.
INSERT IGNORE INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT r.`id`, p.`id` FROM `roles` r JOIN `permisos` p ON p.`nombre` = 'etapas.aplicar_plantilla'
 WHERE r.`nombre` IN ('GERENTE', 'MAESTRO_OBRA');

INSERT IGNORE INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT r.`id`, p.`id` FROM `roles` r JOIN `permisos` p ON p.`nombre` = 'asignaciones.extender'
 WHERE r.`nombre` = 'GERENTE';
