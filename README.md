# Hybrid Engine Sensor Dashboard

A web dashboard for the Hybrid Engine test stand. It reads sensor data from an
XBee radio plugged in over USB and shows live graphs of the load cell (thrust) and
pressure, with CSV export.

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
5. Click **Start Recording** to log data and **Stop Recording** when done.

## Saved runs

Every Start → Stop Recording is saved as its own numbered run (Run 1, Run 2, …)
in the **Saved Runs** panel, so starting a new recording never wipes the last
one. Runs are kept in the browser (localStorage) and survive a page refresh or
closed tab until you delete them. They are tied to that browser on that
computer, so download anything you want to keep.

- **View** shows a run in the graphs. **Export Data** downloads the run being
  shown.
- **Download CSV** downloads a run as two files, `runN_force_….csv`
  and `runN_pressure_….csv`.
- Tick **Also download CSV files automatically when a run stops** to save the
  files the moment you press Stop. Chrome may ask once to allow multiple
  downloads.
- The browser warns you if you try to close or refresh the tab while
  recording.

## Serial data format

Each reading is one text line ending in a newline. The dashboard recognises:

| Sensor | Line format |
|---|---|
| Load cell (`LoadCellCalibrationCode.ino`) | `Current Weight: 1.23` and `AvgWeight: 1.22` (lbs) |
| Pressure | `Psi: 12.3`, or `Current: <mA>` converted with `psi = 62.5 × mA − 255` |

Every line also shows up in the **Raw Serial Monitor** panel, which is handy
for checking what the XBee is actually receiving.

## Tare and calibration

**Tare Load Cell** sends `t`. The load cell sketch zeroes the scale and replies
`Zero offset: …`, which appears in the **Board messages & commands sent**
panel. Remove all load before taring. The **Send to board** box sends any other
text you type.

Calibration is not done from the dashboard. The sketch's calibration routine
stops sending readings while it waits for key presses, so it is done over USB
with the XBee jumpers removed, when uploading the code.

## Project layout

```
src/app/page.js             entry page
src/app/SensorDashboard.tsx serial connection, parsing, recording, export
src/app/SensorControls.tsx  connect / record / export / tare / calibrate buttons
src/app/SensorStats.tsx     live value cards
src/app/SensorGraph.tsx     load cell graph
src/app/PsiGraph.tsx        pressure graph
src/app/SavedRuns.tsx       saved runs list
src/app/runStorage.ts       saving runs in the browser and building the CSV files
src/types/                  shared TypeScript types and Web Serial types
```
