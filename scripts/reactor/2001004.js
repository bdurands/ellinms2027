/*
	This file is part of the OdinMS Maple Story Server
    Copyright (C) 2008 Patrick Huy <patrick.huy@frz.cc>
		       Matthias Butz <matze@odinms.de>
		       Jan Christian Meyer <vimes@odinms.de>

    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU Affero General Public License as
    published by the Free Software Foundation version 3 as published by
    the Free Software Foundation. You may not use, modify or distribute
    this program under any other version of the GNU Affero General Public
    License.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU Affero General Public License for more details.

    You should have received a copy of the GNU Affero General Public License
    along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

/* @Author Ronan
 * 
 * 2001002.js: Either spawns a PQ mob or drops the Statue piece.
*/

function act() {
    var eim = rm.getEventInstance();
    if (eim == null || eim.getIntProperty("statusStg2_dropped") == 1) {
        return;
    }

    if (eim.getIntProperty("statusStg2") == -1) {
        var rnd = Math.max(Math.floor(Math.random() * 14), 4);

        eim.setProperty("statusStg2", "" + rnd);
        eim.setProperty("statusStg2_c", "0");
    }

    var limit = eim.getIntProperty("statusStg2");
    var count = eim.getIntProperty("statusStg2_c");
    if (count >= limit) {
        rm.dropItems();

        eim.setProperty("statusStg2_dropped", "1");
        eim.giveEventPlayersExp(3500);

        eim.setProperty("statusStg2", "1");
        eim.showClearEffect(true);
    } else {
        count++;
        eim.setProperty("statusStg2_c", count);

        var nextHashed = (11 * (count)) % 14;
        var nextReactor = rm.getMap().getReactorById(2001002 + nextHashed);
        if (nextReactor != null) {
            rm.spawnMonster(9300040, 1, nextReactor.getPosition());
        }
    }
}