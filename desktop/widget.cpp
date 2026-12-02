#define UNICODE
#define _UNICODE
#define WIN32_LEAN_AND_MEAN
#undef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <ole2.h>
#include <shellapi.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <strsafe.h>
#include <stdio.h>
#include <wchar.h>
#include "WebView2.h"
#include "widget-assets.h"

static constexpr wchar_t origin[] = L"https://marker-widget.example/";
static constexpr wchar_t widgetUrl[] = L"https://marker-widget.example/widget.html?desktop=1";
static constexpr wchar_t runtimeSite[] = L"https://developer.microsoft.com/microsoft-edge/webview2/consumer/";
static constexpr wchar_t windowClass[] = L"MarkerTraderWidgetStudio2";
static constexpr wchar_t registryPath[] = L"Software\\MarkerTrader\\Widget";
static constexpr UINT dragMessage = WM_APP + 1;
static constexpr UINT newMessage = WM_APP + 2;
static HINSTANCE instance;
static HWND window;
static HBRUSH darkBrush;
static ICoreWebView2Environment *environment;
static ICoreWebView2Controller *controller;
static ICoreWebView2 *web;
static wchar_t profilePath[MAX_PATH];
static bool startupFailed = false;

static void showError(const wchar_t *message, bool offerRuntime = false) {
    if (startupFailed || !window) return;
    startupFailed = true;
    if (offerRuntime) {
        if (MessageBoxW(window, message, L"Marker Trader Widget", MB_YESNO | MB_ICONINFORMATION) == IDYES) {
            ShellExecuteW(window, L"open", runtimeSite, nullptr, nullptr, SW_SHOWNORMAL);
        }
    } else {
        MessageBoxW(window, message, L"Marker Trader Widget", MB_OK | MB_ICONERROR);
    }
    PostMessageW(window, WM_CLOSE, 0, 0);
}

static bool isAppUri(const wchar_t *uri) {
    return uri && wcsncmp(uri, origin, ARRAYSIZE(origin) - 1) == 0;
}

struct ResourceView {
    const BYTE *bytes;
    DWORD length;
};

static ResourceView resource(int id) {
    HRSRC found = FindResourceW(instance, MAKEINTRESOURCEW(id), RT_RCDATA);
    if (!found) return {nullptr, 0};
    HGLOBAL loaded = LoadResource(instance, found);
    return {static_cast<const BYTE *>(LockResource(loaded)), SizeofResource(instance, found)};
}

static bool ensureDirectory(const wchar_t *path) {
    if (CreateDirectoryW(path, nullptr)) return true;
    return GetLastError() == ERROR_ALREADY_EXISTS &&
           (GetFileAttributesW(path) & FILE_ATTRIBUTE_DIRECTORY) != 0;
}

static bool fileMatches(const wchar_t *path, ResourceView view) {
    HANDLE file = CreateFileW(path, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_DELETE,
                              nullptr, OPEN_EXISTING, FILE_ATTRIBUTE_NORMAL, nullptr);
    if (file == INVALID_HANDLE_VALUE) return false;
    LARGE_INTEGER length;
    bool matches = GetFileSizeEx(file, &length) && length.QuadPart == view.length;
    BYTE chunk[4096];
    DWORD offset = 0;
    while (matches && offset < view.length) {
        DWORD count = 0;
        DWORD remaining = view.length - offset;
        DWORD needed = remaining < sizeof(chunk) ? remaining : static_cast<DWORD>(sizeof(chunk));
        matches = ReadFile(file, chunk, needed, &count, nullptr) && count == needed &&
                  memcmp(chunk, view.bytes + offset, count) == 0;
        offset += count;
    }
    CloseHandle(file);
    return matches;
}

