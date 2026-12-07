# MAAR Radar 365
Live flight tracker (TypeScript, Vite, Leaflet). Free ADS-B data, no API keys.

## Deploy
Import this repo into Vercel and press Deploy. `api/flights.ts` needs Vercel, so GitHub Pages will not work.

## Run locally
    npm install
    npx vercel dev

## Notes
Coverage is up to 250 nautical miles around the map centre. adsb.fi and airplanes.live are for non-commercial use.

## Departure and arrival times
Subscribe to AeroDataBox on RapidAPI (free Basic plan, limited monthly quota), add the key in Vercel as `AERODATABOX_KEY`, then redeploy.

## Credits
3D models: Flightradar24/fr24-3d-models (GPLv2, see public/models). Runways: OurAirports (public domain).
3D world: CesiumJS (Apache 2.0). Imagery and terrain: Esri, subject to Esri terms of use.
