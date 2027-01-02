-- ============================================================================
-- EllinMS 2027 - Actualizacion rapida de Mesos en BD existente (ellinms)
--   1. Reduce mesos de Ghost Ship (9420509..9420512) y Wolf Spider (9400545)
--      a la curva estandar 1x de su nivel.
--   2. Reemplaza la bolsa unica de Papulatus, Pianus (Izq/Der), Zakum y Horntail
--      por multiples bolsas doradas 100% garantizadas.
-- ============================================================================

-- 1. Ghost Ship & Wolf Spider
UPDATE drop_data SET minimum_quantity = 200, maximum_quantity = 295 WHERE dropperid = 9420509 AND itemid = 0;
UPDATE drop_data SET minimum_quantity = 235, maximum_quantity = 350 WHERE dropperid = 9420510 AND itemid = 0;
UPDATE drop_data SET minimum_quantity = 215, maximum_quantity = 320 WHERE dropperid = 9420511 AND itemid = 0;
UPDATE drop_data SET minimum_quantity = 270, maximum_quantity = 400 WHERE dropperid = 9420512 AND itemid = 0;
UPDATE drop_data SET minimum_quantity = 420, maximum_quantity = 620 WHERE dropperid = 9400545 AND itemid = 0;

-- 2. Jefes principales: limpiar bolsa unica previa e insertar multiples bolsas garantizadas
DELETE FROM drop_data WHERE itemid = 0 AND dropperid IN (8500002, 8510000, 8520000, 8800002, 8810018);

INSERT INTO drop_data (dropperid, itemid, minimum_quantity, maximum_quantity, questid, chance) VALUES
-- Papulatus (6 bolsas x 12k~18k = 72k~108k garantizados)
(8500002, 0, 12000, 18000, 0, 999999),
(8500002, 0, 12000, 18000, 0, 999999),
(8500002, 0, 12000, 18000, 0, 999999),
(8500002, 0, 12000, 18000, 0, 999999),
(8500002, 0, 12000, 18000, 0, 999999),
(8500002, 0, 12000, 18000, 0, 999999),
-- Pianus Izquierdo (5 bolsas x 12k~18k = 60k~90k garantizados)
(8520000, 0, 12000, 18000, 0, 999999),
(8520000, 0, 12000, 18000, 0, 999999),
(8520000, 0, 12000, 18000, 0, 999999),
(8520000, 0, 12000, 18000, 0, 999999),
(8520000, 0, 12000, 18000, 0, 999999),
-- Pianus Derecho (6 bolsas x 14k~20k = 84k~120k garantizados)
(8510000, 0, 14000, 20000, 0, 999999),
(8510000, 0, 14000, 20000, 0, 999999),
(8510000, 0, 14000, 20000, 0, 999999),
(8510000, 0, 14000, 20000, 0, 999999),
(8510000, 0, 14000, 20000, 0, 999999),
(8510000, 0, 14000, 20000, 0, 999999),
-- Zakum (10 bolsas x 20k~30k = 200k~300k garantizados)
(8800002, 0, 20000, 30000, 0, 999999),
(8800002, 0, 20000, 30000, 0, 999999),
(8800002, 0, 20000, 30000, 0, 999999),
(8800002, 0, 20000, 30000, 0, 999999),
(8800002, 0, 20000, 30000, 0, 999999),
(8800002, 0, 20000, 30000, 0, 999999),
(8800002, 0, 20000, 30000, 0, 999999),
(8800002, 0, 20000, 30000, 0, 999999),
(8800002, 0, 20000, 30000, 0, 999999),
(8800002, 0, 20000, 30000, 0, 999999),
-- Horntail (12 bolsas x 35k~50k = 420k~600k garantizados)
(8810018, 0, 35000, 50000, 0, 999999),
(8810018, 0, 35000, 50000, 0, 999999),
(8810018, 0, 35000, 50000, 0, 999999),
(8810018, 0, 35000, 50000, 0, 999999),
(8810018, 0, 35000, 50000, 0, 999999),
(8810018, 0, 35000, 50000, 0, 999999),
(8810018, 0, 35000, 50000, 0, 999999),
(8810018, 0, 35000, 50000, 0, 999999),
(8810018, 0, 35000, 50000, 0, 999999),
(8810018, 0, 35000, 50000, 0, 999999),
(8810018, 0, 35000, 50000, 0, 999999),
(8810018, 0, 35000, 50000, 0, 999999);
