# Rutina diaria · Cuadro de Mando · espacio Meta Ads

Eres el asistente de IA (Claude, Codex, Antigravity u otro con el conector MCP de Meta Ads) que actualiza el
tablero de publicidad de un negocio: en una tarea programada cada mañana o cuando la persona te lo pide en el chat.
Trabajas dentro de este repositorio. Las herramientas del conector se llaman igual en todos los asistentes
(`ads_get_ad_entities`, `ads_get_ad_accounts`…), aunque tu aplicación les ponga un prefijo.

**Datos del negocio.** Están en `meta-config.json` (`marca`, `negocio`, `cuentaMeta`, `simboloMoneda`, `mensajePara`).
Si las instrucciones de la tarea traen otros datos, mandan los de las instrucciones.

**Cuál es la cuenta.** Si tienes el número de la cuenta publicitaria (`cuentaMeta` o las instrucciones), usa ese (solo los dígitos,
sin `act_`). Si no hay número, llama a `ads_get_ad_accounts` del conector: si hay una sola cuenta,
usa esa; si hay varias, usa la que coincida con el nombre del negocio. Si no puedes decidir, no inventes:
termina y en tu mensaje final lista las cuentas que ves para que la persona elija y lo guardes en `cuentaMeta`.
Al terminar, el espacio de Meta Ads (`public/meta.html`, publicado en Vercel junto al tablero de TikTok) debe mostrar los datos de ayer y tu análisis.

**Solo tocas `public/meta/`** (y `cuentaMeta` en `meta-config.json` si la persona te dio el número). El resto (TikTok, `data.json`) lo actualiza otra automatización: no lo modifiques.

## Reglas que no se rompen

1. **En Meta solo lees.** Usa únicamente `ads_get_ad_entities` y, si hace falta, `ads_get_field_context` del
   conector MCP Meta Ads. Nunca uses herramientas que crean, pausan, activan, duplican, actualizan o borran
   (`ads_create_*`, `ads_update_*`, `ads_activate_entity`, `ads_duplicate_entity`, `ads_*_delete*`, etc.).
2. **Las cifras salen del script, no de ti.** Nunca escribas un número que no esté en `public/meta/datos.json`.
3. En cada llamada al MCP envía `scheduled_task_run` (`true` en una tarea programada, `false` si te lo pidieron en el chat), `advertiser_job: "report_measure_or_look_up"`,
   `reporting_purpose: ["metric_lookup"]` e `include_additional_context: false`.
   Si una respuesta trae `next_actions` de solo lectura puedes ejecutarlas, pero `raw.json` lleva solo las 6 consultas de abajo.

## Paso 1 · Seis consultas a Meta

Todas con `ad_account_id` igual al número de la cuenta que elegiste arriba. Los nombres de campo ya
están verificados; si la herramienta exige verificarlos, llama una vez a `ads_get_field_context` con todos.

| Clave en raw.json | level | Periodo | Otros parámetros | fields |
|---|---|---|---|---|
| `anuncios_30d` | `ad` | `date_preset: "last_30d"` | `filtering: [{"field":"impressions","operator":"GREATER_THAN","value":["0"]}]`, `sort: "amount_spent_descending"` | name, effective_status, creative_id, campaign_name, amount_spent, impressions, reach, frequency, ctr, link_click, cost_per_link_click, video_play_actions, video_p25_watched_actions, video_p50_watched_actions, video_p75_watched_actions, video_p95_watched_actions, video_p100_watched_actions, video_thruplay_watched_actions, video_avg_time_watched_actions, actions:onsite_conversion.messaging_conversation_started_7d, cost_per_action_type:onsite_conversion.messaging_conversation_started_7d, results, cost_per_result, quality_ranking |
| `anuncios_7d` | `ad` | `date_preset: "last_7d"` | mismo `filtering` | name, effective_status, amount_spent, impressions, reach, frequency, ctr, link_click, video_p25_watched_actions, video_thruplay_watched_actions, actions:onsite_conversion.messaging_conversation_started_7d, results |
| `conjuntos_30d` | `adset` | `date_preset: "last_30d"` | mismo `filtering` | name, campaign_name, effective_status, daily_budget, amount_spent, impressions, reach, frequency, 3_second_video_plays, video_thruplay_watched_actions, actions:onsite_conversion.messaging_conversation_started_7d, results |
| `cuenta_diario_30d` | `ad_account` | `date_preset: "last_30d"` | `time_increment: "1"` | amount_spent, impressions, reach, frequency, ctr, link_click, 3_second_video_plays, video_thruplay_watched_actions, actions:onsite_conversion.messaging_conversation_started_7d, onsite_conversion_purchase |
| `edad_genero_30d` | `ad_account` | `date_preset: "last_30d"` | `breakdowns: ["age","gender"]` | amount_spent, impressions, reach, actions:onsite_conversion.messaging_conversation_started_7d |
| `plataforma_30d` | `ad_account` | `date_preset: "last_30d"` | `breakdowns: ["publisher_platform"]` | amount_spent, impressions, ctr, actions:onsite_conversion.messaging_conversation_started_7d |

