package server;

import client.Character;
import client.Job;
import config.YamlConfig;
import constants.game.GameConstants;
import constants.id.MapId;
import constants.id.MobId;
import net.server.channel.Channel;
import net.server.world.Party;
import net.server.world.PartyCharacter;
import net.server.world.World;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import server.expeditions.Expedition;
import server.expeditions.ExpeditionType;
import server.life.Monster;
import server.maps.MapleMap;
import tools.DatabaseConnection;
import tools.PacketCreator;

import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Global server announcements for player job advancements and first daily boss defeats.
 */
public final class MilestoneAnnouncements {
    private static final Logger log = LoggerFactory.getLogger(MilestoneAnnouncements.class);

    private static final AtomicBoolean TABLE_INITIALIZED = new AtomicBoolean(false);
    private static final Map<String, LocalDate> DAILY_FIRST_BOSS_CACHE = new ConcurrentHashMap<>();

    private MilestoneAnnouncements() {
    }

    public static void announceJobAdvancement(Character chr, Job oldJob, Job newJob) {
        if (chr == null || newJob == null || chr.isGM()) {
            return;
        }
        if (!YamlConfig.config.server.USE_ANNOUNCE_CHANGEJOB) {
            return;
        }

        int newJobId = newJob.getId();
        if (newJobId >= 800 && newJobId < 1000) {
            return; // Exclude GM / MapleLeaf Brigadier jobs
        }

        int oldBranch = (oldJob != null) ? GameConstants.getJobBranch(oldJob) : 0;
        int newBranch = GameConstants.getJobBranch(newJob);
        if (newBranch < 1 || newBranch > 4 || newBranch <= oldBranch) {
            return;
        }

        World worldServer = chr.getWorldServer();
        if (worldServer == null) {
            return;
        }

        String displayName = chr.getMedalText() + chr.getName();
        String jobName = GameConstants.getJobName(newJobId);
        int level = chr.getLevel();

        String message;
        switch (newBranch) {
            case 1:
                message = "[1st Job] ¡" + displayName + " (Lv. " + level + ") ha completado su 1ra conversión a " + jobName + "! ¡Felicidades!";
                break;
            case 2:
                message = "[2nd Job] ¡" + displayName + " (Lv. " + level + ") ha alcanzado su 2da conversión como " + jobName + "! ¡Felicítenlo!";
                break;
            case 3:
                message = "[3rd Job] ¡" + displayName + " (Lv. " + level + ") ha superado la prueba de 3ra conversión y ahora es " + jobName + "! ¡Gran logro!";
                break;
            case 4:
                message = "[4th Job] ¡Hazaña legendaria! ¡" + displayName + " (Lv. " + level + ") ha alcanzado la 4ta conversión como " + jobName + "! ¡Todo el servidor lo felicita!";
                break;
            default:
                return;
        }

        worldServer.broadcastPacket(PacketCreator.serverNotice(6, message));
    }

