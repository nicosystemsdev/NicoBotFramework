const sleep = (ms) => new Promise(res => setTimeout(res, ms))

module.exports = async (sock, msg) => {

    const from = msg.key.remoteJid

    // 🔍 detectar usuario
    let user = msg.message?.extendedTextMessage?.contextInfo?.participant

    if (!user) {
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid
        if (mentioned && mentioned.length > 0) {
            user = mentioned[0]
        }
    }

    if (!user) {
        user = msg.key.participant || msg.key.remoteJid
    }

    const numero = user.split("@")[0]

    // 🧠 barra
    const barra = (p) => {
        const llenos = Math.floor(p / 10)
        return "▰".repeat(llenos) + "▱".repeat(10 - llenos)
    }

    // 💀 mensajes más “serios”
    const pasos = [
        { p: 10, t: "⚡ Iniciando protocolo de intrusión..." },
        { p: 20, t: "🔎 Analizando dispositivo objetivo..." },
        { p: 30, t: "🌐 Estableciendo túnel seguro..." },
        { p: 40, t: "📡 Interceptando paquetes..." },
        { p: 50, t: "🧩 Rompiendo cifrado..." },
        { p: 60, t: "🔐 Escalando privilegios..." },
        { p: 70, t: "⚙️ Accediendo al sistema interno..." },
        { p: 80, t: "🧠 Extrayendo información crítica..." },
        { p: 90, t: "📂 Compilando datos..." }
    ]

    // 🎲 DATOS FAKE RANDOM
    const correos = ["gmail.com", "hotmail.com", "yahoo.com"]
    const nombres = ["nico", "admin", "user", "ghost", "dark"]
    const ciudades = ["Buenos Aires", "Lima", "Bogotá", "Madrid", "México"]

    const randomEmail = `${nombres[Math.floor(Math.random()*nombres.length)]}${Math.floor(Math.random()*999)}@${correos[Math.floor(Math.random()*correos.length)]}`

    const randomIP = `${rand(10,255)}.${rand(0,255)}.${rand(0,255)}.${rand(0,255)}`
    const randomPass = Math.random().toString(36).slice(2, 10)
    const randomCiudad = ciudades[Math.floor(Math.random()*ciudades.length)]

    const datosFinales = [
        `📧 Email: ${randomEmail}`,
        `🌍 IP: ${randomIP}`,
        `🔑 Password: ${randomPass}`,
        `📍 Ubicación: ${randomCiudad}`,
        `📱 Dispositivo: Android ${rand(7,14)}`
    ]

    // 🚀 inicio
    let msgLoad = await sock.sendMessage(from, {
        text: `💻 Iniciando ataque a @${numero}...\n${barra(10)} 10%`,
        mentions: [user]
    }, { quoted: msg })

    // 🔁 animación
    for (let i = 1; i < pasos.length; i++) {
        await sleep(700)

        await safeEdit(sock, from, msgLoad,
            `${pasos[i].t}\n${barra(pasos[i].p)} ${pasos[i].p}%`,
            user
        )
    }

    // 💀 final con datos fake
    await sleep(1000)

    await safeEdit(sock, from, msgLoad,
        `☠️ ACCESO COMPLETO\n▰▰▰▰▰▰▰▰▰▰ 100%\n\n${datosFinales.join("\n")}`,
        user
    )
}

// 🔧 random helper
function rand(min, max) {
    return Math.floor(Math.random() * (max - min) + min)
}

// 🔒 editar seguro
async function safeEdit(sock, to, msg, text, user) {
    try {
        await sock.sendMessage(to, {
            text,
            edit: msg.key,
            mentions: user ? [user] : []
        })
    } catch {}
}
