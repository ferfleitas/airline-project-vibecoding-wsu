import a31 from "../../data/seed/a31.json";
import workbook from "../../data/seed/workbook.json";
import schedule from "../../data/seed/schedule.json";
import { ALTERNATES, PARAMS, clockAfter } from "./config";
import { agentLabel } from "./agents";
import type {
  AircraftFlag,
  Check,
  Decision,
  ExecutedAction,
  Issue,
  Option,
  Scenario,
  Verdict,
} from "./types";

const SCENARIO_ID = "mci-ground-stop-wed-1220";

/** Score weights used to rank options. Hard blocks are handled separately. */
const WEIGHT: Record<Verdict, number> = { OK: 2, DESCONOCIDO: 0, RIESGO: -1, NO_VIABLE: -10 };

/** Agents whose NO_VIABLE verdict is a hard block (disruption_agent_system_v2.json, authority_model). */
const HARD_BLOCK_AGENTS = new Set(["safety_agent", "crew_scheduling_agent", "maintenance_agent", "dispatch_occ_subagent"]);

function fuelVerdict(margin: number): Verdict {
  if (margin < 0) return "NO_VIABLE";
  if (margin < PARAMS.fuelRiskMarginMinutes) return "RIESGO";
  return "OK";
}

function crewVerdict(remaining: number): Verdict {
  if (remaining < 0) return "NO_VIABLE";
  if (remaining < PARAMS.crewRiskMarginMinutes) return "RIESGO";
  return "OK";
}

function check(agentId: string, verdict: Verdict, note: string): Check {
  return { agentId, verdict, note };
}

function withMoney(n: number): string {
  return `$${n.toLocaleString("en-US")}`;
}

/** Hotel rates from the workbook (Disruption Rate $). */
const HOTEL_RATES: number[] = workbook.hotels.map((h) => Number(h["Disruption Rate $"]));
const RATE_MIN = Math.min(...HOTEL_RATES);
const RATE_MAX = Math.max(...HOTEL_RATES);
const MCI_ROOMS_AVAILABLE = workbook.hotels.reduce((sum, h) => sum + Number(h["Rooms Available"]), 0);

const PAX = a31.scheduleRow.passengers; // 158
const CONNECTIONS = a31.keynoteCard.connections; // 42
const WHEELCHAIRS = a31.keynoteCard.wheelchairs; // 3
const HOTEL_ROOMS_A31 = a31.passengerRow.hotelRoomsEst; // 4
const LATER_SEATS_A31 = a31.passengerRow.seatsOnLaterFlights; // 49
const NOT_COVERED_A31 = a31.passengerRow.paxNotCovered; // 74

function finalizeOption(opt: Omit<Option, "blocked" | "blockedBy" | "blockReason" | "score">): Option {
  const hard = opt.checks.filter((c) => c.verdict === "NO_VIABLE" && HARD_BLOCK_AGENTS.has(c.agentId));
  const blocked = hard.length > 0;
  const score = blocked
    ? -100
    : opt.checks.reduce((sum, c) => sum + WEIGHT[c.verdict], 0) + (opt.fuelMarginMin ?? 0) / 100;
  return {
    ...opt,
    blocked,
    blockedBy: hard.map((c) => c.agentId),
    blockReason: blocked ? hard.map((c) => `${agentLabel(c.agentId)}: ${c.note}`).join(" ") : null,
    score: Math.round(score * 100) / 100,
  };
}

/* ------------------------------------------------------------------ */
/* Decision 1: A31 airborne (human_decides)                            */
/* ------------------------------------------------------------------ */

