const { fork, execSync } = require("child_process")
const fs = require("fs")
const path = require("path")

const DB_PATH = "./data/multibots.json"
const SESSION_BASE = "./sessions_multi"

module.exports = async (sock, msg, args = []) => {
  const from = msg.key.remoteJid

  let number = args[0]

  if (!number) {
    return sock.sendMessage(from, {
      text:
`❌ Usa:

.code 543834939206`
    }, { quoted: msg })
  }

  number = number.replace(/[^0-9]/g, "")

  if (number.length < 8) {
    return sock.sendMessage(from, {
      text: "❌ Número inválido."
    }, { quoted: msg })
  }

  const db = loadDB()
  const sessionPath = path.join(SESSION_BASE, number)

  // 🔥 matar botWorker viejo de ese número
  try {
    execSync(`pkill -f "botWorker.js ${number}"`)
    console.log("🛑 Worker viejo cerrado:", number)
  } catch {}

  await sleep(1500)

  // 🧹 borrar sesión vieja/rota
  try {
    if (fs.existsSync(sessionPath)) {
      fs.rmSync(sessionPath, { recursive: true, force: true })
      console.log("🧹 Sesión vieja borrada:", sessionPath)
    }
  } catch (e) {
    console.log("Error borrando sesión:", e.message)
  }

  if (db[number]) {
    delete db[number]
    saveDB(db)
  }

  await sock.sendMessage(from, {
    text:
`🧠 Generando código para +${number}...

⏳ Espera unos segundos...`
  }, { quoted: msg })

  const child = fork("./botWorker.js", [number], {
    detached: false,
    stdio: ["ignore", "pipe", "pipe", "ipc"]
  })

  let gotCode = false
  let connected = false

  child.stdout.on("data", data => {
    console.log(`[BOTWORKER ${number}]`, data.toString())
  })

  child.stderr.on("data", data => {
    console.log(`[BOTWORKER ERROR ${number}]`, data.toString())
  })

  child.on("message", async (data) => {
    if (data.type === "pairing") {
      gotCode = true

      db[number] = {
        number,
        status: "pairing",
        createdAt: Date.now()
      }

      saveDB(db)

      await sock.sendMessage(from, {
        text:
`🔑 *Código de vinculación*

📱 Número:
+${number}

🔐 Código:
*${formatCode(data.code)}*

📲 En WhatsApp:

1. Ve a *Dispositivos vinculados*
2. Toca *Vincular con número de teléfono*
3. Escribe este código

⏳ Hazlo rápido y espera que termine de iniciar sesión.`
      }, { quoted: msg })
    }

    if (data.type === "connected") {
      connected = true

      db[number] = {
        number,
        status: "connected",
        connectedAt: Date.now()
      }

      saveDB(db)

      await sock.sendMessage(from, {
        text:
`✅ *Bot vinculado correctamente*

📱 Número:
+${number}

Ya puede usar los comandos.`
      }, { quoted: msg })
    }

    if (data.type === "error") {
      if (connected) return

      await sock.sendMessage(from, {
        text:
`❌ Error con +${number}

${data.error}

Borré la sesión vieja. Prueba otra vez:

.code ${number}`
      }, { quoted: msg })

      try { child.kill() } catch {}
    }
  })

  child.on("exit", async (code) => {
    console.log(`BOTWORKER ${number} salió con código:`, code)

    if (!gotCode && !connected) {
      await sock.sendMessage(from, {
        text:
`❌ No se pudo generar el código.

Prueba otra vez:

.code ${number}`
      }, { quoted: msg })
    }
  })

  child.on("error", async (err) => {
    console.log("CHILD ERROR:", err.message)

    await sock.sendMessage(from, {
      text: `❌ Error creando sesión:\n${err.message}`
    }, { quoted: msg })
  })
}

function loadDB() {
  try {
    if (!fs.existsSync("./data")) fs.mkdirSync("./data")

    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify({}, null, 2))
    }

    return JSON.parse(fs.readFileSync(DB_PATH))
  } catch {
    return {}
  }
}

function saveDB(db) {
  try {
    if (!fs.existsSync("./data")) fs.mkdirSync("./data")
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2))
  } catch (e) {
    console.log("MULTIBOT DB ERROR:", e.message)
  }
}

function formatCode(code = "") {
  code = String(code).replace(/[^0-9A-Z]/gi, "")

  if (code.length === 8) {
    return `${code.slice(0, 4)}-${code.slice(4)}`
  }

  return code
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
