// ======================================================
// NicoBot Framework - Public WhatsApp Bot Base
// By NicoHacks / NicoBot
// ======================================================

const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require("@whiskeysockets/baileys")

const P = require("pino")
const fs = require("fs")
const path = require("path")
const readline = require("readline")

// ======================================================
// CONFIGURACIÓN PRINCIPAL
// ======================================================

const CONFIG = {
  botName: process.env.BOT_NAME || "NicoBot Framework",
  prefix: process.env.PREFIX || ".",

  // Carpeta base.
  // En Termux puedes usar:
  // BOT_BASE_DIR=/storage/emulated/0/NicoBotFramework node index.js
  baseDir: process.env.BOT_BASE_DIR || __dirname,

  // Sesiones de WhatsApp
  sessionDir: process.env.SESSION_DIR || "sessions",

  // Carpetas dinámicas
  commandsDir: process.env.COMMANDS_DIR || "commands",
  listenersDir: process.env.LISTENERS_DIR || "listeners",

  // Si está en false, no marca online al conectar
  markOnlineOnConnect: false,

  // Si está en false, no sincroniza historial completo
  syncFullHistory: false
}

// 👑 OWNERS SIN +
// Puedes poner varios números.
// Ejemplo Argentina: 5493834939206
// Ejemplo Venezuela: 584161245229
const OWNERS = [
  "584161245229",
  "5493834939206"
]

// ✅ COMANDOS QUE TODOS PUEDEN USAR
// Los demás comandos solo owners/admins.
const PUBLIC_COMMANDS = [
  "menu",
  "help",
  "ping",
  "info",
  "play",
  "s",
  "sticker"
]

// ======================================================
// VARIABLES INTERNAS
// ======================================================

let sockGlobal = null
let isStarting = false
const cooldown = new Map()

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms))

// Rutas absolutas
const BASE_DIR = path.resolve(CONFIG.baseDir)
const SESSION_PATH = path.join(BASE_DIR, CONFIG.sessionDir)
const COMMANDS_PATH = path.join(BASE_DIR, CONFIG.commandsDir)
const LISTENERS_PATH = path.join(BASE_DIR, CONFIG.listenersDir)

// ======================================================
// INICIO DEL BOT
// ======================================================

