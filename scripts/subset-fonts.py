"""Recorta Archivo (variable) a lo que usa Nir. Uso: python3 scripts/subset-fonts.py (requiere fonttools y brotli)."""
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

SRC = "node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2"
OUT = "app/fonts-src/archivo-nir.woff2"

font = instancer.instantiateVariableFont(TTFont(SRC), {"wght": (400, 900), "wdth": (100, 125)})
opts = subset.Options()
opts.flavor = "woff2"
opts.layout_features = ["kern", "liga", "calt", "ccmp", "locl", "mark", "mkmk", "tnum", "case"]
opts.name_IDs = ["*"]
opts.notdef_outline = True
sub = subset.Subsetter(opts)
extra = [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x20AC, 0x2122, 0x2190, 0x2191, 0x2192, 0x2193, 0x00D7, 0x2212, 0x2009, 0x202F]
sub.populate(unicodes=list(range(0x20, 0x7F)) + list(range(0xA0, 0x100)) + extra)
sub.subset(font)
font.flavor = "woff2"
font.save(OUT)
