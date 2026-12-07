#!/usr/bin/env python3
# =====================================================================
# 走进名画 · 中文字体和中文换行检查（tools/verify_setup.sh 会运行它）
#
# 1. 网站所有 .json / .js / .html 里用到的汉字和中文标点，都必须在 assets/fonts/zh-serif.woff2 里。
#    缺字就 FAIL，并列出缺的字。修法：重新生成字体（见下面），再运行这个检查。
#      python3 tools/zh_font_chars.py . chars.txt
#      python3 tools/zh_font_build.py <fonttools 所在目录> chars.txt <noto-serif-sc 的 files 目录> <临时目录> assets/fonts/zh-serif.woff2
# 2. CSS 里不允许 text-wrap: pretty 或 balance（Safari 等浏览器会让中文提前换行，右边空一大块）。
#
# 用法：python3 tools/check_zh_font.py [fonttools 所在目录]
# 需要 fonttools 和 brotli（tools/verify_setup.sh 会装到仓库外面的缓存文件夹）。没有问题时退出码 0，有问题时 1。
# =====================================================================
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(ROOT, 'assets', 'fonts', 'zh-serif.woff2')
SKIP_DIRS = ('/.git', '/originals', '/vendor', '/verify-reports', '/node_modules', '/render-walkin/input', '/render-walkin/output')
SKIP_FILES = ('zh_font_chars.py', 'check_zh_font.py')   # 这两个脚本里写着字符范围本身，不是网站上的字


def is_zh(c):   # 和 tools/zh_font_chars.py 用同样的范围
    return '⺀' <= c <= '鿿' or '　' <= c <= '〿' or '＀' <= c <= '￯' or c in '“”‘’…—·'


def site_chars():
    used = {}
    for d, _, fs in os.walk(ROOT):
        if any(s in d for s in SKIP_DIRS):
            continue
        for f in fs:
            if f in SKIP_FILES or not f.endswith(('.json', '.js', '.html', '.py')):
                continue
            p = os.path.join(d, f)
            try:
                t = open(p, encoding='utf-8').read()
            except Exception:
                continue
            for c in t:
                if is_zh(c):
                    used.setdefault(c, os.path.relpath(p, ROOT))
    return used


def check_font(fonttools_dir):
    if fonttools_dir:
        sys.path.insert(0, fonttools_dir)
    try:
        from fontTools.ttLib import TTFont
    except ImportError:
        print('FAIL  没有 fonttools：先运行 bash tools/verify_setup.sh（或 pip install fonttools brotli）')
        return False
    have = set(TTFont(FONT).getBestCmap().keys())
    used = site_chars()
    miss = sorted(c for c in used if ord(c) not in have)
    if miss:
        print(f'FAIL  中文字体缺 {len(miss)} 个字（这些字会用别的字体显示，看起来不一样）：' + ''.join(miss))
        for c in miss[:20]:
            print(f'        {c}  第一次出现在 {used[c]}')
        print('      修法：重新生成 assets/fonts/zh-serif.woff2（见这个脚本开头的说明），再运行检查。')
        return False
    print(f'PASS  网站用到的 {len(used)} 个汉字和中文标点，都在 zh-serif.woff2 里')
    return True


def check_css():
    bad = []
    for d, _, fs in os.walk(os.path.join(ROOT, 'assets')):
        if '/vendor' in d:
            continue
        for f in fs:
            if not f.endswith('.css'):
                continue
            p = os.path.join(d, f)
            css = re.sub(r'/\*.*?\*/', lambda m: '\n' * m.group(0).count('\n'), open(p, encoding='utf-8').read(), flags=re.S)   # 去掉注释，保留行号
            for i, line in enumerate(css.split('\n'), 1):
                if re.search(r'text-wrap(-style)?\s*:\s*(pretty|balance)', line):
                    bad.append(f'{os.path.relpath(p, ROOT)}:{i}  {line.strip()[:120]}')
    if bad:
        print('FAIL  CSS 里用了 text-wrap: pretty / balance（Safari 会让中文提前换行），改成 text-wrap: wrap：')
        for b in bad:
            print('        ' + b)
        return False
    print('PASS  CSS 里没有 text-wrap: pretty / balance')
    return True


if __name__ == '__main__':
    ok = check_font(sys.argv[1] if len(sys.argv) > 1 else None)
    ok = check_css() and ok
    sys.exit(0 if ok else 1)
