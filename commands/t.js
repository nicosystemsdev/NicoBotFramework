module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid

    if (!from.endsWith("@g.us")) return

    let metadata
    try {
        metadata = await sock.groupMetadata(from)
    } catch {
        return
    }

    const participants = metadata.participants || []

    if (participants.length === 0) return

    const mentions = participants
        .map(p => p.id)
        .filter(Boolean)

    // Texto escrito después de .t
    let texto = args.join(" ").trim()

    // Si no escribió texto, intentar agarrar texto del mensaje respondido
    if (!texto) {
        const quoted = getQuotedMessage(msg)
        texto = getText(quoted)
    }

    // Si sigue vacío, manda texto invisible
    if (!texto) {
        texto = invisibleText()
    }

    // Borra el comando .t si el bot es admin
    if (botIsAdmin(metadata, sock)) {
        try {
            await sock.sendMessage(from, {
                delete: {
                    remoteJid: from,
                    fromMe: msg.key.fromMe,
                    id: msg.key.id,
                    participant: msg.key.participant
                }
            })
        } catch (err) {
            console.log("T DELETE ERROR:", err.message)
        }
    }

    try {
        await sock.sendMessage(from, {
            text: texto,
            mentions
        })
    } catch (err) {
        console.log("T ERROR:", err.message)
    }
}

function getQuotedMessage(msg) {
    const quoted =
        msg.message?.extendedTextMessage?.contextInfo?.quotedMessage ||
        msg.message?.imageMessage?.contextInfo?.quotedMessage ||
        msg.message?.videoMessage?.contextInfo?.quotedMessage ||
        msg.message?.documentMessage?.contextInfo?.quotedMessage

    if (!quoted) return null

    return (
        quoted.ephemeralMessage?.message ||
        quoted.viewOnceMessage?.message ||
        quoted.viewOnceMessageV2?.message ||
        quoted.documentWithCaptionMessage?.message ||
        quoted
    )
}

function getText(m) {
    if (!m) return ""

    return (
        m.conversation ||
        m.extendedTextMessage?.text ||
        m.imageMessage?.caption ||
        m.videoMessage?.caption ||
        m.documentMessage?.caption ||
        ""
    ).trim()
}

function botIsAdmin(metadata, sock) {
    const botId = normalize(sock.user?.id || "")
    const botLid = normalize(sock.user?.lid || "")

    const bot = metadata.participants.find(p => {
        return (
            normalize(p.id || "") === botId ||
            normalize(p.id || "") === botLid ||
            normalize(p.phoneNumber || "") === botId ||
            normalize(p.phoneNumber || "") === botLid ||
            normalize(p.jid || "") === botId ||
            normalize(p.jid || "") === botLid
        )
    })

    return bot?.admin === "admin" || bot?.admin === "superadmin"
}

function normalize(jid = "") {
    return String(jid)
        .split(":")[0]
        .replace("@s.whatsapp.net", "")
        .replace("@lid", "")
        .replace("@g.us", "")
        .trim()
}

function invisibleText() {
    // caracteres invisibles para que WhatsApp mande el mensaje
    return "\u200B".repeat(20)
}