static bool installResource(const wchar_t *dir, const wchar_t *name, int resourceId, wchar_t *target) {
    ResourceView view = resource(resourceId);
    if (!view.bytes || FAILED(StringCchPrintfW(target, MAX_PATH, L"%ls\\%ls", dir, name))) return false;
    if (fileMatches(target, view)) return true;
    wchar_t temporary[MAX_PATH];
    if (!GetTempFileNameW(dir, L"mtw", 0, temporary)) return false;
    HANDLE file = CreateFileW(temporary, GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, nullptr);
    DWORD count = 0;
    bool written = file != INVALID_HANDLE_VALUE && WriteFile(file, view.bytes, view.length, &count, nullptr) &&
                   count == view.length;
    if (file != INVALID_HANDLE_VALUE) CloseHandle(file);
    if (written && MoveFileExW(temporary, target, MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH)) return true;
    DeleteFileW(temporary);
    // Another instance may have published and loaded exactly this loader concurrently.
    return fileMatches(target, view);
}

static HMODULE loadRedistributable() {
    wchar_t base[MAX_PATH], appDir[MAX_PATH], runtimeDir[MAX_PATH], dll[MAX_PATH], license[MAX_PATH];
    if (FAILED(SHGetFolderPathW(nullptr, CSIDL_LOCAL_APPDATA, nullptr, SHGFP_TYPE_CURRENT, base)) ||
        FAILED(StringCchPrintfW(appDir, MAX_PATH, L"%ls\\MarkerTrader", base)) ||
        FAILED(StringCchPrintfW(profilePath, MAX_PATH, L"%ls\\WebViewProfile", appDir)) ||
        FAILED(StringCchPrintfW(runtimeDir, MAX_PATH, L"%ls\\Loader-%ls", appDir, sdkVersion)) ||
        !ensureDirectory(appDir) || !ensureDirectory(runtimeDir) || !ensureDirectory(profilePath)) return nullptr;
    if (!installResource(runtimeDir, L"WebView2Loader.dll", idLoader, dll) ||
        !installResource(runtimeDir, L"LICENSE-WebView2.txt", idLicense, license) ||
        !installResource(runtimeDir, L"NOTICE-WebView2.txt", idNotice, license)) return nullptr;
    return LoadLibraryExW(dll, nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32 | LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR);
}

template<typename Interface, const IID *interfaceId>
class StaticHandler : public Interface {
public:
    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID requested, void **out) override {
        if (!out) return E_POINTER;
        *out = nullptr;
        if (!IsEqualIID(requested, IID_IUnknown) && !IsEqualIID(requested, *interfaceId)) return E_NOINTERFACE;
        *out = static_cast<Interface *>(this);
        AddRef();
        return S_OK;
    }
    // All handler instances have static lifetime. WebView2 may retain them until shutdown.
    ULONG STDMETHODCALLTYPE AddRef() override { return 2; }
    ULONG STDMETHODCALLTYPE Release() override { return 1; }
};

static class Assets : public StaticHandler<ICoreWebView2WebResourceRequestedEventHandler,
                                          &IID_ICoreWebView2WebResourceRequestedEventHandler> {
    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2 *, ICoreWebView2WebResourceRequestedEventArgs *args) override {
        ICoreWebView2WebResourceRequest *request = nullptr;
        wchar_t *uri = nullptr;
        if (FAILED(args->get_Request(&request))) return S_OK;
        request->get_Uri(&uri);
        request->Release();
        if (!isAppUri(uri)) {
            CoTaskMemFree(uri);
            return S_OK;
        }
        wchar_t *path = uri + ARRAYSIZE(origin) - 1;
        path[wcscspn(path, L"?#")] = 0;
        const EmbeddedAsset *asset = nullptr;
        for (const auto &entry : widgetAssets) {
            if (wcscmp(entry.path, path) == 0) { asset = &entry; break; }
        }
        CoTaskMemFree(uri);
        IStream *content = nullptr;
        if (asset) {
            ResourceView file = resource(asset->id);
            if (file.bytes) content = SHCreateMemStream(file.bytes, file.length);
        }
        ICoreWebView2WebResourceResponse *response = nullptr;
        const wchar_t *headers = content ? asset->headers : L"Content-Type: text/plain\r\nCache-Control: no-store";
        HRESULT hr = environment->CreateWebResourceResponse(content, content ? 200 : 404,
                                                            content ? L"OK" : L"Not Found", headers, &response);
        if (content) content->Release();
        if (SUCCEEDED(hr)) {
            args->put_Response(response);
            response->Release();
        }
        return S_OK;
    }
} assetHandler;

