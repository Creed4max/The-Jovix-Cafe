import { spawn } from 'node:child_process';

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

const server = spawn(npmCmd, ['run', 'server'], { stdio: 'inherit', shell: isWindows });
const client = spawn(npmCmd, ['run', 'client'], { stdio: 'inherit', shell: isWindows });

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.on('exit', (code) => {
  if (code && code !== 0) {
    client.kill();
    process.exit(code);
  }
});

client.on('exit', (code) => {
  if (code && code !== 0) {
    server.kill();
    process.exit(code);
  }
});
