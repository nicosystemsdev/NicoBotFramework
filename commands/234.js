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
        return sock.sendMessage(from, {
            text: "❌ No pude leer la info del grupo."
        }, { quoted: msg })
    }

    if (!isAdmin(metadata, sender)) {
        return sock.sendMessage(from, {
            text: "❌ Solo admins pueden usar este comando."
        }, { quoted: msg })
    }

    if (!botIsAdmin(metadata, sock)) {
        return sock.sendMessage(from, {
            text: "❌ Necesito ser admin para eliminar miembros."
        }, { quoted: msg })
    }

    const targets = metadata.participants
        .filter(p => {
            const realJid = p.phoneNumber || p.jid || p.id
            const num = extractNumber(realJid)

            // No borrar admins
            if (p.admin === "admin" || p.admin === "superadmin") return false

            // No borrar al bot
            if (isBot(sock, p)) return false

            // Detectar país +234
            return num.startsWith("234")
        })
        .map(p => p.id) // 👈 se elimina usando el id @lid

    if (targets.length === 0) {
        return sock.sendMessage(from, {
            text: "✅ No encontré miembros con +234 para eliminar."
        }, { quoted: msg })
    }

    await sock.sendMessage(from, {
        text:
`🧹 *Limpieza iniciada*

🇳🇬 Detectados con +234: *${targets.length}*

Eliminando...`
    }, { quoted: msg })

    let removed = 0
    let failed = 0

    for (const user of targets) {
        try {
            await sock.groupParticipantsUpdate(from, [user], "remove")
            removed++
            await sleep(1500)
        } catch (err) {
            console.log("REMOVE 234 ERROR:", user, err.message)
            failed++
            await sleep(1000)
        }
    }

    await sock.sendMessage(from, {
        text:
`✅ *Limpieza terminada*

🗑️ Eliminados: ${removed}
⚠️ Fallidos: ${failed}`
    }, { quoted: msg })
}

function isAdmin(metadata, jid) {
    const clean = normalizeJid(jid)

    const participant = metadata.participants.find(p => {
        return (
            normalizeJid(p.id) === clean ||
            normalizeJid(p.phoneNumber || "") === clean
        )
    })

    return participant?.admin === "admin" || participant?.admin === "superadmin"
}

function botIsAdmin(metadata, sock) {
    const botId = normalizeJid(sock.user?.id || "")
    const botLid = normalizeJid(sock.user?.lid || "")

    const bot = metadata.participants.find(p => {
        const id = normalizeJid(p.id)
        const phone = normalizeJid(p.phoneNumber || "")

        return (
            id === botId ||
            id === botLid ||
            phone === botId ||
            phone === botLid
        )
    })

    return bot?.admin === "admin" || bot?.admin === "superadmin"
}

function isBot(sock, participant) {
    const botId = normalizeJid(sock.user?.id || "")
    const botLid = normalizeJid(sock.user?.lid || "")

    const id = normalizeJid(participant.id || "")
    const phone = normalizeJid(participant.phoneNumber || "")

    return (
        id === botId ||
        id === botLid ||
        phone === botId ||
        phone === botLid
    )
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

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
}
