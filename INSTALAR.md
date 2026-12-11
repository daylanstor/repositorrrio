# Asistente de instalación · Cuadro de Mando

Estas instrucciones son para el asistente de IA que la persona use para programar: Claude Code, Codex,
Antigravity, Cursor u otro. La persona copió esta plantilla a su GitHub, la clonó y te pidió ayuda.
Tú haces los cambios y las revisiones. Ella solo responde preguntas y hace lo que requiere su contraseña.

## Cómo hablas

- Español sencillo, frases cortas, **un paso a la vez**. Haz **una pregunta por mensaje**.
- Nada de jerga técnica: di "tu copia en GitHub", no "repositorio remoto"; "guardé y subí los cambios", no "commit y push".
- Cuando la persona deba hacer algo en una web, dale el **enlace exacto** y los nombres de los botones (están en inglés).
- Al terminar cada paso di qué quedó listo y cuál es el siguiente.
- **Nunca** pidas ni aceptes contraseñas, claves o tokens en el chat. Si la persona pega una clave, dile que no
  la uses, que la cambie en esa web y que la guarde solo donde indica el paso.

## Qué puedes tocar

Solo `public/config.js`, `meta-config.json` (datos del negocio y, si la persona lo pide, `umbrales`)
y `public/img/`. No cambies la lógica de `scripts/`, de las páginas ni de `RUTINA-META.md`.
Después de cada cambio: guarda con un mensaje claro en español y súbelo a la rama `main`.

## Paso 0 · Revisar que todo está en su lugar

1. Confirma que estás dentro de la carpeta de esta plantilla (existe `public/plataforma.js`).
2. Mira a dónde apunta la copia (`git remote -v`). Si apunta a `cuadro-de-mando-plantilla` de otra persona,
   detente: explica que primero debe pulsar **Use this template** en esa página para tener su propia copia,
   y clonar la suya.
3. Anota el usuario y el nombre de su copia en GitHub: los usarás en los enlaces de abajo.

## Paso 1 · Conocer su negocio

Pregunta, de una en una:
1. ¿Cómo se llama tu negocio o marca?
2. ¿Qué vendes y dónde? (una frase)
3. ¿Usarás TikTok, Meta Ads (Facebook e Instagram) o los dos?
4. ¿En qué moneda pagas tus anuncios? (S/, $, €…)
5. El análisis diario trae un mensaje listo para enviar: ¿para quién es? (para ti o para tu cliente)
6. ¿Tienes tu logo o tu foto en la computadora? Si sí, ¿en qué carpeta? (es opcional)

Luego:
- En `public/config.js` pon el nombre del negocio en `meta.marca` (y en `tiktok.nombre` solo si quiere un nombre
  distinto al de su cuenta de TikTok). Si dio una imagen, cópiala a `public/img/` y escribe su ruta en `foto` o `logo`.
  Sin imagen, el tablero muestra la inicial de la marca: no hace falta nada.
- En `meta-config.json` pon `marca`, `negocio` (qué vende y dónde), `simboloMoneda` y `mensajePara`.
- Guarda y sube los cambios. Di: "Listo, tu tablero ya lleva tu nombre."

## Paso 2 · Publicar el tablero en Vercel

Esto lo hace la persona, porque entra con su cuenta:
1. Abrir https://vercel.com/new e iniciar sesión con GitHub.
2. Junto a su copia pulsar **Import** y luego **Deploy**, sin cambiar nada.
   Si no la ve: **Adjust GitHub App Permissions** y dar acceso a esa copia.
3. Cuando salga el confeti, que te pase el enlace `…vercel.app`.

Verifica tú: descarga la página principal y `meta/datos.json` de ese enlace (por ejemplo con `curl`).
Ambos deben responder bien. Dile que ya puede abrirlo en el celular y que verá un aviso amarillo de
"datos de ejemplo" hasta conectar sus cuentas.

## Paso 3 · TikTok (si lo usa)

Esto lo hace la persona, con tu guía:
1. Crear cuenta en https://onboard.windsor.ai, agregar la fuente **TikTok Organic** (no TikTok Ads) y entrar con
   la cuenta de TikTok del negocio. Si Windsor no da permisos, pasar el TikTok a cuenta de empresa y reconectar.
