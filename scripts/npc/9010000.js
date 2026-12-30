/**
 * NPC: 9010000 - Maple Administrator
 * Pack de Inicio de EllinMS 2027 (1 vez por cuenta, items 100% untradeables y ligados al personaje)
 */

var status = -1;

function start() {
    status = -1;
    action(1, 0, 0);
}

function action(mode, type, selection) {
    if (mode == -1 || (mode == 0 && status == 0)) {
        cm.dispose();
        return;
    }

    if (mode == 1) {
        status++;
    } else {
        status--;
    }

    if (status == 0) {
        if (cm.hasClaimedStarterPack()) {
            cm.sendOk("¡Bienvenido a #bEllinMS 2027#k!\r\n\r\nTu cuenta ya reclamó el #rPack de Inicio#k anteriormente. ¡Mucha suerte en tu aventura!");
            cm.dispose();
            return;
        }

        var msg = "¡Bienvenido a #bEllinMS 2027#k! Tengo un #rPack de Inicio#k especial para ayudarte a comenzar tu aventura:\r\n\r\n";
        msg += "#v5000001# #b#t5000001##k (15 días)\r\n";
        msg += "#v1812000# #b#t1812000##k (15 días)\r\n";
        msg += "#v1812001# #b#t1812001##k (15 días)\r\n";
        msg += "#v5220000# #b10x #t5220000##k #d(usables desde Lv. 30)#k\r\n";
        msg += "#v3010374# #b#t3010374##k\r\n\r\n";
        msg += "#rImportante:#k Solo puedes reclamarlo #e1 vez por cuenta#n y todos los objetos quedarán #eligados permanentemente a este personaje#n (no se pueden comerciar, guardar en Storage ni mover por Cash Shop).\r\n\r\n";
        msg += "¿Deseas reclamar tu Pack de Inicio en #b" + cm.getPlayer().getName() + "#k?";
        cm.sendYesNo(msg);
    } else if (status == 1) {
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