async function startBot() {
  if (isStarting) return
  isStarting = true

  ensureDir(BASE_DIR)
  ensureDir(SESSION_PATH)
  ensureDir(COMMANDS_PATH)
  ensureDir(LISTENERS_PATH)

  console.clear()
  console.log("======================================")
  console.log(`🤖 ${CONFIG.botName}`)
  console.log("======================================")
  console.log("📁 Base:", BASE_DIR)
  console.log("📁 Sessions:", SESSION_PATH)
  console.log("📁 Commands:", COMMANDS_PATH)
  console.log("📁 Listeners:", LISTENERS_PATH)
  console.log("======================================")

  const { state, saveCreds } = await useMultiFileAuthState(SESSION_PATH)
  const { version } = await fetchLatestBaileysVersion()

  const sock = makeWASocket({
    version,
    logger: P({ level: "silent" }),
    auth: state,
    printQRInTerminal: false,
    markOnlineOnConnect: CONFIG.markOnlineOnConnect,
    syncFullHistory: CONFIG.syncFullHistory,
    browser: [CONFIG.botName, "Chrome", "1.0.0"]
  })

  sockGlobal = sock

  sock.ev.on("creds.update", saveCreds)

  // ======================================================
  // CONEXIÓN
  // ======================================================

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect } = update

    if (connection === "open") {
      console.log("✅ Bot conectado correctamente")
      isStarting = false
    }

    if (connection === "close") {
      const reason = lastDisconnect?.error?.output?.statusCode
      console.log("❌ Conexión cerrada:", reason)

      sockGlobal = null

      if (reason === DisconnectReason.loggedOut) {
        console.log("⚠️ Sesión cerrada. Borra la carpeta sessions y vincula otra vez.")
        isStarting = false
        return
      }

      console.log("♻️ Reconectando en 5 segundos...")
      setTimeout(() => {
        isStarting = false
        startBot().catch(err => {
          console.log("❌ Error al reconectar:", err.message)
        })
      }, 5000)
    }
  })

  // ======================================================
  // PAIRING CODE
  // ======================================================

  if (!sock.authState.creds.registered) {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    })

    rl.question("📱 Número para vincular sin +: ", async (numero) => {
      numero = numero.replace(/[^0-9]/g, "")

      if (!numero) {
        console.log("❌ Número inválido")
        rl.close()
        return
      }

      try {
        const code = await sock.requestPairingCode(numero)
        console.log("======================================")
        console.log("🔑 Código de vinculación:", code)
        console.log("======================================")
      } catch (err) {
        console.log("❌ Error generando pairing code:", err.message)
      }

      rl.close()
    })
  }

  // ======================================================
  // MENSAJES
  // ======================================================

  sock.ev.on("messages.upsert", async ({ messages }) => {
    try {
      const msg = messages?.[0]
      if (!msg) return
      if (!msg.message) return
      if (msg.key?.fromMe) return

      const from = msg.key.remoteJid
      const sender = msg.key.participant || from
      const pushName = msg.pushName || "Usuario"

      const realMsg = getRealMessage(msg)

      const text = getMessageText(realMsg).trim()
      const isCommand = text.startsWith(CONFIG.prefix)

      console.log("📩", cleanJid(sender), ":", text || "[MEDIA]")

      // ==================================================
      // LISTENERS DINÁMICOS
      // ==================================================
      await runListeners(sock, msg)

      if (!text) return

      // ==================================================
      // NO MÁS “ESCRIBIENDO..."
      // ==================================================
      // Aquí antes estaba el sendPresenceUpdate("composing").
      // Lo quité para que el bot NO aparezca escribiendo todo el tiempo.

      // ==================================================
      // SI NO ES COMANDO, IGNORAR
      // ==================================================

      if (!isCommand) return

      const body = text.slice(CONFIG.prefix.length).trim()
      if (!body) return

      const args = body.split(/ +/)
      const commandName = args.shift().toLowerCase()

      if (!commandName) return

      console.log("⚡ Comando:", commandName, "| De:", cleanJid(sender))

      // ==================================================
      // COMANDOS INTERNOS DEL INDEX
      // ==================================================

      const handledInternal = await handleInternalCommands({
        sock,
        msg,
        from,
        sender,
        pushName,
        commandName,
        args
      })

      if (handledInternal) return

      // ==================================================
      // BLOQUEO GLOBAL
      // ==================================================

      const permitido = await puedeUsarComando(sock, from, sender, commandName)

      if (!permitido) {
        console.log("🔒 Comando bloqueado:", commandName, "de", cleanJid(sender))
        return
      }

      // ==================================================
      // CARGAR COMANDO EXTERNO
      // ==================================================

      const commandPath = path.join(COMMANDS_PATH, `${commandName}.js`)

      if (!fs.existsSync(commandPath)) {
        console.log("❌ No existe comando:", commandName)
        return
      }

      try {
        // Hot reload:
        // cada vez que usas el comando, borra caché y carga el archivo de nuevo.
        clearRequireCache(commandPath)

        const command = require(commandPath)

        const ctx = createContext({
          sock,
          msg,
          from,
          sender,
          pushName,
          args,
          commandName
        })

        if (typeof command === "function") {
          await command(sock, msg, args, ctx)
          return
        }

        if (command && typeof command.execute === "function") {
          await command.execute(sock, msg, args, ctx)
          return
        }

        console.log("❌ Formato inválido en comando:", commandName)
      } catch (err) {
        console.log("❌ Error en comando:", commandName, err.message)

        await safeReply(sock, msg, `❌ Error ejecutando el comando *.${commandName}*`)
      }

    } catch (err) {
      console.log("❌ ERROR GENERAL MENSAJE:", err.message)
    }
  })
}

// ======================================================
// COMANDOS INTERNOS
// ======================================================

async function handleInternalCommands({ sock, msg, from, sender, pushName, commandName, args }) {
  // .ping público
  if (commandName === "ping") {
    await safeReply(sock, msg, "🏓 Pong!")
    return true
  }

  // .menu público
  if (commandName === "menu" || commandName === "help") {
    const menu = buildMenuText(pushName)
    await safeReply(sock, msg, menu)
    return true
  }

  // .info público
  if (commandName === "info") {
    const info = [
      `🤖 *${CONFIG.botName}*`,
      "",
      "✅ Bot open source para comunidades y soporte.",
      `📌 Prefix: *${CONFIG.prefix}*`,
      `📁 Commands: ${COMMANDS_PATH}`,
      "",
      "🔥 Edita comandos en la carpeta commands y se actualizan solos al usarlos."
    ].join("\n")

    await safeReply(sock, msg, info)
    return true
  }

  // .restart privado owner/admin
  if (commandName === "restart" || commandName === "reiniciar") {
    const permitido = await puedeUsarComando(sock, from, sender, commandName)

    if (!permitido) {
      console.log("🔒 Restart bloqueado:", cleanJid(sender))
      return true
    }

    await safeReply(sock, msg, "♻️ Reiniciando bot...")

    setTimeout(() => {
      process.exit(0)
    }, 1200)

    return true
  }

  // .reload privado owner/admin
  // En realidad los comandos ya hacen reload automático,
  // pero este comando limpia caché manualmente.
  if (commandName === "reload") {
    const permitido = await puedeUsarComando(sock, from, sender, commandName)

    if (!permitido) {
      console.log("🔒 Reload bloqueado:", cleanJid(sender))
      return true
    }

    clearCommandsCache()
    await safeReply(sock, msg, "✅ Caché de comandos limpiada.")
    return true
  }

  return false
}

