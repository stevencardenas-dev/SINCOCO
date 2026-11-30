-- Flujo de pedidos (órdenes de compra): permisos para listar, crear/enviar/cancelar y aprobar.
-- Idempotente.
INSERT INTO `permisos` (`nombre`, `descripcion`, `modulo`) VALUES
  ('ordenes_compra.listar', 'Consultar las órdenes de compra', 'compras'),
  ('ordenes_compra.crear', 'Crear, enviar y cancelar órdenes de compra', 'compras'),
  ('ordenes_compra.aprobar', 'Aprobar o devolver órdenes de compra', 'compras')
ON DUPLICATE KEY UPDATE `descripcion` = VALUES(`descripcion`), `modulo` = VALUES(`modulo`);

INSERT IGNORE INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT r.`id`, p.`id` FROM `roles` r JOIN `permisos` p ON p.`nombre` = 'ordenes_compra.listar'
 WHERE r.`nombre` IN ('ADMINISTRADOR', 'GERENTE', 'ENCARGADO_BODEGA');

INSERT IGNORE INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT r.`id`, p.`id` FROM `roles` r JOIN `permisos` p ON p.`nombre` = 'ordenes_compra.crear'
 WHERE r.`nombre` IN ('ADMINISTRADOR', 'ENCARGADO_BODEGA');

INSERT IGNORE INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT r.`id`, p.`id` FROM `roles` r JOIN `permisos` p ON p.`nombre` = 'ordenes_compra.aprobar'
 WHERE r.`nombre` IN ('ADMINISTRADOR', 'GERENTE');
