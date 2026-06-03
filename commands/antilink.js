const fs = require("fs")
const path = require("path")

const DB_PATH = path.join(__dirname, "../data/antilink.json")

const OWNER = "584161245229"

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid

    if (!from || !from.endsWith("@g.us")) return

    const sender = msg.key.participant || msg.key.remoteJid

    let metadata
    try {
        metadata = await sock.groupMetadata(from)
    } catch {
        return
    }

    // Solo admin o owner puede activar/desactivar
    if (!isAdmin(metadata, sender) && extractNumber(sender) !== OWNER) {
        return
    }

    const option = args[0]

    if (option !== "0" && option !== "1") {
        return sock.sendMessage(from, {
            text: "❌ Usa:\n.antilink 1 = activar\n.antilink 0 = desactivar"
        }, { quoted: msg })
    }

    const db = loadDB()
    db[from] = option === "1"
    saveDB(db)

    await sock.sendMessage(from, {
        text: option === "1"
            ? "🛡️ AntiLink activado.\nLos links serán eliminados automáticamente."
            : "🛡️ AntiLink desactivado."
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
        console.log("Error guardando antilink:", err.message)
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

function extractNumber(jid = "") {
    return jid
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}