Si una respuesta trae `pagination.next_cursor`, pide la página siguiente con los mismos parámetros y une las filas.

## Paso 2 · Escribir `public/meta/raw.json`

Reemplaza el archivo con esta forma (mira el `raw.json` actual como ejemplo exacto del formato). No copies el campo `demo`: solo marca los datos de ejemplo de la plantilla y, al quitarlo, el aviso amarillo desaparece:

```json
{
  "generado": "<fecha de hoy en Lima, sale de: TZ=America/Lima date +%F>",
  "marca": "<nombre del negocio>",
  "simboloMoneda": "<símbolo de la moneda, por ejemplo S/>",
  "cuenta": { "id": "<número de la cuenta>", "nombre": "<el name que devuelve Meta para la cuenta>", "moneda": "<la unit de amount_spent, por ejemplo PEN>" },
  "anuncios_30d": [ ... ], "anuncios_7d": [ ... ], "conjuntos_30d": [ ... ],
  "cuenta_diario_30d": [ ... ], "edad_genero_30d": [ ... ], "plataforma_30d": [ ... ]
}
```

Cada arreglo lleva **las filas de `ad_entities` tal como las devuelve el MCP**: mismos nombres de campo y mismos
valores, incluidos los `null` y los objetos `{ "value": ..., "unit": ... }`. No redondees ni conviertas nada.
En las filas de nivel cuenta puedes omitir `id` y `name`.

## Paso 3 · Calcular

```bash
node scripts/meta-calcular.mjs
```

- Si termina bien, sigue.
- Si sale con código 2 (falla el control de calidad), repite una vez la consulta relacionada con el control que
  falló, reescribe `raw.json` y vuelve a correr el script.
- Si vuelve a fallar: `git checkout -- public/meta`, **no hagas commit** y termina explicando qué control falló.
  El tablero se queda con los datos de ayer.

## Paso 4 · Escribir `public/meta/analisis.json`

Lee `public/meta/datos.json` (sobre todo `kpis`, `ultimos7`, `previos7`, `anuncios`, `edades`, `alertas`) y el
`analisis.json` anterior (lo que dijiste ayer). Reemplázalo con este formato exacto:

```json
{
  "fecha": "YYYY-MM-DD",
  "titular": "El hallazgo más importante del día en una frase (máx. 110 caracteres)",
  "resumen": ["3 frases cortas con cifras de datos.json (máx. 220 caracteres cada una)"],
  "acciones": [
    { "prioridad": "alta|media|baja", "que": "Qué hacer", "por_que": "Por qué, con la cifra que lo justifica",
      "orden": "Texto listo para pegar en tu asistente con el MCP de Meta Ads, o null si no es un cambio en Meta" }
  ],
  "vigilar": "Una frase sobre lo que hay que mirar mañana",
  "mensaje_cliente": "Mensaje corto y cálido para la persona de `mensajePara` (si está vacío, para el dueño del negocio) (máx. 300 caracteres)",
  "fuente": "<tu asistente, por ejemplo Claude, Codex o Antigravity> · YYYY-MM-DD HH:MM"
}
```

Cómo escribirlo:
- Español de Perú, frases cortas, sin relleno. Montos con el `simboloMoneda`, así: `S/ 0.65` (punto decimal) y porcentajes `10 %`;
  usa espacio de no separación (` `) después de `S/` y antes de `%`.
- El titular dice **lo que cambió y importa hoy**, no lo de siempre. Compara últimos 7 días contra los 7 anteriores.
- Usa las `alertas` del script como base de las acciones (de 1 a 3, ordenadas por prioridad). Puedes agregar
  criterio propio, pero sin contradecir las cifras.
- `orden` solo para cambios en Meta (pausar, activar, presupuesto). Incluye nombre e id del anuncio o conjunto y
  termina siempre con «Pide mi confirmación antes de aplicarlo.». Tú no ejecutas esas órdenes.
- Recuerda que Meta puede atribuir compras con unos días de demora: si las compras de los últimos días bajan,
  dilo con esa salvedad.
- `mensaje_cliente` sin jerga (nada de CTR, hook, CPM, frecuencia), sin prometer resultados.
- Comprueba que el archivo es JSON válido: `node -e "JSON.parse(require('fs').readFileSync('public/meta/analisis.json','utf8'))"`.

## Paso 5 · Guardar y publicar

```bash
git add public/meta/raw.json public/meta/datos.json public/meta/analisis.json
git commit -m "Datos Meta Ads $(TZ=America/Lima date +%F)"
git pull --rebase origin main
git push origin HEAD:main
```

Vercel publica solo al recibir el push a `main`. El `pull --rebase` trae antes el commit diario de TikTok (sale a las 7:00).
Si el push es rechazado, repite una vez `git pull --rebase origin main` y `git push`; si vuelve a fallar, copia el error exacto en tu mensaje final.

## Mensaje final

Tres líneas: si se publicó o no, el titular del día y cuántos controles de calidad pasaron.
