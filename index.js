const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionsBitField, ChannelType, StringSelectMenuBuilder } = require('discord.js');
const { joinVoiceChannel, getVoiceConnection } = require('@discordjs/voice');
const { Player } = require('discord-player');
const { DefaultExtractors } = require('@discord-player/extractor');
const { YoutubeiExtractor } = require('discord-player-youtubei');
const youtubedl = require('youtube-dl-exec');
const keepAlive = require('./keep_alive');
const { buildWelcomeCard } = require('./welcomeCard');
const { loadScores, saveScores, loadUsers, saveUsers, loadWallets, saveWallets } = require('./storage');

const token = process.env.DISCORD_BOT_TOKEN;

const GAME_CHANNEL = '1495037907272990842';
const COLOR_CHANNEL = '1490069036518735892';
const AZKAR_CHANNEL = '1488906275101212803';
const ADMIN_ROLE = '1488888742935658546';

let activeGame = false;
let gameType = '';
let answer = '';
let gameTimeout = null;

const scores = loadScores();
const wallets = loadWallets();

function getWallet(id) {
    if (!wallets[id]) wallets[id] = { balance: 0, protection: null, lastRob: null };
    if (wallets[id].protection === undefined) wallets[id].protection = null;
    if (wallets[id].lastRob === undefined) wallets[id].lastRob = null;
    return wallets[id];
}

let saveWalletsTimer = null;
function scheduleSaveWallets() {
    clearTimeout(saveWalletsTimer);
    saveWalletsTimer = setTimeout(() => saveWallets(wallets), 1000);
}

const azkar = [
    'سبحان الله وبحمده، سبحان الله العظيم 🌿',
    'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير 👑',
    'اللهم صل وسلم على نبينا محمد ﷺ',
    'استغفر الله العظيم وأتوب إليه 🤍',
    'لا حول ولا قوة إلا بالله العلي العظيم 💫',
    'سبحان الله والحمد لله ولا إله إلا الله والله أكبر 🌸',
    'اللهم إنك عفو تحب العفو فاعف عنا 🤲',
    'حسبنا الله ونعم الوكيل، نعم المولى ونعم النصير 🛡️',
    'اللهم اغفر لنا ذنوبنا وكفر عنا سيئاتنا وتوفنا مع الأبرار 🌙',
    'ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة وقنا عذاب النار 🌺',
    'اللهم بارك لنا في أعمارنا وأعمالنا وأرزاقنا 🌟',
    'سبحان الله عدد خلقه، سبحان الله رضا نفسه، سبحان الله زنة عرشه، سبحان الله مداد كلماته ✨',
    'اللهم أعنا على ذكرك وشكرك وحسن عبادتك 🤍',
    'يا حي يا قيوم برحمتك نستغيث، أصلح لنا شأننا كله ولا تكلنا إلى أنفسنا طرفة عين 💛',
    'اللهم اجعلنا من المتقين واحشرنا مع النبيين والصديقين والشهداء والصالحين 🌿',
];

let azkarIndex = 0;

const colorRoles = [
  { customId: 'clr_1',  label: 'Light pink',   roleId: '1498985931301064806', color: 0xF4A7B9 },
  { customId: 'clr_2',  label: 'purple',        roleId: '1498985937512960051', color: 0xB39DDB },
  { customId: 'clr_3',  label: 'navy blue',     roleId: '1498985954197639280', color: 0x1A237E },
  { customId: 'clr_4',  label: 'gree',          roleId: '1498985987676700762', color: 0x66BB6A },
  { customId: 'clr_5',  label: 'Light purple',  roleId: '1498985990805520426', color: 0xCE93D8 },
  { customId: 'clr_6',  label: 'Light purple',  roleId: '1498985994093985885', color: 0x80DEEA },
  { customId: 'clr_7',  label: 'dark purple',   roleId: '1498986013286994031', color: 0x7C4DFF },
  { customId: 'clr_8',  label: 'Salmon',        roleId: '1498986040126345266', color: 0xFFAB91 },
  { customId: 'clr_9',  label: 'Yellow orange', roleId: '1498986043741831269', color: 0xFFCC80 },
  { customId: 'clr_10', label: 'Teal',          roleId: '1498986070388248708', color: 0x80CBC4 },
  { customId: 'clr_11', label: 'yellow',        roleId: '1498986073727041618', color: 0xFFF176 },
  { customId: 'clr_12', label: 'peach',         roleId: '1498986076407201823', color: 0xFFAB91 },
];

// ══════════════════════════════════════════════════════
//  🎨 إيمبد الألوان — يُرسل مرة واحدة فقط
//  الفكرة: نفحص آخر رسالة في القناة، إذا هي إيمبد
//  الألوان ما نرسل جديد
// ══════════════════════════════════════════════════════
async function sendColorEmbedOnce(channel) {
    try {
        // جلب آخر 10 رسائل في القناة
        const messages = await channel.messages.fetch({ limit: 10 });

        // فحص إذا في رسالة من البوت تحتوي على إيمبد الألوان
        const alreadySent = messages.some(msg =>
            msg.author.id === channel.client.user.id &&
            msg.embeds.length > 0 &&
            msg.embeds[0].title === '🌟 اختر لون رولك' &&
            msg.components.length > 0
        );

        if (alreadySent) {
            console.log('✅ إيمبد الألوان موجود مسبقاً، ما راح يتكرر');
            return;
        }

        // إرسال إيمبد جديد فقط إذا ما لقينا واحد
        const embed = new EmbedBuilder()
            .setTitle('🌟 اختر لون رولك')
            .setDescription('اضغط على الزر اللي يعجبك!')
            .setColor(0x7C4DFF);

        const rows = [];
        for (let i = 0; i < colorRoles.length; i += 5) {
            const row = new ActionRowBuilder();
            colorRoles.slice(i, i + 5).forEach(r => {
                row.addComponents(
                    new ButtonBuilder().setCustomId(r.customId).setLabel(r.label).setStyle(ButtonStyle.Secondary)
                );
            });
            rows.push(row);
        }

        await channel.send({ embeds: [embed], components: rows });
        console.log('✅ تم إرسال إيمبد الألوان');

    } catch (err) {
        console.error('خطأ في إيمبد الألوان:', err?.message || err);
    }
}

