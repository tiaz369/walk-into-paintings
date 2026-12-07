#!/usr/bin/env bash
# 走进名画 · 安装浏览器检查要用的 axe-core 和 Lighthouse，以及字体检查要用的 fonttools
# （都装到仓库外面的缓存文件夹，不加进仓库依赖），然后检查中文字体和中文换行。
# 用法：bash tools/verify_setup.sh
# Playwright 和 Chromium 用电脑上已经装好的（require('playwright')）。
# 最后一步是 tools/check_zh_font.py：网站用到的汉字都要在 zh-serif.woff2 里，CSS 里不能有 text-wrap: pretty / balance。
# 有问题时这个脚本以 FAIL 结束（退出码不是 0），并列出缺的字或有问题的 CSS。
set -euo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
DIR="${WIP_VERIFY_CACHE:-$HOME/.cache/walk-into-paintings-verify}"
mkdir -p "$DIR"
cd "$DIR"
[ -f package.json ] || echo '{"private":true}' > package.json
npm install --no-audit --no-fund --silent axe-core@4.10.2 lighthouse@12.2.1
[ -d "$DIR/py/fontTools" ] || pip3 install -q --target "$DIR/py" fonttools brotli
echo "装好了：$DIR"
python3 "$REPO/tools/check_zh_font.py" "$DIR/py"
