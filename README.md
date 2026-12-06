# Hybrid Engine Sensor Dashboard

A web dashboard for the Hybrid Engine test stand. It reads sensor data from an
XBee radio plugged in over USB and shows live graphs of force, pressure and
temperature, with CSV export.

## Running it

1. Install dependencies (first time only):

   ```bash
   npm install
   ```

2. Start the dashboard:

   ```bash
   npm run dev
   ```

3. Open <http://localhost:3000> in **Chrome or Edge**. The app uses the Web
   Serial API, which Firefox and Safari do not support.
4. Click **Connect Sensor** and pick the XBee's USB port. The port is opened at
   **115200 baud**.
5. Click **Start Recording** to log data, **Stop Recording** when done, then
   **Export Data** to download three files: force, pressure and temperature.

## Serial data format

Each reading is one text line ending in a newline. The dashboard recognises:

| Sensor | Line format |
|---|---|
| Horizontal load cell | `Current Weight: 1.23` and `AvgWeight: 1.22` (lbs) |
| Z-axis load cells 0/1 | `ZL0:<raw>:<avg>` / `ZL1:<raw>:<avg>` (older `ZLoad0: Raw: … Avg: …` also works) |
| Pressure | `Psi: 12.3`, or `Current: <mA>` converted with `psi = 62.5 × mA − 255` |
| Thermocouples 1–3 | `Sensor 1 Hot: 25.0 C … Cold junction: 22.0 C` |

Lines that match none of these still show up in the **Raw Serial Monitor**
panel, which is handy for checking what the XBee is actually receiving.

## Commands sent to the board

| Button | Sends |
|---|---|
| Tare: Horiz. Cell / Z-Cell 0 / Z-Cell 1 | `t`, `t0`, `t1` |
| Calibrate: Horiz. Cell / Z-Cell 0 / Z-Cell 1 | `c`, `c0`, `c1` |

## Project layout

```
src/app/page.js             entry page
src/app/SensorDashboard.tsx serial connection, parsing, recording, export
src/app/SensorControls.tsx  connect / record / export / tare / calibrate buttons
src/app/SensorStats.tsx     live value cards
src/app/SensorGraph.tsx     load cell graphs
src/app/PsiGraph.tsx        pressure graph
src/app/Temperaturegraph.tsx thermocouple graph
src/types/                  shared TypeScript types and Web Serial types
```
