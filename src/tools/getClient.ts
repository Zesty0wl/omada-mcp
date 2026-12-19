import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import type { OmadaClient } from '../omadaClient/index.js';
import { clientIdSchema, toToolResult, wrapToolHandler } from '../server/common.js';

export function registerGetClientTool(server: McpServer, client: OmadaClient): void {
    server.registerTool(
        'getClient',
        {
            description:
                'Fetch a client by MAC address (any format) or client ID, with its settings: DHCP reservation (ipSetting: ' +
                'useFixedAddr is true while an enabled reservation exists, ip is the reserved address), rate limit and ' +
                'lock-to-AP. Finds offline clients by MAC too. Prefer the MAC: a client ID only resolves where the client list includes IDs ' +
                '(firmware 6.2.14.12 leaves them out), and only while the client is connected.',
            inputSchema: clientIdSchema.shape,
        },
        wrapToolHandler('getClient', async ({ clientId, siteId }) => {
            const found = await client.getClient(clientId, siteId);
            if (!found) {
                throw new Error(
                    `No client ${clientId} on this site. A MAC address finds any client the controller knows, online or not; ` +
                        'a client ID only resolves on firmware whose client list includes IDs, and only while the client is connected.'
                );
            }
            return toToolResult(found);
        })
    );
}
