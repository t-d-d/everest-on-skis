#!/bin/sh
# Download the source elevation tiles and OpenStreetMap extract into data/ (about 160 MB)
cd "$(dirname "$0")/.." && mkdir -p data
for t in N27_00_E086 N28_00_E086 N27_00_E087 N28_00_E087; do
  curl -f -o data/$t.tif "https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_${t}_00_DEM/Copernicus_DSM_COG_10_${t}_00_DEM.tif"
done
curl -f -o data/osm.xml "https://api.openstreetmap.org/api/0.6/map?bbox=86.845,27.955,86.945,28.012"