let words = [
    "شمس","قمر","نجم","سماء","بحر","نهر","جبل","مطر","ثلج","رعد",
    "ريح","سحاب","عاصفة","ضوء","ظلام","ليل","نهار","فجر","غروب","أفق",
    "كتاب","قلم","دفتر","ورقة","مكتب","كرسي","طاولة","باب","نافذة","جدار",
    "سقف","أرض","مدرسة","جامعة","طالب","معلم","درس","امتحان","نجاح","رسوب",
    "هاتف","حاسوب","شاشة","كيبورد","ماوس","سماعة","شاحن","بطارية","كاميرا","ميكروفون",
    "سيارة","طائرة","قطار","دراجة","سفينة","حافلة","طريق","جسر","شارع","إشارة",
    "تفاح","موز","برتقال","عنب","فراولة","مانجو","خوخ","ليمون","تمر","رمان",
    "أسد","نمر","فيل","زرافة","قرد","كلب","قط","حصان","غزال","دب",
    "ثعلب","ذئب","بومة","نسر","عصفور","حمامة","بط","دجاجة","ديك","بقرة",
    "خروف","ماعز","جمل","حصان","حمار","أرنب","فأر","جرذ","سلحفاة","تمساح",
    "ماء","حليب","شاي","قهوة","عصير","سكر","ملح","خبز","رز","لحم",
    "دجاج","سمك","زيت","زبدة","جبن","لبن","فواكه","خضار","طعام","شراب",
    "مدينة","قرية","دولة","عاصمة","شارع","حي","منزل","عمارة","برج","فندق",
    "مطعم","مقهى","سوق","متجر","بقالة","صيدلية","مستشفى","عيادة","مسجد","كنيسة",
    "رياضة","كرة","قدم","سلة","يد","تنس","سباحة","جري","قفز","ملاكمة",
    "لون","أحمر","أزرق","أخضر","أصفر","أسود","أبيض","برتقالي","بنفسجي","وردي",
    "هواء","نار","تراب","ماء","طبيعة","غابة","صحراء","وادي","بحيرة","جزيرة",
    "ساعة","وقت","دقيقة","ثانية","يوم","أسبوع","شهر","سنة","عمر","تاريخ",
    "مستقبل","ماضي","حاضر","حياة","موت","حب","كره","فرح","حزن","غضب",
    "إنترنت","شبكة","موقع","تطبيق","برنامج","لعبة","جهاز","نظام","ملف","مجلد",
];

let usedWords = [];
let completeWords = ['برمجة','حاسوب','سيارة','مدرسة','هاتف','طائرة','مطبخ','مكتبة','حديقة','مستشفى'];
let usedComplete = [];

function pickFrom(list, used) {
    if (list.length === 0) list.push(...used.splice(0));
    const i = Math.floor(Math.random() * list.length);
    const w = list.splice(i, 1)[0];
    used.push(w);
    return w;
}

function shuffle(word) {
    const arr = word.split('');
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr.join('');
}

function endGame(channel, timedOut = false) {
    clearTimeout(gameTimeout);
    gameTimeout = null;
    activeGame = false;
    if (timedOut) {
        const embed = new EmbedBuilder()
            .setColor(0xe74c3c)
            .setTitle('⏰ انتهى الوقت!')
            .setDescription(`الإجابة الصحيحة كانت: **${answer}**`);
        channel.send({ embeds: [embed] });
    }
}

function startTimer(channel) {
    gameTimeout = setTimeout(() => {
        if (activeGame) endGame(channel, true);
    }, 15000);
}

function addWin(user) {
    const entry = scores.get(user.id) || { tag: user.tag, wins: 0 };
    entry.tag = user.tag;
    entry.wins += 1;
    scores.set(user.id, entry);
    saveScores(scores);
    const wallet = getWallet(user.id);
    wallet.balance += 5;
    scheduleSaveWallets();
}

const users = loadUsers();

function getUser(id, name) {
    if (!users[id]) users[id] = { xp: 0, level: 1, name };
    return users[id];
}

function updateLevel(user) {
    user.level = Math.floor(user.xp / 100) + 1;
}

let saveUsersTimer = null;
function scheduleSaveUsers() {
    clearTimeout(saveUsersTimer);
    saveUsersTimer = setTimeout(() => saveUsers(users), 3000);
}

if (!token) {
    console.error('Missing DISCORD_BOT_TOKEN environment variable.');
    process.exit(1);
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates,
    ],
});

const player = new Player(client);
player.events.on('playerError', (queue, err) => console.error('Player error:', err?.message || err));
player.events.on('error', (queue, err) => console.error('Queue error:', err?.message || err));

