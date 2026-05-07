const { createCanvas, loadImage } = require('@napi-rs/canvas');

const BG_URL = 'https://i.ibb.co/RTRgx50v/ECC82315-801-F-4-BBA-AF72-EAAE0770-C668.jpg';

async function buildWelcomeCard(member) {
    const W = 662, H = 408;
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // خلفية
    const bg = await loadImage(BG_URL);
    ctx.drawImage(bg, 0, 0, W, H);

    // ── صورة العضو (دائرية، وسط يسار) ──────────────────────────────────────
    const AVATAR_SIZE = 140;
    const AVATAR_X = 110;
    const AVATAR_Y = 180;

    const avatarUrl = member.user.displayAvatarURL({ extension: 'png', size: 256 });
    const avatar = await loadImage(avatarUrl);

    ctx.save();
    ctx.beginPath();
    ctx.arc(AVATAR_X, AVATAR_Y, AVATAR_SIZE / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatar, AVATAR_X - AVATAR_SIZE / 2, AVATAR_Y - AVATAR_SIZE / 2, AVATAR_SIZE, AVATAR_SIZE);
    ctx.restore();

    // إطار أبيض حول الصورة
    ctx.beginPath();
    ctx.arc(AVATAR_X, AVATAR_Y, AVATAR_SIZE / 2 + 4, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // ── نص الترحيب (أعلى الوسط) ─────────────────────────────────────────────
    ctx.font = '22px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 6;
    ctx.fillText('Welcome to the server! 🎉', W / 2 + 60, 60);

    // ── اسم العضو (وسط، كبير وعريض) ─────────────────────────────────────────
    const username = member.user.username;
    ctx.font = 'bold 52px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 10;
    ctx.fillText(username, W / 2 + 60, H - 50);

    // ── خط تحت الاسم ─────────────────────────────────────────────────────────
    const textWidth = ctx.measureText(username).width;
    const lineX = W / 2 + 60;
    ctx.beginPath();
    ctx.moveTo(lineX - textWidth / 2, H - 38);
    ctx.lineTo(lineX + textWidth / 2, H - 38);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.shadowBlur = 0;
    return canvas.toBuffer('image/png');
}

module.exports = { buildWelcomeCard };