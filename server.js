const http = require('http');
const { execFile } = require('child_process');
const fs = require('fs');

const PORT = process.env.PORT || 10000;

http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://localhost:${PORT}`);
  if (urlObj.pathname !== '/render') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('FFmpeg Short Renderer Ready');
  }

  const imageUrl = urlObj.searchParams.get('imageUrl');
  if (!imageUrl) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    return res.end('Missing imageUrl');
  }

  const ts = Date.now();
  const inPath = `/tmp/in_${ts}.jpg`;
  const outPath = `/tmp/out_${ts}.mp4`;

  try {
    const imgResp = await fetch(imageUrl);
    if (!imgResp.ok) {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      return res.end(`Failed to fetch image: ${imgResp.status}`);
    }
    const buf = Buffer.from(await imgResp.arrayBuffer());
    fs.writeFileSync(inPath, buf);

    const args = [
      '-y',
      '-loop', '1',
      '-framerate', '20',
      '-i', inPath,
      '-vf', 'scale=540:960:force_original_aspect_ratio=decrease,pad=540:960:(ow-iw)/2:(oh-ih)/2:black',
      '-t', '4',
      '-r', '20',
      '-threads', '1',
      '-preset', 'ultrafast',
      '-crf', '28',
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      outPath
    ];

    execFile('ffmpeg', args, (err) => {
      fs.unlink(inPath, () => {});
      if (err) {
        console.error('FFmpeg error:', err);
        fs.unlink(outPath, () => {});
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end('FFmpeg render failed');
        }
        return;
      }

      const stat = fs.statSync(outPath);
      res.writeHead(200, {
        'Content-Type': 'video/mp4',
        'Content-Length': stat.size
      });
      const stream = fs.createReadStream(outPath);
      stream.pipe(res);
      stream.on('close', () => fs.unlink(outPath, () => {}));
    });
  } catch (e) {
    fs.unlink(inPath, () => {});
    fs.unlink(outPath, () => {});
    console.error('Server error:', e);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Server error');
    }
  }
}).listen(PORT, () => console.log(`Listening on ${PORT}`));