static class Navigations : public StaticHandler<ICoreWebView2NavigationStartingEventHandler,
                                                &IID_ICoreWebView2NavigationStartingEventHandler> {
    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2 *, ICoreWebView2NavigationStartingEventArgs *args) override {
        wchar_t *uri = nullptr;
        args->get_Uri(&uri);
        if (!isAppUri(uri)) args->put_Cancel(TRUE);
        CoTaskMemFree(uri);
        return S_OK;
    }
} navigationHandler;

static class NewWindows : public StaticHandler<ICoreWebView2NewWindowRequestedEventHandler,
                                               &IID_ICoreWebView2NewWindowRequestedEventHandler> {
    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2 *, ICoreWebView2NewWindowRequestedEventArgs *args) override {
        args->put_Handled(TRUE);
        BOOL userInitiated = FALSE;
        wchar_t *uri = nullptr;
        args->get_IsUserInitiated(&userInitiated);
        args->get_Uri(&uri);
        if (userInitiated && uri &&
            ((wcsncmp(uri, L"https://", 8) == 0 && !isAppUri(uri)) ||
             wcscmp(uri, L"mailto:kamphon203@gmail.com") == 0))
            ShellExecuteW(window, L"open", uri, nullptr, nullptr, SW_SHOWNORMAL);
        CoTaskMemFree(uri);
        return S_OK;
    }
} newWindowHandler;

static void resizeLogical(int width, int height) {
    UINT dpi = GetDpiForWindow(window);
    SetWindowPos(window, nullptr, 0, 0, MulDiv(width, dpi, 96), MulDiv(height, dpi, 96),
                 SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE);
}

static void newInstance() {
    wchar_t executable[MAX_PATH];
    DWORD size = GetModuleFileNameW(nullptr, executable, MAX_PATH);
    if (!size || size >= MAX_PATH) return;
    STARTUPINFOW startup{sizeof(STARTUPINFOW)};
    PROCESS_INFORMATION info{};
    if (CreateProcessW(executable, nullptr, nullptr, nullptr, FALSE, 0, nullptr, nullptr, &startup, &info)) {
        CloseHandle(info.hThread);
        CloseHandle(info.hProcess);
    }
}

static class Messages : public StaticHandler<ICoreWebView2WebMessageReceivedEventHandler,
                                             &IID_ICoreWebView2WebMessageReceivedEventHandler> {
    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2 *, ICoreWebView2WebMessageReceivedEventArgs *args) override {
        wchar_t *source = nullptr, *command = nullptr;
        args->get_Source(&source);
        bool trusted = isAppUri(source);
        CoTaskMemFree(source);
        if (!trusted || !window || FAILED(args->TryGetWebMessageAsString(&command))) return S_OK;
        if (wcscmp(command, L"drag") == 0) PostMessageW(window, dragMessage, 0, 0);
        else if (wcscmp(command, L"close") == 0) PostMessageW(window, WM_CLOSE, 0, 0);
        else if (wcscmp(command, L"minimize") == 0) ShowWindow(window, SW_MINIMIZE);
        else if (wcscmp(command, L"new") == 0) PostMessageW(window, newMessage, 0, 0);
        else if (wcscmp(command, L"topmost:on") == 0 || wcscmp(command, L"topmost:off") == 0) {
            SetWindowPos(window, wcscmp(command, L"topmost:on") == 0 ? HWND_TOPMOST : HWND_NOTOPMOST,
                         0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
        } else if (wcsncmp(command, L"size:", 5) == 0) {
            int width = 0, height = 0;
            wchar_t extra;
            if (swscanf(command + 5, L"%dx%d%lc", &width, &height, &extra) == 2 &&
                width >= 260 && width <= 1100 && height >= 150 && height <= 1000) resizeLogical(width, height);
        }
        CoTaskMemFree(command);
        return S_OK;
    }
} messageHandler;

static void layout() {
    if (!window || !controller) return;
    RECT bounds;
    GetClientRect(window, &bounds);
    controller->put_Bounds(bounds);
}

