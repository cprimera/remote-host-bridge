# Remote Host Bridge

`remote-host-bridge` is a VS Code extension that bridges Unix domain sockets between your host machine and a dev container.

It starts a helper Node.js process inside the active dev container and uses a multiplexed stream over `docker exec` to forward socket traffic between:

- host-local socket paths
- socket paths inside the container

## What It Does

- Activates when a workspace contains a `devcontainer.json` file.
- Detects when VS Code is connected to a Dev Container (`vscode.env.remoteName === "dev-container"`).
- Resolves the running container by `devcontainer.local_folder` label.
- Copies `dist/remoteServer.js` into the container and runs it.
- Uses a multiplexed channel (`multiplex`) to forward one or more named socket streams.
- Supports configurable socket mappings through extension settings.

## Requirements

- Docker installed and running on the host.
- A Dev Container workspace (Remote - Containers).
- Node.js and npm for local extension development.

## Configuration

The extension contributes one setting:

- `remoteHostBridge.socketMappings`

Type:

- Object keyed by logical socket name (`^[a-zA-Z][a-zA-Z0-9-_]+$`)

Each mapping value:

- `localPath` (string): host path for the Unix socket to connect to.
- `remotePath` (string): socket path to create on inside the container.

Example `settings.json`:

```json
{
  "remoteHostBridge.socketMappings": {
    "security": {
      "localPath": "/tmp/socket_to_map.sock",
      "remotePath": "/tmp/mapped_socket.sock"
    }
  }
}
```

## How It Works

1. The extension host (UI side) reads `remoteHostBridge.socketMappings`.
2. For each mapping, it builds:
   - a host connector to `localPath`
   - a `remotePath` entry passed to the container helper process
3. The extension copies `dist/remoteServer.js` to `/tmp/container.js` in the container.
4. It starts the helper with:
   - `docker exec --user <remoteUser> ... node /tmp/container.js`
   - `REMOTE_SOCKET_MAPPINGS=<json>` environment variable
5. The helper creates container-side Unix socket servers and forwards each accepted connection over a named multiplex stream.

## Development

Install dependencies:

```bash
npm install
```

Build the extension bundle:

```bash
npm run compile
```

Build only the container helper:

```bash
npm run compile:child
```

Watch only the container helper:

```bash
npm run watch:child
```

Run all watch tasks:

```bash
npm run watch
```

Lint and type check:

```bash
npm run lint
npm run check-types
```

Run tests:

```bash
npm test
```

## Packaging

Create a production build for VS Code packaging:

```bash
npm run package
```

If you use VSCE directly:

```bash
npx vsce package
```

## Known Limitations

- Current behavior is focused on Dev Containers. Other remote environments (`ssh-remote`, `wsl`) are detected but not bridged.
- Requires Docker CLI access from the extension host environment.
- Socket forwarding currently targets Unix domain sockets.

## Troubleshooting

- No container found:
  - Confirm the opened workspace is running in a Dev Container.
  - Confirm Docker can see the container and that it has the expected `devcontainer.local_folder` label.
- Permission errors on `/tmp/container.js`:
  - Ensure the selected container user can read the copied file.
  - Verify user ownership updates succeed in `docker exec chown ...`.
- Child process exits immediately:
  - Check extension logs and helper stderr output for invalid socket paths or JSON parse errors in `REMOTE_SOCKET_MAPPINGS`.

## Release Notes

See [CHANGELOG.md](./CHANGELOG.md) for version history.

## License

MIT. See [LICENSE](./LICENSE).
