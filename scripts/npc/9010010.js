/**
 * NPC: 9010010 - Cassandra
 * Maple Weapon Exchanger (EllinMS 2027)
 * - Armas Maple Lv. 35 -> Lv. 43 (+ 200 Maple Leaves)
 * - Armas Maple Lv. 43 -> Lv. 64 (+ 200 Maple Leaves)
 */

const InventoryType = Java.type('client.inventory.InventoryType');
const InventoryManipulator = Java.type('client.inventory.manipulator.InventoryManipulator');

var LEAF_ID = 4001126;
var LEAF_COST = 200;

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
var selectedTier = null;
var selectedRecipe = null;
var candidateSlots = [];
var selectedSlot = -1;

function start() {
    status = -1;
    action(1, 0, 0);
}

function action(mode, type, selection) {
    if (mode == -1 || (mode == 0 && status <= 2)) {
        cm.dispose();
        return;
    }

    if (mode == 1) {
        status++;
    } else {
        cm.dispose();
        return;
    }

    if (status == 0) {
        var msg = "¡Hola #b" + cm.getPlayer().getName() + "#k! Soy la encargada de evolucionar las #rArmas Maple#k.\r\n";
        msg += "Actualmente tienes #b#c" + LEAF_ID + "##k #v" + LEAF_ID + "# #t" + LEAF_ID + "#.\r\n\r\n";
        msg += "¿Qué mejora deseas realizar?\r\n#b";
        msg += "#L0#Mejorar Arma Maple #eLv. 35 -> Lv. 43#n (requiere arma Lv. 35 + " + LEAF_COST + " #t" + LEAF_ID + "#)#l\r\n";
        msg += "#L1#Mejorar Arma Maple #eLv. 43 -> Lv. 64#n (requiere arma Lv. 43 + " + LEAF_COST + " #t" + LEAF_ID + "#)#l";
        cm.sendSimple(msg);
    } else if (status == 1) {
        selectedTier = (selection == 0) ? TIER_43 : TIER_64;
        var tierLabel = (selection == 0) ? "Lv. 35 -> Lv. 43" : "Lv. 43 -> Lv. 64";

        var msg = "Selecciona el #rArma Maple (" + tierLabel + ")#k que deseas fabricar:\r\n\r\n";
        for (var i = 0; i < selectedTier.length; i++) {
            var targetId = selectedTier[i][0];
            var baseId = selectedTier[i][1];
            msg += "#L" + i + "##v" + targetId + "# #b#t" + targetId + "##k  #d(pide #t" + baseId + "# + " + LEAF_COST + " hojas)#k#l\r\n";
        }
        cm.sendSimple(msg);
    } else if (status == 2) {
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

        if (!cm.haveItem(LEAF_ID, LEAF_COST)) {
            cm.sendOk("Necesitas #r" + LEAF_COST + " #t" + LEAF_ID + "##k (tienes #b#c" + LEAF_ID + "##k) además de tu #b#t" + baseId + "##k.");
            cm.dispose();
            return;
        }

        if (candidateSlots.length == 1) {
            selectedSlot = candidateSlots[0].getPosition();
            status = 3; // saltar seleccion de copia
            promptConfirmation(candidateSlots[0], targetId);
        } else {
            var chooseMsg = "Tienes varias copias de #b#t" + baseId + "##k. Elige cuál deseas entregar para crear #r#t" + targetId + "##k:\r\n\r\n";
            for (var j = 0; j < candidateSlots.length; j++) {
                var eq = candidateSlots[j];
                chooseMsg += "#L" + j + "#Casilla #" + eq.getPosition() + " — #b#t" + baseId + "##k (WATK: " + eq.getWatk() + ", MATK: " + eq.getMatk() + ", +" + eq.getLevel() + ", Slots: " + eq.getUpgradeSlots() + ")#l\r\n";
            }
            cm.sendSimple(chooseMsg);
        }
    } else if (status == 3) {
        if (selection < 0 || selection >= candidateSlots.length) {
            cm.dispose();
            return;
        }
        var chosenEq = candidateSlots[selection];
        selectedSlot = chosenEq.getPosition();
        promptConfirmation(chosenEq, selectedRecipe[0]);
    } else if (status == 4) {
        var targetId = selectedRecipe[0];
        var baseId = selectedRecipe[1];

        var eqpInv = cm.getPlayer().getInventory(InventoryType.EQUIP);
        var itemInSlot = eqpInv.getItem(selectedSlot);

        if (itemInSlot == null || itemInSlot.getItemId() != baseId) {
            cm.sendOk("El arma seleccionada ya no se encuentra en esa casilla del inventario.");
            cm.dispose();
            return;
        }
        if (!cm.haveItem(LEAF_ID, LEAF_COST)) {
            cm.sendOk("No tienes las #r" + LEAF_COST + " #t" + LEAF_ID + "##k requeridas.");
            cm.dispose();
            return;
        }
        if (!cm.canHold(targetId)) {
            cm.sendOk("Por favor deja al menos #b1 espacio libre#k en tu inventario #rEQUIP#k antes de realizar el canje.");
            cm.dispose();
            return;
        }

        InventoryManipulator.removeFromSlot(cm.getClient(), InventoryType.EQUIP, selectedSlot, 1, false);
        cm.gainItem(LEAF_ID, -LEAF_COST);
        cm.gainItem(targetId, 1, true, true);

        cm.sendOk("¡Felicidades! Has obtenido tu nueva #b#v" + targetId + "# #t" + targetId + "##k.");
        cm.dispose();
    }
}

function promptConfirmation(eq, targetId) {
    var baseId = eq.getItemId();
    var msg = "Vas a entregar:\r\n";
    msg += "- #v" + baseId + "# #b#t" + baseId + "##k #d(Casilla #" + eq.getPosition() + " | WATK: " + eq.getWatk() + ", MATK: " + eq.getMatk() + ", +" + eq.getLevel() + ")#k\r\n";
    msg += "- #v" + LEAF_ID + "# #b" + LEAF_COST + "x #t" + LEAF_ID + "##k\r\n\r\n";
    msg += "Para recibir:\r\n";
    msg += "- #v" + targetId + "# #r#t" + targetId + "##k #d(con stats base aleatorios nuevos)#k\r\n\r\n";
    msg += "¿Estás seguro de realizar la mejora?";
    cm.sendYesNo(msg);
}