function a31Options(): Option[] {
  const fuel = PARAMS.fuelFlexMinutes;
  const wait = PARAMS.holdWaitMinutes;
  const ground = PARAMS.groundMinutesAfterDiversion;
  const crew = PARAMS.crewDutyMinutes;

  const hold = finalizeOption({
    id: "hold",
    label: "Mantener en el aire y esperar reapertura",
    description: `Espera ${wait} min (supuesto) antes de decidir de nuevo. Sin fecha de reapertura.`,
    flightMinutes: null,
    fuelMarginMin: fuel - wait,
    cost: "Sin costo estimado: el combustible de espera no está en las fuentes.",
    checks: [
      check("dispatch_occ_subagent", "RIESGO", `Tras ${wait} min quedan ${fuel - wait} min de combustible. El margen se agota antes de la reapertura.`),
      check("crew_scheduling_agent", crewVerdict(crew - wait), `Jornada restante tras la espera: ${crew - wait} min.`),
      check("safety_agent", "RIESGO", `Solo siguen al alcance alternos de hasta ${fuel - wait} min (OMA).`),
      check("weather_atc_feed", "RIESGO", "Reapertura desconocida (escenario de 2 h a 36 h). Mantener solo si un humano confirma reapertura dentro del combustible."),
      check("maintenance_agent", "OK", "Sin desvío: la aeronave no cambia de ruta. Vencimiento 10/09 11:15."),
      check("customer_service_agent", "RIESGO", `Retrasa la reacomodación de ${PAX} pasajeros (${CONNECTIONS} conexiones, ${WHEELCHAIRS} en silla de ruedas).`),
      check("finance_agent", "DESCONOCIDO", "No hay costo de espera en las fuentes."),
    ],
  });

  const continueMci = finalizeOption({
    id: "continue_mci",
    label: "Continuar a MCI y esperar reapertura",
    description: "Aterrizar en MCI cuando el ATC lo autorice. Hoy el ground stop impide salidas hacia MCI.",
    flightMinutes: 0,
    fuelMarginMin: fuel,
    cost: `Hoteles MCI: ${MCI_ROOMS_AVAILABLE} habitaciones disponibles en la red de la ciudad (libro de trabajo).`,
    checks: [
      check("dispatch_occ_subagent", "DESCONOCIDO", "El aterrizaje en MCI depende de autorización del ATC. No hay autorización en las fuentes."),
      check("crew_scheduling_agent", crewVerdict(crew), `Tripulación con base en MCI. Jornada restante ${crew} min.`),
      check("safety_agent", "DESCONOCIDO", "No se puede verificar sin autorización de aterrizaje."),
      check("weather_atc_feed", "RIESGO", "Ground stop vigente y reapertura desconocida."),
      check("maintenance_agent", "OK", "Estación MCI, sin desvío."),
      check("customer_service_agent", "RIESGO", `Pasajeros de vuelta en MCI durante el ground stop. Hay ${MCI_ROOMS_AVAILABLE} habitaciones en la ciudad.`),
      check("finance_agent", "OK", "Sin costo de desvío."),
    ],
  });

  const diversions = ALTERNATES.map((alt) => {
    const margin = fuel - alt.minutes;
    const crewLeft = crew - alt.minutes - ground;
    const fv = fuelVerdict(margin);
    const hotelCost = `Hoteles estimados: ${HOTEL_ROOMS_A31} hab. × ${withMoney(RATE_MIN)}–${withMoney(RATE_MAX)} = ${withMoney(HOTEL_ROOMS_A31 * RATE_MIN)}–${withMoney(HOTEL_ROOMS_A31 * RATE_MAX)}.`;
    return finalizeOption({
      id: `divert_${alt.code}`,
      label: `Desviar a ${alt.code} (${alt.name})`,
      description: `${alt.minutes} min de vuelo (supuesto). ${alt.group === "nearby" ? "Alterno cercano" : "Estación de red"}.`,
      flightMinutes: alt.minutes,
      fuelMarginMin: margin,
      cost: hotelCost,
      checks: [
        check(
          "dispatch_occ_subagent",
          fv,
          margin < 0
            ? `No alcanzable: faltan ${-margin} min de combustible.`
            : `Margen de ${margin} min con ${fuel} min declarados.`,
        ),
        check(
          "crew_scheduling_agent",
          crewVerdict(crewLeft),
          crewLeft < 0
            ? `Jornada ${crew} − vuelo ${alt.minutes} − tierra ${ground} = ${crewLeft} min: excede la jornada.`
            : `Jornada ${crew} − vuelo ${alt.minutes} − tierra ${ground} = ${crewLeft} min.`,
        ),
        check(
          "safety_agent",
          fv,
          fv === "NO_VIABLE" ? "Bloquea: combustible insuficiente." : fv === "RIESGO" ? "Margen de combustible mínimo." : "Margen de combustible suficiente.",
        ),
        check(
          "maintenance_agent",
          alt.strongStation ? "OK" : "DESCONOCIDO",
          alt.strongStation
            ? "Estación fuerte según keynote. Capacidad de mantenimiento no verificada."
            : "Sin dato de mantenimiento para esta estación (no está en la hoja de tiers).",
        ),
        check("customer_service_agent", "DESCONOCIDO", `Sin inventario de hoteles ni de vuelos posteriores en ${alt.code}.`),
        check("finance_agent", "OK", hotelCost),
      ],
    });
  });

  return [hold, continueMci, ...diversions];
}

