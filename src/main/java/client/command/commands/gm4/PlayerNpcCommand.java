/*
    This file is part of the HeavenMS MapleStory Server, commands OdinMS-based
    Copyleft (L) 2016 - 2019 RonanLana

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

/*
   @Author: Arthur L - Refactored command content into modules
*/
package client.command.commands.gm4;

import client.Character;
import client.Client;
import client.command.Command;
import server.life.PlayerNPC;

public class PlayerNpcCommand extends Command {
    {
        setDescription("Spawn a player NPC of an online player.");
    }

    @Override
    public void execute(Client c, String[] params) {
        Character player = c.getPlayer();
        if (params.length < 1) {
            player.yellowMessage("Syntax: !playernpc <playername> [scriptid]");
            return;
        }

        int forcedScriptId = -1;
        if (params.length >= 2) {
            try {
                forcedScriptId = Integer.parseInt(params[1]);
            } catch (NumberFormatException e) {
                player.dropMessage(5, "Invalid scriptid: " + params[1]);
                return;
            }
        }

        Character target = c.getChannelServer().getPlayerStorage().getCharacterByName(params[0]);
        if (target == null) {
            player.dropMessage(5, "Player '" + params[0] + "' must be online on this channel.");
            return;
        }

        PlayerNPC spawned = PlayerNPC.spawnPlayerNPC(player.getMapId(), player.getPosition(), target, forcedScriptId);
        if (spawned == null) {
            player.dropMessage(5, "Could not deploy PlayerNPC. Either that player/scriptid already exists on this map or scriptid is invalid.");
        } else {
            player.yellowMessage("PlayerNPC '" + spawned.getName() + "' deployed with NPC ID: " + spawned.getScriptId());
        }
    }
}