// ======================================================
// MENÚ
// ======================================================

function buildMenuText(pushName) {
  return [
    `👋 Hola *${pushName}*`,
    "",
    `🤖 *${CONFIG.botName}*`,
    "",
    "📌 *Comandos públicos:*",
    `${CONFIG.prefix}menu`,
    `${CONFIG.prefix}help`,
    `${CONFIG.prefix}ping`,
    `${CONFIG.prefix}info`,
    `${CONFIG.prefix}play <texto/link>`,
    `${CONFIG.prefix}s`,
    `${CONFIG.prefix}sticker`,
    "",
    "🔐 *Comandos para admins/owners:*",
    `${CONFIG.prefix}restart`,
    `${CONFIG.prefix}reload`,
    "",
    "📁 Puedes agregar más comandos en:",
    `commands/nombre.js`,
    "",
    "🔥 Ejemplo:",
    `${CONFIG.prefix}miComando`
  ].join("\n")
}

// ======================================================
// LISTENERS DINÁMICOS
// ======================================================

async function runListeners(sock, msg) {
  try {
    if (!fs.existsSync(LISTENERS_PATH)) return

    const files = fs.readdirSync(LISTENERS_PATH)
      .filter(file => file.endsWith(".js"))

    for (const file of files) {
      const filePath = path.join(LISTENERS_PATH, file)

      try {
        clearRequireCache(filePath)

        const listener = require(filePath)

        if (typeof listener === "function") {
          await listener(sock, msg, createListenerContext(sock, msg))
        }

        if (listener && typeof listener.execute === "function") {
          await listener.execute(sock, msg, createListenerContext(sock, msg))
        }

      } catch (err) {
        console.log("❌ Listener error:", file, err.message)
      }
    }
  } catch (err) {
    console.log("❌ Error cargando listeners:", err.message)
  }
}

// ======================================================
// CONTEXTOS PARA COMANDOS
// ======================================================

function createContext({ sock, msg, from, sender, pushName, args, commandName }) {
  return {
    botName: CONFIG.botName,
    prefix: CONFIG.prefix,
    baseDir: BASE_DIR,
    commandsPath: COMMANDS_PATH,
    listenersPath: LISTENERS_PATH,

    from,
    sender,
    pushName,
    args,
    commandName,

    isGroup: from.endsWith("@g.us"),
    isOwner: esOwnerPorJid(sender),

    reply: async (text, options = {}) => {
      return safeReply(sock, msg, text, options)
    },

    send: async (jid, content, options = {}) => {
      return sock.sendMessage(jid, content, options)
    },

    react: async (emoji) => {
      return safeReact(sock, msg, emoji)
    },

    restart: async () => {
      await safeReply(sock, msg, "♻️ Reiniciando bot...")
      setTimeout(() => process.exit(0), 1200)
    },

    reloadCommands: () => {
      clearCommandsCache()
    },

    sleep: delay,

    extraerNumero,
    normalizar,
    cleanJid
  }
}

function createListenerContext(sock, msg) {
  const from = msg.key.remoteJid
  const sender = msg.key.participant || from

  return {
    botName: CONFIG.botName,
    prefix: CONFIG.prefix,
    baseDir: BASE_DIR,
    from,
    sender,
    isGroup: from.endsWith("@g.us"),
    isOwner: esOwnerPorJid(sender),

    reply: async (text, options = {}) => {
      return safeReply(sock, msg, text, options)
    },

    send: async (jid, content, options = {}) => {
      return sock.sendMessage(jid, content, options)
    },

    react: async (emoji) => {
      return safeReact(sock, msg, emoji)
    },

    sleep: delay
  }
}

// ======================================================
// PERMISOS
// ======================================================

async function puedeUsarComando(sock, from, sender, commandName) {
  // Comandos públicos para todos
  if (PUBLIC_COMMANDS.includes(commandName)) return true

  // En privado, solo owners pueden usar comandos privados
  if (!from.endsWith("@g.us")) {
    return esOwnerPorJid(sender)
  }

  let metadata

  try {
    metadata = await sock.groupMetadata(from)
  } catch (err) {
    console.log("❌ No pude leer metadata del grupo:", err.message)
    return false
  }

  // Owners siempre pueden
  if (esOwnerEnGrupo(metadata, sender)) return true

  // Admins pueden usar comandos privados
  if (esAdmin(metadata, sender)) return true

  // Participantes normales bloqueados
  return false
}