/* ------------------------------------------------------------------ */
/* Decisions 2–5                                                        */
/* ------------------------------------------------------------------ */

function hotelOptions(): Option[] {
  const shortfall = Number(workbook.dashboard.find((d) => d.label === "Hotel room shortfall / surplus")?.value ?? 0);
  const need = Math.abs(shortfall) + MCI_ROOMS_AVAILABLE;
  const low = Math.abs(shortfall) * RATE_MIN;
  const high = Math.abs(shortfall) * RATE_MAX;
  return [
    finalizeOption({
      id: "buy_block",
      label: `Comprar bloque adicional de ${Math.abs(shortfall).toLocaleString("en-US")} habitaciones`,
      description: `Cubre ${need.toLocaleString("en-US")} habitaciones requeridas.`,
      flightMinutes: null,
      fuelMarginMin: null,
      cost: `${withMoney(low)}–${withMoney(high)} (tarifas del libro de trabajo).`,
      checks: [
        check("finance_agent", "RIESGO", `Costo de ${withMoney(low)}–${withMoney(high)}. El límite de gasto delegado no está en las fuentes.`),
        check("customer_service_agent", "OK", "Cubre la necesidad estimada de habitaciones."),
        check("safety_agent", "OK", "Sin pasajeros en terminal."),
      ],
    }),
    finalizeOption({
      id: "hotel_priority",
      label: "Hotel solo para vulnerables y conexiones; resto a vuelos posteriores o al día siguiente",
      description: "Sigue la regla de prioridad: silla de ruedas, menores, conexiones, después el resto.",
      flightMinutes: null,
      fuelMarginMin: null,
      cost: "Parcial. El costo depende de la lista final de pasajeros.",
      checks: [
        check("customer_service_agent", "OK", "Respeta el orden de prioridad de pasajeros del JSON."),
        check("finance_agent", "DESCONOCIDO", "El costo depende de la lista final."),
        check("safety_agent", "OK", "Sin pasajeros en terminal."),
      ],
    }),
    finalizeOption({
      id: "no_hotel",
      label: "No ofrecer hotel; los pasajeros esperan en terminal",
      description: "Sin costo de hotel, pero aumenta la aglomeración.",
      flightMinutes: null,
      fuelMarginMin: null,
      cost: "Sin costo de hotel.",
      checks: [
        check("safety_agent", "RIESGO", "Señales de saturación de terminal (regla de seguridad)."),
        check("customer_service_agent", "RIESGO", `${Number(workbook.dashboard.find((d) => d.label === "Passengers not covered by later capacity")?.value ?? 0).toLocaleString("en-US")} pasajeros sin cobertura posterior y sin hotel.`),
        check("finance_agent", "OK", "Sin costo."),
      ],
    }),
  ];
}