client.once('ready', async () => {
    console.log('========================');
    console.log(`Bot Name: ${client.user.tag}`);
    console.log(`Status: Online 🟢`);
    console.log(`Servers: ${client.guilds.cache.size}`);
    console.log(`Users: ${client.users.cache.size}`);
    console.log(`Ping: ${client.ws.ping}ms`);
    console.log('========================');

    const guild = client.guilds.cache.get("1488888667119554610");
    if (!guild) return console.log("❌ Guild not found");

    const afkChannel = guild.channels.cache.get("1488907456259031112");
    if (!afkChannel) return console.log("❌ Voice channel not found");

    try {
        await afkChannel.permissionOverwrites.edit(guild.members.me.id, { Connect: true, ViewChannel: true });
        joinVoiceChannel({ channelId: afkChannel.id, guildId: guild.id, adapterCreator: guild.voiceAdapterCreator, selfDeaf: false });
        console.log("البوت دخل الروم ✅");
    } catch (err) {
        console.log("❌ خطأ:", err);
    }

    // ✅ إيمبد الألوان — مرة واحدة فقط
    const colorChannel = client.channels.cache.get(COLOR_CHANNEL);
    if (colorChannel) {
        await sendColorEmbedOnce(colorChannel);
    } else {
        console.log("❌ قناة الألوان مو موجودة");
    }

    // ✅ الأذكار — كل ساعة (تغيير من 3 ساعات لساعة)
    setInterval(async () => {
        const azkarChannel = client.channels.cache.get(AZKAR_CHANNEL);
        if (!azkarChannel) return;
        const zikr = azkar[azkarIndex % azkar.length];
        azkarIndex++;
        const embed = new EmbedBuilder()
            .setColor(0x2ecc71)
            .setTitle('📿 ذكر')
            .setDescription(`**${zikr}**`)
            .setFooter({ text: 'اللهم اجعلنا من الذاكرين' })
            .setTimestamp();
        azkarChannel.send({ embeds: [embed] });
    }, 60 * 60 * 1000); // ⬅️ ساعة واحدة بدل 3
});

client.on('guildCreate', (guild) => console.log(`Joined a new server: ${guild.name}`));

const WELCOME_CHANNEL = '1488908310358003873';

client.on('guildMemberAdd', async (member) => {
    const channel = member.guild.channels.cache.get(WELCOME_CHANNEL);
    if (!channel) return;
    try {
        const cardBuffer = await buildWelcomeCard(member);
        channel.send({ content: `${member}`, files: [{ attachment: cardBuffer, name: 'welcome.png' }] });
    } catch (err) {
        console.error('Welcome card error:', err?.message || err);
        channel.send({ content: `مرحباً ${member} في السيرفر! 🎉` });
    }
});

