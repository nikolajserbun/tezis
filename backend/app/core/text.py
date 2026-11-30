from __future__ import annotations

import html
import re

# Telegram's HTML mode supports only a small subset of tags. Keep our own
# formatting, escape everything else (including malformed provider output).
_ALLOWED_TAG_RE = re.compile(
    r"</?(?:b|strong|i|em|u|s|code|pre|a)(?:\s+[^<>]*)?/?>",
    re.IGNORECASE,
)

# Shared language rule for every model call: Russian output, no random English
# or Latin letters inside Russian words. Proper names and URLs stay as-is.
RUSSIAN_STYLE_RULE = (
    "Язык ответа — русский, если пользователь явно не попросил другой. "
    "Не вставляй английские слова и фразы в русский текст и не пиши русские слова "
    "транслитом: переводи их на русский (например, «engagement» → «вовлечённость»). "
    "Латиницу оставляй только для имён брендов, названий продуктов, ссылок, e-mail "
    "и общепринятых аббревиатур (SMM, SEO, Telegram, Instagram, VK, YouTube). "
    "Никогда не смешивай латиницу и кириллицу внутри одного слова."
)

# Latin letters that look identical to Cyrillic ones. Models sometimes emit
# them inside Russian words ("пoст", "cтaтья"), which looks like a typo.
_CONFUSABLES = {
    "A": "А",
    "B": "В",
    "C": "С",
    "E": "Е",
    "H": "Н",
    "K": "К",
    "M": "М",
    "O": "О",
    "P": "Р",
    "T": "Т",
    "X": "Х",
    "Y": "У",
    "a": "а",
    "c": "с",
    "e": "е",
    "h": "н",
    "k": "к",
    "m": "м",
    "o": "о",
    "p": "р",
    "t": "т",
    "x": "х",
    "y": "у",
}
_HOMOGLYPHS = str.maketrans(_CONFUSABLES)
_WORD_RE = re.compile(r"[A-Za-zА-Яа-яЁё]+")


def _is_cyrillic(char: str) -> bool:
    return "А" <= char <= "я" or char in "Ёё"


def fix_mixed_script(value: str) -> str:
    """Repair words where Latin homoglyphs slipped into Cyrillic text.

    Only fully confusable words are touched: "Telegram-канал", "SMM" and URLs
    keep their Latin letters, while "пoст" becomes "пост".
    """

    def repair(match: re.Match[str]) -> str:
        word = match.group(0)
        latin = [char for char in word if char.isascii() and char.isalpha()]
        has_cyrillic = any(_is_cyrillic(char) for char in word)
        if not latin or not has_cyrillic:
            return word
        if any(char not in _CONFUSABLES for char in latin):
            return word
        return word.translate(_HOMOGLYPHS)

    return _WORD_RE.sub(repair, value)


def esc(value: object) -> str:
    """Escape a value that is inserted into Telegram HTML markup."""
    return html.escape(str(value), quote=False)


def safe_html(value: object) -> str:
    """Keep allowlisted markup, escape all other HTML from dynamic text."""
    text = html.unescape(str(value))
    parts: list[str] = []
    position = 0
    for match in _ALLOWED_TAG_RE.finditer(text):
        parts.append(html.escape(text[position : match.start()], quote=False))
        parts.append(match.group(0))
        position = match.end()
    parts.append(html.escape(text[position:], quote=False))
    return "".join(parts)