function esAdmin(metadata, jid) {
  const clean = normalizar(jid)

  const participant = metadata.participants.find(p => {
    return (
      normalizar(p.id || "") === clean ||
      normalizar(p.phoneNumber || "") === clean ||
      normalizar(p.jid || "") === clean
    )
  })

  return participant?.admin === "admin" || participant?.admin === "superadmin"
}

function esOwnerEnGrupo(metadata, jid) {
  const clean = normalizar(jid)

  const participant = metadata.participants.find(p => {
    return (
      normalizar(p.id || "") === clean ||
      normalizar(p.phoneNumber || "") === clean ||
      normalizar(p.jid || "") === clean
    )
  })

  if (!participant) {
    return esOwnerPorJid(jid)
  }

  const numeros = [
    extraerNumero(participant.id || ""),
    extraerNumero(participant.phoneNumber || ""),
    extraerNumero(participant.jid || ""),
    extraerNumero(jid || "")
  ]

  return numeros.some(n => OWNERS.includes(n))
}

function esOwnerPorJid(jid = "") {
  const num = extraerNumero(jid)
  return OWNERS.includes(num)
}

// ======================================================
// MENSAJES Y UTILIDADES
// ======================================================

function getRealMessage(msg) {
  return (
    msg.message?.ephemeralMessage?.message ||
    msg.message?.viewOnceMessage?.message ||
    msg.message?.viewOnceMessageV2?.message ||
    msg.message?.documentWithCaptionMessage?.message ||
    msg.message
  )
}

function getMessageText(realMsg) {
  return (
    realMsg?.conversation ||
    realMsg?.extendedTextMessage?.text ||
    realMsg?.imageMessage?.caption ||
    realMsg?.videoMessage?.caption ||
    realMsg?.documentMessage?.caption ||
    realMsg?.buttonsResponseMessage?.selectedButtonId ||
    realMsg?.listResponseMessage?.singleSelectReply?.selectedRowId ||
    realMsg?.templateButtonReplyMessage?.selectedId ||
    ""
  )
}

async function safeReply(sock, msg, text, options = {}) {
  try {
    return await sock.sendMessage(
      msg.key.remoteJid,
      {
        text,
        ...options
      },
      {
        quoted: msg
      }
    )
  } catch (err) {
    console.log("❌ Error enviando respuesta:", err.message)
  }
}

async function safeReact(sock, msg, emoji) {
  try {
    return await sock.sendMessage(msg.key.remoteJid, {
      react: {
        text: emoji,
        key: msg.key
      }
    })
  } catch (err) {
    console.log("❌ Error enviando reacción:", err.message)
  }
}

function normalizar(jid = "") {
  return String(jid)
    .split(":")[0]
    .replace("@s.whatsapp.net", "")
    .replace("@lid", "")
    .replace("@g.us", "")
    .trim()
}

function extraerNumero(jid = "") {
  return String(jid)
    .split("@")[0]
    .split(":")[0]
    .replace(/\D/g, "")
}

function cleanJid(jid = "") {
  return String(jid)
    .replace("@s.whatsapp.net", "")
    .replace("@g.us", "")
}

// ======================================================
// ARCHIVOS / CACHÉ
// ======================================================

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
}

function clearRequireCache(filePath) {
  try {
    const resolved = require.resolve(filePath)
    if (require.cache[resolved]) {
      delete require.cache[resolved]
    }
  } catch {}
}

function clearCommandsCache() {
  try {
    if (!fs.existsSync(COMMANDS_PATH)) return

    const files = fs.readdirSync(COMMANDS_PATH)
      .filter(file => file.endsWith(".js"))

    for (const file of files) {
      const filePath = path.join(COMMANDS_PATH, file)
      clearRequireCache(filePath)
    }

    console.log("✅ Caché de comandos limpiada")
  } catch (err) {
    console.log("❌ Error limpiando caché:", err.message)
  }
}

// ======================================================
// PROCESO
// ======================================================

process.on("uncaughtException", (err) => {
  console.log("❌ uncaughtException:", err.message)
})

process.on("unhandledRejection", (err) => {
  console.log("❌ unhandledRejection:", err?.message || err)
})

process.on("SIGINT", () => {
  console.log("\n👋 Cerrando bot...")
  process.exit(0)
})

process.on("SIGTERM", () => {
  console.log("\n👋 Cerrando bot...")
  process.exit(0)
})

// ======================================================
// START
// ======================================================

startBot().catch(err => {
  console.log("❌ Error iniciando bot:", err.message)
})
