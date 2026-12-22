# Onda logo files

Use the complete wordmark at its original proportions. Leave half the width of the first letter clear on every side. The files have tight bounds, so add that space in the layout.

## Web

Use the SVG for sharp edges at any size. For a PNG fallback, [web/](web/) contains transparent files at 155 × 52, 310 × 104, 620 × 208 and 1240 × 416 pixels. For example, display the 310 px PNG at 155 CSS pixels on a 2× screen.

| Background or constraint | SVG |
| --- | --- |
| White or pale | [Violet and mint](onda.svg) |
| Dark navy | [White and mint](onda-reverse.svg) |
| One brand color | [Navy](onda-ink.svg) |
| Single color on a light field | [Black](onda-black.svg) |
| Single color on a dark field | [White](onda-white.svg) |

The white variants need a dark background. Keep the wave opening transparent. Below 72 px wide, use the [May icon](may-icon.svg).

## Mark and avatars

The mark is the wave, the first letter of the wordmark. Use it alone only where the wordmark does not fit: a square account picture, or an icon beside the written name "Onda".

| Use | File |
| --- | --- |
| Mark on white or pale | [Violet and mint](onda-mark.svg), [512 px PNG](web/onda-mark-512.png) |
| Mark on violet or dark navy | [White and mint](onda-mark-reverse.svg), [512 px PNG](web/onda-mark-reverse-512.png) |
| Square account picture | [On violet](avatar/onda-avatar.svg), as PNG at [512](avatar/onda-avatar-512.png) and [1024](avatar/onda-avatar-1024.png) px |
| Square account picture on a site with a dark page | [On white](avatar/onda-avatar-light.svg), as PNG at [512](avatar/onda-avatar-light-512.png) and [1024](avatar/onda-avatar-light-1024.png) px |
| Link preview, 1280 × 640 | [Wordmark on violet](social/onda-social.svg), as [PNG](social/onda-social-1280x640.png) |

The account pictures fill the square, so a site may round the corners or cut a circle. The mark takes 56% of the width. Do not put the wordmark in a square: it is unreadable at 48 px.

Inside the product, the small icon stays the [May icon](may-icon.svg).

## Print

Place the vector PDF in the layout and scale proportionally. Each file has a transparent background, no fonts and no raster content.

| Use | File |
| --- | --- |
| Full color on white stock | [Process color](print/onda-cmyk.pdf) |
| Dark printed field on white stock | [Reverse](print/onda-reverse-cmyk.pdf) |
| Black only | [100% K](print/onda-black-k.pdf) |
| White knockout on a dark printed field | [Knockout](print/onda-white-knockout.pdf) |

The process files use DeviceCMYK. Starting values from macOS Generic CMYK, rounded to whole percentages in C/M/Y/K order, are 79/61/0/0 for violet, 67/0/37/0 for mint and 38/0/22/0 for light mint. Confirm the paper, press profile and proof with the printer. Supply the SVG originals for a new conversion if needed.

White is unprinted paper (0/0/0/0). The knockout file looks blank in a white viewer. Place it over the dark field and keep overprint off. Printing white ink on colored stock requires a separate spot plate from the printer.
