const fs = require("fs")
const path = require("path")

const NAMES_DB = path.join(__dirname, "../data/names.json")

module.exports = async (sock, msg) => {
    const from = msg.key.remoteJid

    if (!from.endsWith("@g.us")) {
        return sock.sendMessage(from, {
            text: "❌ Este comando solo funciona en grupos."
        }, { quoted: msg })
    }

    let metadata
    try {
        metadata = await sock.groupMetadata(from)
    } catch {
        return sock.sendMessage(from, {
            text: "❌ No pude leer los admins."
        }, { quoted: msg })
    }

    const admins = metadata.participants.filter(p =>
        p.admin === "admin" || p.admin === "superadmin"
    )

    if (admins.length === 0) {
        return sock.sendMessage(from, {
            text: "❌ No encontré admins."
        }, { quoted: msg })
    }

    const namesDB = loadNames()

    let text = "👑 *Admins del grupo*\n\n"
    const mentions = []

    admins.forEach((p, i) => {
        // ✅ Para mencionar mejor usa phoneNumber si existe
        const mentionJid = p.phoneNumber || p.jid || p.id

        const name = getAdminName(p, namesDB, i)

        mentions.push(mentionJid)

        text += `${i + 1}. @${name}`

        if (p.admin === "superadmin") {
            text += " 👑"
        }

        text += "\n"
    })

    text += `\n📌 Total: ${admins.length}`

    await sock.sendMessage(from, {
        text,
        mentions
    }, { quoted: msg })
}

function getAdminName(p, namesDB, i) {
    const keys = [
        cleanJid(p.id || ""),
        cleanJid(p.phoneNumber || ""),
        cleanJid(p.jid || "")
    ]

    for (const key of keys) {
        if (namesDB[key]?.name) {
            return cleanName(namesDB[key].name)
        }
    }

    const raw =
        p.name ||
        p.notify ||
        p.verifiedName ||
        p.pushName

    if (raw) return cleanName(raw)

    return `Admin${i + 1}`
}

function loadNames() {
    try {
        if (!fs.existsSync(NAMES_DB)) return {}
        return JSON.parse(fs.readFileSync(NAMES_DB))
    } catch {
        return {}
    }
}

function cleanJid(jid = "") {
    return String(jid)
        .split(":")[0]
        .replace("@s.whatsapp.net", "")
        .replace("@lid", "")
        .trim()
}

function cleanName(name = "") {
    return String(name)
        .replace(/\n/g, " ")
        .replace(/\s+/g, " ")
        .replace(/@/g, "")
        .trim()
        .slice(0, 25)
}
