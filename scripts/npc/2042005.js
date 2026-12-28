/**
 -- Version Info -----------------------------------------------------------------------------------
 1.0 - First Version by Drago (MapleStorySA)
 2.0 - Second Version by Jayd - translated CPQ contents to English
 ---------------------------------------------------------------------------------------------------
 **/

var cpqMinLvl = 51;
var cpqMaxLvl = 70;
var cpqMinAmt = 2;
var cpqMaxAmt = 6;

function start() {
    status = -1;

    const YamlConfig = Java.type('config.YamlConfig');
    if (!YamlConfig.config.server.USE_CPQ) {
        cm.sendOk("The Monster Carnival is currently unavailable.");
        cm.dispose();
        return;
    }

    action(1, 0, 0);
}

function action(mode, type, selection) {
    if (mode == -1) {
        cm.dispose();
    } else {
        if (mode == 0 && status == 0) {
            cm.dispose();
            return;
        }
        if (mode == 1) {
            status++;
        } else {
            status--;
        }
        if (status == 0) {
            if (cm.getParty() == null) {
                status = 10;
                cm.sendOk("You need to create a party before you can participate in Monster Carnival!");
            } else if (!cm.isLeader()) {
                status = 10;
                cm.sendOk("If you want to start the battle, let the #bleader#k come and speak to me.");
            } else {
                const YamlConfig = Java.type('config.YamlConfig');
                var leaderMapid = cm.getMapId();
                var party = cm.getParty().getMembers();
                var minAmt = YamlConfig.config.server.USE_ENABLE_SOLO_EXPEDITIONS ? 1 : cpqMinAmt;
                var lvlOk = 0;
                var isOutMap = 0;
                for (var i = 0; i < party.size(); i++) {
                    var member = party.get(i);
                    if (member.getLevel() >= cpqMinLvl && member.getLevel() <= cpqMaxLvl) {
                        lvlOk++;
                    }
                    if (!member.isOnline() || member.getPlayer() == null || member.getPlayer().getMapId() != leaderMapid) {
                        isOutMap++;
                    }
                }

                if (party.size() < minAmt || party.size() > cpqMaxAmt) {
                    status = 10;
                    cm.sendOk("You do not have enough people in your party. You need a party with #b" + minAmt + "#k - #r" + cpqMaxAmt + "#k members and they should be on the map with you.");
                } else if (isOutMap > 0) {
                    status = 10;
                    cm.sendOk("There are some party members who are offline or not on the map!");
                } else if (lvlOk != party.size()) {
                    status = 10;
                    cm.sendOk("Make sure everyone in your party is within the required level range (" + cpqMinLvl + "~" + cpqMaxLvl + ")!");
                } else {
                    if (!cm.sendCPQMapLists2()) {
                        cm.sendOk("All Monster Carnival fields are currently in use! Try again later.");
                        cm.dispose();
                    }
                }
            }
        } else if (status == 1) {
            if (cm.fieldTaken2(selection)) {
                if (cm.fieldLobbied2(selection)) {
                    cm.challengeParty2(selection);
                    cm.dispose();
                } else {
                    cm.sendOk("The room is currently full.");
                    cm.dispose();
                }
            } else {
                var party = cm.getParty().getMembers();
                const YamlConfig = Java.type('config.YamlConfig');
                if ((selection === 0 || selection === 1) && party.size() < (YamlConfig.config.server.USE_ENABLE_SOLO_EXPEDITIONS ? 1 : 2)) {
                    cm.sendOk("You need at least 2 players to participate in the battle!");
                } else if ((selection === 2) && party.size() < (YamlConfig.config.server.USE_ENABLE_SOLO_EXPEDITIONS ? 1 : 3)) {
                    cm.sendOk("You need at least 3 players to participate in the battle!");
                } else {
                    cm.cpqLobby2(selection);
                }
                cm.dispose();
            }
        } else if (status == 11) {
            cm.dispose();
        }
    }
}