setInterval(() => {
    client.guilds.cache.forEach(guild => {
        guild.voiceStates.cache.forEach(vs => {
            if (!vs.member || vs.member.user.bot || !vs.channel) return;
            const u = getUser(vs.member.id, vs.member.user.username);
            u.xp += 2;
            updateLevel(u);
        });
    });
    scheduleSaveUsers();
}, 60000);

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    if (message.channel.id === GAME_CHANNEL) {
        const u = getUser(message.author.id, message.author.username);
        u.xp += 1;
        updateLevel(u);
        scheduleSaveUsers();
    }

    if (message.content === '-مساعدة') {
        const embed = new EmbedBuilder()
            .setColor(0x5865f2)
            .setTitle('📖 قائمة الأوامر')
            .addFields(
                { name: '🎮 الألعاب', value: ['`-اسرع`', '`-رتب`', '`-اكمل`', '`-رقم`'].join('\n') },
                { name: '📊 الإحصائيات', value: ['`-ملفي`', '`-نتائج`', '`-توب`'].join('\n') },
                { name: '💰 المحفظة', value: [
                    '`-رصيدي` — تشوف رصيدك',
                    '`-حول 10 @شخص` — تحول فلوس لشخص',
                    '`-سرق @شخص` — تسرق 100 ريال (مرة كل ساعة)',
                    '`-حماية` — تشتري حماية يوم كامل بـ 50 ريال 🛡️',
                    '• كل فوز في لعبة = **+5 ريال**'
                ].join('\n') },
                { name: '⚡ كيف تكسب XP', value: ['• رسالة في روم الألعاب = **+1 XP**', '• دقيقة في الروم الصوتي = **+2 XP**', '• كل 100 XP = مستوى جديد'].join('\n') }
            )
            .setFooter({ text: 'استخدم الأوامر في القنوات المناسبة' });
        return message.channel.send({ embeds: [embed] });
    }

    if (message.content === '-مساعدة ادمن') {
        if (!message.member.roles.cache.has(ADMIN_ROLE)) return message.reply('❌ هذا الأمر للأدمن فقط!');
        const embed = new EmbedBuilder()
            .setColor(0xe74c3c)
            .setTitle('🔐 أوامر الأدمن')
            .addFields(
                { name: '💰 إدارة المحافظ', value: [
                    '`-شيل_كولداون` — تشيل كولداون السرقة عنك',
                    '`-شيل_كولداون @شخص` — تشيل كولداون السرقة عن شخص معين',
                    '`-اضف_فلوس 100 @شخص` — تضيف فلوس لشخص 💵',
                    '`-سحب_فلوس 100 @شخص` — تسحب فلوس من شخص 💸',
                    '`-توب_فلوس` — أكثر 10 ناس عندهم فلوس 🏆',
                    '`-رستارت_فلوس` — تصفر كل الأرصدة ⚠️',
                ].join('\n') },
                { name: '👤 إدارة المستخدمين', value: ['`-ملف @شخص` — تشوف ملف أي شخص بالكامل 🔍'].join('\n') },
            )
            .setFooter({ text: '🔒 هذه الأوامر للأدمن فقط' });
        return message.channel.send({ embeds: [embed] });
    }

    if (message.content.startsWith('-شيل_كولداون')) {
        if (!message.member.roles.cache.has(ADMIN_ROLE)) return message.reply('❌ هذا الأمر للأدمن فقط!');
        const target = message.mentions.users.first() || message.author;
        const wallet = getWallet(target.id);
        wallet.lastRob = null;
        scheduleSaveWallets();
        const embed = new EmbedBuilder().setColor(0x2ecc71).setTitle('✅ تم شيل الكولداون').setDescription(`تم إزالة كولداون السرقة عن **${target.username}** ✅`);
        return message.channel.send({ embeds: [embed] });
    }

    if (message.content.startsWith('-اضف_فلوس ')) {
        if (!message.member.roles.cache.has(ADMIN_ROLE)) return message.reply('❌ هذا الأمر للأدمن فقط!');
        const args = message.content.slice('-اضف_فلوس '.length).trim().split(/\s+/);
        const amount = parseInt(args[0]);
        const mention = message.mentions.users.first();
        if (!mention || isNaN(amount) || amount <= 0) {
            return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('❌ خطأ').setDescription('الاستخدام الصحيح: `-اضف_فلوس 100 @شخص`')] });
        }
        const wallet = getWallet(mention.id);
        wallet.balance += amount;
        scheduleSaveWallets();
        return message.channel.send({ embeds: [new EmbedBuilder().setColor(0x2ecc71).setTitle('✅ تم إضافة الفلوس').addFields({ name: 'المستلم', value: `<@${mention.id}>`, inline: true }, { name: 'المبلغ المضاف', value: `**${amount} ريال** 💵`, inline: true }, { name: 'الرصيد الجديد', value: `**${wallet.balance} ريال**`, inline: true })] });
    }

    if (message.content.startsWith('-سحب_فلوس ')) {
        if (!message.member.roles.cache.has(ADMIN_ROLE)) return message.reply('❌ هذا الأمر للأدمن فقط!');
        const args = message.content.slice('-سحب_فلوس '.length).trim().split(/\s+/);
        const amount = parseInt(args[0]);
        const mention = message.mentions.users.first();
        if (!mention || isNaN(amount) || amount <= 0) {
            return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('❌ خطأ').setDescription('الاستخدام الصحيح: `-سحب_فلوس 100 @شخص`')] });
        }
        const wallet = getWallet(mention.id);
        const deducted = Math.min(amount, wallet.balance);
        wallet.balance -= deducted;
        scheduleSaveWallets();
        return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('💸 تم سحب الفلوس').addFields({ name: 'الشخص', value: `<@${mention.id}>`, inline: true }, { name: 'المبلغ المسحوب', value: `**${deducted} ريال**`, inline: true }, { name: 'الرصيد الجديد', value: `**${wallet.balance} ريال**`, inline: true })] });
    }

    if (message.content === '-توب_فلوس') {
        if (!message.member.roles.cache.has(ADMIN_ROLE)) return message.reply('❌ هذا الأمر للأدمن فقط!');
        const sorted = Object.entries(wallets).filter(([, w]) => w.balance > 0).sort((a, b) => b[1].balance - a[1].balance).slice(0, 10);
        if (sorted.length === 0) return message.channel.send({ embeds: [new EmbedBuilder().setColor(0x95a5a6).setTitle('💰 أغنى الأعضاء').setDescription('ما في أحد عنده فلوس بعد!')] });
        const medals = ['🥇', '🥈', '🥉'];
        const lines = sorted.map(([id, w], i) => `${medals[i] || `**${i + 1}.**`} <@${id}> — **${w.balance.toLocaleString()} ريال** 💵`).join('\n');
        const totalMoney = Object.values(wallets).reduce((sum, w) => sum + (w.balance || 0), 0);
        return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle('💰 أغنى الأعضاء في السيرفر').setDescription(lines).addFields({ name: '💵 إجمالي الفلوس', value: `**${totalMoney.toLocaleString()} ريال**`, inline: true }, { name: '👥 عدد اللي عندهم فلوس', value: `**${sorted.length} شخص**`, inline: true }).setFooter({ text: 'للأدمن فقط' }).setTimestamp()] });
    }

    if (message.content === '-رستارت_فلوس') {
        if (!message.member.roles.cache.has(ADMIN_ROLE)) return message.reply('❌ هذا الأمر للأدمن فقط!');
        const affected = Object.values(wallets).filter(w => w.balance > 0).length;
        const totalBefore = Object.values(wallets).reduce((sum, w) => sum + (w.balance || 0), 0);
        for (const id in wallets) { wallets[id].balance = 0; wallets[id].protection = null; wallets[id].lastRob = null; }
        scheduleSaveWallets();
        return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('⚠️ تم رستارت الفلوس!').setDescription('تم تصفير **جميع الأرصدة** في السيرفر 💸').addFields({ name: '👥 المتأثرين', value: `**${affected} شخص**`, inline: true }, { name: '💵 الفلوس اللي اتمسحت', value: `**${totalBefore.toLocaleString()} ريال**`, inline: true }, { name: '🛡️ الحمايات', value: 'تم إلغاء الكل', inline: true }, { name: '⏰ الكولداونات', value: 'تم إلغاء الكل', inline: true }, { name: '👮 بواسطة', value: `${message.author}`, inline: true }).setFooter({ text: '⚠️ هذا الإجراء لا يمكن التراجع عنه' }).setTimestamp()] });
    }

    if (message.content.startsWith('-ملف ')) {
        if (!message.member.roles.cache.has(ADMIN_ROLE)) return message.reply('❌ هذا الأمر للأدمن فقط!');
        const mention = message.mentions.users.first();
        if (!mention) return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('❌ خطأ').setDescription('الاستخدام الصحيح: `-ملف @شخص`')] });
        const u = getUser(mention.id, mention.username);
        const gameEntry = scores.get(mention.id);
        const wins = gameEntry ? gameEntry.wins : 0;
        const wallet = getWallet(mention.id);
        const xpToNext = (u.level * 100) - u.xp;
        const barFilled = Math.floor((u.xp % 100) / 10);
        const bar = '█'.repeat(barFilled) + '░'.repeat(10 - barFilled);
        const hasProtection = wallet.protection && wallet.protection > Date.now();
        const protectionTime = hasProtection ? `باقي **${Math.ceil((wallet.protection - Date.now()) / 3600000)} ساعة**` : 'غير نشطة';
        const lastRobTime = wallet.lastRob ? `منذ **${Math.floor((Date.now() - wallet.lastRob) / 60000)} دقيقة**` : 'لم يسرق بعد';
        const cooldownActive = wallet.lastRob && (Date.now() - wallet.lastRob) < 3600000;
        const cooldownLeft = cooldownActive ? `**${Math.ceil((3600000 - (Date.now() - wallet.lastRob)) / 60000)} دقيقة متبقية**` : '✅ جاهز للسرقة';
        return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle(`🔍 ملف ${mention.username} — عرض الأدمن`).setThumbnail(mention.displayAvatarURL()).addFields({ name: '🪪 المعرف', value: `\`${mention.id}\``, inline: true }, { name: '👤 الاسم', value: mention.username, inline: true }, { name: '🤖 بوت؟', value: mention.bot ? 'نعم' : 'لا', inline: true }, { name: '⭐ المستوى', value: `**${u.level}**`, inline: true }, { name: '✨ XP', value: `**${u.xp}**`, inline: true }, { name: '🏆 انتصارات', value: `**${wins}**`, inline: true }, { name: '💰 الرصيد', value: `**${wallet.balance} ريال**`, inline: true }, { name: '🛡️ الحماية', value: protectionTime, inline: true }, { name: '⏰ كولداون السرقة', value: cooldownLeft, inline: true }, { name: '🕐 آخر سرقة', value: lastRobTime, inline: true }, { name: `تقدم للمستوى ${u.level + 1}`, value: `${bar}  (${xpToNext} XP متبقي)` }).setFooter({ text: '🔒 معلومات خاصة — للأدمن فقط' }).setTimestamp()] });
    }

    if (message.content === '-ملفي') {
        const u = getUser(message.author.id, message.author.username);
        const gameEntry = scores.get(message.author.id);
        const wins = gameEntry ? gameEntry.wins : 0;
        const wallet = getWallet(message.author.id);
        const xpToNext = (u.level * 100) - u.xp;
        const barFilled = Math.floor((u.xp % 100) / 10);
        const bar = '█'.repeat(barFilled) + '░'.repeat(10 - barFilled);
        const hasProtection = wallet.protection && wallet.protection > Date.now();
        return message.channel.send({ embeds: [new EmbedBuilder().setColor(0x3498db).setTitle(`👤 ملف ${message.author.username}`).setThumbnail(message.author.displayAvatarURL()).addFields({ name: '⭐ المستوى', value: `**${u.level}**`, inline: true }, { name: '✨ XP', value: `**${u.xp}**`, inline: true }, { name: '🏆 انتصارات', value: `**${wins}**`, inline: true }, { name: '💰 الرصيد', value: `**${wallet.balance} ريال**`, inline: true }, { name: '🛡️ الحماية', value: hasProtection ? '**نشطة**' : '**غير نشطة**', inline: true }, { name: `تقدم للمستوى ${u.level + 1}`, value: `${bar}  (${xpToNext} XP متبقي)` })] });
    }

    if (message.content === '-رصيدي') {
        const wallet = getWallet(message.author.id);
        const hasProtection = wallet.protection && wallet.protection > Date.now();
        return message.channel.send({ embeds: [new EmbedBuilder().setColor(0x2ecc71).setTitle(`💰 رصيد ${message.author.username}`).addFields({ name: '💵 الرصيد', value: `**${wallet.balance} ريال**`, inline: true }, { name: '🛡️ الحماية', value: hasProtection ? '**نشطة**' : '**غير نشطة**', inline: true })] });
    }

    if (message.content.startsWith('-حول ')) {
        const args = message.content.slice('-حول '.length).trim().split(/\s+/);
        const amount = parseInt(args[0]);
        const mention = message.mentions.users.first();
        if (!mention || isNaN(amount) || amount <= 0) return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('❌ خطأ').setDescription('الاستخدام الصحيح: `-حول 10 @شخص`')] });
        if (mention.id === message.author.id) return message.reply('❌ ما تقدر تحول لنفسك!');
        const senderWallet = getWallet(message.author.id);
        if (senderWallet.balance < amount) return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('❌ رصيد غير كافي').setDescription(`رصيدك **${senderWallet.balance} ريال** وتبي تحول **${amount} ريال**`)] });
        const receiverWallet = getWallet(mention.id);
        senderWallet.balance -= amount;
        receiverWallet.balance += amount;
        scheduleSaveWallets();
        return message.channel.send({ embeds: [new EmbedBuilder().setColor(0x2ecc71).setTitle('✅ تم التحويل').addFields({ name: 'المرسل', value: `<@${message.author.id}>`, inline: true }, { name: 'المستلم', value: `<@${mention.id}>`, inline: true }, { name: 'المبلغ', value: `**${amount} ريال** 💵`, inline: true }, { name: 'رصيدك الجديد', value: `**${senderWallet.balance} ريال**`, inline: true })] });
    }

    if (message.content === '-حماية') {
        const wallet = getWallet(message.author.id);
        if (wallet.protection && wallet.protection > Date.now()) {
            const remaining = Math.ceil((wallet.protection - Date.now()) / 3600000);
            return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('🛡️ عندك حماية!').setDescription(`باقي لها **${remaining} ساعة** تقريباً`)] });
        }
        if (wallet.balance < 50) return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('❌ رصيد غير كافي').setDescription(`تحتاج **50 ريال** لشراء الحماية، رصيدك **${wallet.balance} ريال**`)] });
        wallet.balance -= 50;
        wallet.protection = Date.now() + (24 * 60 * 60 * 1000);
        scheduleSaveWallets();
        return message.channel.send({ embeds: [new EmbedBuilder().setColor(0x2ecc71).setTitle('🛡️ تم شراء الحماية!').setDescription('أنت محمي لمدة **24 ساعة** من السرقة!').addFields({ name: '💰 الرصيد المتبقي', value: `**${wallet.balance} ريال**` })] });
    }

    if (message.content.startsWith('-سرق ')) {
        const mention = message.mentions.users.first();
        if (!mention) return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('❌ خطأ').setDescription('الاستخدام الصحيح: `-سرق @شخص`')] });
        if (mention.id === message.author.id) return message.reply('❌ ما تقدر تسرق نفسك 😂');
        if (mention.bot) return message.reply('❌ ما تقدر تسرق البوت 🤖');
        const robberWallet = getWallet(message.author.id);
        const victimWallet = getWallet(mention.id);
        if (robberWallet.lastRob && (Date.now() - robberWallet.lastRob) < 3600000) {
            const remaining = Math.ceil((3600000 - (Date.now() - robberWallet.lastRob)) / 60000);
            return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('⏰ انتظر!').setDescription(`لازم تنتظر **${remaining} دقيقة** قبل ما تسرق مرة ثانية`)] });
        }
        if (victimWallet.protection && victimWallet.protection > Date.now()) {
            const remaining = Math.ceil((victimWallet.protection - Date.now()) / 3600000);
            return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('🛡️ فشلت السرقة!').setDescription(`${mention} عنده حماية! باقي لها **${remaining} ساعة** تقريباً`)] });
        }
        if (victimWallet.balance < 100) {
            robberWallet.lastRob = Date.now();
            scheduleSaveWallets();
            return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe74c3c).setTitle('😅 فشلت السرقة!').setDescription(`${mention} ما عنده فلوس كافية! رصيده **${victimWallet.balance} ريال**`)] });
        }
        victimWallet.balance -= 100;
        robberWallet.balance += 100;
        robberWallet.lastRob = Date.now();
        scheduleSaveWallets();
        return message.channel.send({ embeds: [new EmbedBuilder().setColor(0x9b59b6).setTitle('🦹 تمت السرقة!').setDescription(`سرقت **100 ريال** من ${mention}! 💰`).addFields({ name: 'رصيدك الجديد', value: `**${robberWallet.balance} ريال**`, inline: true }, { name: `رصيد ${mention.username}`, value: `**${victimWallet.balance} ريال**`, inline: true }).setFooter({ text: 'تقدر تسرق مرة ثانية بعد ساعة' })] });
    }

    if (message.content === '-توب') {
        const top = Object.entries(users).sort((a, b) => b[1].xp - a[1].xp).slice(0, 10);
        if (top.length === 0) return message.reply('لا يوجد لاعبين بعد!');
        const medals = ['🥇', '🥈', '🥉'];
        const desc = top.map(([id, u], i) => `${medals[i] || `**${i + 1}.**`} <@${id}> | XP: ${u.xp} | المستوى: ${u.level}`).join('\n');
        return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle('🏆 لوحة المتصدرين').setDescription(desc).setFooter({ text: 'XP من الرسائل والرومات الصوتية' })] });
    }

    if (message.content === '!ping') return message.reply('Pong 🏓');
    if (message.content === '!hello') return message.reply('هلا والله 👋');

    if (message.content === '!join') {
        const channel = message.member?.voice?.channel;
        if (!channel) return message.reply('ادخل روم صوتي أول 👀');
        joinVoiceChannel({ channelId: channel.id, guildId: message.guild.id, adapterCreator: message.guild.voiceAdapterCreator });
        return message.reply('دخلت الروم الصوتي 🎧');
    }

    if (message.content === '!leave') {
        const connection = getVoiceConnection(message.guild.id);
        if (!connection) return message.reply('أنا مو داخل روم أصلاً 🤷‍♂️');
        connection.destroy();
        return message.reply('طلعت من الروم 👋');
    }

    if (message.channel.id === GAME_CHANNEL) {
        if (message.content === '-نتائج') {
            if (scores.size === 0) return message.channel.send({ embeds: [new EmbedBuilder().setColor(0x95a5a6).setTitle('📊 لوحة النتائج').setDescription('لا يوجد فائزون بعد!')] });
            const sorted = [...scores.entries()].sort((a, b) => b[1].wins - a[1].wins).slice(0, 10);
            const medals = ['🥇','🥈','🥉'];
            const lines = sorted.map(([id, entry], i) => `${medals[i] || `**${i + 1}.**`} <@${id}> — **${entry.wins}** فوز`).join('\n');
            return message.channel.send({ embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle('📊 لوحة النتائج').setDescription(lines).setFooter({ text: 'يتم حساب الفوز من جميع الألعاب' })] });
        }

        if (message.content === '-اسرع') {
            if (activeGame) return message.reply('❌ في لعبة شغالة!');
            activeGame = true; gameType = 'fast';
            answer = pickFrom(words, usedWords);
            message.channel.send({ embeds: [new EmbedBuilder().setColor(0xe67e22).setTitle('⚡ اكتب بسرعة!').setDescription(`**${answer}**`).setFooter({ text: 'لديك 15 ثانية' })] });
            startTimer(message.channel); return;
        }

        if (message.content === '-رتب') {
            if (activeGame) return message.reply('❌ في لعبة شغالة!');
            activeGame = true; gameType = 'sort';
            answer = pickFrom(words, usedWords);
            message.channel.send({ embeds: [new EmbedBuilder().setColor(0x9b59b6).setTitle('🔤 رتب الكلمة!').setDescription(`**${shuffle(answer)}**`).setFooter({ text: 'لديك 15 ثانية' })] });
            startTimer(message.channel); return;
        }

        if (message.content === '-اكمل') {
            if (activeGame) return message.reply('❌ في لعبة شغالة!');
            activeGame = true; gameType = 'complete';
            answer = pickFrom(completeWords, usedComplete);
            message.channel.send({ embeds: [new EmbedBuilder().setColor(0x2ecc71).setTitle('🧠 اكمل الكلمة!').setDescription(`**${answer.slice(0, 3)}...**`).setFooter({ text: 'لديك 15 ثانية' })] });
            startTimer(message.channel); return;
        }

        if (message.content === '-رقم') {
            if (activeGame) return message.reply('❌ في لعبة شغالة!');
            activeGame = true; gameType = 'number';
            answer = Math.floor(Math.random() * 20) + 1;
            message.channel.send({ embeds: [new EmbedBuilder().setColor(0x3498db).setTitle('🔢 خمن الرقم!').setDescription('خمن رقم من **1** إلى **20**').setFooter({ text: 'لديك 15 ثانية' })] });
            startTimer(message.channel); return;
        }

        if (activeGame) {
            const guess = message.content.trim();
            const correct = gameType === 'number' ? parseInt(guess) === answer : guess === answer;
            if (correct) {
                addWin(message.author);
                const total = scores.get(message.author.id).wins;
                endGame(message.channel);
                message.channel.send({ embeds: [new EmbedBuilder().setColor(0xf1c40f).setTitle('🏆 لدينا فائز!').setDescription(`${message.author} فاز باللعبة! 🎉`).addFields({ name: 'الإجابة الصحيحة', value: `**${answer}**`, inline: true }, { name: 'مجموع انتصاراته', value: `**${total}** فوز`, inline: true }, { name: '💰 مكافأة', value: `**+5 ريال** 🎉`, inline: true })] });
            }
        }
    }

    if (message.content.startsWith('ش ')) {
        const query = message.content.slice('ش '.length).trim();
        if (!query) return message.reply('🎵 اكتب اسم الأغنية بعد "ش"');
        const voiceChannel = message.member.voice.channel;
        if (!voiceChannel) return message.reply('🎧 ادخل روم صوتي أول');
        const searchResult = await player.search(query, { requestedBy: message.author });
        if (!searchResult.hasTracks()) return message.reply('❌ ما لقيت نتائج');
        const queue = await player.nodes.create(message.guild, { metadata: message.channel });
        await queue.connect(voiceChannel);
        queue.addTrack(searchResult.tracks[0]);
        if (!queue.node.isPlaying()) await queue.node.play();
    }
});

