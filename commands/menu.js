const fs = require("fs")
const path = require("path")

const MENU = [
  ["234", "elimina números +234"],
  ["abrir", "abre el grupo"],
  ["cerrar", "cierra el grupo"],
  ["adms", "lista admins"],
  ["adv", "advierte usuario"],
  ["aki", "juego Akinator"],
  ["antilink", "anti enlaces básico"],
  ["antilink2", "anti enlaces pro"],
  ["antift", "borra fotos"],
  ["antivid", "borra videos"],
  ["ban", "expulsa usuario"],
  ["code", "crea bot vinculado"],
  ["d", "descarga foto/video"],
  ["debugids", "ver IDs del grupo"],
  ["fact", "facto random"],
  ["ft", "descarga media"],
  ["hack", "broma hacker"],
  ["ig", "descarga Instagram"],
  ["img", "busca imagen"],
  ["limpiar", "borra mensajes"],
  ["mute", "mutea usuario"],
  ["pareja", "pareja random"],
  ["pfp", "foto de perfil"],
  ["play", "descarga música"],
  ["qc", "quote sticker"],
  ["reglas", "reglas del grupo"],
  ["s", "foto/video a sticker"],
  ["sf", "sticker a foto/video"],
  ["sp", "stickers por búsqueda"],
  ["sticker", "crear sticker"],
  ["tateti", "juego ta te ti"],
  ["testdl", "test descarga"],
  ["tkinfo", "info TikTok"],
  ["toimg", "sticker a imagen"],
  ["tts", "texto a voz"],
  ["unmute", "quita mute"],
  ["webimg", "imagen web"],
  ["ytmp4", "YouTube a video"],

  ["menu", "menú del bot"],
  ["help", "ayuda rápida"],
  ["ping", "velocidad del bot"],
  ["runtime", "tiempo encendido"],
  ["botinfo", "info del bot"],
  ["owner", "info del creador"],
  ["staff", "equipo/admins"],
  ["grupo", "info del grupo"],
  ["linkgrupo", "link del grupo"],
  ["resetlink", "reset link grupo"],
  ["setname", "cambia nombre grupo"],
  ["setdesc", "cambia descripción"],
  ["tagall", "menciona a todos"],
  ["hidetag", "mensaje oculto"],
  ["reportar", "reporta a admins"],
  ["warn", "da advertencia"],
  ["unwarn", "quita advertencia"],
  ["warns", "ver advertencias"],
  ["delwarns", "borra advertencias"],
  ["bienvenida", "activa bienvenida"],
  ["despedida", "activa despedida"],
  ["setwelcome", "texto bienvenida"],
  ["setbye", "texto despedida"],
  ["antispam", "anti spam"],
  ["antifake", "anti países fake"],
  ["antibot", "anti bots"],
  ["antinsfw", "anti porno/gore"],
  ["antisticker", "borra stickers"],
  ["antiaudio", "borra audios"],
  ["antidoc", "borra documentos"],
  ["antipalabra", "bloquea palabras"],
  ["addpalabra", "agrega palabra"],
  ["delpalabra", "quita palabra"],
  ["listpalabras", "lista palabras"],
  ["modoemergencia", "protección total"],
  ["modonormal", "modo normal"],
  ["delete", "borra mensaje"],
  ["save", "guarda media"],
  ["repost", "reenvía media"],
  ["viewonce", "ver una vez"],
  ["traducir", "traduce texto"],
  ["resumir", "resume texto"],
  ["ocr", "lee imagen"],
  ["scan", "analiza imagen"],
  ["scam", "detecta estafa"],
  ["linkcheck", "analiza link"],
  ["short", "acorta link"],
  ["unshort", "destino link"],
  ["clima", "clima ciudad"],
  ["hora", "hora ciudad"],
  ["calc", "calculadora"],
  ["moneda", "convierte moneda"],
  ["dolar", "precio dólar"],
  ["qr", "crea QR"],
  ["readqr", "lee QR"],
  ["password", "genera clave"],
  ["ip", "info IP"],
  ["whois", "info dominio"],
  ["dns", "consulta DNS"],
  ["headers", "headers web"],
  ["statusweb", "estado web"],
  ["ssweb", "captura web"]
]
module.exports = async (sock, msg) => {
  const from = msg.key.remoteJid

  const existe = (cmd) => {
    try {
      return fs.existsSync(path.join(__dirname, `${cmd}.js`))
    } catch {
      return false
    }
  }

  const instalados = MENU.filter(([cmd]) => existe(cmd)).length
  const total = MENU.length

  let texto = ""

  texto += "╭━━━〔 ⚡ *NICO BOT PRO* ⚡ 〕━━━╮\n"
  texto += "┃ 🤖 Estado: *ONLINE*\n"
  texto += "┃ 👑 Creador: *NicoHacks*\n"
  texto += "┃ 🔰 Prefix: *.*\n"
  texto += `┃ 📦 Comandos: *${total}*\n`
  texto += `┃ ✅ Instalados: *${instalados}*\n`
  texto += "╰━━━━━━━━━━━━━━━━━━━━╯\n\n"

  texto += "╭─〔 🛡️ *ADMIN / GRUPO* 〕─╮\n"
  addRange(0, 38)
  texto += "╰━━━━━━━━━━━━━━╯\n\n"

  texto += "╭─〔 🔧 *UTILIDADES* 〕─╮\n"
  addRange(38, 75)
  texto += "╰━━━━━━━━━━━━━━╯\n\n"

  texto += "╭─〔 🌐 *WEB / IA / MEDIA* 〕─╮\n"
  addRange(75, 100)
  texto += "╰━━━━━━━━━━━━━━╯\n\n"

  texto += "🟢 = instalado   ⚪ = próximamente\n"
  texto += "━━━━━━━━━━━━━━━━━━━━\n"
  texto += "💎 *Usa los comandos con responsabilidad.*"

  await sock.sendMessage(from, {
    text: texto
  }, { quoted: msg })

  function addRange(start, end) {
    for (let i = start; i < end && i < MENU.length; i++) {
      const [cmd, desc] = MENU[i]
      const status = existe(cmd) ? "🟢" : "⚪"
      texto += `${status} *.${cmd}* — ${desc}\n`
    }
  }
}
