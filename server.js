const http = require('http');
const { execFile } = require('child_process');
const fs = require('fs');

const PORT = process.env.PORT || 10000;

http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://localhost:${PORT}`);
  if (urlObj.pathname !== '/render') {
    res.writeHead(200);
    return res.end('FFmpeg Short Renderer Ready');
  }

  const imageUrl = urlObj.searchParams.get('imageUrl');
  if (!imageUrl) {
    res.writeHead(400);
    return res.end('Missing imageUrl query parameter');
  }

  const outPath = `/tmp/short_${Date.now()}.mp4`;
  const args = [
    '-y', '-loop', '1', '-i', imageUrl,
    '-vf', 'split[original][copy];[copy]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,gblur=sigma=25[bg];[original]scale=1040:-1[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2',
    '-t', '6', '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', outPath
  ];

  execFile('ffmpeg', args, (err) => {
    if (err) {
      res.writeHead(500);
      return res.end(err.message);
    }
    res.writeHead(200, { 'Content-Type': 'video/mp4' });
    fs.createReadStream(outPath)
      .pipe(res)
      .on('finish', () => fs.unlink(outPath, () => {}));
  });
}).listen(PORT, () => console.log(`Listening on ${PORT}`));
