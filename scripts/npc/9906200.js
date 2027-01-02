/**
 * NPC: 9906200 - EllinMS Special Assistant
 * Opciones integradas:
 *   0: Pack de Inicio (Maple Administrator - 1 vez por cuenta, 100% untradeable)
 *   1: Evolucionador de Armas Maple (Cassandra - Lv. 35 -> 43 -> 64 + 200 Maple Leaves)
 *   2: Revivir Mascota (Pet) por 5 días (150 Maple Leaves)
 *   3: Renovar Meso Magnet + Item Pouch por 5 días (150 Maple Leaves)
 */

const InventoryType = Java.type('client.inventory.InventoryType');
const InventoryManipulator = Java.type('client.inventory.manipulator.InventoryManipulator');

var LEAF_ID = 4001126;
var WEAPON_LEAF_COST = 200;
var PET_REVIVE_LEAF_COST = 150;
var PET_EQUIP_LEAF_COST = 150;

var FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;
var MESO_MAGNET_ID = 1812000;
var ITEM_POUCH_ID = 1812001;

// [targetWeaponId, requiredBaseWeaponId]
var TIER_43 = [
    [1302030, 1302020], // Maple Soul Singer (1H Sword)    <- Maple Sword
    [1412011, 1302020], // Maple Dragon Axe (2H Axe)       <- Maple Sword
    [1422014, 1302020], // Maple Doom Singer (2H BW)       <- Maple Sword
    [1432012, 1302020], // Maple Impaler (Spear)           <- Maple Sword
    [1442024, 1302020], // Maple Scorpio (Polearm)         <- Maple Sword
    [1382012, 1382009], // Maple Lama Staff                <- Maple Staff
    [1452022, 1452016], // Maple Soul Searcher (Bow)       <- Maple Bow
    [1462019, 1462014], // Maple Crossbow                  <- Maple Crow
    [1332025, 1472030], // Maple Wagner (Dagger)           <- Maple Claw
    [1472032, 1472030], // Maple Kandayo (Claw)            <- Maple Claw
    [1482021, 1482020], // Maple Storm Finger (Knuckle)    <- Maple Knuckle
    [1492021, 1492020]  // Maple Storm Pistol (Gun)        <- Maple Gun
];

var TIER_64 = [
    [1302064, 1302030], // Maple Glory Sword (1H Sword)    <- Maple Soul Singer
    [1402039, 1302030], // Maple Soul Rohen (2H Sword)     <- Maple Soul Singer
    [1312032, 1412011], // Maple Steel Axe (1H Axe)        <- Maple Dragon Axe
    [1412027, 1412011], // Maple Demon Axe (2H Axe)        <- Maple Dragon Axe
    [1322054, 1422014], // Maple Havoc Hammer (1H BW)      <- Maple Doom Singer
    [1422029, 1422014], // Maple Belzet (2H BW)            <- Maple Doom Singer
    [1432040, 1432012], // Maple Soul Spear (Spear)        <- Maple Impaler
    [1442051, 1442024], // Maple Karstan (Polearm)         <- Maple Scorpio
    [1372034, 1382012], // Maple Shine Wand (Wand)         <- Maple Lama Staff
    [1382039, 1382012], // Maple Wisdom Staff (Staff)      <- Maple Lama Staff
    [1452045, 1452022], // Maple Kandiva Bow (Bow)         <- Maple Soul Searcher
    [1462040, 1462019], // Maple Nishada (Crossbow)        <- Maple Crossbow
    [1332055, 1332025], // Maple Dark Mate (STR Dagger)    <- Maple Wagner
    [1332056, 1332025], // Maple Asura Dagger (LUK Dagger) <- Maple Wagner
    [1472055, 1472032], // Maple Skanda (Claw)             <- Maple Kandayo
    [1482022, 1482021], // Maple Golden Claw (Knuckle)     <- Maple Storm Finger
    [1492022, 1492021]  // Maple Canon Shooter (Gun)       <- Maple Storm Pistol
];

