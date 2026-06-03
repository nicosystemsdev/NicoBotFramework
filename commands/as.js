const fs = require("fs")
const path = require("path")

const DB_PATH = path.join(__dirname, "../data/antisticker_repeat.json")

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid
    const sender = msg.key.participant || msg.key.remoteJid

    if (!from.endsWith("@g.us")) return

    let metadata
    try {
        metadata = await sock.groupMetadata(from)
    } catch {
        return
    }

    // Solo admins pueden activar/desactivar
    if (!isAdmin(metadata, sender)) return

    const option = args[0]

    if (option !== "0" && option !== "1") {
        return sock.sendMessage(from, {
            text:
`❌ Usa:

.as 1 = activar
.as 0 = desactivar`
        }, { quoted: msg })
    }

    const db = loadDB()
    db[from] = option === "1"
    saveDB(db)

    await sock.sendMessage(from, {
        text: option === "1"
            ? "🛡️ *Anti Sticker Repetido activado* ✨\nSe borrarán stickers iguales enviados seguidos."
            : "🛡️ *Anti Sticker Repetido desactivado*"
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
    } catch {}
}

function isAdmin(metadata, jid) {
    const clean = normalize(jid)

    const user = metadata.participants.find(p =>
        normalize(p.id || "") === clean ||
        normalize(p.phoneNumber || "") === clean ||
        normalize(p.jid || "") === clean
    )

    return user?.admin === "admin" || user?.admin === "superadmin"
}

function normalize(jid = "") {
    return String(jid)
        .split(":")[0]
        .replace("@s.whatsapp.net", "")
        .replace("@lid", "")
        .replace("@g.us", "")
        .trim()
}
