# Backoffice · Ground stop MCI (A31)

Backoffice de decisión para el ejercicio del ground stop en MCI del miércoles 12:20.
Los agentes leen los datos del ejercicio, calculan opciones y avisos, y **solo recomiendan**. Las decisiones son humanas.

Los datos son sintéticos (ejercicio de clase). No hay conexión a sistemas reales, ni FAA, ni base de datos externa.

## Ejecutar

```bash
npm install
npm run dev        # http://localhost:3847
```

Para producción: `npm run build && npm start`.

## Roles y cuentas de demostración

| Rol | Usuario | Contraseña | Ve |
|---|---|---|---|
| Gerente (admin) | `gerente` | `gerente123` | Todo: problemas, decisiones, avisos, aviones, indicadores, reporte, reinicio |
| POO | `poo` | `poo123` | Su agente, sugerencias, avisos y problemas de operaciones, reporte |
| Mantenimiento | `mantenimiento` | `mant123` | Aviones y bloqueos de despacho, avisos de mantenimiento, reporte |

El inicio de sesión no muestra contraseñas: las cuentas están aquí, en el README.

Cada vista muestra el aviso del problema, la posible solución que propone el agente y la verificación de cada agente por opción.

## Quién decide qué

Según `disruption_agent_system_v2.json` (autonomy_tiers):

- **Decide el gerente** (`human_decides`): A31 en vuelo (mantener, continuar o desviar), déficit de hoteles, consolidación de vuelos P4.
- **Recomienda el agente, aprueba el POO** (`ai_recommends`): reacomodación de pasajeros de A31, reserva de tripulación. El POO puede escalar al gerente.
- **Ejecuta el agente** (`ai_executes`): ordenar pasajeros, retener habitaciones, marcar y bloquear aviones con vencimiento del 10/06. Quedan en la bitácora.
- **Bloqueos duros** (combustible, jornada, mantenimiento): solo el gerente libera un bloqueo de opción, con motivo escrito. El mantenimiento libera el despacho de sus aviones tras inspección.

La página `/agentes` describe las capacidades concretas de cada agente.

## Diseño

La interfaz sigue el design system de `docs/DESIGN.md` (Southwest Ops Console). Los tokens de color, tipografía y radios están en `tailwind.config.ts`; las clases semánticas (`card`, `btn-action`, `badge`, `field`) en `app/globals.css`.

## Estructura

```
app/                    páginas (login, gerente, poo, mantenimiento, agentes, reporte) y server actions
components/             UI, tarjeta de decisión, avisos, tabla de problemas
lib/engine/             agentes, capacidades, parámetros y motor del escenario
lib/server/             persistencia JSON, contraseñas (scrypt), sesión, modelo, reporte
data/seed/              datos fuente importados (A31, libro de trabajo, cronograma, tiers, keynote)
disruption_agent_system_v2.json   especificación de agentes (fuente de verdad)
regulatory_rules_v1.json          reglas regulatorias (pendiente de integrar en el motor)
```

El estado (decisiones, sesiones, avisos leídos, bitácora) se guarda en `data/runtime/backoffice-state.json` y no se versiona. Para reiniciar el ejercicio, usa **Reiniciar escenario** en la vista del gerente.

## Supuestos del ejercicio

Los valores marcados como supuesto están en `lib/engine/config.ts` y no están en las fuentes: tiempos de vuelo a alternos, espera antes de ejecutar, tiempo en tierra y umbrales de riesgo. Los conflictos entre fuentes sobre A31 (ubicación, carga, jornada, combustible, tipo de avión, prioridad) se muestran sin resolver; el motor usa el valor más conservador.

## Limitaciones

- Autenticación de demostración: contraseñas en el README y sin límite de intentos. No usar en producción.
- Sin protección CSRF más allá de `sameSite=lax`.
- Los agentes de legal, logística de aeropuerto, planificación de red y comunicaciones están especificados, no construidos.
