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

    // Solo admins
    if (!isAdmin(metadata, sender)) return

    // Bot debe ser admin
    if (!botIsAdmin(metadata, sock)) {
        return sock.sendMessage(from, {
            text: "❌ Necesito ser admin para borrar mensajes."
        }, { quoted: msg })
    }

    let amount = parseInt(args[0])

    if (!amount || amount < 1) {
        return sock.sendMessage(from, {
            text: "❌ Usa:\n.limpiar 30"
        }, { quoted: msg })
    }

    if (amount > 100) amount = 100

    const store = global.msgStore?.get(from) || []

    if (store.length === 0) {
        return sock.sendMessage(from, {
            text: "❌ No tengo mensajes guardados para borrar.\nSolo puedo borrar mensajes vistos desde que el bot está encendido."
        }, { quoted: msg })
    }

    // agarrar últimos mensajes, evitando el mensaje .limpiar
    const targets = store
        .filter(m => m.key.id !== msg.key.id)
        .slice(-amount)
        .reverse()

    if (targets.length === 0) {
        return sock.sendMessage(from, {
            text: "❌ No hay mensajes para borrar."
        }, { quoted: msg })
    }

    let deleted = 0
    let failed = 0

    await sock.sendMessage(from, {
        text: `🧹 Limpiando ${targets.length} mensajes...`
    }, { quoted: msg })

    for (const item of targets) {
        try {
            await sock.sendMessage(from, {
                delete: {
                    remoteJid: item.key.remoteJid,
                    fromMe: item.key.fromMe,
                    id: item.key.id,
                    participant: item.key.participant
                }
            })

            deleted++
            await sleep(350)

        } catch (err) {
            failed++
            console.log("LIMPIAR ERROR:", err.message)
            await sleep(250)
        }
    }

    await sock.sendMessage(from, {
        text:
`✅ *Limpieza terminada*

🗑️ Borrados: ${deleted}
⚠️ Fallidos: ${failed}

Nota: WhatsApp no deja borrar algunos mensajes viejos o no vistos por el bot.`
    }, { quoted: msg })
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

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
}
