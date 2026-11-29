-- HU-40 · actas de las salidas anteriores e inmutabilidad completa.
--
-- 1. Criterio 1 (toda salida genera un acta): las salidas registradas antes de las
--    actas no tenían la suya. Se crea PENDIENTE, con la fecha de la salida.
-- 2. Criterio 5 (el acta firmada es inmutable): además de modificarla, la base
--    impide borrarla, borrar sus líneas o agregarle nuevas.
--
-- Es idempotente. Va después de migracion_actas_recepcion.sql.
--
-- Uso:
--   mysql -u root -p sincoco < docs/migraciones/pendientes/migracion_actas_recepcion_respaldo.sql

INSERT INTO `actas_recepcion` (`salida_id`, `creada_en`)
SELECT s.`id`, s.`fecha_salida`
  FROM `salidas_materiales` s
  LEFT JOIN `actas_recepcion` a ON a.`salida_id` = s.`id`
 WHERE a.`id` IS NULL;

INSERT INTO `actas_recepcion_detalle` (`acta_id`, `detalle_salida_id`, `material_id`, `cantidad_despachada`)
SELECT a.`id`, d.`id`, d.`material_id`, d.`cantidad_despachada`
  FROM `actas_recepcion` a
  JOIN `detalles_salida_materiales` d ON d.`salida_id` = a.`salida_id`
  LEFT JOIN `actas_recepcion_detalle` ad ON ad.`acta_id` = a.`id` AND ad.`detalle_salida_id` = d.`id`
 WHERE a.`estado` = 'PENDIENTE' AND ad.`id` IS NULL;

DROP TRIGGER IF EXISTS `trg_acta_no_delete_firmada`;
DELIMITER //
CREATE TRIGGER `trg_acta_no_delete_firmada` BEFORE DELETE ON `actas_recepcion`
FOR EACH ROW
BEGIN
  IF OLD.`estado` = 'FIRMADA' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'El acta de recepción firmada es inmutable';
  END IF;
END //
DELIMITER ;

DROP TRIGGER IF EXISTS `trg_acta_det_no_delete_firmada`;
DELIMITER //
CREATE TRIGGER `trg_acta_det_no_delete_firmada` BEFORE DELETE ON `actas_recepcion_detalle`
FOR EACH ROW
BEGIN
  IF EXISTS (SELECT 1 FROM `actas_recepcion` WHERE `id` = OLD.`acta_id` AND `estado` = 'FIRMADA') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Las líneas de un acta firmada son inmutables';
  END IF;
END //
DELIMITER ;

DROP TRIGGER IF EXISTS `trg_acta_det_no_insert_firmada`;
DELIMITER //
CREATE TRIGGER `trg_acta_det_no_insert_firmada` BEFORE INSERT ON `actas_recepcion_detalle`
FOR EACH ROW
BEGIN
  IF EXISTS (SELECT 1 FROM `actas_recepcion` WHERE `id` = NEW.`acta_id` AND `estado` = 'FIRMADA') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Las líneas de un acta firmada son inmutables';
  END IF;
END //
DELIMITER ;

-- 3. Criterio 2: el destinatario de la salida firma sea cual sea su rol, así que
--    gerente y bodega también reciben el permiso. El servicio sigue exigiendo ser
--    el destinatario (o el maestro responsable del proyecto o de la actividad).
INSERT IGNORE INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT r.`id`, p.`id`
  FROM `roles` r
  JOIN `permisos` p ON p.`nombre` = 'actas_recepcion.firmar'
 WHERE r.`nombre` IN ('GERENTE', 'ENCARGADO_BODEGA');

SELECT (SELECT COUNT(*) FROM `salidas_materiales`) AS salidas,
       (SELECT COUNT(*) FROM `actas_recepcion`) AS actas;
