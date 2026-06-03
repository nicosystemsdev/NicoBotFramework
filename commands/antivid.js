const fs = require("fs")
const path = require("path")

const DB_PATH = path.join(__dirname, "../data/antivid.json")

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid
    const sender = msg.key.participant || msg.key.remoteJid

    if (!from.endsWith("@g.us")) {
        return sock.sendMessage(from, {
            text: "❌ Este comando solo funciona en grupos."
        }, { quoted: msg })
    }

    let metadata
    try {
        metadata = await sock.groupMetadata(from)
    } catch {
        return
    }

    if (!isAdmin(metadata, sender)) return

    const option = args[0]

    if (option !== "0" && option !== "1") {
        return sock.sendMessage(from, {
            text:
`❌ Usa:

.antivid 1 = activar
.antivid 0 = desactivar`
        }, { quoted: msg })
    }

    const db = loadDB()
    db[from] = option === "1"
    saveDB(db)

    await sock.sendMessage(from, {
        text: option === "1"
            ? "🎥🚫 *AntiVideo activado.*\nLos videos serán eliminados automáticamente."
            : "🎥✅ *AntiVideo desactivado.*"
    }, { quoted: msg })
}

function loadDB() {
    try {
        if (!fs.existsSync("./data")) fs.mkdirSync("./data")
        if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, JSON.stringify({}, null, 2))
        return JSON.parse(fs.readFileSync(DB_PATH))
    } catch {
        return {}
    }
}

function saveDB(db) {
    try {
        if (!fs.existsSync("./data")) fs.mkdirSync("./data")
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2))
    } catch (err) {
        console.log("Error guardando antivid:", err.message)
    }
}

function isAdmin(metadata, jid) {
    const clean = normalizeJid(jid)

    const participant = metadata.participants.find(p => {
        return normalizeJid(p.id) === clean
    })

    return participant?.admin === "admin" || participant?.admin === "superadmin"
}

function normalizeJid(jid = "") {
    return jid
        .split(":")[0]
        .replace("@s.whatsapp.net", "")
        .replace("@lid", "")
        .replace("@g.us", "")
        .trim()
}
