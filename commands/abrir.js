module.exports = async (sock, msg) => {
    const from = msg.key.remoteJid
    const sender = msg.key.participant || msg.key.remoteJid

    if (!from.endsWith("@g.us")) return

    let metadata
    try {
        metadata = await sock.groupMetadata(from)
    } catch {
        return
    }

    if (!isAdmin(metadata, sender)) return

    if (!botIsAdmin(metadata, sock)) {
        return sock.sendMessage(from, {
            text: "❌ Necesito ser admin para abrir el grupo."
        }, { quoted: msg })
    }

    try {
        await sock.groupSettingUpdate(from, "not_announcement")

        await sock.sendMessage(from, {
            text:
`🔓 *Grupo abierto*

Todos los participantes pueden escribir ahora.`
        }, { quoted: msg })

    } catch (err) {
        console.log("ABRIR ERROR:", err.message)

        await sock.sendMessage(from, {
            text: "❌ No pude abrir el grupo."
        }, { quoted: msg })
    }
}

function isAdmin(metadata, jid) {
    const clean = normalize(jid)

    const user = metadata.participants.find(p => {
        return (
            normalize(p.id || "") === clean ||
            normalize(p.phoneNumber || "") === clean ||
            normalize(p.jid || "") === clean
        )
    })

    return user?.admin === "admin" || user?.admin === "superadmin"
}

function botIsAdmin(metadata, sock) {
    const botId = normalize(sock.user?.id || "")
    const botLid = normalize(sock.user?.lid || "")

    const bot = metadata.participants.find(p => {
        return (
            normalize(p.id || "") === botId ||
            normalize(p.id || "") === botLid ||
            normalize(p.phoneNumber || "") === botId ||
            normalize(p.phoneNumber || "") === botLid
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
