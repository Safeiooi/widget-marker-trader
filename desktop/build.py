"""Build a portable Windows x64 widget from this checkout using Zig 0.13 + Python 3."""
import argparse
import hashlib
import json
import mimetypes
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tempfile
import urllib.request
import zipfile

SDK_VERSION = "1.0.2903.40"
SDK_SHA256 = "ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74"
SDK_URL = ("https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/"
           f"{SDK_VERSION}/microsoft.web.webview2.{SDK_VERSION}.nupkg")
DESKTOP = Path(__file__).resolve().parent
MIME = {
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json",
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".svg": "image/svg+xml",
    ".txt": "text/plain; charset=utf-8",
    ".woff": "font/woff", ".woff2": "font/woff2",
    ".webp": "image/webp", ".avif": "image/avif",
}


def web_assets(dist):
    # Ship local widget settings and all assets referenced dynamically by style/theme.
    # Dashboard entry points and website-only release artifacts stay outside the EXE.
    for path in sorted(dist.rglob("*")):
        name = path.relative_to(dist).as_posix()
        if not path.is_file() or name.split("/")[0] in {"downloads", "desktop", ".git"}:
            continue
        if name in {"index.html", "sw.js", "terminal.css", "terminal.mjs", "README.md", "PLAN.md"}:
            continue
        if path.suffix.lower() in {".zip", ".exe", ".tar", ".gz", ".md"}:
            continue
        if name.startswith(".") or path.is_symlink():
            continue
        yield name, path.resolve()


def checked_sdk(path, temporary):
    if path is None:
        path = temporary / "WebView2.nupkg"
        with urllib.request.urlopen(SDK_URL, timeout=90) as response, path.open("wb") as out:
            shutil.copyfileobj(response, out)
    if hashlib.sha256(path.read_bytes()).hexdigest() != SDK_SHA256:
        raise ValueError("WebView2 SDK package integrity check failed")
    with zipfile.ZipFile(path) as archive:
        for name in ["build/native/include/WebView2.h", "build/native/x64/WebView2Loader.dll",
                     "LICENSE.txt", "NOTICE.txt"]:
            archive.extract(name, temporary)
    include = temporary / "build/native/include"
    (include / "EventToken.h").write_text("#include <eventtoken.h>\n", encoding="ascii")
    return include


def icon_from_png(source, output):
    data = source.read_bytes()
    width, height = struct.unpack(">II", data[16:24])
    if width > 256 or height > 256:
        raise ValueError("Icon exceeds ICO dimensions")
    header = struct.pack("<HHH", 0, 1, 1)
    entry = struct.pack("<BBBBHHII", width % 256, height % 256, 0, 0, 1, 32, len(data), 22)
    output.write_bytes(header + entry + data)


def generate_resources(temporary, dist):
    def rc_path(path):
        return '"' + path.as_posix().replace('"', '""') + '"'

    def rc_name(label):
        return "L" + json.dumps(label, ensure_ascii=True)

    resources = ["1 ICON " + rc_path(temporary / "widget.ico"), """
1 VERSIONINFO
 FILEVERSION 2,0,0,0
 PRODUCTVERSION 2,0,0,0
 FILEOS 0x40004
 FILETYPE 1
BEGIN
 BLOCK "StringFileInfo"
 BEGIN
  BLOCK "040904b0"
  BEGIN
   VALUE "ProductName", "Marker Trader Widget"
   VALUE "CompanyName", "Safeiooi"
   VALUE "LegalCopyright", "Copyright (c) 2026 Safeiooi and Marker Trader contributors"
   VALUE "Comments", "https://github.com/Safeiooi | kamphon203@gmail.com"
   VALUE "FileDescription", "Marker Trader desktop price widget"
   VALUE "FileVersion", "2.0.0"
   VALUE "OriginalFilename", "MarkerTrader-Windows-x64.exe"
  END
 END
 BLOCK "VarFileInfo"
 BEGIN
  VALUE "Translation", 0x0409, 1200
 END
END"""]
    unique = [
        (101, temporary / "build/native/x64/WebView2Loader.dll"),
        (102, temporary / "LICENSE.txt"),
        (103, temporary / "NOTICE.txt"),
    ]
    for ident, path in unique:
        resources.append(f"{ident} RCDATA {rc_path(path)}")
    entries = [
        'struct EmbeddedAsset { const wchar_t *path; const wchar_t *headers; int id; };',
        f'static constexpr wchar_t sdkVersion[] = L"{SDK_VERSION}";',
        'static constexpr int idLoader = 101, idLicense = 102, idNotice = 103;',
        'static constexpr EmbeddedAsset widgetAssets[] = {',
    ]
    for ident, (name, path) in enumerate(web_assets(dist), 256):
        if not re.fullmatch(r"[\w./-]+", name, re.ASCII):
            raise ValueError(f"Resource name needs to be URL-safe: {name!r}")
        mime = MIME.get(path.suffix.lower()) or mimetypes.guess_type(name)[0] or "application/octet-stream"
        headers = "Content-Type: " + mime + "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff"
        entries.append(f"    {{{rc_name(name)}, {rc_name(headers)}, {ident}}},")
        resources.append(f"{ident} RCDATA {rc_path(path)}")
    entries.append("};")
    (temporary / "widget-assets.h").write_text("\n".join(entries) + "\n", encoding="utf-8")
    (temporary / "assets.rc").write_text("\n".join(resources) + "\n", encoding="utf-8")
    icon_from_png(dist / "icons/icon-192.png", temporary / "widget.ico")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=Path, default=DESKTOP.parent / "dist")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--zig", default="zig")
    parser.add_argument("--sdk", type=Path, help="Previously downloaded official, hash-verified SDK NuGet package")
    parser.add_argument("--work", type=Path, help="Directory for temporary build files")
    args = parser.parse_args()
    dist = args.dist.resolve()
    output = (args.output or dist / "downloads/MarkerTrader-Windows-x64.exe").resolve()
    if not (dist / "widget.html").is_file():
        raise FileNotFoundError(dist / "widget.html")
    if args.work:
        args.work.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="marker-widget-", dir=args.work) as build:
        temp = Path(build).resolve()
        include = checked_sdk(args.sdk, temp)
        generate_resources(temp, dist)
        subprocess.run([args.zig, "rc", "/nologo", "/fo", "assets.res", "assets.rc"], cwd=temp, check=True)
        binary = temp / "MarkerTrader-Windows-x64.exe"
        subprocess.run([
            args.zig, "c++", "-target", "x86_64-windows-gnu", "-std=c++17", "-Os",
            "-fno-exceptions", "-fno-rtti", "-nostdlib++", "-Wl,--subsystem,windows", "-s",
            "-I", str(include), "-I", str(temp),
            str(DESKTOP / "widget.cpp"), str(temp / "assets.res"),
            "-lole32", "-lshlwapi", "-lshell32", "-luser32", "-lgdi32", "-ladvapi32", "-luuid",
            "-o", str(binary),
        ], cwd=temp, check=True)
        output.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=output.parent, prefix=".marker-", delete=False) as partial:
            with binary.open("rb") as source:
                shutil.copyfileobj(source, partial)
            partial_path = Path(partial.name)
        os.replace(partial_path, output)
    print(f"{output}\n{output.stat().st_size:,} bytes\nSHA-256 {hashlib.sha256(output.read_bytes()).hexdigest()}")


if __name__ == "__main__":
    main()
