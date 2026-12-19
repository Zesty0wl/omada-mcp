import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import type { OmadaClient } from '../omadaClient/index.js';
import { toToolResult, wrapToolHandler } from '../server/common.js';

const listDhcpReservationsSchema = z.object({
    siteId: z.string().min(1).optional(),
    search: z
        .string()
        .min(1)
        .optional()
        .describe('Only reservations whose MAC address, IP address or name contains this text, e.g. "9C-76-0E-84-7A-77" or "192.168.0.20"'),
});

export function registerListDhcpReservationsTool(server: McpServer, client: OmadaClient): void {
    server.registerTool(
        'listDhcpReservations',
        {
            description:
                'List the DHCP reservations (fixed IP addresses) for a site: MAC, reserved IP, LAN network, client name, ' +
                'description and whether each is enabled (status). Disabled reservations are included. Use search to look up ' +
                'one client or address; the controller cannot read a single reservation by MAC. Reserve or release an ' +
                "address with updateClient; getClient shows one client's reservation as ipSetting.",
            inputSchema: listDhcpReservationsSchema.shape,
        },
        wrapToolHandler('listDhcpReservations', async ({ siteId, search }) => toToolResult(await client.listDhcpReservations(siteId, search)))
    );
}