function paxOptions(): Option[] {
  return [
    finalizeOption({
      id: "later_mci_den",
      label: `Vuelos posteriores MCI–DEN (${LATER_SEATS_A31} asientos)`,
      description: "Reacomoda hasta 49 pasajeros de A31 en vuelos posteriores.",
      flightMinutes: null,
      fuelMarginMin: null,
      cost: "Boletos de reacomodación no estimados.",
      checks: [
        check("customer_service_agent", "RIESGO", `${NOT_COVERED_A31} de ${PAX} pasajeros quedan sin cubrir.`),
        check("finance_agent", "DESCONOCIDO", "Costo de boletos no estimado."),
        check("safety_agent", "OK", "Sin riesgo operativo."),
      ],
    }),
    finalizeOption({
      id: "via_dal",
      label: "Reacomodar por conexión DAL",
      description: "La hoja de DEN marca la conexión DAL con recuperación 'Good'.",
      flightMinutes: null,
      fuelMarginMin: null,
      cost: "Boletos de reacomodación no estimados.",
      checks: [
        check("customer_service_agent", "OK", "Conexión alterna con recuperación 'Good' en el libro de trabajo."),
        check("finance_agent", "DESCONOCIDO", "Costo de boletos no estimado."),
        check("safety_agent", "OK", "Sin riesgo operativo."),
      ],
    }),
    finalizeOption({
      id: "next_day_hotel",
      label: "Reacomodar al día siguiente con hotel",
      description: `Requiere ${HOTEL_ROOMS_A31} habitaciones para A31 y más para la red.`,
      flightMinutes: null,
      fuelMarginMin: null,
      cost: `${withMoney(HOTEL_ROOMS_A31 * RATE_MIN)}–${withMoney(HOTEL_ROOMS_A31 * RATE_MAX)} solo para A31.`,
      checks: [
        check("customer_service_agent", "RIESGO", `Hay ${MCI_ROOMS_AVAILABLE} habitaciones disponibles en MCI para toda la red.`),
        check("finance_agent", "RIESGO", "Gasto de hotel con mayor exposición."),
        check("safety_agent", "OK", "Sin riesgo operativo."),
      ],
    }),
  ];
}

function crewOptions(reserveId: string, reserveNote: string): Option[] {
  return [
    finalizeOption({
      id: "assign_reserve",
      label: `Asignar reserva ${reserveId} para el tramo siguiente`,
      description: reserveNote,
      flightMinutes: null,
      fuelMarginMin: null,
      cost: "Costo de reserva no estimado.",
      checks: [
        check("crew_scheduling_agent", "OK", reserveNote),
        check("safety_agent", "DESCONOCIDO", "Calificación y restricciones de la reserva no verificadas."),
      ],
    }),
    finalizeOption({
      id: "keep_c31",
      label: "Mantener C31 y esperar",
      description: "La tripulación queda fuera de base si A31 se desvía.",
      flightMinutes: null,
      fuelMarginMin: null,
      cost: "Sin costo directo.",
      checks: [
        check("crew_scheduling_agent", "RIESGO", "Tripulación fuera de base si se desvía (base MCI)."),
        check("safety_agent", "OK", "Sin riesgo operativo inmediato."),
      ],
    }),
  ];
}

function p4Options(count: number): Option[] {
  return [
    finalizeOption({
      id: "consolidate",
      label: `Consolidar los ${count} vuelos P4`,
      description: "Cancelación o combinación de vuelos de menor prioridad.",
      flightMinutes: null,
      fuelMarginMin: null,
      cost: "Ahorro de tripulación y aviones: no estimado.",
      checks: [
        check("customer_service_agent", "RIESGO", "Pasajeros de esos vuelos deben reacomodarse."),
        check("finance_agent", "DESCONOCIDO", "Ahorro no estimado."),
        check("safety_agent", "OK", "Sin riesgo operativo."),
      ],
    }),
    finalizeOption({
      id: "keep_p4",
      label: "Mantener los vuelos P4 y reasignar aviones de P1/P2",
      description: "No cancela; requiere tripulación adicional.",
      flightMinutes: null,
      fuelMarginMin: null,
      cost: "Costo adicional de tripulación: no estimado.",
      checks: [
        check("crew_scheduling_agent", "RIESGO", "Requiere tripulación adicional y reservas."),
        check("maintenance_agent", "DESCONOCIDO", "Vencimientos de los aviones reasignados no verificados."),
      ],
    }),
    finalizeOption({
      id: "wait_2h",
      label: "Esperar 2 h y volver a revisar",
      description: "Reevalúa cuando haya reapertura o nueva información.",
      flightMinutes: null,
      fuelMarginMin: null,
      cost: "Sin costo directo.",
      checks: [check("weather_atc_feed", "RIESGO", "La reapertura es desconocida y el clima puede empeorar.")],
    }),
  ];
}

/* ------------------------------------------------------------------ */
/* Orchestrator: rank, confidence and escalation                        */
/* ------------------------------------------------------------------ */

interface DraftDecision extends Omit<Decision, "recommendedOptionId" | "confidence" | "escalationReason"> {
  /** Human-only items: the orchestrator lists options but does not pick one. */
  noRecommendation?: boolean;
}