var status = -1;
var mainBranch = -1;

// Weapon Exchanger state
var selectedTier = null;
var selectedRecipe = null;
var candidateSlots = [];
var selectedSlot = -1;

// Pet Revival state
var driedPets = null;
var selectedPetIndex = -1;

function start() {
    status = -1;
    action(1, 0, 0);
}

function action(mode, type, selection) {
    if (mode != 1) {
        cm.dispose();
        return;
    }

    status++;

    if (status == 0) {
        var msg = "¡Hola #b" + cm.getPlayer().getName() + "#k! Bienvenido al centro especial de #rEllinMS 2027#k.\r\n";
        msg += "Tienes actualmente #b#c" + LEAF_ID + "##k #v" + LEAF_ID + "# #t" + LEAF_ID + "#.\r\n\r\n";
        msg += "¿En qué puedo ayudarte hoy?\r\n#b";
        msg += "#L0##v5000001# Reclamar #ePack de Inicio#n (1 vez por cuenta)#l\r\n";
        msg += "#L1##v1472055# Evolucionar #eArmas Maple#n (Lv. 35 -> 43 -> 64)#l\r\n";
        msg += "#L2##v5180000# Revivir mi #eMascota (Pet)#n por 5 días (" + PET_REVIVE_LEAF_COST + " #t" + LEAF_ID + "#)#l\r\n";
        msg += "#L3##v1812000# Renovar #eMeso Magnet + Item Pouch#n por 5 días (" + PET_EQUIP_LEAF_COST + " #t" + LEAF_ID + "#)#l";
        cm.sendSimple(msg);
        return;
    }

    if (status == 1) {
        mainBranch = selection;
    }

    if (mainBranch == 0) {
        handleStarterPack(selection);
    } else if (mainBranch == 1) {
        handleWeaponExchanger(selection);
    } else if (mainBranch == 2) {
        handlePetRevive(selection);
    } else if (mainBranch == 3) {
        handlePetEquipsRenew(selection);
    } else {
        cm.dispose();
    }
}

// ============================================================================
// Branch 0: Pack de Inicio (Maple Administrator)
// ============================================================================
function handleStarterPack(selection) {
    if (status == 1) {
        if (cm.hasClaimedStarterPack()) {
            cm.sendOk("Tu cuenta ya reclamó el #rPack de Inicio#k anteriormente. ¡Mucha suerte en tu aventura!");
            cm.dispose();
            return;
        }

        var msg = "Tengo un #rPack de Inicio#k especial para ayudarte a comenzar tu aventura en #bEllinMS 2027#k:\r\n\r\n";
        msg += "#v5000001# #b#t5000001##k (15 días)\r\n";
        msg += "#v1812000# #b#t1812000##k (15 días)\r\n";
        msg += "#v1812001# #b#t1812001##k (15 días)\r\n";
        msg += "#v5220000# #b10x #t5220000##k #d(usables desde Lv. 30)#k\r\n";
        msg += "#v3010374# #b#t3010374##k\r\n\r\n";
        msg += "#rImportante:#k Solo puedes reclamarlo #e1 vez por cuenta#n y todos los objetos quedarán #eligados permanentemente a este personaje#n (no se pueden comerciar, guardar en Storage ni mover por Cash Shop).\r\n\r\n";
        msg += "¿Deseas reclamar tu Pack de Inicio en #b" + cm.getPlayer().getName() + "#k?";
        cm.sendYesNo(msg);
    } else if (status == 2) {
        var res = cm.claimStarterPack();
        if (res == 0) {
            cm.sendOk("¡Listo! Ya tienes tu #bPack de Inicio#k en el inventario. ¡Disfruta tu aventura en EllinMS!");
        } else if (res == 1) {
            cm.sendOk("Tu cuenta ya reclamó el #rPack de Inicio#k anteriormente.");
        } else if (res == 2) {
            cm.sendOk("No tienes suficiente espacio libre en tu inventario.\r\n\r\nAsegúrate de tener al menos:\r\n- #b2 espacios#k en #rEQUIP#k\r\n- #b1 espacio#k en #rSET-UP#k\r\n- #b2 espacios#k en #rCASH#k");
        } else {
            cm.sendOk("Ocurrió un error al entregar el Pack de Inicio. Por favor intenta nuevamente.");
        }
        cm.dispose();
    }
}

