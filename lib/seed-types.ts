export type Reading = {
  source: string;
  value: string;
};

export type Conflict = {
  id: string;
  topic: string;
  readings: Reading[];
  note?: string;
};

export type KeynoteBeat = {
  id: string;
  when: string;
  status: string;
  phase: "context" | "decision" | "directive" | "locked";
  detail: string;
};

export type KeynoteCard = {
  beatId: string;
  status: string;
  location: string;
  passengers: number;
  connections: number;
  wheelchairs: number;
  dutyRemaining: string;
  fuelFlexibilityMinutes: number;
  nearbyAlternates: string[];
  strongerStations: string[];
  airborneChoices: string[];
  impactWindow: string;
  laterDisruption: string;
};

export type ScheduleFlight = {
  number: number;
  departRaw: string;
  departDisplay: string;
  destinationRaw: string;
  destinationCode: string;
  aircraftRaw: string;
  aircraftType: string;
  aircraftId: string;
  passengers: number;
  crew: string;
  nextRaw: string;
  nextCode: string;
  priority: string | null;
};

export type AircraftRow = {
  id: string;
  type: string;
  location: string;
  fuelPercent: number;
  maintenanceDeadline: string;
  maintenanceStatus: string;
  nextLegs: string[];
  recoveryPriority: string;
};

export type CrewRow = {
  id: string;
  pilots: string;
  flightAttendants: string;
  base: string;
  location: string;
  pilotDutyHours: number;
  faDutyHours: number;
  minimumRestHours: number;
  hotelIfCancelled: string;
  legality: string;
  deadhead: string;
};

export type PassengerRow = {
  flightId: string;
  departure: string;
  destination: string;
  aircraft: string;
  crew: string;
  booked: number;
  connecting: number;
  unaccompaniedMinors: number;
  wheelchair: number;
  international: number;
  hotelRoomsEst: number;
  seatsOnLaterFlights: number;
  paxNotCovered: number;
  priority: string;
};

export type LaterDen = {
  destination: string;
  scheduledMciFlights: number;
  laterFlightsRemaining: number;
  openSeats: number;
  nextLaterDeparture: string;
  connectionAlternative: string;
  recovery: string;
};

export type A31Snapshot = {
  flightId: string;
  calendarLabels: { keynote: string; schedule: string; workbook: string };
  keynoteCard: KeynoteCard;
  scheduleRow: ScheduleFlight;
  aircraftRow: AircraftRow;
  crewRow: CrewRow;
  passengerRow: PassengerRow;
  laterDen: LaterDen;
  conflicts: Conflict[];
};

export type DashboardRow = { label: string; value: number };

export type CriticalAircraft = {
  aircraftId: string;
  type: string;
  deadline: string;
  status: string;
  recoveryPriority: string;
};

export type HighRiskCrew = {
  crewId: string;
  base: string;
  pilotDutyHours: number;
  faDutyHours: number;
  minimumRestHours: number;
  legality: string;
};

export type TierStation = {
  cellText: string;
  station: string;
  renamed: boolean;
};

export type StationSlice = {
  dashboard: DashboardRow[];
  maintenanceCritical: CriticalAircraft[];
  highRiskCrews: HighRiskCrew[];
  reserveRowCount: number;
  hotelCount: number;
  hotelRoomsAvailableSum: number;
  stlHotelRows: string[];
};

export type DeskSeed = {
  manifest: {
    seedVersion: string;
    conflictRule: string;
    keynoteCheck: string;
  };
  keynote: {
    decisionBeatId: string;
    card: KeynoteCard;
    beats: KeynoteBeat[];
  };
  a31: A31Snapshot;
  tiers: {
    tier1CellText: string[];
    tier1: TierStation[];
    renameRule: string;
  };
  station: StationSlice;
};

export function dashboardValue(seed: DeskSeed, label: string): number {
  const row = seed.station.dashboard.find((item) => item.label === label);
  if (!row) {
    throw new Error(`Dashboard row missing: ${label}`);
  }
  return row.value;
}

export function dutyLabel(hours: number): string {
  return `${hours.toFixed(1)}h`;
}
