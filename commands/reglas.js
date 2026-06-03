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
    } catch (err) {
        console.log("REGLAS ERROR:", err.message)

        return sock.sendMessage(from, {
            text: "❌ No pude leer la descripción del grupo."
        }, { quoted: msg })
    }

    const nombre = metadata.subject || "Grupo"
    const desc = metadata.desc || metadata.description || ""

    if (!desc || desc.trim() === "") {
        return sock.sendMessage(from, {
            text:
`📜 *Reglas de ${nombre}*

❌ Este grupo no tiene descripción/reglas configuradas.

Un admin puede poner reglas desde la info del grupo.`
        }, { quoted: msg })
    }

    await sock.sendMessage(from, {
        text:
`📜 *Reglas de ${nombre}*

${desc}

━━━━━━━━━━━━━━
✅ Respeta las reglas para evitar sanciones.`
    }, { quoted: msg })
}
