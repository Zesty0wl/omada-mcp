import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import type { OmadaClient } from '../omadaClient/index.js';
import { deviceIdSchema, toToolResult, wrapToolHandler } from '../server/common.js';

export function registerGetDeviceTool(server: McpServer, client: OmadaClient): void {
    server.registerTool(
        'getDevice',
        {
            description: 'Fetch detailed information for a specific Omada device.',
            inputSchema: deviceIdSchema.shape,
        },
        wrapToolHandler('getDevice', async ({ deviceId, siteId }) => {
            const found = await client.getDevice(deviceId, siteId);
            if (!found) {
                throw new Error(`No device ${deviceId} on this site. Use listDevices or searchDevices to find its MAC address.`);
            }
            return toToolResult(found);
        })
    );
}
