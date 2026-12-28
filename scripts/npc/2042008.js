var status = 0;

function start() {
    status = -1;
    action(1, 0, 0);
}

function action(mode, type, selection) {
    if (mode == -1 || mode == 0) {
        cm.dispose();
        return;
    }
    status++;
    if (status == 0) {
        if (cm.getParty() == null || !cm.isLeader()) {
            cm.sendOk("Only the #bParty Leader#k can cancel the lobby and leave.");
            cm.dispose();
            return;
        }
        cm.sendYesNo("Are you sure you want to leave the Monster Carnival 2 lobby?");
    } else if (status == 1) {
        cm.cancelCPQLobby();
        cm.warpParty(980030000, 4);
        cm.dispose();
    }
}
