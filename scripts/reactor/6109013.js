var fid = "glpq_s";

function action(eim) {
    rm.mapMessage(6, "All stirges have disappeared.");
    rm.getMap().killAllMonsters(true);
    eim.setIntProperty(fid, 777);
}

function touch() {
    var eim = rm.getEventInstance();
    if (eim == null || eim.getIntProperty(fid) == 777) {
        return;
    }

    var count = eim.getIntProperty(fid) + 1;
    if (count >= 5) {
        action(eim);
    } else {
        eim.setIntProperty(fid, count);
    }
}

function untouch() {
    var eim = rm.getEventInstance();
    if (eim == null || eim.getIntProperty(fid) == 777) {
        return;
    }

    eim.setIntProperty(fid, Math.max(0, eim.getIntProperty(fid) - 1));
}