// ============================================================================
// Branch 1: Evolucionador de Armas Maple (Cassandra)
// ============================================================================
function handleWeaponExchanger(selection) {
    if (status == 1) {
        var msg = "Puedo evolucionar tus #rArmas Maple#k usando #v" + LEAF_ID + "# #b#t" + LEAF_ID + "##k.\r\n";
        msg += "Actualmente tienes #b#c" + LEAF_ID + "##k #t" + LEAF_ID + "#.\r\n\r\n";
        msg += "¿Qué mejora deseas realizar?\r\n#b";
        msg += "#L0#Mejorar Arma Maple #eLv. 35 -> Lv. 43#n (arma Lv. 35 + " + WEAPON_LEAF_COST + " #t" + LEAF_ID + "#)#l\r\n";
        msg += "#L1#Mejorar Arma Maple #eLv. 43 -> Lv. 64#n (arma Lv. 43 + " + WEAPON_LEAF_COST + " #t" + LEAF_ID + "#)#l";
        cm.sendSimple(msg);
    } else if (status == 2) {
        selectedTier = (selection == 0) ? TIER_43 : TIER_64;
        var tierLabel = (selection == 0) ? "Lv. 35 -> Lv. 43" : "Lv. 43 -> Lv. 64";

        var msg = "Selecciona el #rArma Maple (" + tierLabel + ")#k que deseas fabricar:\r\n\r\n";
        for (var i = 0; i < selectedTier.length; i++) {
            var targetId = selectedTier[i][0];
            var baseId = selectedTier[i][1];
            msg += "#L" + i + "##v" + targetId + "# #b#t" + targetId + "##k  #d(pide #t" + baseId + "# + " + WEAPON_LEAF_COST + " hojas)#k#l\r\n";
        }
        cm.sendSimple(msg);
    } else if (status == 3) {
        if (selection < 0 || selection >= selectedTier.length) {
            cm.dispose();
            return;
        }
        selectedRecipe = selectedTier[selection];
        var targetId = selectedRecipe[0];
        var baseId = selectedRecipe[1];

        var eqpInv = cm.getPlayer().getInventory(InventoryType.EQUIP);
        var list = eqpInv.listById(baseId);
        candidateSlots = [];
        for (var i = 0; i < list.size(); i++) {
            candidateSlots.push(list.get(i));
        }

        if (candidateSlots.length == 0) {
            cm.sendOk("No tienes ninguna #b#v" + baseId + "# #t" + baseId + "##k en tu inventario #rEQUIP#k.\r\n#d(Si la llevas equipada, desequípala primero).#k");
            cm.dispose();
            return;
        }

        if (!cm.haveItem(LEAF_ID, WEAPON_LEAF_COST)) {
            cm.sendOk("Necesitas #r" + WEAPON_LEAF_COST + " #t" + LEAF_ID + "##k (tienes #b#c" + LEAF_ID + "##k) además de tu #b#t" + baseId + "##k.");
            cm.dispose();
            return;
        }

        if (candidateSlots.length == 1) {
            selectedSlot = candidateSlots[0].getPosition();
            status = 4; // saltar seleccion de copia
            promptWeaponConfirmation(candidateSlots[0], targetId);
        } else {
            var chooseMsg = "Tienes varias copias de #b#t" + baseId + "##k. Elige cuál deseas entregar para crear #r#t" + targetId + "##k:\r\n\r\n";
            for (var j = 0; j < candidateSlots.length; j++) {
                var eq = candidateSlots[j];
                chooseMsg += "#L" + j + "#Casilla #" + eq.getPosition() + " — #b#t" + baseId + "##k (WATK: " + eq.getWatk() + ", MATK: " + eq.getMatk() + ", +" + eq.getLevel() + ", Slots: " + eq.getUpgradeSlots() + ")#l\r\n";
            }
            cm.sendSimple(chooseMsg);
        }
    } else if (status == 4) {
        if (selection < 0 || selection >= candidateSlots.length) {
            cm.dispose();
            return;
        }
        var chosenEq = candidateSlots[selection];
        selectedSlot = chosenEq.getPosition();
        promptWeaponConfirmation(chosenEq, selectedRecipe[0]);
    } else if (status == 5) {
        var targetId = selectedRecipe[0];
        var baseId = selectedRecipe[1];

        var eqpInv = cm.getPlayer().getInventory(InventoryType.EQUIP);
        var itemInSlot = eqpInv.getItem(selectedSlot);

        if (itemInSlot == null || itemInSlot.getItemId() != baseId) {
            cm.sendOk("El arma seleccionada ya no se encuentra en esa casilla del inventario.");
            cm.dispose();
            return;
        }
        if (!cm.haveItem(LEAF_ID, WEAPON_LEAF_COST)) {
            cm.sendOk("No tienes las #r" + WEAPON_LEAF_COST + " #t" + LEAF_ID + "##k requeridas.");
            cm.dispose();
            return;
        }
        if (!cm.canHold(targetId)) {
            cm.sendOk("Por favor deja al menos #b1 espacio libre#k en tu inventario #rEQUIP#k antes de realizar el canje.");
            cm.dispose();
            return;
        }

        InventoryManipulator.removeFromSlot(cm.getClient(), InventoryType.EQUIP, selectedSlot, 1, false);
        cm.gainItem(LEAF_ID, -WEAPON_LEAF_COST);
        cm.gainItem(targetId, 1, true, true);

        cm.sendOk("¡Felicidades! Has obtenido tu nueva #b#v" + targetId + "# #t" + targetId + "##k.");
        cm.dispose();
    }
}

