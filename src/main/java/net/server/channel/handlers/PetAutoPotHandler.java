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
package net.server.channel.handlers;

import client.Character;
import client.Client;
import client.keybind.KeyBinding;
import client.processor.action.PetAutopotProcessor;
import net.AbstractPacketHandler;
import net.packet.InPacket;
import server.ItemInformationProvider;
import server.StatEffect;
import tools.PacketCreator;

public final class PetAutoPotHandler extends AbstractPacketHandler {

    @Override
    public final void handlePacket(InPacket p, Client c) {
        p.readByte();
        p.readLong();
        p.readInt();
        short slot = p.readShort();
        int itemId = p.readInt();

        Character chr = c.getPlayer();
        if (chr == null || !chr.isAlive()) {
            c.sendPacket(PacketCreator.enableActions());
            return;
        }

        StatEffect stat = ItemInformationProvider.getInstance().getItemEffect(itemId);
        if (stat == null) {
            c.sendPacket(PacketCreator.enableActions());
            return;
        }

        // Record actual HP threshold (against total MaxHP including equips/buffs) only when Auto-HP slot (91) fires,
        // used solely as fallback for self-HP-consuming skills (e.g. Dragon Roar) that don't trigger client check.
        KeyBinding autoHpBinding = chr.getKeymap().get(91);
        if (autoHpBinding != null && autoHpBinding.getAction() == itemId && (stat.getHp() > 0 || stat.getHpRate() > 0.0)) {
            int curMaxHp = chr.getCurrentMaxHp();
            if (curMaxHp > 0) {
                float estimatedHp = ((float) chr.getHp()) / curMaxHp;
                chr.setAutopotHpAlert(Math.min(0.95f, Math.max(0.0f, estimatedHp)));
            }
        }

        PetAutopotProcessor.runAutopotAction(c, slot, itemId);
    }

}
