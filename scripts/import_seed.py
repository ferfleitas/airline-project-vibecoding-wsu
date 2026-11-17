#!/usr/bin/env python3
"""Import the classroom sources into data/seed JSON.

The Next app reads that JSON only. Conflicting A31 fields are written side by
side. This script does not pick a winner.

Sources:
  AIRLINE PROJECT  KEYNOTE(1).pdf
  Southwest MCI Daily Operating Schedule.docx
  Southwest_MCI_Disruption_Recovery_Dataset.xlsx
  Soutwest flights - tiers.xlsx

Keynote beats are a transcription of the PDF. When mutool is available, the
script checks that the 12:20 card phrases are actually in the PDF text.
"""

from __future__ import annotations

import hashlib
import json
import re
import subprocess
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SEED = ROOT / "data" / "seed"
SEED_VERSION = "0.1.0"

NS_W = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
NS_M = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
NS_R = {"pr": "http://schemas.openxmlformats.org/package/2006/relationships"}
NS_REL = {"r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}

KEYNOTE_BEATS = [
    {
        "id": "tue-0800",
        "when": "Tuesday 08:00",
        "status": "Normal",
        "phase": "context",
        "detail": "Partly cloudy, 74°F. 67 departures, 67 arrivals, about 15,000 passengers, 65 rotations touching MCI, 11 aircraft overnight. Storms are possible sometime 11:00–19:00 Wednesday. No operational change is recommended.",
    },
    {
        "id": "tue-1800",
        "when": "Tuesday 18:00",
        "status": "Normal",
        "phase": "context",
        "detail": "About 16 hours before expected weather. Forecast confidence rises from 50% to 70%. Severe storms are expected about 11:00–19:00 Wednesday. Airport closure is possible and not yet expected. The bank is still 67 departures and 67 arrivals.",
    },
    {
        "id": "wed-0700",
        "when": "Wednesday 07:00",
        "status": "Normal",
        "phase": "context",
        "detail": "About 4 hours before expected weather. Impact window 11:00–19:00. Probability of significant airport impact: 90%. Multiple storm waves, so a reopening window is uncertain. 67 Southwest departures, about 7,400 departing passengers, 14 flights before 9:00 AM, 53 after 9:00 AM.",
    },
    {
        "id": "wed-0900",
        "when": "Wednesday 09:00",
        "status": "Normal",
        "phase": "context",
        "detail": "About 2 hours out. Cells about 170 miles west. Departure completion 96%. ATC warns arrival rates could fall around 10:00. About 8,600 Southwest passengers connect through MCI between 11:00 and 19:00. Another 17,000 originate or terminate at MCI in that window.",
    },
    {
        "id": "wed-1000",
        "when": "Wednesday 10:00",
        "status": "Weather alert",
        "phase": "context",
        "detail": "Storms about 25 miles west. Average inbound delay 38 minutes and increasing. 53 Southwest departures still ahead, 21 planes on site, 8,215 departing passengers, 6 inbound flights inside the hour. Social media says the airport is closing. The airport has not closed.",
    },
    {
        "id": "wed-1115",
        "when": "Wednesday 11:15",
        "status": "Ground delay",
        "phase": "context",
        "detail": "FAA ground delay program for MCI. Average inbound delay 47 minutes. Potential increase 90–120 minutes.",
    },
    {
        "id": "wed-1220",
        "when": "Wednesday 12:20",
        "status": "Ground stop",
        "phase": "decision",
        "detail": "The FAA converts the ground delay program into an MCI ground stop. No Southwest aircraft may depart toward MCI. Aircraft already airborne must hold, continue, or divert. A31 is airborne from DEN with 158 passengers, 42 connections, 3 wheelchairs, crew duty 4:20, and about 55 minutes of fuel flexibility.",
    },
    {
        "id": "wed-1230",
        "when": "Wednesday 12:30",
        "status": "Directive",
        "phase": "directive",
        "detail": "COO directive, not a second computed scenario. Safety first. The team has 30 minutes to say what is known, what is unknown, what is immediate, what can wait, and which choices stay human.",
    },
    {
        "id": "wed-1800",
        "when": "Wednesday 18:00",
        "status": "Locked",
        "phase": "locked",
        "detail": "Hub-down recovery is the next scenario, not this prototype. A slow-moving storm may add 12–24 hours. The worst credible case is 24–36 hours. The desk does not rebuild the network from this beat.",
    },
]

KEYNOTE_CARD = {
    "beatId": "wed-1220",
    "status": "Ground stop",
    "location": "Airborne from DEN toward MCI",
    "passengers": 158,
    "connections": 42,
    "wheelchairs": 3,
    "dutyRemaining": "4:20",
    "fuelFlexibilityMinutes": 55,
    "nearbyAlternates": ["STL", "OMA", "DSM", "ICT", "TUL"],
    "strongerStations": ["DEN", "DAL", "MDW", "BWI"],
    "airborneChoices": ["hold", "continue", "divert"],
    "impactWindow": "11:00–19:00",
    "laterDisruption": "12–36 hours",
}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    digest.update(path.read_bytes())
    return digest.hexdigest()


def docx_paragraphs(path: Path) -> list[str]:
    with zipfile.ZipFile(path) as archive:
        root = ET.fromstring(archive.read("word/document.xml"))
    lines = []
    for paragraph in root.iter("{http://schemas.openxmlformats.org/wordprocessingml/2006/main}p"):
        texts = []
        for node in paragraph.iter("{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t"):
            if node.text:
                texts.append(node.text)
        line = "".join(texts).strip()
        if line:
            lines.append(line)
    return lines


def col_index(letters: str) -> int:
    value = 0
    for char in letters:
        value = value * 26 + (ord(char.upper()) - 64)
    return value - 1


def cell_ref_parts(ref: str) -> tuple[int, int]:
    match = re.fullmatch(r"([A-Z]+)(\d+)", ref)
    if not match:
        raise ValueError(f"Bad cell ref {ref}")
    return col_index(match.group(1)), int(match.group(2)) - 1


def xlsx_sheets(path: Path) -> dict[str, list[list[object]]]:
    with zipfile.ZipFile(path) as archive:
        shared: list[str] = []
        if "xl/sharedStrings.xml" in archive.namelist():
            root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            for item in root.findall("m:si", NS_M):
                shared.append("".join(node.text or "" for node in item.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t")))
        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        rels = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
        rel_map = {rel.attrib["Id"]: rel.attrib["Target"] for rel in rels}
        sheets: dict[str, list[list[object]]] = {}
        for sheet in workbook.findall("m:sheets/m:sheet", NS_M):
            name = sheet.attrib["name"]
            rel_id = sheet.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
            target = rel_map[rel_id]
            if not target.startswith("xl/"):
                target = "xl/" + target.lstrip("/")
            sheet_root = ET.fromstring(archive.read(target))
            matrix: dict[int, dict[int, object]] = {}
            max_col = 0
            max_row = 0
            for cell in sheet_root.findall(".//m:c", NS_M):
                ref = cell.attrib.get("r")
                if not ref:
                    continue
                col, row = cell_ref_parts(ref)
                kind = cell.attrib.get("t")
                value_node = cell.find("m:v", NS_M)
                inline = cell.find("m:is", NS_M)
                value: object = None
                if kind == "s" and value_node is not None and value_node.text is not None:
                    value = shared[int(value_node.text)]
                elif kind == "inlineStr" and inline is not None:
                    value = "".join(node.text or "" for node in inline.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t"))
                elif value_node is not None and value_node.text is not None:
                    raw = value_node.text
                    if re.fullmatch(r"-?\d+", raw):
                        value = int(raw)
                    elif re.fullmatch(r"-?\d+\.\d+", raw):
                        value = float(raw)
                    else:
                        value = raw
                if value is None or value == "":
                    continue
                matrix.setdefault(row, {})[col] = value
                max_col = max(max_col, col)
                max_row = max(max_row, row)
            rows: list[list[object]] = []
            for row_index in range(max_row + 1):
                row_map = matrix.get(row_index, {})
                rows.append([row_map.get(col) for col in range(max_col + 1)])
            sheets[name] = rows
    return sheets


def number(value: object) -> int | float | None:
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        return value
    text = str(value).strip().replace(",", "")
    if re.fullmatch(r"-?\d+", text):
        return int(text)
    if re.fullmatch(r"-?\d+\.\d+", text):
        return float(text)
    return None


def hours(value: object) -> str:
    parsed = number(value)
    if isinstance(parsed, (int, float)):
        return f"{float(parsed):.1f}"
    return text(value)


def text(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def code_from_end(value: str) -> str:
    parts = value.split()
    if parts and re.fullmatch(r"[A-Z]{3}", parts[-1]):
        return parts[-1]
    return ""


def parse_schedule(path: Path) -> dict:
    lines = docx_paragraphs(path)
    joined = "\n".join(lines)
    date_match = re.search(r"Date:\s*(.+?)(?=Operating window:|$)", joined)
    window_match = re.search(r"Operating window:\s*(.+?)(?=Scheduled departures:|$)", joined)
    count_match = re.search(r"Scheduled departures:\s*(\d+)", joined)
    try:
        start = lines.index("Priority") + 1
    except ValueError as error:
        raise SystemExit("Schedule table header was not found") from error
    try:
        stop = lines.index("What the columns mean")
    except ValueError:
        stop = len(lines)
    body = lines[start:stop]
    flights = []
    meridiem = ""
    index = 0
    while index < len(body):
        if not re.fullmatch(r"\d+", body[index]):
            raise SystemExit(f"Expected a flight number, found {body[index]!r}")
        chunk = body[index : index + 8]
        if len(chunk) < 7:
            raise SystemExit(f"Short schedule row at {chunk!r}")
        priority = chunk[7] if len(chunk) == 8 and re.fullmatch(r"P[1-4]", chunk[7]) else None
        if priority is None:
            consumed = 7
        else:
            consumed = 8
        depart_raw = chunk[1]
        if "AM" in depart_raw:
            meridiem = "AM"
        elif "PM" in depart_raw:
            meridiem = "PM"
        display = depart_raw if re.search(r"\b(AM|PM)\b", depart_raw) else f"{depart_raw} {meridiem}".strip()
        aircraft_raw = chunk[3]
        aircraft_match = re.fullmatch(r"(.+)\s+(A\d+)", aircraft_raw)
        flights.append(
            {
                "number": int(chunk[0]),
                "departRaw": depart_raw,
                "departDisplay": display,
                "destinationRaw": chunk[2],
                "destinationCode": code_from_end(chunk[2]),
                "aircraftRaw": aircraft_raw,
                "aircraftType": aircraft_match.group(1) if aircraft_match else aircraft_raw,
                "aircraftId": aircraft_match.group(2) if aircraft_match else "",
                "passengers": int(chunk[4]),
                "crew": chunk[5],
                "nextRaw": chunk[6],
                "nextCode": code_from_end(chunk[6]),
                "priority": priority,
            }
        )
        index += consumed
    notes = lines[stop:]
    return {
        "sourceFile": path.name,
        "dateLabel": date_match.group(1).strip() if date_match else "",
        "operatingWindow": window_match.group(1).strip() if window_match else "",
        "scheduledDepartures": int(count_match.group(1)) if count_match else len(flights),
        "priorityDefinitions": {
            "P1": "Network critical. Protect if operationally feasible. P1 does not mean never cancel.",
            "P2": "High value. Strong load and/or an important downstream rotation, with viable recovery alternatives.",
            "P3": "Recoverable. Multiple frequencies, nearby alternatives, lower passenger impact, or easier aircraft and crew recovery.",
            "P4": "Consolidation candidate. Lower load and/or a short-haul with alternatives.",
        },
        "notes": notes,
        "flights": flights,
    }


def rows_as_dicts(rows: list[list[object]]) -> list[dict[str, object]]:
    header_index = 0
    while header_index < len(rows) and not any(cell not in (None, "") for cell in rows[header_index]):
        header_index += 1
    headers = [text(cell) for cell in rows[header_index]]
    records = []
    for row in rows[header_index + 1 :]:
        if not any(cell not in (None, "") for cell in row):
            continue
        record = {}
        for index, header in enumerate(headers):
            if not header:
                continue
            value = row[index] if index < len(row) else None
            if isinstance(value, float) and value.is_integer():
                value = int(value)
            record[header] = value
        records.append(record)
    return records


def parse_workbook(path: Path) -> dict:
    sheets = xlsx_sheets(path)
    read_me_rows = sheets["READ ME"]
    read_me = {}
    for row in read_me_rows:
        if row and row[0] and len(row) > 1 and row[1]:
            read_me[text(row[0])] = text(row[1])
    aircraft = rows_as_dicts(sheets["Aircraft"])
    crew = rows_as_dicts(sheets["Crew"])
    passengers = rows_as_dicts(sheets["Passenger Recovery"])
    later = rows_as_dicts(sheets["Later Flight Capacity"])
    reserves = rows_as_dicts(sheets["Reserve Crews"])
    hotels = rows_as_dicts(sheets["Hotel Inventory"])
    dashboard = []
    for row in sheets["Recovery Dashboard"]:
        if row and row[0] and row[1] not in (None, ""):
            dashboard.append({"label": text(row[0]), "value": number(row[1])})
    critical = [
        {
            "aircraftId": text(row.get("Aircraft ID")),
            "type": text(row.get("Type")),
            "deadline": text(row.get("Maintenance Deadline")),
            "status": text(row.get("Maintenance Status")),
            "recoveryPriority": text(row.get("Recovery Priority")),
        }
        for row in aircraft
        if "critical" in text(row.get("Maintenance Status")).lower()
    ]
    high_risk = [
        {
            "crewId": text(row.get("Crew ID")),
            "base": text(row.get("Crew Base")),
            "pilotDutyHours": number(row.get("Pilot Duty Hrs Remaining")),
            "faDutyHours": number(row.get("FA Duty Hrs Remaining")),
            "minimumRestHours": number(row.get("Minimum Rest Hrs")),
            "legality": text(row.get("Legality Risk")),
        }
        for row in crew
        if text(row.get("Legality Risk")).upper() == "HIGH"
    ]
    hotel_sum = sum(int(number(row.get("Rooms Available")) or 0) for row in hotels)
    return {
        "sourceFile": path.name,
        "readMe": read_me,
        "aircraft": aircraft,
        "crew": crew,
        "passengers": passengers,
        "laterCapacity": later,
        "reserves": reserves,
        "hotels": hotels,
        "dashboard": dashboard,
        "extracts": {
            "maintenanceCritical": critical,
            "highRiskCrews": high_risk,
            "reserveRowCount": len(reserves),
            "hotelCount": len(hotels),
            "hotelRoomsAvailableSum": hotel_sum,
            "stlHotelRows": [text(row.get("Hotel")) for row in hotels if "STL" in text(row.get("Hotel")).upper()],
        },
    }


def parse_tiers(path: Path) -> dict:
    rows = xlsx_sheets(path)["Sheet1"]
    tier1_cells: list[str] = []
    tier2_cells: list[str] = []
    tier3_cells: list[str] = []
    mode = ""
    raw_rows = []
    for row in rows:
        cells = [text(cell) for cell in row if text(cell)]
        if not cells:
            continue
        raw_rows.append(cells)
        label = cells[0].lower()
        if label.startswith("tier 1"):
            mode = "t1"
            continue
        if label.startswith("tier 2"):
            mode = "t2"
            continue
        if label.startswith("tier 3"):
            mode = "t3"
            continue
        if mode == "t1" and "high frequency" in label:
            tier1_cells = cells[1:]
            mode = ""
        elif mode == "t2" and cells[0] not in ("1-2 flights a day",):
            if "flight" in label:
                tier2_cells = cells[1:]
            else:
                tier2_cells = cells
            mode = ""
        elif mode == "t3":
            if "limited" in label or "leisure" in label:
                tier3_cells.extend(cells[1:])
            else:
                tier3_cells.extend(cells)
    plan_map = []
    for cell in tier1_cells:
        station = cell
        if cell == "MDM":
            station = "MDW"
        elif cell.upper() == "PHX":
            station = "PHX"
        plan_map.append({"cellText": cell, "station": station, "renamed": cell != station})
    return {
        "sourceFile": path.name,
        "sheet": "Sheet1",
        "rawRows": raw_rows,
        "tier1CellText": tier1_cells,
        "tier1": plan_map,
        "tier2CellText": tier2_cells,
        "tier3CellText": tier3_cells,
        "renameRule": "Only MDM is read as MDW, and only PhX is read as PHX. Other cell spellings stay as written.",
    }


def find_one(records: list[dict], key: str, expected: str) -> dict:
    matches = [row for row in records if text(row.get(key)) == expected]
    if len(matches) != 1:
        raise SystemExit(f"Expected one {key}={expected}, found {len(matches)}")
    return matches[0]


def dashboard_value(workbook: dict, label: str) -> object:
    for row in workbook["dashboard"]:
        if row["label"] == label:
            return row["value"]
    raise SystemExit(f"Dashboard label missing: {label}")


def build_a31(schedule: dict, workbook: dict) -> dict:
    flight = next(item for item in schedule["flights"] if item["aircraftId"] == "A31")
    aircraft = find_one(workbook["aircraft"], "Aircraft ID", "A31")
    crew = find_one(workbook["crew"], "Crew ID", "C31")
    passenger = find_one(workbook["passengers"], "Flight ID", "F31")
    later = find_one(workbook["laterCapacity"], "Destination", "DEN")
    next_legs = [text(aircraft.get(f"Next Leg {index}")) for index in range(1, 5)]
    conflicts = [
        {
            "id": "location",
            "topic": "Location",
            "readings": [
                {"source": "Keynote, Wed 12:20", "value": "Airborne from DEN toward MCI."},
                {"source": "Workbook, aircraft A31", "value": f"Current location {text(aircraft.get('Current Location'))}."},
                {"source": "Schedule, row 31", "value": f"Departs MCI for {flight['destinationCode']} at {flight['departDisplay']}."},
            ],
        },
        {
            "id": "load",
            "topic": "Load",
            "readings": [
                {"source": "Keynote, Wed 12:20", "value": "158 passengers."},
                {"source": "Schedule, row 31", "value": f"{flight['passengers']} passengers."},
                {"source": "Workbook, passenger F31", "value": f"{passenger.get('Booked Pax')} booked."},
            ],
        },
        {
            "id": "connections",
            "topic": "Connections",
            "readings": [
                {"source": "Keynote, Wed 12:20", "value": "42 connecting passengers."},
                {"source": "Workbook, passenger F31", "value": f"{passenger.get('Connecting Pax')} connecting passengers."},
            ],
        },
        {
            "id": "wheelchairs",
            "topic": "Wheelchairs",
            "readings": [
                {"source": "Keynote, Wed 12:20", "value": "3 wheelchair passengers."},
                {"source": "Workbook, passenger F31", "value": f"{passenger.get('Wheelchair/Service')} wheelchair / service."},
            ],
        },
        {
            "id": "duty",
            "topic": "Duty",
            "readings": [
                {"source": "Keynote, Wed 12:20", "value": "4:20 remaining."},
                {
                    "source": "Workbook, crew C31",
                    "value": (
                        f"Pilot {hours(crew.get('Pilot Duty Hrs Remaining'))} h remaining. "
                        f"Flight attendant {hours(crew.get('FA Duty Hrs Remaining'))} h remaining. "
                        f"Legality {crew.get('Legality Risk')}. "
                        f"Minimum rest {hours(crew.get('Minimum Rest Hrs'))} h. "
                        f"Base {crew.get('Crew Base')}."
                    ),
                },
            ],
        },
        {
            "id": "aircraft",
            "topic": "Aircraft type",
            "readings": [
                {"source": "Schedule, row 31", "value": f"{flight['aircraftType']}."},
                {"source": "Workbook, aircraft A31", "value": f"{aircraft.get('Type')}."},
            ],
        },
        {
            "id": "fuel",
            "topic": "Fuel",
            "readings": [
                {"source": "Keynote, Wed 12:20", "value": "About 55 minutes of hold/diversion flexibility."},
                {"source": "Workbook, aircraft A31", "value": f"{aircraft.get('Fuel %')}%."},
            ],
            "note": "These are not the same unit.",
        },
        {
            "id": "priority",
            "topic": "Priority",
            "readings": [
                {"source": "Schedule, row 31", "value": f"{flight['priority']}. Protect if feasible. P1 does not mean never cancel."},
                {"source": "Workbook, aircraft A31", "value": f"Recovery priority {aircraft.get('Recovery Priority')}."},
                {"source": "Workbook, passenger F31", "value": f"Operational priority {passenger.get('Operational Priority')}."},
            ],
        },
        {
            "id": "departure-clock",
            "topic": "Departure clock",
            "readings": [
                {"source": "Schedule, row 31", "value": flight["departDisplay"] + "."},
                {"source": "Workbook, passenger F31", "value": f"{passenger.get('Departure')}."},
            ],
        },
    ]
    return {
        "flightId": "A31",
        "calendarLabels": {
            "keynote": "DAY 2 — 12:20 WED",
            "schedule": schedule["dateLabel"],
            "workbook": workbook["readMe"].get("Simulation date", ""),
        },
        "keynoteCard": KEYNOTE_CARD,
        "scheduleRow": flight,
        "aircraftRow": {
            "id": "A31",
            "type": text(aircraft.get("Type")),
            "location": text(aircraft.get("Current Location")),
            "fuelPercent": number(aircraft.get("Fuel %")),
            "maintenanceDeadline": text(aircraft.get("Maintenance Deadline")),
            "maintenanceStatus": text(aircraft.get("Maintenance Status")),
            "nextLegs": next_legs,
            "recoveryPriority": text(aircraft.get("Recovery Priority")),
        },
        "crewRow": {
            "id": "C31",
            "pilots": text(crew.get("Pilots")),
            "flightAttendants": text(crew.get("Flight Attendants")),
            "base": text(crew.get("Crew Base")),
            "location": text(crew.get("Current Location")),
            "pilotDutyHours": number(crew.get("Pilot Duty Hrs Remaining")),
            "faDutyHours": number(crew.get("FA Duty Hrs Remaining")),
            "minimumRestHours": number(crew.get("Minimum Rest Hrs")),
            "hotelIfCancelled": text(crew.get("Hotel Needed if Cancelled")),
            "legality": text(crew.get("Legality Risk")),
            "deadhead": text(crew.get("Deadhead Planned")),
        },
        "passengerRow": {
            "flightId": "F31",
            "departure": text(passenger.get("Departure")),
            "destination": text(passenger.get("Destination")),
            "aircraft": text(passenger.get("Aircraft")),
            "crew": text(passenger.get("Crew")),
            "booked": number(passenger.get("Booked Pax")),
            "connecting": number(passenger.get("Connecting Pax")),
            "unaccompaniedMinors": number(passenger.get("Unaccompanied Minors")),
            "wheelchair": number(passenger.get("Wheelchair/Service")),
            "international": number(passenger.get("International Pax")),
            "hotelRoomsEst": number(passenger.get("Hotel Rooms Est.")),
            "seatsOnLaterFlights": number(passenger.get("Seats on Later Flights")),
            "paxNotCovered": number(passenger.get("Pax Not Covered by Later Capacity")),
            "priority": text(passenger.get("Operational Priority")),
        },
        "laterDen": {
            "destination": "DEN",
            "scheduledMciFlights": number(later.get("Scheduled MCI Flights")),
            "laterFlightsRemaining": number(later.get("Later Flights Remaining")),
            "openSeats": number(later.get("Total Open Seats Later")),
            "nextLaterDeparture": text(later.get("Next Later Departure")),
            "connectionAlternative": text(later.get("Connection Alternative")),
            "recovery": text(later.get("Recovery Capacity")),
        },
        "conflicts": conflicts,
    }


def check_keynote(path: Path) -> str:
    import tempfile

    try:
        with tempfile.NamedTemporaryFile(suffix=".txt") as handle:
            completed = subprocess.run(
                ["mutool", "convert", "-F", "text", "-o", handle.name, str(path)],
                check=False,
                capture_output=True,
                text=True,
            )
            if completed.returncode != 0:
                raise SystemExit(completed.stderr or "mutool failed")
            text_blob = Path(handle.name).read_text(encoding="utf-8", errors="replace")
    except FileNotFoundError:
        return "mutool not available; beats are the transcribed 12:20 card"
    for phrase in ("MCI GROUND STOP", "A31 is currently airborne", "55 minutes", "4:20"):
        if phrase not in text_blob:
            raise SystemExit(f"Keynote PDF is missing the phrase {phrase!r}")
    return "mutool text contains the 12:20 card phrases"


def write_json(name: str, payload: object) -> None:
    path = SEED / name
    path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    keynote_path = ROOT / "AIRLINE PROJECT  KEYNOTE(1).pdf"
    schedule_path = ROOT / "Southwest MCI Daily Operating Schedule.docx"
    workbook_path = ROOT / "Southwest_MCI_Disruption_Recovery_Dataset.xlsx"
    tiers_path = ROOT / "Soutwest flights - tiers.xlsx"
    keynote_check = check_keynote(keynote_path)
    schedule = parse_schedule(schedule_path)
    workbook = parse_workbook(workbook_path)
    tiers = parse_tiers(tiers_path)
    a31 = build_a31(schedule, workbook)
    if len(schedule["flights"]) != 67:
        raise SystemExit(f"Expected 67 schedule rows, found {len(schedule['flights'])}")
    if a31["scheduleRow"]["passengers"] != 158 or a31["aircraftRow"]["fuelPercent"] != 62:
        raise SystemExit("A31 source rows did not match the classroom extract")
    if dashboard_value(workbook, "Hotel rooms currently available") != 207:
        raise SystemExit("Dashboard hotel count was not 207")
    if dashboard_value(workbook, "Hotel room shortfall / surplus") != -1128:
        raise SystemExit("Dashboard shortfall was not -1128")
    SEED.mkdir(parents=True, exist_ok=True)
    write_json("keynote.json", {"sourceFile": keynote_path.name, "check": keynote_check, "decisionBeatId": "wed-1220", "card": KEYNOTE_CARD, "beats": KEYNOTE_BEATS})
    write_json("schedule.json", schedule)
    write_json("workbook.json", workbook)
    write_json("tiers.json", tiers)
    write_json("a31.json", a31)
    write_json(
        "manifest.json",
        {
            "seedVersion": SEED_VERSION,
            "generatedBy": "scripts/import_seed.py",
            "appReads": "JSON only. The app does not open the pdf, docx, or xlsx.",
            "conflictRule": "A31 fields that disagree stay side by side in a31.json. They are not merged.",
            "keynoteCheck": keynote_check,
            "sources": [
                {"file": keynote_path.name, "sha256": sha256(keynote_path), "role": "keynote"},
                {"file": schedule_path.name, "sha256": sha256(schedule_path), "role": "schedule"},
                {"file": workbook_path.name, "sha256": sha256(workbook_path), "role": "workbook"},
                {"file": tiers_path.name, "sha256": sha256(tiers_path), "role": "tiers"},
            ],
        },
    )
    print(f"Wrote seed {SEED_VERSION}: {len(schedule['flights'])} flights, A31 conflicts {len(a31['conflicts'])}")


if __name__ == "__main__":
    main()
