#include "CIL.h"
#include <cstdio>
#include <cstring>

enum RESMAN_PARAM {
	RC_AUTO_SERIALIZE = 0x1,
	RC_AUTO_SERIALIZE_NO_CACHE = 0x2,
	RC_NO_AUTO_SERIALIZE = 0x4,
	RC_DEFAULT_AUTO_SERIALIZE = 0x0,
	RC_AUTO_SERIALIZE_MASK = 0x7,
	RC_AUTO_REPARSE = 0x10,
	RC_NO_AUTO_REPARSE = 0x20,
	RC_DEFAULT_AUTO_REPARSE = 0x0,
	RC_AUTO_REPARSE_MASK = 0x30,
};

typedef void(__fastcall* CWvsApp__InitializeResMan_t)(void*);

// Function Address (GMS v83)
auto CWvsApp__InitializeResMan = reinterpret_cast<CWvsApp__InitializeResMan_t>(0x009F7159);
auto PcCreateObject_IWzResMan = (void(__cdecl*)(void*, void*, void*))0x009FAF55;
auto PcCreateObject_IWzNameSpace = (void(__cdecl*)(void*, void*, void*))0x009FAFBA;
auto PcCreateObject_IWzFileSystem = (void(__cdecl*)(void*, void*, void*))0x009FB01F;
auto CWvsApp__Dir_BackSlashToSlash = (void(__cdecl*)(void*))0x009F95FE;
auto CWvsApp__Dir_upDir = (void(__cdecl*)(void*))0x009F9644;
auto bstr_constructor = (void(__fastcall*)(void*, void*, void*))0x00406301;
auto IWzFileSystem__Init = (void*(__fastcall*)(void*, void*, void*))0x009F7964;
auto IWZNameSpace__Mount = (void*(__fastcall*)(void*, void*, void*, void*, void*))0x009F790A;

// DWORD Address (GMS v83)
auto g_rm = (void**)0x00BF14E8;
auto g_root = (void**)0x00BF14E0;
auto pNameSpace = 0x00BF0CD0;

// Disable Restrictions
#pragma optimize("", off)

BOOL Hook_InitializeResMan(BOOL bEnable) {

	CWvsApp__InitializeResMan_t Hook = [](void*) {

		// Generic
		void* pData = nullptr;
		void* pFileSystem = nullptr;
		void* pUnkOuter = 0;
		void* nPriority = 0;
		void* sPath;

		// Resman
		PcCreateObject_IWzResMan(L"ResMan", g_rm, pUnkOuter);

		void* pIWzResMan_Instance = *g_rm;
		auto IWzResMan__SetResManParam = *(void(__stdcall**)(void*, int, int, int))((*(int*)pIWzResMan_Instance) + 20);
		IWzResMan__SetResManParam(pIWzResMan_Instance, RC_AUTO_REPARSE | RC_AUTO_SERIALIZE, -1, -1);

		// NameSpace
		PcCreateObject_IWzNameSpace(L"NameSpace", g_root, pUnkOuter);

		void* pIWzNameSpace_Instance = g_root;
		auto PcSetRootNameSpace = (void(__cdecl*)(void*, int))*(int*)pNameSpace;
		PcSetRootNameSpace(pIWzNameSpace_Instance, 1);

		// Game FileSystem
		PcCreateObject_IWzFileSystem(L"NameSpace#FileSystem", &pFileSystem, pUnkOuter);

		char sStartPath[MAX_PATH];
		GetModuleFileNameA(NULL, sStartPath, MAX_PATH);
		CWvsApp__Dir_BackSlashToSlash(sStartPath);
		CWvsApp__Dir_upDir(sStartPath);

		bstr_constructor(&sPath, pData, sStartPath);

		auto iGameFS = IWzFileSystem__Init(pFileSystem, pData, sPath);

		bstr_constructor(&sPath, pData, "/");

		auto mGameFS = IWZNameSpace__Mount(*g_root, pData, sPath, pFileSystem, nPriority);

		// Data FileSystem (ruta absoluta basada en la carpeta del ejecutable)
		PcCreateObject_IWzFileSystem(L"NameSpace#FileSystem", &pFileSystem, pUnkOuter);

		char sDataPath[MAX_PATH];
		size_t len = strlen(sStartPath);
		if (len > 0 && sStartPath[len - 1] == '/') {
			sprintf_s(sDataPath, sizeof(sDataPath), "%sData", sStartPath);
		} else {
			sprintf_s(sDataPath, sizeof(sDataPath), "%s/Data", sStartPath);
		}

		bstr_constructor(&sPath, pData, sDataPath);

		auto iDataFS = IWzFileSystem__Init(pFileSystem, pData, sPath);

		bstr_constructor(&sPath, pData, "/");

		auto mDataFS = IWZNameSpace__Mount(*g_root, pData, sPath, pFileSystem, nPriority);
	};

	return SetHook(bEnable, reinterpret_cast<void**>(&CWvsApp__InitializeResMan), Hook);
}

// Enable Restrictions
#pragma optimize("", on)