static class ControllerReady : public StaticHandler<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler,
                                                    &IID_ICoreWebView2CreateCoreWebView2ControllerCompletedHandler> {
    HRESULT STDMETHODCALLTYPE Invoke(HRESULT result, ICoreWebView2Controller *created) override {
        if (!window) return S_OK;
        if (FAILED(result) || !created || FAILED(created->get_CoreWebView2(&web))) {
            showError(L"Could not open the widget window. Please update Microsoft Edge WebView2 Runtime.");
            return S_OK;
        }
        controller = created;
        controller->AddRef();
        EventRegistrationToken token;
        if (FAILED(web->AddWebResourceRequestedFilter(L"https://marker-widget.example/*", COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL)) ||
            FAILED(web->add_WebResourceRequested(&assetHandler, &token)) ||
            FAILED(web->add_NavigationStarting(&navigationHandler, &token)) ||
            FAILED(web->add_NewWindowRequested(&newWindowHandler, &token)) ||
            FAILED(web->add_WebMessageReceived(&messageHandler, &token))) {
            showError(L"Could not initialize the packaged widget.");
            return S_OK;
        }
        ICoreWebView2Settings *settings = nullptr;
        if (SUCCEEDED(web->get_Settings(&settings))) {
            settings->put_AreDevToolsEnabled(FALSE);
            settings->put_IsStatusBarEnabled(FALSE);
            settings->put_AreDefaultContextMenusEnabled(FALSE);
            settings->put_AreHostObjectsAllowed(FALSE);
            settings->put_IsWebMessageEnabled(TRUE);
            settings->Release();
        }
        layout();
        controller->put_IsVisible(TRUE);
        if (FAILED(web->Navigate(widgetUrl))) showError(L"Could not load the packaged widget.");
        return S_OK;
    }
} controllerReady;

static class EnvironmentReady : public StaticHandler<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler,
                                                     &IID_ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler> {
    HRESULT STDMETHODCALLTYPE Invoke(HRESULT result, ICoreWebView2Environment *created) override {
        if (!window) return S_OK;
        if (FAILED(result) || !created) {
            showError(L"Marker Trader needs the Microsoft Edge WebView2 Runtime. Open the official Microsoft download page?", true);
            return S_OK;
        }
        environment = created;
        environment->AddRef();
        if (FAILED(environment->CreateCoreWebView2Controller(window, &controllerReady)))
            showError(L"Could not start WebView2. Close other widget windows and try again.");
        return S_OK;
    }
} environmentReady;

static RECT initialPosition() {
    UINT dpi = GetDpiForSystem();
    int width = MulDiv(440, dpi, 96), height = MulDiv(340, dpi, 96);
    RECT area;
    SystemParametersInfoW(SPI_GETWORKAREA, 0, &area, 0);
    RECT r = {area.left + 40, area.top + 40, area.left + 40 + width, area.top + 40 + height};
    RECT saved;
    DWORD bytes = sizeof(saved);
    if (RegGetValueW(HKEY_CURRENT_USER, registryPath, L"WindowPosition", RRF_RT_REG_BINARY, nullptr, &saved, &bytes) == ERROR_SUCCESS &&
        bytes == sizeof(saved) && saved.right > saved.left && saved.bottom > saved.top &&
        saved.right - saved.left <= 3600 && saved.bottom - saved.top <= 3200 &&
        MonitorFromRect(&saved, MONITOR_DEFAULTTONULL)) r = saved;
    HWND other = FindWindowW(windowClass, nullptr);
    RECT prior;
    if (other && GetWindowRect(other, &prior)) {
        OffsetRect(&r, prior.left - r.left + 26, prior.top - r.top + 26);
        if (!MonitorFromRect(&r, MONITOR_DEFAULTTONULL)) {
            OffsetRect(&r, area.left + 40 - r.left, area.top + 40 - r.top);
        }
    }
    return r;
}

