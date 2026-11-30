# True Stats brand guidelines

**The mark:** a club crest whose off-centre point is a check mark: *true*. TS is cut out of it in jersey-block letters. One idea: honest football numbers, with the confidence of a club badge.

![Horizontal logo on dark](export/truestats-horizontal-white-1200.png)

## Logo versions

| Version | File | Use for |
| --- | --- | --- |
| Crest | `svg/truestats-symbol.svg` (black master), `svg/truestats-symbol-green.svg` | Profile pictures, app icon, anywhere square |
| Crest, small cut | `svg/truestats-symbol-small.svg` | **Below 48 px** (browser tab, tiny icons): bigger letters, heavier strokes |
| Horizontal | `svg/truestats-horizontal.svg`, `svg/truestats-horizontal-on-dark.svg` | Website header, banners, documents |
| Stacked | `svg/truestats-stacked.svg`, `svg/truestats-stacked-on-dark.svg` | Square-ish spaces, posters, merch |
| Wordmark | `svg/truestats-wordmark.svg` | Only where the crest already appears nearby |

The letters are real cut-outs: the background shows through them. Never fill them with a different colour.

## Colour

| Name | HEX | RGB | Use |
| --- | --- | --- | --- |
| True Green | `#2EE58A` | 46, 229, 138 | The crest on dark backgrounds, highlights, points |
| Pitch Night | `#0B1F17` | 11, 31, 23 | Main background; the crest on light backgrounds |
| Trophy Gold | `#F5C542` | 245, 197, 66 | Accent only: awards, #1 spots. Never the main logo colour |
| Chalk | `#F2F7F4` | 242, 247, 244 | Text and the wordmark on dark |

- **Main pairing:** True Green crest + Chalk wordmark on Pitch Night.
- **On light backgrounds:** Pitch Night crest and wordmark on white.
- **One colour:** black or white versions (`export/…-black`, `…-white`) for printing, stamps or embroidery.
- **Print:** have a printer match these colours. CMYK and Pantone references are still to be set; don't guess them from the HEX values.

## Typography

- **Wordmark:** custom jersey-block letters, built as shapes. Never retype "TRUE STATS" in a font.
- **Everything else:** [Inter](https://rsms.me/inter/) (free, SIL Open Font License). Bold for headlines and the tagline, Medium/Regular for text.
- **Tagline:** *No spin. Just the true numbers.*

## Clear space and minimum size

- **Clear space:** keep empty space around the logo at least the width of the **T** in the crest on every side. In the 256-unit master, that's 56 units.
- **Minimum size:** the crest is 16 px on screen (use the small cut below 48 px) and 8 mm in print. The horizontal logo is 120 px or 30 mm wide.

## Backgrounds

- **Best:** Pitch Night, or white.
- **Photos:** only on dark, calm areas of the photo. Otherwise put the crest on a Pitch Night tile.
- **Pattern:** 45° stripes in `#12301F` on Pitch Night echo the check mark, as on the social banners.

## Don't

- Rotate, skew, stretch or outline the crest.
- Change the crest's shape or straighten its point. The off-centre point *is* the check mark.
- Put the green crest on light backgrounds; it loses contrast. Use Pitch Night instead.
- Add shadows, gradients, glows or bevels.
- Rearrange the lockup or change the crest-to-wordmark size ratio.
- Use Trophy Gold as the main brand colour.

## Social media kit (`social/`)

| File | Platform |
| --- | --- |
| `profile-1080.png` | Profile picture everywhere. The crest stays inside circle crops. |
| `x-header-1500x500.png` | X (Twitter) header |
| `youtube-banner-2560x1440.png` | YouTube channel banner. Content sits in the centre safe area. |
| `facebook-cover-1640x624.png` | Facebook page cover |
| `linkedin-banner-1584x396.png` | LinkedIn page banner |

Handle everywhere: **@truestats** (fall back to **@truestatsfc** where it's taken). Website: **truestats.app**.

## Web and app icons (`export/`)

`favicon.ico`, `favicon.svg`, `favicon-16/32/48.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `maskable-512.png`, `site.webmanifest`, and `head-snippet.html` (the `<head>` tags to paste into a website). These are drawn from the small cut.

## Rebuilding

```bash
python3 brand/build.py     # SVG masters from exact geometry (0°, 45°, 90° only)
node brand/social.mjs      # social images
```

## Notes

- **Trademark:** this mark hasn't had a trademark search. Do a professional search before registering or printing at scale.
- **Fonts:** the wordmark is drawn shapes, so no font licence is needed for it. Inter is free for any use.