(async () => {
    await player.extractors.loadMulti(DefaultExtractors);
    await player.extractors.register(YoutubeiExtractor, {
        createStream: async (track) => {
            const url = typeof track === 'string' ? track : track?.url;
            if (!url) throw new Error('No URL available for stream');
            const sub = youtubedl.exec(url, {
                output: '-',
                format: 'bestaudio[ext=webm]/bestaudio',
                quiet: true,
                noWarnings: true,
                noPlaylist: true,
            }, { stdio: ['ignore', 'pipe', 'ignore'] });
            return sub.stdout;
        },
    });
    keepAlive();
    await client.login(token);
})();

const joinToCreate = '1499948174645792869';
const categoryId = '1499973820088451093';

client.on('voiceStateUpdate', async (oldState, newState) => {
    if (newState.channelId !== joinToCreate) return;
    const guild = newState.guild;
    const member = newState.member;
    const channel = await guild.channels.create({
        name: `・${member.user.username}`,
        type: ChannelType.GuildVoice,
        parent: categoryId,
        permissionOverwrites: [
            { id: guild.id, allow: [PermissionsBitField.Flags.Connect] },
            { id: member.id, allow: [PermissionsBitField.Flags.Connect, PermissionsBitField.Flags.ManageChannels, PermissionsBitField.Flags.MoveMembers] }
        ]
    });
    channel.ownerId = member.id;
    await member.voice.setChannel(channel);
    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('vc_ban').setLabel('حظر').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('vc_unban').setLabel('الغاء حظر').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId('vc_kick').setLabel('طرد').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('vc_toggle').setLabel('قفل / فتح').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('vc_rename').setLabel('تغيير الاسم').setStyle(ButtonStyle.Primary)
    );
    const embed = new EmbedBuilder().setColor(0x5865f2).setTitle('🎧 لوحة التحكم').setDescription(`👑 المالك: <@${member.id}>`);
    const msg = await channel.send({ content: `<@${member.id}>`, embeds: [embed], components: [row] });
    channel.controlMessageId = msg.id;
});

