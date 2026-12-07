import { type AddressInfo } from 'node:net';
import { createServer } from 'node:http';
import type express from 'express';

export interface RunningTestServer {
    readonly origin: string;
    close(): Promise<void>;
}

export async function startLoopbackServer(
    app: express.Express
): Promise<RunningTestServer> {
    const server = createServer(app);
    await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => {
            server.off('error', reject);
            resolve();
        });
    });
    const address = server.address() as AddressInfo;

    return {
        origin: `http://127.0.0.1:${address.port}`,
        close: () =>
            new Promise((resolve, reject) => {
                server.close((error) => (error ? reject(error) : resolve()));
                server.closeAllConnections();
            }),
    };
}
