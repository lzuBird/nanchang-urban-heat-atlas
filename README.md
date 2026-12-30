# Mapping Urban Heat in Nanchang: A Three-Year Spatial Perspective

This English interactive atlas compares surface urban heat on three October Landsat overpasses across the same part of Nanchang, Jiangxi, China. It is the competition edition of the Lab 5 Remote Sensing Geoscience Analysis coursework credited to Pengda Zeng, College of Earth and Environmental Sciences, Lanzhou University.

Open `index.html` in a current browser or visit the GitHub Pages deployment from this repository.

## Read the maps

- **All three** is the default view. **Compare two** lets you choose the left and right dates. **Single** shows a larger view of the selected date.
- **Common area** fixes the 2024 candidate urban and suburban footprints and keeps only cells that passed quality screening on all three dates. **Scene-specific areas** shows the original coursework footprints and date-specific coverage.
- Zoom with the buttons or Alt + wheel. Drag to pan after zooming. A focused map also accepts arrow keys, plus, minus, and Home. Tap or click a pixel, or press Enter on a focused map to sample its center. A reticle and on-map reading identify the same projected cell across years. Press Escape on a focused map to clear the reading. The Bayi Square and Gan River buttons provide two starting points.
- Thermal colors show ΔT, the cell’s land surface temperature minus the mean of the same-date suburban reference. The number below each map is the urban mean minus the reference mean. The stacked bars summarize shares of valid urban area.
- Open **Scene statistics and reference temperatures** under **Methods & sources** to see the urban and suburban means and the valid cell counts for the selected analysis area. The point readout shows its surface temperature and the reference value used to calculate ΔT.
- Dark teal marks cooler cells. Gold to rust marks increasingly warm cells. Hatching identifies excluded cells inside the candidate urban footprint. Use **Study boundaries** to toggle boundary symbology. Grid ticks use kilometres and north arrows indicate grid north.

See [Data sources and interpretation](DATA-SOURCES.md) for provenance, processing, limitations, and the production disclosure.
