#include "pch.h"
#include "hook.h"

void AttachQolMod() {
    // Typable PIN
    PatchNop(0x004CA8BA, 0x004CA8BA + 2);

    // Repeat same thing more than 3x (ChatSpam) & Infinite ChatBox
    Patch1(0x004905EB, 0xEB);
    Patch1(0x004CAA09, 0xEB);
    Patch1(0x004CAA84, 0xEB);

    // Super Tubi
    PatchNop(0x00485C01, 0x00485C01 + 2);
    PatchNop(0x00485C21, 0x00485C21 + 2);
    PatchNop(0x00485C32, 0x00485C32 + 2);

    // Monster Magnet fix on static enemies
    PatchNop(0x0096C554, 0x0096C554 + 4);

    // Allow Special Characters (including ñ, á, é, í, ó, ú)
    // TranslateMessage (0x7F -> 0xFF)
    Patch1(0x009E7E77 + 2, 0xFF);

    // IME
    PatchNop(0x009E85FC, 0x009E85FC + 2);

    // OnGroupMessage
    PatchNop(0x00531EE8, 0x00531EE8 + 9);
    PatchNop(0x00531EFF, 0x00531EFF + 3);

    // OnKey
    PatchNop(0x008D54A6, 0x008D54A6 + 9);
    PatchNop(0x008D54BD, 0x008D54BD + 3);

    // OnChat
    PatchNop(0x00937225, 0x00937225 + 9);
    PatchNop(0x00937249, 0x00937249 + 3);

    // Allow Character Name
    PatchNop(0x007A015D, 0x007A015D + 2);

    // Allow Paste
    PatchNop(0x004CAE7D, 0x004CAE7D + 2);
    Patch1(0x004CAE8F, 0xEB);
}
