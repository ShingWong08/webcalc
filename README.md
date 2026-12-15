# WebCal

**English** · [繁體中文](README_zh_Hant.md)

A quick-reference website of programs and guides for the CASIO fx-50FH, fx-50FH II and fx-3650P II calculators.

**Open it:** <https://shingwong08.github.io/webcalc/>

## What's inside

439 program pages and 26 guides, in Traditional Chinese with an English version under `en/`.

| Code | Category | Pages |
| --- | --- | --- |
| A | Equations | 49 |
| B | Algebra | 53 |
| C | Matrices and vectors | 31 |
| D | Geometry | 19 |
| E | Coordinate geometry | 31 |
| F | Numerical methods | 51 |
| G | Statistics | 38 |
| H | Finance | 21 |
| I | Science and engineering | 27 |
| J | Number theory | 24 |
| K | Dates and time | 7 |
| L | Games | 23 |
| M | Others | 17 |
| N | Built-in functions | 25 |
| O | Built-in formulas (FMLA) | 23 |

The guides cover the calculator models and how they differ, DSE exam use (core, M1 and M2), usage tips and common questions.

Each program page shows the program with a copy button, its length in bytes, the memories it uses, how to run it, worked examples, and how it works and where it stops being accurate. Optional parts of a program are shown in green.

## Layout

```
index.html            Overview with all categories
<category>/*.html     One page per program or guide (Chinese)
en/                   The same pages in English
assets/               site.css, site.js, search-index.js, favicon.svg
```

The site is plain static HTML with no build step. Open `index.html` in a browser, or serve the folder with any static web server. `.nojekyll` makes GitHub Pages serve it as is.
