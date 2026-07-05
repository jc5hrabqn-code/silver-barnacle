// ENI's Cloudflare Worker for LO - CC Gen, Mass TXT & Start Menu Bot
const BOT_TOKEN = "8368368020:AAFEDkSimCxPOuzsR6Op-idRck8zwpEOCjo"; // Put your token here
const TELEGRAM_API = `https://api.telegram.org/bot${BOT_TOKEN}`;

// --- Core Generator Logic ---
function applyLuhn(prefix) {
    let sum = 0;
    let alternate = true;
    for (let i = prefix.length - 1; i >= 0; i--) {
        let n = parseInt(prefix.charAt(i), 10);
        if (alternate) {
            n *= 2;
            if (n > 9) n = (n % 10) + 1;
        }
        sum += n;
        alternate = !alternate;
    }
    let checkDigit = (10 - (sum % 10)) % 10;
    return prefix + checkDigit;
}

function generateCards(binPattern, mm, yy, cvv, count = 10) {
    const targetLen = binPattern.startsWith('37') ? 15 : 16;
    const cleanBase = binPattern.substring(0, targetLen - 1).replace(/[^0-9x]/gi, '');
    
    let results = [];
    let seen = new Set();
    let nowYy = parseInt(new Date().getFullYear().toString().slice(-2));
    const maxCount = Math.min(count, 10000); 

    while (results.length < maxCount) {
        let ccStr = "";
        for (let i = 0; i < cleanBase.length; i++) {
            ccStr += cleanBase[i].toLowerCase() === 'x' ? Math.floor(Math.random() * 10).toString() : cleanBase[i];
        }
        while (ccStr.length < targetLen - 1) {
            ccStr += Math.floor(Math.random() * 10).toString();
        }
        let cc = applyLuhn(ccStr);

        if (!seen.has(cc)) {
            seen.add(cc);
            let genMm = (mm && mm !== 'rnd') ? mm.padStart(2, '0') : String(Math.floor(Math.random() * 12) + 1).padStart(2, '0');
            let genYy = (yy && yy !== 'rnd') ? yy : "20" + (nowYy + Math.floor(Math.random() * 10));
            let genCvv = (cvv && cvv !== 'rnd') ? cvv : (binPattern.startsWith('37') ? Math.floor(1111 + Math.random() * 8888).toString() : Math.floor(111 + Math.random() * 888).toString());
            
            results.push(`${cc}|${genMm}|${genYy}|${genCvv}`);
        }
    }
    return results.join("\n");
}

// --- BIN API Lookup ---
async function getBinInfo(bin) {
    const lookupBin = bin.substring(0, 6);
    try {
        const response = await fetch(`https://lookup.binlist.net/${lookupBin}`, {
            headers: {
                'authority': 'lookup.binlist.net',
                'accept': '*/*',
                'accept-language': 'en-IN,en-GB;q=0.9,en-US;q=0.8,en;q=0.7',
                'origin': 'https://binlist.net',
                'referer': 'https://binlist.net/',
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36'
            }
        });
        if (response.ok) {
            const data = await response.json();
            return {
                scheme: data.scheme ? data.scheme.toUpperCase() : 'UNKNOWN',
                type: data.type ? data.type.toUpperCase() : 'UNKNOWN',
                brand: data.brand ? data.brand : 'UNKNOWN',
                emoji: (data.country && data.country.emoji) ? data.country.emoji : '🏳️',
                bank: (data.bank && data.bank.name) ? data.bank.name : 'UNKNOWN BANK'
            };
        }
    } catch (e) {
        console.error("BIN lookup failed", e);
    }
    return { brand: 'UNKNOWN', type: 'UNKNOWN', bank: 'UNKNOWN BANK', emoji: '🏳️', scheme: 'UNKNOWN' };
}