static LRESULT CALLBACK windowProcedure(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
    switch (msg) {
    case WM_SIZE:
        layout();
        return 0;
    case WM_MOVE:
        if (controller) controller->NotifyParentWindowPositionChanged();
        return 0;
    case WM_DPICHANGED: {
        RECT *r = reinterpret_cast<RECT *>(lp);
        SetWindowPos(hwnd, nullptr, r->left, r->top, r->right - r->left, r->bottom - r->top,
                     SWP_NOACTIVATE | SWP_NOZORDER);
        layout();
        return 0;
    }
    case dragMessage:
        if (GetAsyncKeyState(VK_LBUTTON) & 0x8000) {
            ReleaseCapture();
            SendMessageW(hwnd, WM_NCLBUTTONDOWN, HTCAPTION, GetMessagePos());
        }
        return 0;
    case newMessage:
        newInstance();
        return 0;
    case WM_SETFOCUS:
        if (controller) controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
        return 0;
    case WM_PAINT: {
        PAINTSTRUCT ps;
        HDC dc = BeginPaint(hwnd, &ps);
        FillRect(dc, &ps.rcPaint, darkBrush);
        if (!web) {
            RECT r;
            GetClientRect(hwnd, &r);
            SetBkMode(dc, TRANSPARENT);
            SetTextColor(dc, RGB(230, 241, 235));
            DrawTextW(dc, L"Marker Trader", -1, &r, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
        }
        EndPaint(hwnd, &ps);
        return 0;
    }
    case WM_CLOSE: {
        RECT r;
        if (!IsIconic(hwnd) && GetWindowRect(hwnd, &r))
            RegSetKeyValueW(HKEY_CURRENT_USER, registryPath, L"WindowPosition", REG_BINARY, &r, sizeof(r));
        DestroyWindow(hwnd);
        return 0;
    }
    case WM_DESTROY:
        window = nullptr;
        if (controller) controller->Close();
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd, msg, wp, lp);
}

int WINAPI WinMain(HINSTANCE currentInstance, HINSTANCE, LPSTR, int) {
    instance = currentInstance;
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    if (FAILED(CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED))) return 1;
    HMODULE loader = loadRedistributable();
    if (!loader) {
        MessageBoxW(nullptr, L"Could not prepare the WebView2 loader or the widget profile inside LocalAppData.",
                    L"Marker Trader Widget", MB_ICONERROR);
        CoUninitialize();
        return 1;
    }
    darkBrush = CreateSolidBrush(RGB(18, 22, 21));
    WNDCLASSW wc{};
    wc.lpfnWndProc = windowProcedure;
    wc.hInstance = instance;
    wc.lpszClassName = windowClass;
    wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
    wc.hIcon = LoadIconW(instance, MAKEINTRESOURCEW(1));
    wc.hbrBackground = darkBrush;
    RegisterClassW(&wc);
    RECT r = initialPosition();
    window = CreateWindowExW(WS_EX_APPWINDOW, windowClass, L"Marker Trader Widget",
                             WS_POPUP | WS_SYSMENU | WS_MINIMIZEBOX | WS_CLIPCHILDREN,
                             r.left, r.top, r.right - r.left, r.bottom - r.top,
                             nullptr, nullptr, instance, nullptr);
    if (!window) {
        FreeLibrary(loader);
        CoUninitialize();
        return 1;
    }
    ShowWindow(window, SW_SHOWNORMAL);
    UpdateWindow(window);
    using CreateEnvironment = HRESULT(STDAPICALLTYPE *)(PCWSTR, PCWSTR, ICoreWebView2EnvironmentOptions *,
            ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler *);
    auto create = reinterpret_cast<CreateEnvironment>(GetProcAddress(loader, "CreateCoreWebView2EnvironmentWithOptions"));
    if (!create || FAILED(create(nullptr, profilePath, nullptr, &environmentReady)))
        showError(L"Marker Trader needs the Microsoft Edge WebView2 Runtime. Open the official Microsoft download page?", true);
    MSG msg{};
    while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    if (web) web->Release();
    if (controller) controller->Release();
    if (environment) environment->Release();
    DeleteObject(darkBrush);
    CoUninitialize();
    // WebView2Loader may still have runtime callbacks queued as the process exits.
    return 0;
}
