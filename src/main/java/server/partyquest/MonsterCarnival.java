package server.partyquest;

import client.Character;
import config.YamlConfig;
import constants.string.LanguageConstants;
import net.server.Server;
import net.server.channel.Channel;
import net.server.world.Party;
import net.server.world.PartyCharacter;
import server.TimerManager;
import server.maps.MapleMap;
import server.maps.Reactor;
import tools.PacketCreator;

import java.util.concurrent.ScheduledFuture;

import static java.util.concurrent.TimeUnit.MINUTES;
import static java.util.concurrent.TimeUnit.SECONDS;

/**
 * @author Drago (Dragohe4rt)
 */
public class MonsterCarnival {

    public static int D = 3;
    public static int C = 2;
    public static int B = 1;
    public static int A = 0;

    private Party p1, p2;
    private MapleMap map;
    private ScheduledFuture<?> timer, effectTimer, respawnTask;
    private long startTime = 0;
    private int summonsR = 0, summonsB = 0, room = 0;
    private Character leader1, leader2, team1, team2;
    private int redCP, blueCP, redTotalCP, blueTotalCP, redTimeupCP, blueTimeupCP;
    private boolean cpq1;
    private volatile boolean disposed = false;

    public MonsterCarnival(Party p1, Party p2, int mapid, boolean cpq1, int room) {
        try {
            this.cpq1 = cpq1;
            this.room = room;
            this.p1 = p1;
            this.p2 = p2;
            Channel cs = Server.getInstance().getWorld(p2.getLeader().getWorld()).getChannel(p2.getLeader().getChannel());
            p1.setEnemy(p2);
            p2.setEnemy(p1);
            map = cs.getMapFactory().getDisposableMap(mapid);
            startTime = System.currentTimeMillis() + SECONDS.toMillis(map.getTimeDefault());
            int redPortal = 0;
            int bluePortal = 0;
            if (map.isPurpleCPQMap()) {
                redPortal = 2;
                bluePortal = 1;
            }
            for (PartyCharacter mpc : p1.getMembers()) {
                Character mc = mpc.getPlayer();
                if (mc != null) {
                    mc.setMonsterCarnival(this);
                    mc.setTeam(0);
                    mc.setFestivalPoints(0);
                    mc.forceChangeMap(map, map.getPortal(redPortal));
                    mc.dropMessage(6, LanguageConstants.getMessage(mc, LanguageConstants.CPQEntry));
                    if (p1.getLeader().getId() == mc.getId()) {
                        leader1 = mc;
                    }
                    team1 = mc;
                }
            }
            for (PartyCharacter mpc : p2.getMembers()) {
                Character mc = mpc.getPlayer();
                if (mc != null) {
                    mc.setMonsterCarnival(this);
                    mc.setTeam(1);
                    mc.setFestivalPoints(0);
                    mc.forceChangeMap(map, map.getPortal(bluePortal));
                    mc.dropMessage(6, LanguageConstants.getMessage(mc, LanguageConstants.CPQEntry));
                    if (p2.getLeader().getId() == mc.getId()) {
                        leader2 = mc;
                    }
                    team2 = mc;
                }
            }
            if (team1 == null || team2 == null) {
                for (PartyCharacter mpc : p1.getMembers()) {
                    Character chr = mpc.getPlayer();
                    if (chr != null) {
                        chr.dropMessage(5, LanguageConstants.getMessage(chr, LanguageConstants.CPQError));
                    }
                }
                for (PartyCharacter mpc : p2.getMembers()) {
                    Character chr = mpc.getPlayer();
                    if (chr != null) {
                        chr.dropMessage(5, LanguageConstants.getMessage(chr, LanguageConstants.CPQError));
                    }
                }
                return;
            }

            // thanks Atoot, Vcoc for noting double CPQ functional being sent to players in CPQ start

            timer = TimerManager.getInstance().schedule(() -> timeUp(), SECONDS.toMillis(map.getTimeDefault())); // thanks Atoot for noticing an irregular "event extended" issue here
            effectTimer = TimerManager.getInstance().schedule(() -> complete(), SECONDS.toMillis(map.getTimeDefault() - 10));
            respawnTask = TimerManager.getInstance().register(() -> respawn(), YamlConfig.config.server.RESPAWN_INTERVAL);

            cs.initMonsterCarnival(cpq1, room);
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private void respawn() {
        map.respawn();
    }

    public void playerDisconnected(int charid) {
        if (disposed || map == null) {
            return;
        }
        int team = -1;
        if (p1 != null) {
            for (PartyCharacter mpc : p1.getMembers()) {
                if (mpc.getId() == charid) {
                    team = 0;
                    break;
                }
            }
        }
        if (team == -1 && p2 != null) {
            for (PartyCharacter mpc : p2.getMembers()) {
                if (mpc.getId() == charid) {
                    team = 1;
                    break;
                }
            }
        }
        for (Character chrMap : map.getAllPlayers()) {
            int resolvedTeam = (team == -1) ? 1 : team;
            String teamS = "";
            switch (resolvedTeam) {
                case 0:
                    teamS = LanguageConstants.getMessage(chrMap, LanguageConstants.CPQRed);
                    break;
                case 1:
                    teamS = LanguageConstants.getMessage(chrMap, LanguageConstants.CPQBlue);
                    break;
            }
            chrMap.dropMessage(5, teamS + LanguageConstants.getMessage(chrMap, LanguageConstants.CPQPlayerExit));
        }
        earlyFinish();
    }

    private void earlyFinish() {
        dispose(true);
    }

    public void leftParty(int charid) {
        playerDisconnected(charid);
    }

    protected void dispose() {
        dispose(false);
    }

    public boolean canSummonR() {
        return summonsR < map.getMaxMobs();
    }

    public void summonR() {
        summonsR++;
    }

    public boolean canSummonB() {
        return summonsB < map.getMaxMobs();
    }

    public void summonB() {
        summonsB++;
    }

    public boolean canGuardianR() {
        int teamReactors = 0;
        for (Reactor react : map.getAllReactors()) {
            if (react.getName() != null && react.getName().startsWith("0")) {
                teamReactors += 1;
            }
        }

        return teamReactors < map.getMaxReactors();
    }

    public boolean canGuardianB() {
        int teamReactors = 0;
        for (Reactor react : map.getAllReactors()) {
            if (react.getName() != null && react.getName().startsWith("1")) {
                teamReactors += 1;
            }
        }

        return teamReactors < map.getMaxReactors();
    }

    protected synchronized void dispose(boolean warpout) {
        if (disposed) {
            return;
        }
        disposed = true;

        MapleMap currentMap = this.map;
        Channel cs = (currentMap != null) ? currentMap.getChannelServer() : null;
        MapleMap out = null;
        if (cs != null) {
            out = cs.getMapFactory().getMap(cpq1 ? 980000010 : 980030010);
        }

        if (p1 != null) {
            for (PartyCharacter mpc : p1.getMembers()) {
                Character mc = mpc.getPlayer();
                if (mc != null) {
                    mc.resetCP();
                    mc.setTeam(-1);
                    mc.setMonsterCarnival(null);
                    if (warpout && out != null) {
                        mc.changeMap(out, out.getPortal(0));
                    }
                }
            }
            p1.setEnemy(null);
        }
        if (p2 != null) {
            for (PartyCharacter mpc : p2.getMembers()) {
                Character mc = mpc.getPlayer();
                if (mc != null) {
                    mc.resetCP();
                    mc.setTeam(-1);
                    mc.setMonsterCarnival(null);
                    if (warpout && out != null) {
                        mc.changeMap(out, out.getPortal(0));
                    }
                }
            }
            p2.setEnemy(null);
        }
        if (this.timer != null) {
            this.timer.cancel(true);
            this.timer = null;
        }
        if (this.effectTimer != null) {
            this.effectTimer.cancel(true);
            this.effectTimer = null;
        }
        if (this.respawnTask != null) {
            this.respawnTask.cancel(true);
            this.respawnTask = null;
        }
        redTotalCP = 0;
        blueTotalCP = 0;
        if (currentMap != null) {
            currentMap.dispose();
            this.map = null;
        }
        if (cs != null) {
            cs.finishMonsterCarnival(cpq1, room);
        }
    }

    public void exit() {
        dispose();
    }

    public ScheduledFuture<?> getTimer() {
        return this.timer;
    }

    private void finish(int winningTeam) {
        if (disposed || map == null) {
            return;
        }
        try {
            Channel cs = map.getChannelServer();
            MapleMap winMap = cs.getMapFactory().getMap(cpq1 ? map.getId() + 2 : map.getId() + 200);
            MapleMap loseMap = cs.getMapFactory().getMap(cpq1 ? map.getId() + 3 : map.getId() + 300);

            Party winners = (winningTeam == 0) ? p1 : p2;
            Party losers = (winningTeam == 0) ? p2 : p1;
            int winnerCP = (winningTeam == 0) ? this.redTotalCP : this.blueTotalCP;
            int loserCP = (winningTeam == 0) ? this.blueTotalCP : this.redTotalCP;

            if (winners != null) {
                for (PartyCharacter mpc : winners.getMembers()) {
                    Character mc = mpc.getPlayer();
                    if (mc != null) {
                        mc.gainFestivalPoints(winnerCP);
                        mc.setMonsterCarnival(null);
                        mc.changeMap(winMap, winMap.getPortal(0));
                        mc.setTeam(-1);
                        mc.dispelDebuffs();
                    }
                }
            }
            if (losers != null) {
                for (PartyCharacter mpc : losers.getMembers()) {
                    Character mc = mpc.getPlayer();
                    if (mc != null) {
                        mc.gainFestivalPoints(loserCP);
                        mc.setMonsterCarnival(null);
                        mc.changeMap(loseMap, loseMap.getPortal(0));
                        mc.setTeam(-1);
                        mc.dispelDebuffs();
                    }
                }
            }
            dispose();
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private void timeUp() {
        int cp1 = this.redTimeupCP;
        int cp2 = this.blueTimeupCP;
        if (cp1 == cp2) {
            extendTime();
            return;
        }
        if (cp1 > cp2) {
            finish(0);
        } else {
            finish(1);
        }
    }

    public long getTimeLeft() {
        return (startTime - System.currentTimeMillis());
    }

    public int getTimeLeftSeconds() {
        return (int) (getTimeLeft() / 1000);
    }

    private void extendTime() {
        if (disposed || map == null) {
            return;
        }
        int expandSec = map.getTimeExpand();
        for (Character chrMap : map.getAllPlayers()) {
            chrMap.dropMessage(5, LanguageConstants.getMessage(chrMap, LanguageConstants.CPQExtendTime));
        }
        startTime = System.currentTimeMillis() + SECONDS.toMillis(expandSec);

        map.broadcastMessage(PacketCreator.getClock(expandSec));

        timer = TimerManager.getInstance().schedule(() -> timeUp(), SECONDS.toMillis(expandSec));
        effectTimer = TimerManager.getInstance().schedule(() -> complete(), SECONDS.toMillis(Math.max(1, expandSec - 10)));
    }

    public void complete() {
        if (disposed || map == null) {
            return;
        }
        int cp1 = this.redTotalCP;
        int cp2 = this.blueTotalCP;

        this.redTimeupCP = cp1;
        this.blueTimeupCP = cp2;

        if (cp1 == cp2) {
            return;
        }
        boolean redWin = cp1 > cp2;

        map.killAllMonsters();
        if (p1 != null) {
            for (PartyCharacter mpc : p1.getMembers()) {
                Character mc = mpc.getPlayer();
                if (mc != null) {
                    if (redWin) {
                        mc.sendPacket(PacketCreator.showEffect("quest/carnival/win"));
                        mc.sendPacket(PacketCreator.playSound("MobCarnival/Win"));
                        mc.dispelDebuffs();
                    } else {
                        mc.sendPacket(PacketCreator.showEffect("quest/carnival/lose"));
                        mc.sendPacket(PacketCreator.playSound("MobCarnival/Lose"));
                        mc.dispelDebuffs();
                    }
                }
            }
        }
        if (p2 != null) {
            for (PartyCharacter mpc : p2.getMembers()) {
                Character mc = mpc.getPlayer();
                if (mc != null) {
                    if (!redWin) {
                        mc.sendPacket(PacketCreator.showEffect("quest/carnival/win"));
                        mc.sendPacket(PacketCreator.playSound("MobCarnival/Win"));
                        mc.dispelDebuffs();
                    } else {
                        mc.sendPacket(PacketCreator.showEffect("quest/carnival/lose"));
                        mc.sendPacket(PacketCreator.playSound("MobCarnival/Lose"));
                        mc.dispelDebuffs();
                    }
                }
            }
        }
    }

    public Party getRed() {
        return p1;
    }

    public void setRed(Party p1) {
        this.p1 = p1;
    }

    public Party getBlue() {
        return p2;
    }

    public void setBlue(Party p2) {
        this.p2 = p2;
    }

    public Character getLeader1() {
        return leader1;
    }

    public void setLeader1(Character leader1) {
        this.leader1 = leader1;
    }

    public Character getLeader2() {
        return leader2;
    }

    public void setLeader2(Character leader2) {
        this.leader2 = leader2;
    }

    public Character getEnemyLeader(int team) {
        switch (team) {
            case 0:
                return leader2;
            case 1:
                return leader1;
        }
        return null;
    }

    public int getBlueCP() {
        return blueCP;
    }

    public void setBlueCP(int blueCP) {
        this.blueCP = blueCP;
    }

    public int getBlueTotalCP() {
        return blueTotalCP;
    }

    public void setBlueTotalCP(int blueTotalCP) {
        this.blueTotalCP = blueTotalCP;
    }

    public int getRedCP() {
        return redCP;
    }

    public void setRedCP(int redCP) {
        this.redCP = redCP;
    }

    public int getRedTotalCP() {
        return redTotalCP;
    }

    public void setRedTotalCP(int redTotalCP) {
        this.redTotalCP = redTotalCP;
    }

    public int getTotalCP(int team) {
        if (team == 0) {
            return redTotalCP;
        } else if (team == 1) {
            return blueTotalCP;
        } else {
            throw new RuntimeException("Equipe desconhecida");
        }
    }

    public void setTotalCP(int totalCP, int team) {
        if (team == 0) {
            this.redTotalCP = totalCP;
        } else if (team == 1) {
            this.blueTotalCP = totalCP;
        }
    }

    public int getCP(int team) {
        if (team == 0) {
            return redCP;
        } else if (team == 1) {
            return blueCP;
        } else {
            throw new RuntimeException("Equipe desconhecida" + team);
        }
    }

    public void setCP(int CP, int team) {
        if (team == 0) {
            this.redCP = CP;
        } else if (team == 1) {
            this.blueCP = CP;
        }
    }

    public int getRoom() {
        return this.room;
    }

    public MapleMap getEventMap() {
        return this.map;
    }
}
