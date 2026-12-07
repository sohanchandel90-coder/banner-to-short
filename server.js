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
    '-y',
    '-loop', '1',
    '-i', imageUrl,
    '-vf', 'scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2:black',
    '-t', '5',
    '-r', '24',
    '-threads', '2',
    '-preset', 'veryfast',
    '-crf', '26',
    '-c:v', 'libx264',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    outPath
  ];

  execFile('ffmpeg', args, (err) => {
    if (err) {
      console.error('FFmpeg error:', err);
      if (!res.headersSent) res.writeHead(500);
      return res.end('Render failed');
    }

    const stat = fs.statSync(outPath);
    res.writeHead(200, {
      'Content-Type': 'video/mp4',
      'Content-Length': stat.size
    });
    fs.createReadStream(outPath)
      .pipe(res)
      .on('finish', () => fs.unlink(outPath, () => {}));
  });
}).listen(PORT, () => console.log(`Listening on ${PORT}`));