function orchestrate(d: DraftDecision): Decision {
  const { noRecommendation, ...base } = d;
  const open = base.options.filter((o) => !o.blocked);
  const best = noRecommendation || open.length === 0
    ? null
    : open.reduce((a, b) => (b.score > a.score ? b : a));

  let confidence = 0.5;
  let escalationReason: string | null = null;

  if (best) {
    const unknown = best.checks.filter((c) => c.verdict === "DESCONOCIDO");
    const risks = best.checks.filter((c) => c.verdict === "RIESGO");
    confidence = Math.max(0.3, Math.min(0.95, 0.85 - 0.1 * unknown.length - 0.05 * risks.length));
    confidence = Math.round(confidence * 100) / 100;
    if (confidence < PARAMS.confidenceThreshold) {
      escalationReason = `Confianza ${confidence.toFixed(2)} < ${PARAMS.confidenceThreshold}: faltan datos de ${unknown.map((c) => agentLabel(c.agentId)).join(", ")}. El gerente decide.`;
    }
  } else if (noRecommendation) {
    escalationReason = "Cancelar o consolidar vuelos es decisión humana (regla del JSON). El agente no elige opción.";
  } else {
    escalationReason = "Todas las opciones están bloqueadas. Solo el gerente puede liberar un bloqueo.";
  }

  if (base.autonomy === "human_decides" && !escalationReason) {
    escalationReason = "Decisión humana: el agente prepara opciones y el gerente elige.";
  }

  return {
    ...base,
    recommendedOptionId: best?.id ?? null,
    confidence,
    escalationReason,
  };
}

/* ------------------------------------------------------------------ */
/* Scenario                                                             */
/* ------------------------------------------------------------------ */

