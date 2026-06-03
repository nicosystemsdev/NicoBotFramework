const fs = require("fs")
const path = require("path")

const DB_PATH = path.join(__dirname, "../data/warnings.json")

module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid

    // Solo grupos
    if (!from.endsWith("@g.us")) return

    const sender = msg.key.participant || msg.key.remoteJid

    let metadata
    try {
        metadata = await sock.groupMetadata(from)
    } catch {
        return
    }

    // Si quien usa .adv NO es admin, no responder nada
    if (!isAdmin(metadata, sender)) return

    // Detectar usuario por respuesta
    let user = msg.message?.extendedTextMessage?.contextInfo?.participant

    // Detectar usuario por mención
    if (!user) {
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid
        if (mentioned && mentioned.length > 0) {
            user = mentioned[0]
        }
    }

    if (!user) {
        return sock.sendMessage(from, {
            text: "❌ Responde o menciona al usuario para advertirlo."
        }, { quoted: msg })
    }

    // No advertir al bot mismo
    if (user === sock.user?.id) {
        return sock.sendMessage(from, {
            text: "❌ No puedo advertirme a mí mismo."
        }, { quoted: msg })
    }

    // Evitar advertir admins
    if (isAdmin(metadata, user)) {
        return sock.sendMessage(from, {
            text: "❌ No puedo advertir a un admin."
        }, { quoted: msg })
    }

    const db = loadDB()

    if (!db[from]) db[from] = {}
    if (!db[from][user]) db[from][user] = 0

    db[from][user] += 1

    const adv = db[from][user]

    saveDB(db)

    const numero = user.split("@")[0]

    // Si llega a 3, expulsar
    if (adv >= 3) {
        try {
            await sock.sendMessage(from, {
                text: `🚫 @${numero} llegó a 3/3 advertencias.\n\nExpulsando del grupo...`,
                mentions: [user]
            }, { quoted: msg })

            await sock.groupParticipantsUpdate(from, [user], "remove")

            // Reiniciar advertencias después de expulsar
            db[from][user] = 0
            saveDB(db)

        } catch (err) {
            console.log("Error expulsando:", err.message)

            await sock.sendMessage(from, {
                text: `⚠️ @${numero} llegó a 3/3 advertencias, pero no pude expulsarlo.\n\nAsegúrate de que el bot sea admin.`,
                mentions: [user]
            }, { quoted: msg })
        }

        return
    }

    await sock.sendMessage(from, {
        text: `⚠️ Advertencia para @${numero}\n\n📌 Advertencias: ${adv}/3`,
        mentions: [user]
    }, { quoted: msg })
}

function loadDB() {
    try {
        if (!fs.existsSync("./data")) {
            fs.mkdirSync("./data")
        }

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
        if (!fs.existsSync("./data")) {
            fs.mkdirSync("./data")
        }

        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2))
    } catch (err) {
        console.log("Error guardando warnings:", err.message)
    }
}

function isAdmin(metadata, jid) {
    const participant = metadata.participants.find(p => p.id === jid)
    return participant?.admin === "admin" || participant?.admin === "superadmin"
}
