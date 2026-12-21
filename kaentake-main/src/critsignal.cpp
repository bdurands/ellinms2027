#include "pch.h"
#include "hook.h"

// ============================================================================
// Crit-signal packet patch
// ============================================================================
// Hooks COutPacket::Encode4(damage) inside TryDoingMeleeAttack,
// TryDoingShootAttack, and TryDoingMagicAttack so that critical hits are
// pre-encoded on the wire using (damage + 0x80000001). The server trusts the
// sign of the incoming damage instead of guessing crit-ness from hitDmgMax,
// fixing crit damage color for bystanders in v83.
// ============================================================================

namespace {
constexpr uintptr_t kMeleeEncodeSite = 0x00952B28; // call Encode4 inside TryDoingMeleeAttack's per-hit loop
constexpr uintptr_t kShootEncodeSite = 0x00955428; // call Encode4 inside TryDoingShootAttack's per-hit loop
constexpr uintptr_t kMagicEncodeSite = 0x0095705E; // call Encode4 inside TryDoingMagicAttack's per-hit loop
} // namespace

// COutPacket::Encode4(ulong)
static const int pEncode4Real = 0x004065A6;

// Melee: live walk pointer at the call site is EAX ([eax+0x3C] = crit flag).
void __declspec(naked) MeleeCritEncode4() {
    __asm {
        mov edx, [eax + 0x3C]
        test edx, edx
        jz no_crit
        mov edx, [esp + 4]
        add edx, 0x80000001
        mov [esp + 4], edx
    no_crit:
        jmp [pEncode4Real]
    }
}

// Shoot / Magic: live walk pointer at the call site is EDI ([edi+0x3C] = crit flag).
void __declspec(naked) RangedCritEncode4() {
    __asm {
        mov edx, [edi + 0x3C]
        test edx, edx
        jz no_crit
        mov edx, [esp + 4]
        add edx, 0x80000001
        mov [esp + 4], edx
    no_crit:
        jmp [pEncode4Real]
    }
}

void AttachCritSignalMod() {
    PatchCall(kMeleeEncodeSite, &MeleeCritEncode4);
    PatchCall(kShootEncodeSite, &RangedCritEncode4);
    PatchCall(kMagicEncodeSite, &RangedCritEncode4);
}