export function buildScenario(): Scenario {
  const reserve = (workbook.reserves as Record<string, string | number>[]).find(
    (r) => r["Location"] === "MCI" && String(r["Resource Type"]).toLowerCase().includes("pilot") && r["Status"] === "Available",
  );
  const reserveId = String(reserve?.["Reserve ID"] ?? "R01");
  const reserveNote = reserve
    ? `Reserva ${reserveId}: ${reserve["Resource Type"]} en ${reserve["Location"]}, disponible ${reserve["Available Time"]}, ${reserve["Duty Hrs Available"]} h de jornada.`
    : "Sin reserva de pilotos disponible en MCI en el libro de trabajo.";

  const p4Count = schedule.flights.filter((f) => f.priority === "P4").length;

  const mxCritical = workbook.extracts.maintenanceCritical;
  const aircraft: AircraftFlag[] = mxCritical.map((a) => ({
    aircraftId: a.aircraftId,
    type: a.type,
    deadline: a.deadline,
    recoveryPriority: a.recoveryPriority,
    blocked: a.deadline.startsWith("10/06"),
  }));
  const blockedAircraft = aircraft.filter((a) => a.blocked);
  const watchAircraft = aircraft.filter((a) => !a.blocked);

  const a31Opts = a31Options();
  const a31Decision = orchestrate({
    id: "dec-a31-airborne",
    title: "A31 en vuelo hacia MCI: mantener, continuar o desviar",
    subject: `Vuelo A31 · ${PAX} pasajeros · tripulación ${PARAMS.scheduleCrew} · P1`,
    agentId: "dispatch_occ_subagent",
    autonomy: "human_decides",
    approverRole: "admin",
    summary: "Ground stop en MCI desde 12:20 y reapertura desconocida. Ninguna estación fuerte (DEN, DAL, MDW, BWI) es alcanzable con 55 min de combustible declarado; las opciones cercanas son las únicas viables.",
    options: a31Opts,
    assumptions: [
      "Tiempos de vuelo a alternos: supuesto del ejercicio, no aparecen en las fuentes.",
      `Espera de ${PARAMS.holdWaitMinutes} min antes de ejecutar: supuesto.`,
      "Combustible: 55 min del keynote. El libro indica 62% en A31; si ese 62% fuera combustible utilizable, MDW o DAL podrían ser alcanzables. No confirmado.",
      `Jornada: ${PARAMS.crewDutyMinutes} min (FA 3.3 h, la más conservadora entre keynote 4:20 y libro 6.0 h para pilotos).`,
    ],
    deadline: null,
    visibleTo: ["admin", "poo"],
  });

  const pax = orchestrate({
    id: "dec-pax-reaccommodation",
    title: `Reacomodar ${PAX} pasajeros de A31`,
    subject: "Pasajeros de A31 · 42 conexiones · 3 sillas de ruedas",
    agentId: "customer_service_agent",
    autonomy: "ai_recommends",
    approverRole: "poo",
    summary: "El agente propone la reacomodación. El POO aprueba o escala al gerente.",
    options: paxOptions(),
    assumptions: ["Asientos posteriores: 49 en A31 (fila F31) y 152 en MCI–DEN (hoja de DEN). Conflicto entre fuentes."],
    deadline: null,
    visibleTo: ["admin", "poo"],
  });

  const crew = orchestrate({
    id: "dec-crew-reserve",
    title: `Tripulación ${PARAMS.scheduleCrew} fuera de base si A31 se desvía`,
    subject: `Tripulación ${PARAMS.scheduleCrew} · base MCI · legalidad ALTA`,
    agentId: "crew_scheduling_agent",
    autonomy: "ai_recommends",
    approverRole: "poo",
    summary: "La reserva en MCI cubre el tramo siguiente. La calificación de la reserva aún no está verificada.",
    options: crewOptions(reserveId, reserveNote),
    assumptions: ["Calificación y restricciones de la reserva no verificadas (regla de tripulación)."],
    deadline: null,
    visibleTo: ["admin", "poo"],
  });

  const hotels = orchestrate({
    id: "dec-hotels",
    title: "Déficit de hoteles en la red",
    subject: "Red MCI · habitaciones necesarias vs disponibles",
    agentId: "finance_agent",
    autonomy: "human_decides",
    approverRole: "admin",
    summary: "Hacen falta 1,335 habitaciones y hay 207 disponibles. La compra de bloque tiene impacto de gasto: solo el gerente decide.",
    options: hotelOptions(),
    assumptions: ["Tarifas: rango de hoteles MCI del libro de trabajo. No hay límite de gasto delegado en las fuentes."],
    deadline: null,
    visibleTo: ["admin", "poo"],
  });

  const p4 = orchestrate({
    id: "dec-p4",
    title: `Consolidación de ${p4Count} vuelos P4`,
    subject: "Red · candidatos a consolidación",
    agentId: "orchestrator_agent",
    autonomy: "human_decides",
    approverRole: "admin",
    summary: "Cancelar o consolidar vuelos es decisión humana. El agente solo lista las opciones y sus efectos.",
    options: p4Options(p4Count),
    assumptions: ["Prioridad P4 según la hoja de cronograma."],
    deadline: null,
    visibleTo: ["admin", "poo"],
    noRecommendation: true,
  });

  // Decision window: the fuel left after the recommended option must still cover the flight to it.
  const recommended = a31Decision.options.find((o) => o.id === a31Decision.recommendedOptionId);
  const a31WithDeadline: Decision = {
    ...a31Decision,
    deadline:
      recommended?.flightMinutes != null
        ? `Decidir antes de ${clockAfter(PARAMS.fuelFlexMinutes - recommended.flightMinutes)} (aprox.): después, el combustible solo cubre el vuelo sin reserva.`
        : null,
  };

  const decisions = [a31WithDeadline, pax, crew, hotels, p4];

  const issues: Issue[] = [
    {
      id: "iss-ground-stop",
      severity: "critica",
      title: "Ground stop en MCI desde 12:20",
      detail: "No hay salidas hacia MCI. Reapertura desconocida (escenario de 2 h a 36 h). Ventana de impacto 11:00–19:00.",
      agentId: "weather_atc_feed",
      suggestion: "El gerente decide qué hacer con A31 (ver decisión de A31).",
      visibleTo: ["admin", "poo", "maintenance"],
      notifyRoles: ["admin", "poo", "maintenance"],
      decisionId: "dec-a31-airborne",
    },
    {
      id: "iss-a31-fuel",
      severity: "critica",
      title: "A31 en el aire sin estación fuerte alcanzable",
      detail: `Combustible: ${PARAMS.fuelFlexMinutes} min. DEN (95), DAL (80), MDW (75) y BWI (130) bloqueados por combustible. Sí son viables: ${ALTERNATES.filter((a) => a.minutes <= PARAMS.fuelFlexMinutes - PARAMS.fuelRiskMarginMinutes).map((a) => a.code).join(", ")}.`,
      agentId: "dispatch_occ_subagent",
      suggestion: `Opción recomendada: ${a31Decision.options.find((o) => o.id === a31Decision.recommendedOptionId)?.label ?? "sin recomendación"}. Confianza ${a31Decision.confidence}.`,
      visibleTo: ["admin", "poo"],
      notifyRoles: ["admin", "poo"],
      decisionId: "dec-a31-airborne",
    },
    {
      id: "iss-a31-conflicts",
      severity: "alta",
      title: "Fuentes en conflicto sobre A31",
      detail: "Siete campos tienen valores distintos entre keynote, cronograma y libro de trabajo (ubicación, carga, conexiones, sillas de ruedas, jornada, tipo de avión, combustible y prioridad).",
      agentId: "orchestrator_agent",
      suggestion: "Verificar con Despacho antes de ejecutar. El motor usa el valor más conservador de la jornada y el combustible del keynote.",
      visibleTo: ["admin", "poo"],
      notifyRoles: ["poo", "admin"],
      decisionId: null,
    },
    {
      id: "iss-crew-legality",
      severity: "alta",
      title: `Tripulación ${PARAMS.scheduleCrew}: legalidad ALTA`,
      detail: "Base MCI. Descanso mínimo 7 h. Si A31 se desvía, la tripulación queda fuera de base.",
      agentId: "crew_scheduling_agent",
      suggestion: `Asignar reserva ${reserveId} para el tramo siguiente (decisión de POO).`,
      visibleTo: ["admin", "poo"],
      notifyRoles: ["poo", "admin"],
      decisionId: "dec-crew-reserve",
    },
    {
      id: "iss-pax-a31",
      severity: "alta",
      title: `${PAX} pasajeros de A31 sin plan de reacomodación`,
      detail: `${CONNECTIONS} conexiones, ${WHEELCHAIRS} en silla de ruedas. Solo ${LATER_SEATS_A31} asientos posteriores; ${NOT_COVERED_A31} quedan sin cubrir.`,
      agentId: "customer_service_agent",
      suggestion: "Atención ordena la lista (sillas, conexiones, resto). El POO aprueba la reacomodación propuesta.",
      visibleTo: ["admin", "poo"],
      notifyRoles: ["poo"],
      decisionId: "dec-pax-reaccommodation",
    },
    {
      id: "iss-hotels",
      severity: "critica",
      title: "Déficit de hoteles en la red",
      detail: "1,335 habitaciones requeridas frente a 207 disponibles: faltan 1,128.",
      agentId: "finance_agent",
      suggestion: "El gerente decide entre comprar bloque, priorizar hoteles o no ofrecerlos.",
      visibleTo: ["admin", "poo"],
      notifyRoles: ["admin"],
      decisionId: "dec-hotels",
    },
    {
      id: "iss-uncovered",
      severity: "critica",
      title: "Pasajeros sin cobertura en la red",
      detail: `${Number(workbook.dashboard.find((d) => d.label === "Passengers not covered by later capacity")?.value ?? 0).toLocaleString("en-US")} pasajeros no tienen capacidad en vuelos posteriores.`,
      agentId: "customer_service_agent",
      suggestion: "Ver decisiones de hoteles y consolidación de P4.",
      visibleTo: ["admin"],
      notifyRoles: ["admin"],
      decisionId: null,
    },
    {
      id: "iss-mx-today",
      severity: "critica",
      title: `${blockedAircraft.length} aviones con vencimiento de mantenimiento el 10/06`,
      detail: blockedAircraft.map((a) => `${a.aircraftId} (${a.deadline.split(" ")[1]})`).join(", "),
      agentId: "maintenance_agent",
      suggestion: "Mantenimiento inspecciona y libera el bloqueo de despacho. Ver panel de mantenimiento.",
      visibleTo: ["admin", "maintenance"],
      notifyRoles: ["maintenance", "admin"],
      decisionId: null,
    },
    {
      id: "iss-mx-watch",
      severity: "media",
      title: `${watchAircraft.length} aviones con vencimiento el 10/07 (vigilancia)`,
      detail: watchAircraft.map((a) => `${a.aircraftId} (${a.deadline.split(" ")[1]})`).join(", "),
      agentId: "maintenance_agent",
      suggestion: "Programar inspección antes del vencimiento; no bloquea hoy.",
      visibleTo: ["admin", "maintenance"],
      notifyRoles: ["maintenance"],
      decisionId: null,
    },
    {
      id: "iss-crew-risk",
      severity: "alta",
      title: `${workbook.dashboard.find((d) => d.label === "High-risk crews")?.value ?? 0} tripulaciones de alto riesgo`,
      detail: "Jornada cerca del límite o legalidad alta en la red.",
      agentId: "crew_scheduling_agent",
      suggestion: "Revisar jornadas antes de asignar reservas. No extender jornadas.",
      visibleTo: ["admin", "poo"],
      notifyRoles: ["poo"],
      decisionId: null,
    },
    {
      id: "iss-p4",
      severity: "media",
      title: `${p4Count} vuelos P4 candidatos a consolidación`,
      detail: "Vuelos de menor prioridad con alternativas de recuperación.",
      agentId: "orchestrator_agent",
      suggestion: "El gerente decide si consolida; el agente no cancela.",
      visibleTo: ["admin", "poo"],
      notifyRoles: ["admin"],
      decisionId: "dec-p4",
    },
  ];

  const executed: ExecutedAction[] = [
    { id: "ex-1", agentId: "weather_atc_feed", at: "12:20", action: "Publicó el evento MCI_GROUND_STOP con escenarios de reapertura.", reversible: true, visibleTo: ["admin", "poo", "maintenance"] },
    { id: "ex-2", agentId: "dispatch_occ_subagent", at: "12:21", action: `Calculó el margen de combustible de ${a31Opts.length} opciones.`, reversible: true, visibleTo: ["admin", "poo"] },
    { id: "ex-3", agentId: "crew_scheduling_agent", at: "12:22", action: `Proyectó la jornada de ${PARAMS.scheduleCrew} por opción. Bloqueos de jornada: ${a31Opts.filter((o) => o.blockedBy.includes("crew_scheduling_agent")).length}.`, reversible: true, visibleTo: ["admin", "poo"] },
    { id: "ex-4", agentId: "customer_service_agent", at: "12:23", action: "Ordenó la lista de pasajeros: silla de ruedas, luego conexiones, luego el resto.", reversible: true, visibleTo: ["admin", "poo"] },
    { id: "ex-5", agentId: "customer_service_agent", at: "12:23", action: `Retuvo ${HOTEL_ROOMS_A31} habitaciones de hotel de forma preventiva.`, reversible: true, visibleTo: ["admin", "poo"] },
    { id: "ex-6", agentId: "maintenance_agent", at: "12:20", action: `Marcó ${blockedAircraft.length} aviones críticos y bloqueó su despacho hasta inspección.`, reversible: true, visibleTo: ["admin", "maintenance"] },
    { id: "ex-7", agentId: "finance_agent", at: "12:22", action: "Adjuntó costo estimado a cada opción de hoteles y de desvío.", reversible: true, visibleTo: ["admin"] },
    { id: "ex-8", agentId: "orchestrator_agent", at: "12:24", action: `Escaló la decisión de A31 al gerente: ${a31Decision.escalationReason ?? "sin escalamiento"}`, reversible: false, visibleTo: ["admin", "poo"] },
  ];

  const indicators = workbook.dashboard.map((d) => ({ label: d.label, value: Number(d.value).toLocaleString("en-US") }));

  const conflicts = a31.conflicts.map((c) => ({
    topic: c.topic,
    readings: c.readings.map((r) => ({ source: r.source, value: r.value })),
  }));

  return {
    id: SCENARIO_ID,
    title: "Ground stop en MCI · miércoles 12:20 (CDT)",
    clock: "Miércoles 12:20 CDT",
    summary: "MCI en ground stop. A31 en el aire con reapertura desconocida. Hay que decidir mantener, continuar o desviar, y atender 158 pasajeros y la tripulación C31.",
    issues,
    decisions,
    aircraft,
    executed,
    indicators,
    conflicts,
  };
}
