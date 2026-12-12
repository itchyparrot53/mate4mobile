# What the readings mean


Mate4Mobile displays TeslaMate records. It does not poll Tesla, wake the car, recalculate every upstream value or create missing telemetry.

- **Latest reading:** A timestamped observation, potentially older while the vehicle sleeps. The home screen labels its age.
- **Today/activity:** Completed sessions grouped by completion time in the configured IANA timezone. An overnight charge belongs to the day it finishes. Open sessions are shown separately.
- **Battery history:** Recorded positions plus charging samples, retaining actual timestamps, endpoints, extrema and gaps. Long asleep/offline gaps are not filled with invented readings.
- **Journey charts:** Up to 600 retained telemetry points and 250 route points. Chart inspection uses the recording’s time and position. A GPS gap or missing signal can leave a chart discontinuity.
- **Charging periods:** 7, 30 or 90 local calendar days, grouped by session completion. Missing costs remain absent; free sessions remain zero. Coverage tells you when a spend total is partial.
- **Tariffs:** The current geofence tariff is descriptive. It is not retrospectively applied to historical sessions and can differ from recorded cost.
- **Added/used energy:** TeslaMate’s stored values, not an independent wall-meter measurement. Their ratio can be affected by recording quality.
- **Battery estimates:** Full rated range and inferred capacity depend on recorded range/charging and conditions. A “longer-term picture” label uses a UI heuristic of at least 14 days and five qualifying charges; it is not a health certification or degradation diagnosis.
- **Consumption:** Availability depends on TeslaMate’s own efficiency calibration. The viewer avoids presenting unsupported consumption values when that calibration is absent.
- **Currency:** A formatting setting only. It must match the units of stored costs; no exchange-rate conversion is performed.
- **Vehicle artwork:** The dashboard matches the selected TeslaMate car’s model and exterior colour to the local artwork. For a Model 3 or Y, the VIN year helps choose a generation. Where the year is unavailable, it prefers the latest generation offering the recorded paint. Year ranges vary by market. A choice in Preferences overrides the match. [Vehicle imagery rights](legal/LEGAL.md).

One configured car is shown per app instance. The default is the first car by ID; set `CAR_ID` explicitly for a multi-car database. The public synthetic demo has no connection to actual telemetry.

The application writes no TeslaMate rows. Its only file is `config.json`, which holds the Preferences chosen in the dashboard and never contains readings; see [CONFIGURATION.md](CONFIGURATION.md#preferences-stored-on-the-server).

### Additional reports and session analysis

Explore → More reports provides a trip summary for a chosen date range, frequent destinations, odometer history, tyre pressures, vehicle states and firmware updates. Reports use the selected vehicle. Period-based reports use the Explore window; updates show recorded history. Destination visits count completed arrivals, grouped by saved place or destination address. Mileage uses the last recorded odometer per local day. Pressure history uses actual sampled observations.

Trip dates use the installation timezone and include whole sessions by completion date. Missing costs keep the combined trip cost unknown. In a journey, Driving analysis estimates energy drawn and recovered from signed power multiplied by elapsed time at the preceding reading. Zero-length intervals and gaps over 30 seconds are excluded. Time-at-speed bands use the same intervals. Temperature charts use separately sampled cabin and ambient readings. GPX exports the displayed, reduced route, including its location coordinates.

Charge detail can display power, battery level, voltage, current, ambient temperature and rated range when available. All these views use existing reader privileges.

Calendar day details use the same local completion-date boundaries as Trip summary. Both link to individual sessions. Frequent destinations count and list arrivals within the selected Explore window. Drive comparisons select the latest earlier completed drive with the same ordered endpoints (saved place if present, otherwise geocoded address). Missing locations do not match. Estimated net energy subtracts recovered energy from drawn energy over recorded power intervals. When switching charging signals the cursor stays on the same recorded timestamp; missing values appear as a dash.

### Activity usage and milestones

Last 7 days is a rolling window. Since last charge begins at the most recent completed charge. Only completed drives wholly inside the window count. The ring allocates logged distance, not energy or time. Typical means within 15% of the vehicle’s median percentage-point drop per km across its latest 30 eligible completed drives, including recent drives in the report. Classification needs five eligible drives and an inferred capacity. Unknown distance does not contribute an invented distance to the ring. Missing or non-decreasing battery levels leave the drive unclassified. The displayed Wh/km or Wh/mi is distance-weighted over measurable drives only. Capacity is the median implied by completed charges adding over 1 kWh and at least five battery percentage points.

Parked loss is a separate kWh estimate from non-increasing battery readings at session boundaries at least 30 minutes apart. The report only uses observed gaps between sessions; it does not extrapolate to now. Milestones use lifetime recorded activity, independent of the selected period: 500 miles (converted for metric display), 25 completed drives and ten completed charges.

Activity → Milestones & badges awards First drive at one completed drive, Road regular at 25 drives, Plugged in at ten charges, and Distance club at 500 logged miles. The collection shows earned badges and progress towards the others.