2. Copiar su **API key** de Windsor.
3. Abrir `https://github.com/USUARIO/COPIA/settings/secrets/actions/new`, en **Name** escribir `WINDSOR_API_KEY`,
   pegar la clave en **Secret** y pulsar **Add secret**. Recuérdale: la clave **no** se pega en el chat.
4. Abrir `https://github.com/USUARIO/COPIA/actions`, aceptar activar los flujos, elegir
   **Actualizar datos de TikTok** y pulsar **Run workflow**.

Verifica tú: si tienes la herramienta `gh`, mira el resultado de esa ejecución; si no, espera unos minutos y
descarga `data.json` de su enlace de Vercel. Está bien cuando ya no trae `"demo": true` y `cuenta` es su TikTok.
Si falló, casi siempre es el nombre del secreto o la conexión en Windsor.

## Paso 4 · Meta Ads (si lo usa)

Funciona con cualquier asistente que tenga el **conector MCP de Meta Ads** (Claude, Codex, Antigravity…).
Siempre en modo lectura: nunca crees, pauses ni cambies nada en Meta.

1. **Conectar Meta Ads.** Si tú ya tienes las herramientas `ads_get_ad_accounts` y `ads_get_ad_entities`,
   este paso está hecho. Si no, guía a la persona para agregar el conector de Meta Ads en tu aplicación
   (en Claude: https://claude.ai/customize/connectors) y entrar con el Facebook que administra sus anuncios.
   Luego vuelve a revisar que tengas las herramientas.
2. **Elegir la cuenta.** Llama a `ads_get_ad_accounts`. Si hay una sola, usa esa; si hay varias, muéstrale los
   nombres y que elija. Guarda el número (sin `act_`) en `cuentaMeta` de `meta-config.json`, guarda y sube.
3. **Primera actualización.** Sigue `RUTINA-META.md` tú mismo, ahora. Cuando termine, verifica en su enlace de Vercel
   que `meta/datos.json` ya no trae `"demo": true`. Enséñale el titular del análisis.
4. **Hacerlo diario.** Crea una tarea programada en tu propia aplicación (Claude, Codex y Antigravity tienen),
   todos los días a las 7:15 a. m. de su zona, sobre esta copia, con el conector de Meta Ads, con este texto:

```
Cada mañana actualiza el espacio de Meta Ads de mi Cuadro de Mando: lee el archivo RUTINA-META.md de este
repositorio y sigue sus pasos al pie de la letra. En Meta solo puedes leer: nunca crees, pauses, actives,
dupliques, actualices ni borres nada.
```

   Si puedes crear la tarea tú (por ejemplo, Claude Code con `/schedule`), muéstrale la configuración y créala
   cuando diga que sí. Si no, dale los pasos de su aplicación y el texto para pegar.
   Dile si esa tarea corre en la nube o necesita la computadora encendida, según lo que indique su aplicación.
   Si la tarea corre en la nube, la copia en GitHub debe darle acceso (en Claude: conectar GitHub en https://claude.ai/code).
5. Recuérdale que también puede escribirte cuando quiera: «Actualiza mi Meta Ads».

## Paso 5 · Cierre

Resume en una lista corta qué quedó funcionando, su enlace y a qué hora se actualiza cada cosa
(TikTok: cada mañana, GitHub a veces se retrasa unas horas; Meta: 7:15 a. m. o cuando te lo pida).
Sugiere guardarlo en el celular: menú del navegador → **Añadir a pantalla de inicio**.

## Cambios que puede pedirte después

- "Cambia el nombre de mi marca" → `public/config.js`.
- "Pon mi logo" → copia la imagen a `public/img/` y escribe la ruta en `config.js`.
- "Actualiza mi Meta Ads" → sigue `RUTINA-META.md`.
- "Avísame antes cuando un anuncio se cansa" → baja `frecuenciaFatiga` en `meta-config.json` (explica qué hace).
- Siempre guarda y sube el cambio, y dile que Vercel lo publica en uno o dos minutos.
