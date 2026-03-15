import multiplex from 'multiplex';
import { ChildProcessWithoutNullStreams, spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import * as vscode from 'vscode';

let childProcesses: ChildProcessWithoutNullStreams[] = [];

interface SocketMapping {
	localPath: string;
	remotePath: string;
}

interface SocketMappingSet {
	[socketName: string]: SocketMapping;
}

export function activate(context: vscode.ExtensionContext) {

	console.log('Congratulations, your extension "remote-host-bridge" is now active!');

	console.log(`Remote authority: ${vscode.env.remoteAuthority}`);
	console.log(`Remote name: ${vscode.env.remoteName}`);

	const config = vscode.workspace.getConfiguration('remoteHostBridge');

	// Read with default fallback
	const socketMappingsWithDefault = config.get<SocketMappingSet>('socketMappings', {});

	console.log('Socket mappings with default from configuration:', JSON.stringify(socketMappingsWithDefault));

	Object.keys(socketMappingsWithDefault).forEach(socketName => {
		const mapping = socketMappingsWithDefault[socketName];
		console.log(`Socket mapping for ${socketName}: localPath=${mapping.localPath}, remotePath=${mapping.remotePath}`);
	});



	if (vscode.env.remoteName === 'ssh-remote') {
		console.log('Running in SSH remote environment');
	} else if (vscode.env.remoteName === 'dev-container') {
		console.log('Running in dev container environment');
		runChildProcessDevContainer(context, socketMappingsWithDefault);
	} else if (vscode.env.remoteName === 'wsl') {
		console.log('Running in WSL environment');
	} else {
		console.log('Running in local environment');
	}

}

// This method is called when your extension is deactivated
export function deactivate() {
	childProcesses.forEach(child => {
		console.log(`Killing child process with PID ${child.pid}`);
		child.kill();
	});
}


function runChildProcessDevContainer(context: vscode.ExtensionContext, socketMappings: SocketMappingSet) {
	const parsedRemoteAuthority = JSON.parse(Buffer.from(vscode.env.remoteAuthority!.split('+')[1], 'hex').toString('utf8'));
	console.log('Parsed remote authority:', parsedRemoteAuthority);
	const hostPath = parsedRemoteAuthority.hostPath;
	console.log(`Host path from remote authority: ${hostPath}`);

	const container_id = spawnSync('docker', ['ps', '-q', '--filter', `label=devcontainer.local_folder=${hostPath}`]).stdout.toString().trim();
	console.log(`Container ID: ${container_id}`);

	const api: { [key: string]: any } = Object.keys(socketMappings).reduce((acc: { [key: string]: any }, socketName: string) => {
		const mapping = socketMappings[socketName];
		acc[socketName] = () => {
			const socketPath = mapping.localPath;
			console.log(`Creating connection to container socket at ${socketPath} for ${socketName}`);
			return net.connect(socketPath);
		};
		return acc;
	}, {});

	const remoteEnvironmentVariable = Object.keys(socketMappings).reduce((acc: { [key: string]: string }, socketName: string) => {
		const mapping = socketMappings[socketName];
		acc[socketName] = mapping.remotePath;
		return acc;
	}, {});

	console.log('Remote environment variable mappings:', remoteEnvironmentVariable);

	var plex1 = multiplex(function onStream(stream, id) {
		if (typeof id === 'string' && api[id]) {
			const conn = api[id]();
			conn.pipe(stream);
			stream.pipe(conn);
			console.log(`Connected ${id} stream to container socket`);
		} else {
			console.error(`Unknown stream id: ${id}`);
			stream.end();
		}
	});

	console.log('multiplex streams created');

	const devcontainerMetadata = JSON.parse(spawnSync('docker', ['inspect', container_id, '--format', '{{ index .Config.Labels "devcontainer.metadata" }}']).stdout.toString());
	const remoteUser = devcontainerMetadata.reduce((acc: string | null, curr: any) => {
		if (curr.remoteUser) {
			acc = curr.remoteUser;
		}
		return acc;
	}, null);

	console.log(`Remote user from devcontainer metadata: ${remoteUser}`);

	const childPath = vscode.Uri.joinPath(context.extensionUri, 'dist', 'remoteServer.js');

	spawnSync('docker', ['cp', childPath.fsPath, `${container_id}:/tmp/container.js`]);
	console.log(`Copied container.js into container ${container_id}`);

	spawnSync('docker', ['exec', container_id, 'chown', `${remoteUser}:${remoteUser}`, '/tmp/container.js']);
	console.log(`Changed ownership of container.js to ${remoteUser} in container ${container_id}`);

	const child = spawn('docker', ['exec', '-i', '--user', remoteUser, '--env', `REMOTE_SOCKET_MAPPINGS=${JSON.stringify(remoteEnvironmentVariable)}`, container_id, 'node', '/tmp/container.js']);
	childProcesses.push(child);

	child.stderr.on('data', (data) => {
		console.error(`Child stderr: ${data}`);
	});

	console.log(`child process spawned with PID ${child.pid}`);

	plex1.pipe(child.stdin);
	child.stdout.pipe(plex1);

}
