-- ============================================================================
-- EllinMS 2027 - Limpieza total de usuarios/personajes de prueba (Pre-Launch)
-- IMPORTANTE:
--   1. Apaga el servidor (Cosmic.jar) ANTES de ejecutar este script.
--   2. Este script borra TODAS las cuentas, personajes, inventarios, guilds,
--      rankings, tiendas, storage, correos y logs, reseteando los IDs a 1.
--   3. NO toca los datos del juego (drops, tiendas NPC, recetas Maker, Cash Shop,
--      monstercarddata, ni NPCs permanentes en `plife`).
-- ============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- Asegurar que existan las tablas custom antes de truncarlas
CREATE TABLE IF NOT EXISTS starter_pack_claims (
    accountid   INT       NOT NULL PRIMARY KEY,
    characterid INT       NOT NULL,
    claimed_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS daily_first_boss_kills (
    world       INT         NOT NULL,
    boss_key    VARCHAR(32) NOT NULL,
    kill_date   DATE        NOT NULL,
    leader_name VARCHAR(32) NOT NULL,
    defeated_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (world, boss_key, kill_date)
);

-- 1. Cuentas y seguridad / bans de prueba
TRUNCATE TABLE starter_pack_claims;
TRUNCATE TABLE daily_first_boss_kills;
TRUNCATE TABLE hwidaccounts;
TRUNCATE TABLE hwidbans;
TRUNCATE TABLE ipbans;
TRUNCATE TABLE macbans;
TRUNCATE TABLE reports;

-- 2. Inventarios, equipos, mascotas, tiendas y baul (Storage / Fredrick)
TRUNCATE TABLE inventoryequipment;
TRUNCATE TABLE inventorymerchant;
TRUNCATE TABLE inventoryitems;
TRUNCATE TABLE pets;
TRUNCATE TABLE petignores;
TRUNCATE TABLE storages;
TRUNCATE TABLE fredstorage;

-- 3. Cash Shop (wishlists, regalos, notas, cupones redimidos, MTS)
TRUNCATE TABLE wishlists;
TRUNCATE TABLE gifts;
TRUNCATE TABLE notes;
TRUNCATE TABLE newyear;
TRUNCATE TABLE nxcode;
TRUNCATE TABLE nxcode_items;
TRUNCATE TABLE mts_cart;
TRUNCATE TABLE mts_items;

-- 4. Duey (paquetes), Matrimonios, Anillos, Familia
TRUNCATE TABLE dueyitems;
TRUNCATE TABLE dueypackages;
TRUNCATE TABLE marriages;
TRUNCATE TABLE rings;
TRUNCATE TABLE family_character;
TRUNCATE TABLE family_entitlement;

-- 5. Guilds, Alianzas y Foro de Guild (BBS)
TRUNCATE TABLE allianceguilds;
TRUNCATE TABLE alliance;
TRUNCATE TABLE bbs_replies;
TRUNCATE TABLE bbs_threads;
TRUNCATE TABLE guilds;

-- 6. Progreso de personajes (Skills, Quests, Keymaps, Monster Book, Boss Logs)
TRUNCATE TABLE skills;
TRUNCATE TABLE cooldowns;
TRUNCATE TABLE skillmacros;
TRUNCATE TABLE keymap;
TRUNCATE TABLE quickslotkeymapped;
TRUNCATE TABLE questprogress;
TRUNCATE TABLE queststatus;
TRUNCATE TABLE area_info;
TRUNCATE TABLE eventstats;
TRUNCATE TABLE medalmaps;
TRUNCATE TABLE monsterbook;
TRUNCATE TABLE playerdiseases;
TRUNCATE TABLE buddies;
TRUNCATE TABLE savedlocations;
TRUNCATE TABLE famelog;
TRUNCATE TABLE trocklocations;
TRUNCATE TABLE characterexplogs;
TRUNCATE TABLE bosslog_daily;
TRUNCATE TABLE bosslog_weekly;
TRUNCATE TABLE namechanges;
TRUNCATE TABLE worldtransfers;

-- 7. Hall of Fame (borra estatuas de jugadores Lv. 200 pero CONSERVA PlayerNPCs custom de GM como 9906200)
DELETE FROM playernpcs_equip WHERE npcid IN (SELECT id FROM playernpcs WHERE scriptid < 9906000);
DELETE FROM playernpcs WHERE scriptid < 9906000;
DELETE FROM playernpcs_field WHERE map IN (102000004, 101000004, 100000204, 103000008, 120000105, 130000100, 130000110, 130000120, 130000101, 140010110);

-- 8. Personajes y Cuentas
TRUNCATE TABLE characters;
TRUNCATE TABLE accounts;

SET FOREIGN_KEY_CHECKS = 1;
