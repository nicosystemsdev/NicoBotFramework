const fs = require("fs")
const path = require("path")
const axios = require("axios")
const { spawn } = require("child_process")

const TMP_DIR = "./tmp_qc"

module.exports = async (sock, msg) => {
    const from = msg.key.remoteJid
    const ctx = msg.message?.extendedTextMessage?.contextInfo
    const quoted = ctx?.quotedMessage

    if (!quoted) {
        return sock.sendMessage(from, {
            text: "❌ Responde a un mensaje y usa:\n.qc"
        }, { quoted: msg })
    }

    const quotedText = getQuotedText(quoted)

    if (!quotedText) {
        return sock.sendMessage(from, {
            text: "❌ Ese mensaje no tiene texto."
        }, { quoted: msg })
    }

    if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true })

    const targetJid = ctx.participant || from
    const id = Date.now()

    const avatarPath = path.join(TMP_DIR, `avatar_${id}.bin`)
    const svgPath = path.join(TMP_DIR, `qc_${id}.svg`)
    const webpPath = path.join(TMP_DIR, `qc_${id}.webp`)

    try {
        const displayName = await getBestName(sock, msg, targetJid)
        const avatar = await downloadAvatar(sock, targetJid, avatarPath)

        const svg = buildSVG({
            name: displayName,
            text: quotedText,
            avatarPath: avatar.path,
            avatarMime: avatar.mime
        })

        fs.writeFileSync(svgPath, svg)

        const ok = await svgToWebp(svgPath, webpPath)

        if (!ok || !fs.existsSync(webpPath)) {
            return sock.sendMessage(from, {
                text: "❌ No pude crear el sticker."
            }, { quoted: msg })
        }

        await sock.sendMessage(from, {
            sticker: fs.readFileSync(webpPath)
        }, { quoted: msg })

    } catch (e) {
        console.log("QC ERROR:", e)
        await sock.sendMessage(from, {
            text: "❌ Error creando el quote."
        }, { quoted: msg })
    } finally {
        safeDelete(avatarPath)
        safeDelete(svgPath)
        safeDelete(webpPath)
    }
}

function getQuotedText(quoted) {
    return (
        quoted.conversation ||
        quoted.extendedTextMessage?.text ||
        quoted.imageMessage?.caption ||
        quoted.videoMessage?.caption ||
        quoted.documentMessage?.caption ||
        ""
    ).trim()
}

async function getBestName(sock, msg, jid) {
    try {
        const currentSender = msg.key.participant || msg.key.remoteJid

        if (normalizeJid(jid) === normalizeJid(currentSender) && msg.pushName) {
            return "~" + cleanName(msg.pushName)
        }

        const num = cleanNumber(jid)
        const candidates = [
            jid,
            `${num}@s.whatsapp.net`,
            `${num}@lid`
        ]

        for (const c of candidates) {
            const contact = sock.contacts?.[c]
            if (!contact) continue

            const found =
                contact.name ||
                contact.notify ||
                contact.verifiedName ||
                contact.fullName ||
                contact.short ||
                contact.pushName

            if (found) return "~" + cleanName(found)
        }

        // si el bot tiene chat/caché con ese usuario a veces aparece aquí
        for (const key of Object.keys(sock.contacts || {})) {
            if (cleanNumber(key) === num) {
                const contact = sock.contacts[key]
                const found =
                    contact?.name ||
                    contact?.notify ||
                    contact?.verifiedName ||
                    contact?.fullName ||
                    contact?.short ||
                    contact?.pushName

                if (found) return "~" + cleanName(found)
            }
        }

    } catch (e) {
        console.log("NAME ERROR:", e.message)
    }

    return "~Usuario"
}

async function downloadAvatar(sock, jid, output) {
    try {
        const url = await sock.profilePictureUrl(jid, "image")

        const res = await axios.get(url, {
            responseType: "arraybuffer",
            timeout: 15000,
            headers: { "User-Agent": "Mozilla/5.0" }
        })

        fs.writeFileSync(output, Buffer.from(res.data))
        return { path: output, mime: "image/jpeg" }

    } catch {
        const fallbackSvg = `
<svg width="160" height="160" xmlns="http://www.w3.org/2000/svg">
  <rect width="160" height="160" rx="80" fill="#111827"/>
  <text x="80" y="102" font-size="76" text-anchor="middle" fill="#00ff88" font-family="Arial">?</text>
</svg>`
        fs.writeFileSync(output, fallbackSvg)
        return { path: output, mime: "image/svg+xml" }
    }
}