function promptWeaponConfirmation(eq, targetId) {
    var baseId = eq.getItemId();
    var msg = "Vas a entregar:\r\n";
    msg += "- #v" + baseId + "# #b#t" + baseId + "##k #d(Casilla #" + eq.getPosition() + " | WATK: " + eq.getWatk() + ", MATK: " + eq.getMatk() + ", +" + eq.getLevel() + ")#k\r\n";
    msg += "- #v" + LEAF_ID + "# #b" + WEAPON_LEAF_COST + "x #t" + LEAF_ID + "##k\r\n\r\n";
    msg += "Para recibir:\r\n";
    msg += "- #v" + targetId + "# #r#t" + targetId + "##k #d(con stats base aleatorios nuevos)#k\r\n\r\n";
    msg += "¿Estás seguro de realizar la mejora?";
    cm.sendYesNo(msg);
}

// ============================================================================
// Branch 2: Revivir Mascota (Pet) por 5 días (150 Maple Leaves)
// ============================================================================
function handlePetRevive(selection) {
    if (status == 1) {
        driedPets = cm.getDriedPets();
        if (driedPets == null || driedPets.size() == 0) {
            cm.sendOk("Actualmente no tienes ninguna #bMascota vencida (muñeco)#k en tu inventario #rCASH#k.\r\n\r\n#dCuando el tiempo mágico de tu mascota termine, tráeme " + PET_REVIVE_LEAF_COST + " #t" + LEAF_ID + "# y la reviviré por 5 días.#k");
            cm.dispose();
            return;
        }

        if (!cm.haveItem(LEAF_ID, PET_REVIVE_LEAF_COST)) {
            cm.sendOk("Para revivir tu mascota por #b5 días#k necesitas #r" + PET_REVIVE_LEAF_COST + " #v" + LEAF_ID + "# #t" + LEAF_ID + "##k.\r\nActualmente tienes #b#c" + LEAF_ID + "##k.");
            cm.dispose();
            return;
        }

        var msg = "Elige la #bMascota#k que deseas revivir por #r5 días#k a cambio de #b" + PET_REVIVE_LEAF_COST + " #v" + LEAF_ID + "# #t" + LEAF_ID + "##k:\r\n\r\n";
        for (var i = 0; i < driedPets.size(); i++) {
            var dPet = driedPets.get(i);
            msg += "#L" + i + "##v" + dPet.getItemId() + "# #b" + dPet.getName() + "#k #d(Lv. " + dPet.getLevel() + " | Closeness: " + dPet.getTameness() + ")#k#l\r\n";
        }
        cm.sendSimple(msg);
    } else if (status == 2) {
        if (driedPets == null || selection < 0 || selection >= driedPets.size()) {
            cm.dispose();
            return;
        }
        selectedPetIndex = selection;
        var chosenPet = driedPets.get(selectedPetIndex);

        var msg = "¿Deseas entregar #r" + PET_REVIVE_LEAF_COST + "x #v" + LEAF_ID + "# #t" + LEAF_ID + "##k para revivir a #b#v" + chosenPet.getItemId() + "# " + chosenPet.getName() + "#k por #r5 días#k?";
        cm.sendYesNo(msg);
    } else if (status == 3) {
        if (driedPets == null || selectedPetIndex < 0 || selectedPetIndex >= driedPets.size()) {
            cm.dispose();
            return;
        }
        if (!cm.haveItem(LEAF_ID, PET_REVIVE_LEAF_COST)) {
            cm.sendOk("No tienes las #r" + PET_REVIVE_LEAF_COST + " #t" + LEAF_ID + "##k necesarias.");
            cm.dispose();
            return;
        }

        var targetPet = driedPets.get(selectedPetIndex);
        var cashInv = cm.getPlayer().getInventory(InventoryType.CASH);
        var petItem = cashInv.getItem(targetPet.getPosition());

        if (petItem == null || petItem.getPet() == null || petItem.getPet().getUniqueId() != targetPet.getUniqueId()) {
            cm.sendOk("No se pudo localizar la mascota en esa casilla del inventario CASH. Intenta nuevamente.");
            cm.dispose();
            return;
        }

        var now = java.lang.System.currentTimeMillis();
        if (petItem.getExpiration() <= 0 || petItem.getExpiration() > now) {
            cm.sendOk("Esa mascota ya se encuentra activa.");
            cm.dispose();
            return;
        }

        var newExp = now + FIVE_DAYS_MS;
        cm.gainItem(LEAF_ID, -PET_REVIVE_LEAF_COST);

        petItem.setExpiration(newExp);
        petItem.getPet().setExpiration(newExp);
        petItem.getPet().saveToDb();
        cm.getPlayer().forceUpdateItem(petItem);

        cm.sendOk("¡Listo! Tu mascota #b#v" + targetPet.getItemId() + "# " + targetPet.getName() + "#k ha vuelto a la vida por #r5 días#k.");
        cm.dispose();
    }
}

