# FTW's mark: Planbandet

The word FTW over a band of the next twelve hours. The band has 48 quarters:
gold where the battery gives, blue where it stores, empty where it rests.
It is the same picture as the plan in the apps.

Every file here comes from `make.py`. Change the numbers there and run it:

    uv run --with pillow python brand/make.py

It needs Google Chrome (set `CHROME` if it lives elsewhere). Copy the output
into the other repositories; do not draw the mark by hand anywhere else.

## Files

| File | Use |
|---|---|
| `svg/ftw-mark.svg` | The mark on dark ground. |
| `svg/ftw-mark-paper.svg` | The mark on light ground. |
| `svg/ftw-mark-auto.svg` | Follows the reader's light or dark setting. |
| `svg/ftw-mark-mono-*.svg` | One colour, for print. |
| `svg/ftw-icon.svg` | The icon, 64 px and up, with its own rounded corners. |
| `svg/ftw-icon-bleed.svg` | The same icon, square, for platforms that round it. |
| `svg/ftw-icon-small.svg` | 32 to 48 px: the word and two pills. |
| `svg/ftw-icon-tiny.svg` | 16 px, the browser tab: the band alone. |
| `svg/ftw-logo-card.svg` | A wide card, for listings that ask for a logo. |
| `svg/ftw-social.svg` | 1200 × 630 link preview. |
| `png/` | The same pictures as PNG, at the sizes the products ship. |
| `platform/ios/` | Icon Composer layers for the iPhone and Watch icons. |
| `platform/android/` | Launcher and About drawables. |

## Rules

- The word comes first. The band sits under it, never above.
- Gold gives, blue stores. Do not swap or add colours.
- The icon stays on the dark ground, `#05080F`, in light and dark looks.
- Below 64 px use the small icon, and at 16 px the tiny one.
- Do not stretch, outline or rotate the mark.

## Colours

| | Dark | Light |
|---|---|---|
| Ground | `#05080F` | `#F5F6F8` |
| Word | `#EEF3FF` | `#0A0F1A` |
| Gives | `#FFB000` | `#A35700` |
| Stores | `#18D9FF` | `#00739A` |
