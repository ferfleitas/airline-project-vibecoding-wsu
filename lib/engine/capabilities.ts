import type { Role } from "./types";

/**
 * Decision rights per agent. The JSON spec lists actions with an autonomy tier;
 * this table turns them into concrete rights for the prototype:
 *  - decidesAlone: ai_executes, reversible, logged, stoppable.
 *  - recommends:   ai_recommends, a named human approves in the decision queue.
 *  - humanOnly:    human_decides, the agent only prepares options.
 *  - blocks:       hard blocks; only a human releases them, the orchestrator cannot override.
 *  - status:       implemented in this prototype or only specified.
 */
export interface Capability {
  agentId: string;
  status: "implementado" | "especificado";
  decidesAlone: string[];
  recommends: string[];
  humanOnly: string[];
  blocks: string[];
  cannot: string[];
  approver: Role;
  inputs: string[];
  /** What changed compared with the JSON-only spec. */
  improvement: string;
}

export const CAPABILITIES: Capability[] = [
  {
    agentId: "orchestrator_agent",
    status: "implementado",
    decidesAlone: [
      "Ordenar las recomendaciones y pasarlas por los controles requeridos",
      "Escalar al gerente cualquier decisión bloqueada o con confianza < 0.7",
    ],
    recommends: ["Ranking de opciones con la razón de cada puesto"],
    humanOnly: ["Elegir la opción final de una decisión humana"],
    blocks: [],
    cannot: ["Anular un bloqueo de seguridad, legal, tripulación o mantenimiento", "Cancelar o desviar vuelos", "Publicar a clientes"],
    approver: "admin",
    inputs: ["Recomendaciones de todos los agentes", "Reglas de prioridad P1–P4", "Confianza de cada recomendación"],
    improvement:
      "Antes solo describía el flujo. Ahora calcula el ranking con puntajes por verificación y marca como escalada cualquier decisión con confianza < 0.7.",
  },
  {
    agentId: "weather_atc_feed",
    status: "implementado",
    decidesAlone: ["Publicar el evento de ground stop y los escenarios de reapertura (2 h, 12–24 h, 24–36 h)"],
    recommends: [],
    humanOnly: [],
    blocks: [],
    cannot: ["Dar recomendaciones operativas", "Autorizar aterrizajes (eso es del ATC externo)"],
    approver: "poo",
    inputs: ["Keynote: ground stop 12:20, reapertura desconocida", "Ventana de impacto 11:00–19:00"],
    improvement:
      "Antes solo marcaba el evento. Ahora adjunta la incertidumbre de reapertura a cada opción, en especial a la de mantener en el aire.",
  },
  {
    agentId: "dispatch_occ_subagent",
    status: "implementado",
    decidesAlone: [
      "Calcular el margen de combustible y la hora límite de decisión para cada opción",
      "Descartar alternos que el combustible declarado no alcanza",
    ],
    recommends: ["Mantener, continuar o desviar A31 (con alterno elegido)"],
    humanOnly: ["Elegir mantener, continuar o desviar"],
    blocks: ["Bloquea una opción si el margen de combustible es negativo (seguridad)"],
    cannot: ["Ejecutar un desvío", "Asumir control del ATC o del aeropuerto"],
    approver: "admin",
    inputs: ["Combustible: 55 min de flexibilidad (keynote)", "Tiempos de vuelo a alternos (supuesto)", "Mapa de tiers y estaciones fuertes"],
    improvement:
      "Antes era texto sin cifras. Ahora cada alterno tiene margen de combustible en minutos y la opción que no llega aparece bloqueada con su razón.",
  },
  {
    agentId: "crew_scheduling_agent",
    status: "implementado",
    decidesAlone: [
      "Proyectar la jornada restante de la tripulación para cada opción",
      "Bloquear opciones que exceden la jornada (bloqueo duro)",
    ],
    recommends: ["Asignar la reserva disponible en MCI (R01, pareja de pilotos) para el tramo siguiente"],
    humanOnly: ["Liberar un bloqueo de tripulación"],
    blocks: ["Bloquea opciones donde la jornada restante llega a cero"],
    cannot: ["Extender jornada", "Asignar reservas que violen calificación o restricciones"],
    approver: "poo",
    inputs: ["Jornada restante A31 (4:20 keynote; FA 3.3 h workbook)", "Reservas en MCI", "Base de la tripulación: MCI"],
    improvement:
      "Ahora usa la jornada más conservadora de las fuentes y proyecta la jornada restante por opción, no solo la lista de reservas.",
  },
  {
    agentId: "maintenance_agent",
    status: "implementado",
    decidesAlone: [
      "Marcar aviones con vencimiento de mantenimiento dentro de la jornada",
      "Bloquear su despacho hasta inspección (bloqueo duro)",
    ],
    recommends: ["Reposicionar la aeronave a una base de mantenimiento antes de su vencimiento"],
    humanOnly: ["Liberar el bloqueo tras inspección (mantenimiento o gerente)"],
    blocks: ["Bloquea despacho de aviones con vencimiento 10/06 (dentro de la jornada)"],
    cannot: ["Aprobar la aeronavegabilidad (solo la libera un humano)"],
    approver: "maintenance",
    inputs: ["Vencimientos de mantenimiento (libro de trabajo)", "Estaciones con capacidad (keynote)"],
    improvement:
      "Antes solo listaba aviones. Ahora el bloqueo tiene dueño, fecha límite y un botón de liberación con motivo que queda en la bitácora.",
  },
  {
    agentId: "safety_agent",
    status: "implementado",
    decidesAlone: ["Bloquear una recomendación con razón escrita", "Avisar al oficial de seguridad"],
    recommends: [],
    humanOnly: ["Liberar un bloqueo de seguridad"],
    blocks: ["Bloquea opciones con combustible insuficiente", "Bloquea planes que saturan la terminal"],
    cannot: ["Aprobar su propia liberación", "Optimizar por costo o puntualidad"],
    approver: "admin",
    inputs: ["Verificaciones de Despacho (combustible)", "Señales de saturación de terminal"],
    improvement:
      "Ahora bloquea opciones concretas con el margen que falta en minutos. Antes el bloqueo no tenía número.",
  },
  {
    agentId: "customer_service_agent",
    status: "implementado",
    decidesAlone: [
      "Ordenar la lista de pasajeros: silla de ruedas, luego conexiones, luego el resto",
      "Retener habitaciones de hotel de forma preventiva (reversible)",
    ],
    recommends: ["Reacomodación masiva en vuelos posteriores o por conexión"],
    humanOnly: ["Mensajes públicos nuevos o sensibles"],
    blocks: [],
    cannot: ["Prometer horas de llegada desconocidas", "Dejar menores o asistidos sin plan"],
    approver: "poo",
    inputs: ["Pasajeros A31: 158, 42 conexiones, 3 sillas de ruedas (keynote)", "Asientos posteriores MCI–DEN (49 y 152: conflicto)", "Hoteles MCI (libro de trabajo)"],
    improvement:
      "Ahora ordena pasajeros con la regla de prioridad del JSON y estima el déficit de hoteles en la red.",
  },
  {
    agentId: "finance_agent",
    status: "implementado",
    decidesAlone: ["Adjuntar costo estimado a cada opción", "Avisar al cruzar un umbral de gasto"],
    recommends: [],
    humanOnly: [],
    blocks: [],
    cannot: ["Bloquear o vetar una acción operativa", "Aprobar gasto fuera de límites delegados"],
    approver: "admin",
    inputs: ["Tarifas de hoteles MCI (libro de trabajo)", "Habitaciones estimadas por opción"],
    improvement:
      "Ahora da un rango de costo con las tarifas reales de los hoteles, no solo un texto de advertencia.",
  },
];

/** Agents that exist in the JSON but are not built in this prototype (prototype_mvp.deferred). */
export const DEFERRED_AGENTS: { agentId: string; role: string }[] = [
  { agentId: "legal_agent", role: "Bloqueo legal y pasajeros con derechos (regla 14 CFR 117 vía motor regulatorio)" },
  { agentId: "airport_logistics_agent", role: "Capacidad de estaciones alternas, hoteles y traslados" },
  { agentId: "network_planning_agent", role: "Recuperación de la red al día siguiente y ferry flights" },
  { agentId: "communications_agent", role: "Mensajes a clientes y empleados (aprobados por el gerente)" },
];

export const CAPABILITY_BY_ID = new Map(CAPABILITIES.map((c) => [c.agentId, c]));