// ============================================================================
// Branch 3: Renovar Meso Magnet + Item Pouch por 5 días (150 Maple Leaves)
// ============================================================================
function findExistingPetEquip(chr, itemId) {
    var equippedInv = chr.getInventory(InventoryType.EQUIPPED);
    var equippedList = equippedInv.listById(itemId);
    if (equippedList.size() > 0) {
        return equippedList.get(0);
    }
    var equipInv = chr.getInventory(InventoryType.EQUIP);
    var invList = equipInv.listById(itemId);
    if (invList.size() > 0) {
        return invList.get(0);
    }
    return null;
}

function handlePetEquipsRenew(selection) {
    var chr = cm.getPlayer();
    var existingMagnet = findExistingPetEquip(chr, MESO_MAGNET_ID);
    var existingPouch = findExistingPetEquip(chr, ITEM_POUCH_ID);

    if (status == 1) {
        var msg = "Por #r" + PET_EQUIP_LEAF_COST + "x #v" + LEAF_ID + "# #t" + LEAF_ID + "##k puedo entregarte o extender por #b5 días#k el par de habilidades de recolección para tu mascota:\r\n\r\n";
        msg += "- #v" + MESO_MAGNET_ID + "# #b#t" + MESO_MAGNET_ID + "##k " + (existingMagnet != null ? "#g(+5 días sobre tu ítem actual)#k" : "#d(nuevo por 5 días, untradeable)#k") + "\r\n";
        msg += "- #v" + ITEM_POUCH_ID + "# #b#t" + ITEM_POUCH_ID + "##k " + (existingPouch != null ? "#g(+5 días sobre tu ítem actual)#k" : "#d(nuevo por 5 días, untradeable)#k") + "\r\n\r\n";

        if (!cm.haveItem(LEAF_ID, PET_EQUIP_LEAF_COST)) {
            msg += "#rTe faltan hojas:#k tienes #b#c" + LEAF_ID + "# / " + PET_EQUIP_LEAF_COST + "#k #t" + LEAF_ID + "#.";
            cm.sendOk(msg);
            cm.dispose();
            return;
        }

        msg += "¿Deseas entregar #r" + PET_EQUIP_LEAF_COST + " #t" + LEAF_ID + "##k para activar/extender ambos por #b5 días#k?";
        cm.sendYesNo(msg);
    } else if (status == 2) {
        if (!cm.haveItem(LEAF_ID, PET_EQUIP_LEAF_COST)) {
            cm.sendOk("No tienes las #r" + PET_EQUIP_LEAF_COST + " #t" + LEAF_ID + "##k necesarias.");
            cm.dispose();
            return;
        }

        var slotsNeeded = 0;
        if (existingMagnet == null) slotsNeeded++;
        if (existingPouch == null) slotsNeeded++;

        if (slotsNeeded > 0 && chr.getInventory(InventoryType.EQUIP).getNumFreeSlot() < slotsNeeded) {
            cm.sendOk("Necesitas al menos #b" + slotsNeeded + " espacio(s) libre(s)#k en tu inventario #rEQUIP#k.");
            cm.dispose();
            return;
        }

        var now = java.lang.System.currentTimeMillis();
        cm.gainItem(LEAF_ID, -PET_EQUIP_LEAF_COST);

        if (existingMagnet != null) {
            if (existingMagnet.getExpiration() > 0) {
                var baseMag = Math.max(now, existingMagnet.getExpiration());
                existingMagnet.setExpiration(baseMag + FIVE_DAYS_MS);
                chr.forceUpdateItem(existingMagnet);
            }
        } else {
            cm.gainUntradeableItem(MESO_MAGNET_ID, 1, FIVE_DAYS_MS);
        }

        if (existingPouch != null) {
            if (existingPouch.getExpiration() > 0) {
                var basePouch = Math.max(now, existingPouch.getExpiration());
                existingPouch.setExpiration(basePouch + FIVE_DAYS_MS);
                chr.forceUpdateItem(existingPouch);
            }
        } else {
            cm.gainUntradeableItem(ITEM_POUCH_ID, 1, FIVE_DAYS_MS);
        }

        cm.sendOk("¡Listo! Tu #b#v" + MESO_MAGNET_ID + "# #t" + MESO_MAGNET_ID + "##k y #b#v" + ITEM_POUCH_ID + "# #t" + ITEM_POUCH_ID + "##k han sido renovados por #r5 días#k.");
        cm.dispose();
    }
}
