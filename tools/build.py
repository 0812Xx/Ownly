#!/usr/bin/env python3
"""Ownly 打包工具：src/ 模組 -> 單一 app.js（+ app.js.txt）。

用法（喺項目根目錄）：
  python3 tools/build.py           打包 + 語法檢查
  python3 tools/build.py --check   只檢查 app.js / app.js.txt 係咪最新打包結果；
                                   唔最新（改咗模組未打包，或者手改咗 app.js）
                                   就以非零 exit code 擋住交付／push。

規則：src/*.js 係唯一可改源碼。app.js 係自動生成，唔准手改。
改完任何模組，必須跑一次打包先可以交付去 PC 或 push GitHub。
"""
import hashlib
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "src"


def module_names():
    names = [ln.strip() for ln in (SRC / "modules.txt").read_text().splitlines() if ln.strip()]
    if not names:
        sys.exit("src/modules.txt 係空嘅，唔可以打包")
    for name in names:
        if not (SRC / name).is_file():
            sys.exit(f"模組唔存在：src/{name}")
    return names


def bundle_bytes():
    names = module_names()
    body = b"".join((SRC / n).read_bytes() for n in names)
    digest = hashlib.sha256(body).hexdigest()[:16]
    header = (
        "/* ============================================================\n"
        "   Ownly app.js —— 自動生成檔案，唔准手改！\n"
        "   源碼喺 src/ 入面按模組拆開（清單見 src/modules.txt）。\n"
        "   改完模組要跑：python3 tools/build.py\n"
        f"   模組：{', '.join(names)}\n"
        f"   源碼 sha256（前16位）：{digest}\n"
        "   ============================================================ */\n"
    ).encode()
    return header + body


def syntax_check(path):
    result = subprocess.run(["node", "--check", str(path)], capture_output=True, text=True)
    if result.returncode != 0:
        sys.exit(f"語法檢查失敗（{path.name}）：\n{result.stderr.strip()}")


def main():
    check_only = "--check" in sys.argv[1:]
    expected = bundle_bytes()
    app_js = ROOT / "app.js"
    app_txt = ROOT / "app.js.txt"
    if check_only:
        stale = [p.name for p in (app_js, app_txt)
                 if not p.is_file() or p.read_bytes() != expected]
        if stale:
            sys.exit(
                "打包檔唔係最新（" + "、".join(stale) + " 同 src/ 模組唔一致）。"
                "可能改咗模組未打包，或者手改咗 app.js。"
                "請先跑 python3 tools/build.py，唔好直接交付／push。"
            )
        syntax_check(app_js)
        print("check OK：app.js / app.js.txt 係最新打包結果，語法通過")
        return
    app_js.write_bytes(expected)
    app_txt.write_bytes(expected)
    syntax_check(app_js)
    print(f"打包完成：{len(module_names())} 個模組 -> app.js + app.js.txt"
          f"（{len(expected)} bytes），語法通過")


if __name__ == "__main__":
    main()