client.on('voiceStateUpdate', async (oldState) => {
    const channel = oldState.channel;
    if (!channel) return;
    if (channel.id === joinToCreate) return;
    if (channel.parentId !== categoryId) return;
    if (channel.members.size === 0) {
        setTimeout(async () => {
            if (channel.members.size === 0) await channel.delete().catch(() => {});
        }, 1000);
    }
});

client.on('interactionCreate', async (interaction) => {
    if (interaction.isButton()) {
        const colorRole = colorRoles.find(r => r.customId === interaction.customId);
        if (colorRole) {
            const member = interaction.member;
            const guildRole = interaction.guild.roles.cache.get(colorRole.roleId);
            if (!guildRole) return interaction.reply({ content: '❌ الرول مو موجود!', ephemeral: true });
            const allIds = colorRoles.map(r => r.roleId);
            await member.roles.remove(allIds.filter(id => member.roles.cache.has(id)));
            if (member.roles.cache.has(colorRole.roleId)) {
                return interaction.reply({ embeds: [new EmbedBuilder().setColor(colorRole.color).setDescription(`✅ تم إزالة **${colorRole.label}**`)], ephemeral: true });
            }
            await member.roles.add(guildRole);
            return interaction.reply({ embeds: [new EmbedBuilder().setColor(colorRole.color).setDescription(`🌟 تم إعطاؤك **${colorRole.label}**!`)], ephemeral: true });
        }
    }

    if (interaction.isButton()) {
        const channel = interaction.member.voice.channel;
        if (!channel) return interaction.reply({ content: 'ادخل روم صوتي أول 👀', ephemeral: true });
        const isOwner = channel.ownerId === interaction.user.id;

        if (interaction.customId === 'vc_rename') {
            if (!isOwner) return interaction.reply({ content: 'هذا الأمر للمالك فقط 👑', ephemeral: true });
            await interaction.reply({ content: 'اكتب الاسم الجديد:', ephemeral: true });
            const collected = await interaction.channel.awaitMessages({ filter: m => m.author.id === interaction.user.id, max: 1, time: 15000 });
            const msg = collected.first();
            if (!msg) return interaction.followUp({ content: 'انتهى الوقت ⏳', ephemeral: true });
            await channel.setName(`🔊・${msg.content}`);
            return interaction.followUp({ content: 'تم تغيير الاسم ✏️', ephemeral: true });
        }

        if (interaction.customId === 'vc_ban') {
            if (!isOwner) return interaction.reply({ content: 'هذا الأمر للمالك فقط 👑', ephemeral: true });
            const members = [...channel.members.values()].filter(m => m.id !== interaction.user.id && m.id !== channel.ownerId);
            if (members.length === 0) return interaction.reply({ content: 'ما فيه أحد تحظره 🚫', ephemeral: true });
            const options = members.map(m => ({ label: m.user.username, value: m.id }));
            return interaction.reply({ content: 'اختر الشخص:', components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('ban_select_menu').setPlaceholder('اختر الشخص للحظر 🚫').addOptions(options))], ephemeral: true });
        }

        if (interaction.customId === 'vc_unban') {
            if (!isOwner) return interaction.reply({ content: 'هذا الأمر للمالك فقط 👑', ephemeral: true });
            const banned = channel.permissionOverwrites.cache.filter(p => p.deny.has(PermissionsBitField.Flags.Connect) && p.id !== interaction.guild.id);
            if (banned.size === 0) return interaction.reply({ content: 'ما فيه أحد محظور 🔓', ephemeral: true });
            const options = banned.map(p => ({ label: interaction.guild.members.cache.get(p.id)?.user.username || p.id, value: p.id }));
            return interaction.reply({ content: 'اختر الشخص:', components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('unban_select_menu').setPlaceholder('اختر الشخص لالغاء حظره ✅').addOptions(options))], ephemeral: true });
        }

        if (interaction.customId === 'vc_kick') {
            if (!isOwner) return interaction.reply({ content: 'هذا الأمر للمالك فقط 👑', ephemeral: true });
            const members = [...channel.members.values()].filter(m => m.id !== interaction.user.id && m.id !== channel.ownerId);
            if (members.length === 0) return interaction.reply({ content: 'ما فيه أحد تطرده 👌', ephemeral: true });
            const options = members.map(m => ({ label: m.user.username, value: m.id }));
            return interaction.reply({ content: 'اختر الشخص:', components: [new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('kick_select_menu').setPlaceholder('اختر الشخص للطرد 👌').addOptions(options))], ephemeral: true });
        }

        if (interaction.customId === 'vc_toggle') {
            try {
                if (!isOwner) return interaction.reply({ content: 'هذا الأمر للمالك فقط 👑', ephemeral: true });
                await interaction.deferReply({ ephemeral: true });
                const perms = channel.permissionOverwrites.cache.get(interaction.guild.id);
                const isLocked = perms?.deny?.has(PermissionsBitField.Flags.Connect) || false;
                await channel.permissionOverwrites.edit(interaction.guild.id, { Connect: isLocked ? true : false });
                return interaction.editReply(isLocked ? 'تم فتح الروم 🔓' : 'تم قفل الروم 🔒');
            } catch (err) {
                console.log(err);
                return interaction.editReply('صار خطأ ⚠️').catch(() => {});
            }
        }
    }

    if (interaction.isStringSelectMenu()) {
        const channel = interaction.member.voice.channel;
        if (!channel) return interaction.reply({ content: 'ادخل روم صوتي أول 👀', ephemeral: true });

        if (interaction.customId === 'ban_select_menu') {
            const targetId = interaction.values[0];
            await channel.permissionOverwrites.edit(targetId, { Connect: false });
            const target = channel.members.get(targetId);
            if (target) await target.voice.disconnect().catch(() => {});
            return interaction.update({ content: 'تم الحظر 🚫', components: [] });
        }

        if (interaction.customId === 'unban_select_menu') {
            const targetId = interaction.values[0];
            await channel.permissionOverwrites.delete(targetId).catch(() => {});
            return interaction.update({ content: 'تم الغاء الحظر ✅', components: [] });
        }

        if (interaction.customId === 'kick_select_menu') {
            const targetId = interaction.values[0];
            const target = channel.members.get(targetId);
            if (target) await target.voice.disconnect().catch(() => {});
            return interaction.update({ content: 'تم الطرد 👌', components: [] });
        }
    }
});