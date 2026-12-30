# Data sources and interpretation

## Coursework archive

The governing course artifacts were the teacher-version poster `实习五_南昌城市热岛Poster_教师要求版.pdf` and the submitted report `实习五_关键步骤与分析_提交版.docx`. Both credit Pengda Zeng (曾鹏达), Lanzhou University. The companion Lab 5 project provides georeferenced ENVI outputs, summary CSVs, and the scripts used to derive them. The web atlas reuses these existing masks and quality-screened temperatures. Its new products are the aligned map textures, common-area ΔT pixel maps, six-bin summaries, and linked probe.

The raster inputs are `revised/rasters/DATE_lst.dat`, `DATE_st_qa.dat`, `DATE_urban.dat`, `DATE_suburb.dat`, `DATE_deltaT.dat`, `DATE_uhi_class.dat` and their ENVI headers. The existing `revised/uhi_summary.csv` and `revised/fixed_boundary.json` were used as independent references for reproducing the previously reported means. For basemap context, the atlas uses existing 2024 Landsat optical data (red B4, green B3, near-infrared B5, and SWIR1 B6). A light tonal treatment and an indicative water tint give geographic context. Water inside the urban footprint is colored by measured ΔT.

## Satellite scenes

All three are USGS Landsat Collection 2 Level-2 surface-temperature L2SP, Tier 1, WRS-2 path 121 / row 040. The source archive holds the original ST_B10 and QA_PIXEL TIFFs and the supplemental GeoTIFFs exported through Google Earth Engine from the same products.

| Acquisition | Satellite | USGS product identifier |
| --- | --- | --- |
| 17 October 2023 | Landsat 8, OLI/TIRS | `LC08_L2SP_121040_20231017_20231103_02_T1` |
| 11 October 2024 | Landsat 9, OLI-2/TIRS-2 | `LC09_L2SP_121040_20241011_20241012_02_T1` |
| 6 October 2025 | Landsat 8, OLI/TIRS | `LC08_L2SP_121040_20251006_20251115_02_T1` |

Product references. [USGS Collection 2 Surface Temperature](https://www.usgs.gov/landsat-missions/landsat-collection-2-surface-temperature) · [EarthExplorer](https://earthexplorer.usgs.gov/) · [Landsat 8 Earth Engine catalog](https://developers.google.com/earth-engine/datasets/catalog/LANDSAT_LC08_C02_T1_L2) · [Landsat 9 Earth Engine catalog](https://developers.google.com/earth-engine/datasets/catalog/LANDSAT_LC09_C02_T1_L2)

## Grid and screen

The delivered view is an integer crop of the existing 2,473 × 3,025 grid in WGS 84 / UTM zone 50N (EPSG:32650). The physical cell centers agree between the USGS PixelIsPoint input and the coursework/GEE PixelIsArea grid. The west and north cell edges of the interactive crop are 365,265 m E and 3,192,225 m N, respectively. Both axes use 30 m spacing. The crop includes every supplied urban and suburban footprint for the three dates. Landsat’s native thermal sampling is 100 m and the product is posted on a 30 m grid. Neighboring 30 m cells do not represent independent thermal measurements.

The original course screening excludes nonpositive ST_B10, any set QA_PIXEL bits 0–5, and QA_RADSAT bit 11 (terrain occlusion). It uses positive ST_QA values scaled by 0.01 K and retains values at or below 5 K. The original 3 K and uncapped sensitivity comparisons remain documented in the coursework. The web atlas uses the main 5 K course threshold. The USGS temperature transform in Celsius is `ST_B10 × 0.00341802 − 124.15`.

## Analysis modes and display

- **Common area** uses both 2024 candidate footprints and the intersection of all three valid temperature masks. It retains 652,901 urban cells (93.1% of the candidate urban footprint) and 974,365 suburban reference cells (92.6% of the reference footprint). The suburban reference contains the same cells for each scene. Its mean temperature changes with the scene.
- **Scene-specific areas** uses the original date-specific candidate masks and original continuous ΔT rasters. The course selected contiguous urban candidates with visual boundaries, built-up density, and distance rules. It selected nearby non-overlapping suburban areas with an area 1.5 times the urban candidate, before screening.
- The atlas subdivides the course bins at −3, 0, and 8 °C and preserves the course thresholds at 3 and 5 °C. The color classes are below −3, −3 to below 0, 0 to below 3, 3 to below 5, 5 to below 8, and 8 °C or more. The bins are intentionally unequal and appear as discrete swatches. Shades outside the urban outline depict optical context and reference geography.
- The shared probe uses native ST_B10 digital numbers from the audited export. It applies the same scale and mask as the course raster, then displays temperatures and contrasts rounded to two decimals. This precision is a display convention. Retrieval uncertainty is larger.

## Scope and limitations

Each date is a single daytime overpass. Weather, acquisition date, antecedent rain, soil moisture, vegetation, and region selection can influence the temperatures and contrast. Three snapshots cannot establish a long-term trend or isolate a cause. The temperatures describe the surfaces observed by Landsat. Near-surface air temperature and human heat exposure require different observations. The candidate areas are analytic footprints, with qualitative support from the original coursework’s high-confidence Sentinel-2 Dynamic World land-cover agreement checks. That independent land-cover comparison does not supply ground temperature or official boundary truth. [Dynamic World V1](https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_DYNAMICWORLD_V1)

Selected place names and positions were checked with [Tengwang Pavilion](https://mapcarta.com/N1855702047), [Bayi Square](https://en.wikipedia.org/wiki/Bayi_Square), [Yaohu Lake](https://commons.wikimedia.org/wiki/Category:Yaohu_Lake), [Qingshan Lake inventory](https://jlakes.alljournals.cn/hpkx/article/pdf/20240318#page=13), and the optical image for the Gan River sample. The Gan River bookmark queries a cell in the river channel. A landmark bookmark refers to the Landsat cell at or near the named location. The position references include [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

The locator uses [Natural Earth 1:110m land geometry, release v5.1.2](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_land.geojson). The file is public domain and its SHA-256 is `9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9`. The locator uses a regional equirectangular view with standard parallel 28° N. It gives geographic context independently of the local UTM thermal maps. [Natural Earth terms of use](https://www.naturalearthdata.com/about/terms-of-use/)

## AI and credits

Pengda Zeng is credited as the source coursework author based on the provided submission. OpenAI Codex assisted this competition edition with data auditing, asset packaging, cartographic layout, implementation, English wording, browser testing, and export. The archive supplies the observations, analytical masks, and previously computed results.
