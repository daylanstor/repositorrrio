// Cuadro de Mando · espacio Meta Ads · calcula todas las métricas a partir de public/meta/raw.json
// (los datos que la tarea de Claude trae con el MCP de Meta Ads) y escribe
// public/meta/datos.json. Los números SIEMPRE salen de aquí, nunca de la IA.
// Uso: node scripts/meta-calcular.mjs   (sale con código 2 si falla el control de calidad)
import { readFileSync, writeFileSync } from "node:fs";

const RAIZ = new URL("../", import.meta.url);
const raw = JSON.parse(readFileSync(new URL("public/meta/raw.json", RAIZ), "utf8"));
const cfg = JSON.parse(readFileSync(new URL("meta-config.json", RAIZ), "utf8"));

// ---------- lectura tolerante de los formatos del MCP ----------
const num = (v) => {
  if (v == null) return 0;
  if (typeof v === "object") return "value" in v ? num(v.value) : 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const s = String(v).replace("%", "").replace(/\s/g, "");
  if (/not available/i.test(s)) return 0;
  const n = Number(s.includes(",") && !s.includes(".") ? s.replace(",", ".") : s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const resultado = (r) => (r && Array.isArray(r.values) ? num(r.values[0]?.value) : 0);
const CONV = "actions:onsite_conversion.messaging_conversation_started_7d";
const div = (a, b) => (b > 0 ? a / b : null);
const r2 = (x, d = 2) => (x == null ? null : Math.round(x * 10 ** d) / 10 ** d);
const cambio = (a, b) => (b > 0 ? r2(((a - b) / b) * 100, 1) : null);

// ---------- serie diaria de la cuenta ----------
const dias = (raw.cuenta_diario_30d || [])
  .map((d) => {
    const impr = num(d.impressions);
    return {
      fecha: d.date_start,
      gasto: num(d.amount_spent),
      impresiones: impr,
      alcance: num(d.reach),
      clics: num(d.link_click),
      ctrTodos: num(d.ctr),
      vistas3s: num(d["3_second_video_plays"]),
      thruplay: num(d.video_thruplay_watched_actions),
      conversaciones: num(d[CONV]),
      compras: num(d.onsite_conversion_purchase),
    };
  })
  .sort((a, b) => a.fecha.localeCompare(b.fecha));

const sumar = (filas) => {
  const t = { gasto: 0, impresiones: 0, clics: 0, vistas3s: 0, thruplay: 0, conversaciones: 0, compras: 0, ctrPond: 0 };
  for (const d of filas) {
    for (const k of ["gasto", "impresiones", "clics", "vistas3s", "thruplay", "conversaciones", "compras"]) t[k] += d[k];
    t.ctrPond += d.ctrTodos * d.impresiones;
  }
  return {
    gasto: r2(t.gasto), impresiones: t.impresiones, clics: t.clics, conversaciones: t.conversaciones, compras: t.compras,
    vistas3s: t.vistas3s, thruplay: t.thruplay,
    ctrTodos: r2(div(t.ctrPond, t.impresiones)),
    ctrEnlace: r2(div(t.clics * 100, t.impresiones)),
    cpm: r2(div(t.gasto * 1000, t.impresiones)),
    cpc: r2(div(t.gasto, t.clics)),
    costoConversacion: r2(div(t.gasto, t.conversaciones)),
    costoCompra: r2(div(t.gasto, t.compras)),
    hookRate: r2(div(t.vistas3s * 100, t.impresiones), 1),
    holdRate: r2(div(t.thruplay * 100, t.vistas3s), 1),
  };
};

const ult7 = dias.slice(-7), prev7 = dias.slice(-14, -7);
const total = sumar(dias), s7 = sumar(ult7), p7 = sumar(prev7);
const conjuntos = raw.conjuntos_30d || [];
const alcance30 = conjuntos.reduce((a, c) => a + num(c.reach), 0);
total.alcance = alcance30;
total.frecuencia = r2(div(total.impresiones, alcance30));
const presupuestoDiario = conjuntos.filter((c) => c.effective_status === "ACTIVE").reduce((a, c) => a + num(c.daily_budget), 0);

const kpis = ["gasto", "conversaciones", "costoConversacion", "compras", "costoCompra", "hookRate", "holdRate", "ctrEnlace", "cpm"].map((k) => ({
  id: k, valor30: total[k], valor7: s7[k], previo7: p7[k], cambio7: cambio(s7[k], p7[k]),
}));

// ---------- anuncios ----------
const a7 = Object.fromEntries((raw.anuncios_7d || []).map((a) => [a.id, a]));
const anuncios = (raw.anuncios_30d || [])
  .filter((a) => num(a.impressions) > 0)
  .map((a) => {
    const impr = num(a.impressions), gasto = num(a.amount_spent), conv = num(a[CONV]), compras = resultado(a.results);
    const p = ["p25", "p50", "p75", "p95", "p100"].map((k) => num(a[`video_${k}_watched_actions`]));
    const s = a7[a.id];
    return {
      id: a.id, nombre: a.name.replace(/\s+/g, " ").trim(), estado: a.effective_status, calidad: a.quality_ranking || "UNKNOWN",
      gasto: r2(gasto), participacion: r2(div(gasto * 100, total.gasto), 1), impresiones: impr, frecuencia: r2(num(a.frequency)),
      ctrTodos: r2(num(a.ctr)), ctrEnlace: r2(div(num(a.link_click) * 100, impr)), cpc: r2(div(gasto, num(a.link_click))),
      conversaciones: conv, costoConversacion: r2(div(gasto, conv)), compras, costoCompra: r2(div(gasto, compras)),
      ganchoP25: r2(div(p[0] * 100, impr), 1),
      retencion: p.map((x) => r2(div(x * 100, impr), 1)),
      completan: r2(div(p[4] * 100, p[0]), 1),
      holdRate: r2(div(num(a.video_thruplay_watched_actions) * 100, num(a.video_play_actions)), 1),
      tiempoMedio: num(a.video_avg_time_watched_actions),
      ctr7: s ? r2(num(s.ctr)) : null, gasto7: s ? r2(num(s.amount_spent)) : 0, frecuencia7: s ? r2(num(s.frequency)) : null,
    };
  })
  .sort((a, b) => b.gasto - a.gasto);

// ---------- audiencia ----------
const porEdad = {}, porGenero = {};
for (const f of raw.edad_genero_30d || []) {
  const g = num(f.amount_spent), c = num(f[CONV]);
  for (const [mapa, clave] of [[porEdad, f.age], [porGenero, f.gender]]) {
    mapa[clave] ??= { gasto: 0, conversaciones: 0, alcance: 0 };
    mapa[clave].gasto += g; mapa[clave].conversaciones += c; mapa[clave].alcance += num(f.reach);
  }
}
const gastoAud = Object.values(porEdad).reduce((a, x) => a + x.gasto, 0);
const convAud = Object.values(porEdad).reduce((a, x) => a + x.conversaciones, 0);
const fila = ([k, x]) => ({ segmento: k, gasto: r2(x.gasto), pctGasto: r2(div(x.gasto * 100, gastoAud), 1), conversaciones: x.conversaciones, pctConv: r2(div(x.conversaciones * 100, convAud), 1), costoConversacion: r2(div(x.gasto, x.conversaciones)) });
const edades = Object.entries(porEdad).map(fila).sort((a, b) => a.segmento.localeCompare(b.segmento));
const generos = Object.entries(porGenero).map(fila).sort((a, b) => b.gasto - a.gasto);
const generosClave = ["female", "male", "unknown"];
const edadesClave = [...new Set((raw.edad_genero_30d || []).map((f) => f.age))].sort();
const edadGenero = edadesClave.map((age) => ({ edad: age, celdas: generosClave.map((g) => { const f = (raw.edad_genero_30d || []).find((x) => x.age === age && x.gender === g); return { genero: g, gasto: r2(num(f?.amount_spent)), conversaciones: num(f?.[CONV]) }; }) }));
const embudo = [
  { etapa: "Impresiones", valor: total.impresiones },
  { etapa: "Vistas de 3 s", valor: total.vistas3s },
  { etapa: "ThruPlay", valor: total.thruplay },
  { etapa: "Clics al enlace", valor: total.clics },
  { etapa: "Conversaciones", valor: total.conversaciones },
  { etapa: "Compras", valor: total.compras },
];
const plataformas = (raw.plataforma_30d || []).map((p) => ({ plataforma: p.publisher_platform, gasto: r2(num(p.amount_spent)), pctGasto: r2(div(num(p.amount_spent) * 100, total.gasto), 1), ctrTodos: r2(num(p.ctr)), conversaciones: num(p[CONV]), costoConversacion: r2(div(num(p.amount_spent), num(p[CONV]))) }));

// ---------- motor de reglas (umbrales en meta-config.json) ----------
const U = cfg.umbrales, alertas = [];
const add = (nivel, titulo, detalle, orden = null) => alertas.push({ nivel, titulo, detalle, orden });
const MON = raw.simboloMoneda || cfg.simboloMoneda || "S/";
const MARCA = raw.marca || cfg.marca || raw.cuenta?.nombre || "Mi negocio";
const soles = (x) => `${MON}\u00a0${x?.toFixed(2)}`;
const cCtr = cambio(s7.ctrTodos, p7.ctrTodos);
if (cCtr != null && cCtr <= -U.caidaCtrPct) add("atencion", `El CTR bajó ${Math.abs(cCtr)} % esta semana`, `Pasó de ${p7.ctrTodos} % a ${s7.ctrTodos} % (últimos 7 días contra los 7 anteriores) con frecuencia baja: el creativo empieza a cansar o cambió la subasta. Conviene preparar un creativo nuevo antes de que suba el costo.`, null);
const cConv = cambio(s7.costoConversacion, p7.costoConversacion);
if (cConv != null && cConv >= U.subidaCostoPct) add("atencion", `La conversación cuesta ${cConv} % más que la semana pasada`, `${soles(p7.costoConversacion)} → ${soles(s7.costoConversacion)}.`);
if (cConv != null && cConv <= -U.subidaCostoPct) add("bien", `La conversación cuesta ${Math.abs(cConv)} % menos que la semana pasada`, `${soles(p7.costoConversacion)} → ${soles(s7.costoConversacion)}.`);
const cCompras = cambio(s7.compras, p7.compras);
if (cCompras != null && cCompras <= -U.caidaComprasPct) add("alerta", `Las compras bajaron ${Math.abs(cCompras)} % esta semana`, `${p7.compras} → ${s7.compras} compras registradas por Meta, aunque las conversaciones ${s7.conversaciones >= p7.conversaciones ? "subieron" : "también bajaron"} (${p7.conversaciones} → ${s7.conversaciones}). Si los chats llegan pero no cierran, el problema está en la atención o la oferta, no en el anuncio: revisar los chats sin pedido.`);
if (total.hookRate != null) add(total.hookRate >= U.hookBueno ? "bien" : total.hookRate < U.hookDebil ? "alerta" : "atencion", `Gancho: ${total.hookRate} % llega a 3 segundos`, total.hookRate >= U.hookBueno ? "Por encima de la referencia de 30 %: el inicio del video detiene el scroll." : "Por debajo de la referencia: rehacer los primeros 3 segundos.");
if (total.holdRate != null && total.holdRate < U.holdDebil) add("atencion", `Retención media: ${total.holdRate} % de quienes pasan los 3 s llegan al ThruPlay`, "El cuerpo del video pierde gente: recortar o acelerar la parte central.");
const activos = anuncios.filter((a) => a.estado === "ACTIVE");
const mejor = activos.filter((a) => a.costoConversacion).sort((a, b) => a.costoConversacion - b.costoConversacion)[0];
if (mejor && total.costoConversacion && mejor.costoConversacion <= total.costoConversacion * U.escalarSiCostoMenorA && mejor.frecuencia < U.frecuenciaFatiga && mejor.calidad === "ABOVE_AVERAGE") {
  const nuevo = r2(presupuestoDiario * (1 + U.escalarPct / 100));
  add("oportunidad", `Escalar: «${mejor.nombre}» consigue conversaciones a ${soles(mejor.costoConversacion)}`, `Frecuencia ${mejor.frecuencia} y calidad por encima del promedio. Subir el presupuesto del conjunto de ${soles(presupuestoDiario)} a ${soles(nuevo)} al día (+${U.escalarPct} %).`,
    `En la cuenta de ${MARCA} (${raw.cuenta.id}), sube el presupuesto diario del conjunto activo «${conjuntos[0]?.name}» de ${soles(presupuestoDiario)} a ${soles(nuevo)}. Muéstrame el cambio y pide mi confirmación antes de aplicarlo.`);
}
for (const a of anuncios) {
  if (a.frecuencia >= U.frecuenciaFatiga) add("alerta", `Fatiga en «${a.nombre}»: frecuencia ${a.frecuencia}`, "Rotar el creativo.", `Pausa el anuncio «${a.nombre}» (id ${a.id}) en la cuenta de ${MARCA}. Pide mi confirmación antes.`);
  if (a.estado === "ACTIVE" && total.costoCompra && a.gasto >= total.costoCompra * U.pausarSiGastoSinCompraX && a.compras === 0) add("alerta", `«${a.nombre}» gastó ${soles(a.gasto)} sin compras`, "Más de dos veces el costo por compra promedio.", `Pausa el anuncio «${a.nombre}» (id ${a.id}) en la cuenta de ${MARCA}. Pide mi confirmación antes.`);
  if (a.estado === "ACTIVE" && a.gasto7 != null && s7.gasto > 0 && (a.gasto7 / s7.gasto) * 100 < U.anuncioOlvidadoPct) add("atencion", `Meta casi no le da entrega a «${a.nombre}»`, `Solo ${soles(a.gasto7)} de ${soles(s7.gasto)} en 7 días. Ocupa un espacio que podría usar un creativo nuevo.`, `Pausa el anuncio «${a.nombre}» (id ${a.id}) en la cuenta de ${MARCA} y sugiéreme qué creativo nuevo subir en su lugar. Pide mi confirmación antes de pausar.`);
}
const top = [...edades].sort((a, b) => b.pctGasto - a.pctGasto);
const dosTop = top.slice(0, 2);
const pctTop = r2(dosTop.reduce((a, e) => a + e.pctGasto, 0), 1), convTop = r2(dosTop.reduce((a, e) => a + e.pctConv, 0), 1);
if (dosTop.length === 2 && pctTop >= U.concentracionEdadPct) add("hallazgo", `El ${pctTop} % del gasto va a personas de ${dosTop.map((e) => e.segmento).join(" y ")} años`, `Y generan el ${convTop} % de las conversaciones. ${convTop >= pctTop ? "Es el público que de verdad responde: hablarle a él en los próximos creativos." : "Responden menos de lo que cuestan: prueba creativos para otras edades."}`);
const ritmo = presupuestoDiario ? r2((s7.gasto / (presupuestoDiario * 7)) * 100, 1) : null;
if (ritmo != null && ritmo < U.ritmoMinimoPct) add("atencion", `Entrega al ${ritmo} % del presupuesto`, `Gastó ${soles(s7.gasto)} de ${soles(presupuestoDiario * 7)} posibles en 7 días.`);

// ---------- control de calidad de los datos ----------
const cerca = (a, b, tol) => b === 0 ? a === 0 : Math.abs(a - b) / b <= tol;
const gastoConj = conjuntos.reduce((a, c) => a + num(c.amount_spent), 0);
const controles = [
  { control: "Hay 30 días de datos", ok: dias.length >= 28, detalle: `${dias.length} días` },
  { control: "Gasto diario = gasto de los conjuntos", ok: cerca(total.gasto, gastoConj, 0.02), detalle: `${soles(total.gasto)} vs ${soles(gastoConj)}` },
  { control: "Gasto por edad = gasto total", ok: cerca(gastoAud, total.gasto, 0.02), detalle: `${soles(gastoAud)} vs ${soles(total.gasto)}` },
  { control: "Gasto por plataforma = gasto total", ok: cerca(plataformas.reduce((a, p) => a + p.gasto, 0), total.gasto, 0.02), detalle: plataformas.map((p) => `${p.plataforma} ${soles(p.gasto)}`).join(" + ") },
  { control: "Conversaciones diarias = por edad", ok: cerca(total.conversaciones, convAud, 0.03), detalle: `${total.conversaciones} vs ${convAud}` },
];

const salida = {
  generado: raw.generado, cuenta: raw.cuenta, marca: MARCA, moneda: MON, demo: raw.demo === true,
  rango: { desde: dias[0]?.fecha, hasta: dias.at(-1)?.fecha },
  presupuestoDiario, ritmo7: ritmo, total, ultimos7: s7, previos7: p7, kpis, dias, anuncios, edades, generos, plataformas, edadGenero, embudo,
  alertas, controles, calidadOk: controles.every((c) => c.ok),
};
writeFileSync(new URL("public/meta/datos.json", RAIZ), JSON.stringify(salida, null, 2));
console.log(`datos.json listo · ${dias.length} días · ${anuncios.length} anuncios · ${alertas.length} alertas`);
for (const c of controles) console.log(`${c.ok ? "OK " : "MAL"} ${c.control} (${c.detalle})`);
if (!salida.calidadOk) { console.error("Falla el control de calidad: revisa raw.json"); process.exit(2); }
