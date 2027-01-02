package client.command.commands.gm3;

import client.Character;
import client.Client;
import client.command.Command;
import server.life.MonsterInformationProvider;

public class ReloadGlobalDropsCommand extends Command {
    {
        setDescription("Reload only the global drop data (drop_data_global) from the database.");
    }

    @Override
    public void execute(Client c, String[] params) {
        Character player = c.getPlayer();
        int count = MonsterInformationProvider.getInstance().reloadGlobalDrops();
        if (count < 0) {
            player.dropMessage(5, "Failed to reload global drops (check server log). Previous data kept.");
        } else {
            player.dropMessage(5, "Reloaded Global Drops: " + count + " entries loaded from drop_data_global.");
        }
    }
}
