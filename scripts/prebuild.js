// Roda antes do build.js (ver vercel.json): atualiza content/videos.json com os
// vídeos mais recentes do canal e baixa as miniaturas para assets/yt/, para o site
// servi-las do próprio domínio com cache longo. Se a rede falhar, nada é alterado.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const CHANNEL_ID = 'UCSQl8zLsF2-LWAIQu01Ua6A';
const ID = /^[A-Za-z0-9_-]{11}$/;

const get = (url) => fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10000) });

(async () => {
  try {
    // Mantém a data exata dos vídeos já conhecidos quando o feed não a informa.
    const known = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'content/videos.json'), 'utf8')).map((v) => [v.id, v.publishedAt]));
    const videos = (await require('../api/youtube.js').fetchVideos())
      .map((v) => ({ id: v.id, title: v.title, publishedAt: v.publishedAt || known.get(v.id) || null }))
      .filter((v) => ID.test(v.id) && v.title);
    if (!videos.length) throw new Error('canal sem vídeos');
    fs.writeFileSync(path.join(ROOT, 'content/videos.json'), JSON.stringify(videos, null, 2) + '\n');
    console.log(`prebuild: ${videos.length} vídeos atualizados`);
    fs.mkdirSync(path.join(ROOT, 'assets/yt'), { recursive: true });
    for (const v of videos) {
      const file = path.join(ROOT, 'assets/yt', v.id + '.jpg');
      if (fs.existsSync(file)) continue;
      try {
        const r = await get(`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`);
        if (!r.ok || !(r.headers.get('content-type') || '').startsWith('image/')) throw new Error('HTTP ' + r.status);
        fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
        console.log('prebuild: miniatura baixada ' + v.id);
      } catch (e) { console.warn('prebuild: sem miniatura local para ' + v.id + ' (' + e.message + ')'); }
    }
  } catch (e) {
    console.warn('prebuild: mantendo content/videos.json atual (' + e.message + ')');
  }
})();
