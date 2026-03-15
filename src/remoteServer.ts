import multiplex from 'multiplex';
import fs from 'node:fs';
import net from 'node:net';

const socketPath = '/tmp/container-security-intermediary.sock';

const socketMappings = JSON.parse(process.env.REMOTE_SOCKET_MAPPINGS!);
Object.keys(socketMappings).forEach(socketName => {
  const mapping = socketMappings[socketName];
  console.error(`Socket mapping for ${socketName}: remotePath=${mapping}`);
});

var plex2 = multiplex(function onStream(stream, id) {
  stream.on('data', function (c) {
    console.error('data', id, c.toString());
    stream.write(Buffer.from(`echo from ${id}, got ${c.toString()}`));
  });
});

process.stdin.pipe(plex2);
plex2.pipe(process.stdout);

try {
  fs.unlinkSync(socketPath);
} catch (err: any) {
  if (err.code !== 'ENOENT') {
    throw err;
  }
}

const servers = Object.keys(socketMappings).map((socketName) => {
  const mapping = socketMappings[socketName];
  return net.createServer((socket) => {
    const stream = plex2.createStream(socketName);
    socket.pipe(stream);
    stream.pipe(socket);
  }).listen(mapping, () => {
    console.error(`Server for ${socketName} listening on ${mapping}.`);
  });
});

console.error('child process started');