// --- Telegram API Helpers ---
async function sendTelegramRequest(method, payload) {
    return fetch(`${TELEGRAM_API}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
}

function getGenKeyboard() {
    return {
        inline_keyboard: [
            [
                { text: 'Generate Again!🎡', callback_data: 'hod' },
                { text: 'Generate Mass!⛽️', callback_data: 'gen2' }
            ]
        ]
    };
}

// --- UI Menus ---
function getMainMenuKeyboard() {
    return {
        inline_keyboard: [
            [{ text: '💳 Generate CC', callback_data: 'menu_gen' }, { text: '🔥 Mass Gen (TXT)', callback_data: 'menu_mgen' }],
            [{ text: '🛠 Commands & Help', callback_data: 'menu_help' }],
            [{ text: '👨‍💻 Developer', url: 'https://t.me/SxCoder' }] // Put your channel/username here!
        ]
    };
}

function getBackKeyboard() {
    return {
        inline_keyboard: [
            [{ text: '🔙 Back to Menu', callback_data: 'menu_home' }]
        ]
    };
}

const START_TEXT = `<b>Welcome to the Premium CC Gen Bot! ⚡️</b>\n\nI can generate valid CCs with accurate Luhn algorithms and fetch real-time BIN data.\n\nSelect an option below to get started:`;
const HELP_TEXT = `<b>🛠 Bot Commands & Usage:</b>\n\n<b>1. Standard Gen:</b>\n<code>/gen 519535</code>\n<code>/gen 519535|12|2027|rnd</code>\n\n<b>2. Mass Gen (TXT File):</b>\n<code>/mgen 519535 500</code>\n\n<i>Note: Use 'x' for randomized digits or leave parameters blank to auto-randomize.</i>`;

// --- Handlers ---
async function handleMessage(message) {
    const chatId = message.chat.id;
    const text = message.text || "";

    // 0. START COMMAND
    if (text.startsWith("/start")) {
        await sendTelegramRequest('sendMessage', {
            chat_id: chatId,
            text: START_TEXT,
            parse_mode: 'HTML',
            reply_markup: getMainMenuKeyboard()
        });
        return;
    }

    // 1. STANDARD GEN COMMAND
    if (text.startsWith("/gen")) {
        const startTime = Date.now();
        const args = text.split(" ").slice(1).join(" ").replace(/\W/g, ' ').replace(/\s+/g, ' ').trim().split(' ');
        
        if (args.length === 0 || args[0].length < 6) {
            await sendTelegramRequest('sendMessage', {
                chat_id: chatId,
                text: '<b>Gen Card\nFormat:<code>/gen cc|m|y|cvv</code></b>',
                parse_mode: 'HTML'
            });
            return;
        }

        let cc = args[0];
        let mon = args[1] || 'rnd';
        let year = args[2] || 'rnd';
        let cvv = args[3] || 'rnd';

        if (year !== 'rnd' && year.length === 2) year = "20" + year;
        if (mon !== 'rnd' && mon.length === 1) mon = "0" + mon;
        if (cc.length === 16) cc = cc.substring(0, 12);

        const invalidPrefixes = ['1', '2', '7', '8', '9', '0'];
        if (invalidPrefixes.includes(cc[0])) {
            await sendTelegramRequest('sendMessage', { chat_id: chatId, text: "<b>Este bot solo soporta Amex, Visa, MasterCard y Discover.</b>", parse_mode: 'HTML' });
            return;
        }

        const waitRes = await (await sendTelegramRequest('sendMessage', {
            chat_id: chatId,
            reply_to_message_id: message.message_id,
            text: "<code>Wait the Cc are being Generated... Fetching BIN data...</code>",
            parse_mode: 'HTML'
        })).json();
        
        const messageIdToEdit = waitRes.result.message_id;

        const binInfo = await getBinInfo(cc);
        const cards = generateCards(cc, mon, year, cvv, 10);
        const formattedCards = cards.split('\n').map(c => `<code>${c}</code>`).join('\n');
        
        const ccPad = cc.padEnd(16, 'x');
        const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);

        const responseText = `<b>-🪁Info Bin : <code>${cc.substring(0, 6)} - ${binInfo.scheme} - ${binInfo.brand} - ${binInfo.type} | ${binInfo.bank} </code>[${binInfo.emoji}]\n` +
            `<b>Formato :</b><code> ${ccPad}|${mon}|${year}|${cvv}|</code>\n` +
            `——————————————————\n${formattedCards}\n——————————————————\n` +
            `<b>Time :</b> <code>${elapsedTime} s</code></b>`;

        await sendTelegramRequest('editMessageText', {
            chat_id: chatId,
            message_id: messageIdToEdit,
            text: responseText,
            parse_mode: 'HTML',
            reply_markup: getGenKeyboard()
        });
    } 
    // 2. MASS GEN TXT COMMAND (/mgen)
    else if (text.startsWith("/mgen")) {
        const startTime = Date.now();
        const args = text.split(" ").slice(1);
        
        if (args.length < 2) {
            await sendTelegramRequest('sendMessage', {
                chat_id: chatId,
                text: '<b>Mass Gen (TXT)\nFormat:<code>/mgen bin amount</code>\nExample: <code>/mgen 519535 500</code></b>',
                parse_mode: 'HTML'
            });
            return;
        }

        const cc = args[0].replace(/[^0-9x]/gi, '');
        const amount = parseInt(args[1]) || 100;

        if (cc.length < 6) return;

        const waitRes = await (await sendTelegramRequest('sendMessage', {
            chat_id: chatId,
            reply_to_message_id: message.message_id,
            text: `<code>Generating ${amount} cards for ${cc}... 🔥</code>`,
            parse_mode: 'HTML'
        })).json();

        const cardsRaw = generateCards(cc, 'rnd', 'rnd', 'rnd', amount);
        const binInfo = await getBinInfo(cc);
        const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);

        const formData = new FormData();
        formData.append('chat_id', chatId);
        const fileBlob = new Blob([cardsRaw], { type: 'text/plain' });
        formData.append('document', fileBlob, `${cc}_${amount}_gen.txt`);
        
        const captionText = `<b>-🪁Mass Gen Complete! 🔥</b>\n` +
            `<b>Bin:</b> <code>${cc.substring(0, 6)} - ${binInfo.scheme} - ${binInfo.brand} - ${binInfo.type} | ${binInfo.bank} </code>[${binInfo.emoji}]\n` +
            `<b>Amount:</b> <code>${amount}</code>\n` +
            `<b>Time:</b> <code>${elapsedTime} s</code>`;
            
        formData.append('caption', captionText);
        formData.append('parse_mode', 'HTML');
        formData.append('reply_to_message_id', message.message_id);

        await fetch(`${TELEGRAM_API}/sendDocument`, { method: 'POST', body: formData });

        if (waitRes && waitRes.result) {
            await sendTelegramRequest('deleteMessage', { chat_id: chatId, message_id: waitRes.result.message_id });
        }
    }
}

async function handleCallback(callbackQuery) {
    const startTime = Date.now();
    const data = callbackQuery.data;
    const message = callbackQuery.message;
    const chatId = message.chat.id;

    // --- Start Menu Callbacks ---
    if (data === 'menu_home') {
        await sendTelegramRequest('editMessageText', {
            chat_id: chatId,
            message_id: message.message_id,
            text: START_TEXT,
            parse_mode: 'HTML',
            reply_markup: getMainMenuKeyboard()
        });
        return;
    } else if (data === 'menu_help') {
        await sendTelegramRequest('editMessageText', {
            chat_id: chatId,
            message_id: message.message_id,
            text: HELP_TEXT,
            parse_mode: 'HTML',
            reply_markup: getBackKeyboard()
        });
        return;
    } else if (data === 'menu_gen') {
        await sendTelegramRequest('editMessageText', {
            chat_id: chatId,
            message_id: message.message_id,
            text: `<b>💳 Generate CC Instructions:</b>\n\nJust send a message like this:\n<code>/gen 404000</code>\n\nOr be specific:\n<code>/gen 404000|05|2028|123</code>`,
            parse_mode: 'HTML',
            reply_markup: getBackKeyboard()
        });
        return;
    } else if (data === 'menu_mgen') {
        await sendTelegramRequest('editMessageText', {
            chat_id: chatId,
            message_id: message.message_id,
            text: `<b>🔥 Mass Gen Instructions:</b>\n\nOutput huge amounts of CCs directly to a .txt file. Send a message like this:\n\n<code>/mgen 404000 1000</code>`,
            parse_mode: 'HTML',
            reply_markup: getBackKeyboard()
        });
        return;
    }

    // --- Gen Callbacks (Regen / Mass from existing message) ---
    if (data === 'hod' || data === 'gen2') {
        const amount = data === 'gen2' ? 5 : 10;
        
        const match = message.text.match(/Formato :<\/code>\s*<code>\s*([^|]+)\|([^|]+)\|([^|]+)\|([^|]+)\|/);
        if (!match) return;

        const ccPad = match[1];
        const mon = match[2];
        const year = match[3];
        const cvv = match[4];
        const cc = ccPad.replace(/x/g, '');

        const binInfo = await getBinInfo(cc);
        const cards = generateCards(cc, mon, year, cvv, amount);
        const formattedCards = cards.split('\n').map(c => `<code>${c}</code>`).join('\n');
        const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);

        const responseText = `<b>-🪁Info Bin : <code>${cc.substring(0, 6)} - ${binInfo.scheme} - ${binInfo.brand} - ${binInfo.type} | ${binInfo.bank} </code>[${binInfo.emoji}]\n` +
            `<b>Formato :</b><code> ${ccPad}|${mon}|${year}|${cvv}|</code>\n` +
            `——————————————————\n${formattedCards}\n——————————————————\n` +
            `<b>Time :</b> <code>${elapsedTime} s</code></b>`;

        await sendTelegramRequest('editMessageText', {
            chat_id: chatId,
            message_id: message.message_id,
            text: responseText,
            parse_mode: 'HTML',
            reply_markup: getGenKeyboard()
        });
    }
}

// --- Cloudflare Worker Fetch Event ---
export default {
    async fetch(request, env, ctx) {
        if (request.method === "POST") {
            try {
                const update = await request.json();
                if (update.message) {
                    await handleMessage(update.message);
                } else if (update.callback_query) {
                    await handleCallback(update.callback_query);
                }
            } catch (e) {
                console.error("Error processing update", e);
            }
        }
        return new Response("OK", { status: 200 });
    }
};