    public static void checkAndAnnounceDailyFirstBossKill(MapleMap map, Monster monster, Character killer) {
        if (map == null || monster == null || killer == null || killer.isGM()) {
            return;
        }

        final int mobId = monster.getId();
        final int mapId = map.getId();

        final String bossKey;
        final String bossDisplayName;
        final ExpeditionType primaryExpedType;
        final ExpeditionType altExpedType;

        if (mobId == MobId.PAPULATUS && mapId == MapId.ORIGIN_OF_CLOCKTOWER) {
            bossKey = "PAPULATUS";
            bossDisplayName = "Papulatus";
            primaryExpedType = null;
            altExpedType = null;
        } else if ((mobId == MobId.PIANUS_R || mobId == MobId.PIANUS_L) && mapId == MapId.CAVE_OF_PIANUS) {
            bossKey = "PIANUS";
            bossDisplayName = "Pianus";
            primaryExpedType = null;
            altExpedType = null;
        } else if (mobId == MobId.ZAKUM_3 && mapId == MapId.ZAKUMS_ALTAR) {
            bossKey = "ZAKUM";
            bossDisplayName = "Zakum";
            primaryExpedType = ExpeditionType.ZAKUM;
            altExpedType = ExpeditionType.CHAOS_ZAKUM;
        } else if (mobId == MobId.HORNTAIL && mapId == MapId.HORNTAILS_CAVE) {
            bossKey = "HORNTAIL";
            bossDisplayName = "Horntail";
            primaryExpedType = ExpeditionType.HORNTAIL;
            altExpedType = ExpeditionType.CHAOS_HORNTAIL;
        } else {
            return;
        }

        final int worldId = map.getWorld();
        final LocalDate today = LocalDate.now();
        final String cacheKey = worldId + ":" + bossKey;

        if (today.equals(DAILY_FIRST_BOSS_CACHE.get(cacheKey))) {
            return;
        }

        final World worldServer = map.getWorldServer();
        final Channel channelServer = map.getChannelServer();
        if (worldServer == null || channelServer == null) {
            return;
        }

        final int channelId = channelServer.getId();

        // Snapshot expedition / party leader and hero count immediately on the map thread
        String resolvedLeader = killer.getName();
        int resolvedCount = 1;

        Expedition exped = findActiveExpedition(channelServer, killer, primaryExpedType, altExpedType);
        if (exped != null) {
            if (exped.getLeader() != null) {
                resolvedLeader = exped.getLeader().getName();
            }
            int activeCount = 0;
            for (Character member : exped.getActiveMembers()) {
                if (!member.isGM()) {
                    activeCount++;
                }
            }
            resolvedCount = Math.max(1, activeCount);
        } else {
            Party party = killer.getParty();
            if (party != null) {
                PartyCharacter leader = party.getLeader();
                if (leader != null) {
                    resolvedLeader = leader.getName();
                }
                int partyInMap = 0;
                for (Character p : map.getAllPlayers()) {
                    if (!p.isGM() && p.getParty() != null && p.getParty().getId() == party.getId()) {
                        partyInMap++;
                    }
                }
                if (partyInMap <= 1) {
                    resolvedLeader = killer.getName();
                    resolvedCount = 1;
                } else {
                    resolvedCount = partyInMap;
                }
            }
        }

        final String leaderName = resolvedLeader;
        final int heroCount = resolvedCount;

        ThreadManager.getInstance().newTask(() -> {
            if (today.equals(DAILY_FIRST_BOSS_CACHE.get(cacheKey))) {
                return;
            }
            if (claimDailyFirstBossKill(worldId, bossKey, today, leaderName)) {
                DAILY_FIRST_BOSS_CACHE.put(cacheKey, today);

                final String announcement;
                if (heroCount > 1) {
                    announcement = "[Primera Victoria del Día] ¡La expedición liderada por " + leaderName
                            + " (" + heroCount + " héroes) ha derrotado por primera vez hoy a "
                            + bossDisplayName + " (CH " + channelId + ")! ¡Felicítenlos!";
                } else {
                    announcement = "[Primera Victoria del Día] ¡" + leaderName
                            + " ha derrotado por primera vez hoy a " + bossDisplayName
                            + " (CH " + channelId + ")! ¡Felicítenlo!";
                }

                worldServer.broadcastPacket(PacketCreator.serverNotice(6, announcement));
            } else {
                DAILY_FIRST_BOSS_CACHE.put(cacheKey, today);
            }
        });
    }

    private static Expedition findActiveExpedition(Channel channelServer, Character killer,
                                                   ExpeditionType primaryType, ExpeditionType altType) {
        if (primaryType != null) {
            Expedition exped = channelServer.getExpedition(primaryType);
            if (exped != null && exped.isInProgress() && exped.contains(killer)) {
                return exped;
            }
        }
        if (altType != null) {
            Expedition exped = channelServer.getExpedition(altType);
            if (exped != null && exped.isInProgress() && exped.contains(killer)) {
                return exped;
            }
        }
        return null;
    }

    private static void ensureTableExists(Connection con) throws SQLException {
        if (TABLE_INITIALIZED.get()) {
            return;
        }
        try (Statement st = con.createStatement()) {
            st.executeUpdate(
                    "CREATE TABLE IF NOT EXISTS daily_first_boss_kills ("
                            + "world INT NOT NULL, "
                            + "boss_key VARCHAR(32) NOT NULL, "
                            + "kill_date DATE NOT NULL, "
                            + "leader_name VARCHAR(32) NOT NULL, "
                            + "defeated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, "
                            + "PRIMARY KEY (world, boss_key, kill_date)"
                            + ")"
            );
            TABLE_INITIALIZED.set(true);
        }
    }

    private static boolean claimDailyFirstBossKill(int worldId, String bossKey, LocalDate today, String leaderName) {
        try (Connection con = DatabaseConnection.getConnection()) {
            ensureTableExists(con);
            try (PreparedStatement ps = con.prepareStatement(
                    "INSERT IGNORE INTO daily_first_boss_kills (world, boss_key, kill_date, leader_name) VALUES (?, ?, ?, ?)")) {
                ps.setInt(1, worldId);
                ps.setString(2, bossKey);
                ps.setDate(3, Date.valueOf(today));
                ps.setString(4, leaderName);
                return ps.executeUpdate() == 1;
            }
        } catch (SQLException e) {
            log.error("Failed to record daily first boss kill for {} in world {}", bossKey, worldId, e);
            return false;
        }
    }
}