function buildSVG({ name, text, avatarPath, avatarMime }) {
    const avatarBase64 = fs.readFileSync(avatarPath).toString("base64")
    const cleanDisplayName = escapeXML(name)
    const cleanText = escapeXML(text)

    const fontSize = getFontSize(cleanText)
    const maxLen = fontSize >= 44 ? 16 : fontSize >= 38 ? 20 : 24
    const lines = wrapText(cleanText, maxLen).slice(0, 4)

    const lineHeight = fontSize + 10
    const totalHeight = lines.length * lineHeight
    const startY = 245 - Math.floor(totalHeight / 2) + fontSize

    const textLines = lines.map((line, i) => {
        return `<text x="256" y="${startY + (i * lineHeight)}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="#ffffff" font-family="Arial, sans-serif">${escapeXML(line)}</text>`
    }).join("\n")

    return `
<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <clipPath id="clipAvatar">
      <circle cx="96" cy="98" r="42"/>
    </clipPath>

    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#07111f"/>
      <stop offset="50%" stop-color="#071018"/>
      <stop offset="100%" stop-color="#041418"/>
    </linearGradient>

    <filter id="shadow">
      <feDropShadow dx="0" dy="8" stdDeviation="8" flood-color="#000000" flood-opacity="0.45"/>
    </filter>
  </defs>

  <rect width="512" height="512" fill="none"/>

  <rect x="56" y="72" width="400" height="360" rx="28" fill="url(#bg)" stroke="#00ff88" stroke-width="4" filter="url(#shadow)"/>

  <circle cx="96" cy="98" r="46" fill="#00ff88"/>
  <image x="54" y="56" width="84" height="84" href="data:${avatarMime};base64,${avatarBase64}" clip-path="url(#clipAvatar)" preserveAspectRatio="xMidYMid slice"/>

  <text x="154" y="92" font-size="28" font-weight="700" fill="#00ff88" font-family="Arial, sans-serif">${cleanDisplayName}</text>
  <text x="154" y="120" font-size="20" fill="#8ca3af" font-family="Arial, sans-serif">dijo:</text>

  ${textLines}
</svg>`
}

function getFontSize(text) {
    const len = text.length

    if (len <= 18) return 48
    if (len <= 35) return 42
    if (len <= 60) return 36
    if (len <= 90) return 31
    return 27
}

function wrapText(text, maxLen) {
    const words = text.split(/\s+/)
    const lines = []
    let line = ""

    for (const word of words) {
        const test = (line + " " + word).trim()

        if (test.length > maxLen) {
            if (line) lines.push(line)
            line = word
        } else {
            line = test
        }
    }

    if (line) lines.push(line)
    return lines
}

function svgToWebp(input, output) {
    return new Promise((resolve) => {
        const magick = spawn("magick", [
            input,
            "-resize", "512x512",
            "-background", "none",
            output
        ])

        magick.stderr.on("data", d => {
            const txt = d.toString()
            if (txt.toLowerCase().includes("error")) {
                console.log("magick:", txt)
            }
        })

        magick.on("close", code => resolve(code === 0))
        magick.on("error", err => {
            console.log("MAGICK ERROR:", err.message)
            resolve(false)
        })
    })
}

function cleanName(name = "") {
    return String(name)
        .replace(/\n/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 18)
}

function cleanNumber(jid = "") {
    return jid.split("@")[0].split(":")[0].replace(/\D/g, "")
}

function normalizeJid(jid = "") {
    return jid
        .split(":")[0]
        .replace("@s.whatsapp.net", "")
        .replace("@lid", "")
        .trim()
}

function escapeXML(str = "") {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;")
}

function safeDelete(file) {
    try {
        if (file && fs.existsSync(file)) fs.unlinkSync(file)
    } catch {}
}
