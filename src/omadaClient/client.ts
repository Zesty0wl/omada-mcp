import type {
    ActiveClientInfo,
    ClientActivity,
    ClientPastConnection,
    GetClientActivityOptions,
    ListClientsPastConnectionsOptions,
    OmadaApiResponse,
    OmadaClientInfo,
    PaginatedResult,
} from '../types/index.js';

import type { RequestHandler } from './request.js';
import type { SiteOperations } from './site.js';

/** The controller's answer to GET /clients/{mac} for a MAC it has never seen: "This client does not exist." */
const CLIENT_DOES_NOT_EXIST = -41011;

/**
 * The MAC address in the controller's form (`AA-BB-CC-DD-EE-FF`), from any of the usual spellings: dashes,
 * colons or none, in either case. Returns undefined for anything that isn't a MAC address, such as a client ID.
 */
export function normalizeMac(value: string): string | undefined {
    const trimmed = value.trim();
    if (!/^[0-9a-f]{2}([-:]?)(?:[0-9a-f]{2}\1){4}[0-9a-f]{2}$/i.test(trimmed)) {
        return undefined;
    }
    return trimmed.replace(/[-:]/g, '').toUpperCase().match(/.{2}/g)?.join('-');
}

/**
 * Client-related operations for the Omada API.
 */
export class ClientOperations {
    constructor(
        private readonly request: RequestHandler,
        private readonly site: SiteOperations,
        private readonly buildPath: (path: string) => string
    ) {}

    /**
     * List all clients in a site.
     */
    public async listClients(siteId?: string): Promise<OmadaClientInfo[]> {
        const resolvedSiteId = this.site.resolveSiteId(siteId);
        return await this.request.fetchPaginated<OmadaClientInfo>(this.buildPath(`/sites/${encodeURIComponent(resolvedSiteId)}/clients`));
    }

    /**
     * Get a specific client by MAC address or client ID, with its settings.
     *
     * Reads GET /clients/{mac}, the client detail, which unlike the client list includes the client's DHCP
     * reservation (`ipSetting`), rate limit and lock-to-AP setting, and also covers clients that are offline:
     * the list only has clients that are connected. A client ID is looked up in the list first, so a client
     * given by ID is only found while it is connected. Returns undefined when the controller doesn't know the client.
     */
    public async getClient(identifier: string, siteId?: string): Promise<OmadaClientInfo | undefined> {
        const resolvedSiteId = this.site.resolveSiteId(siteId);
        let mac = normalizeMac(identifier);

        if (!mac) {
            const clients = await this.listClients(resolvedSiteId);
            const match = clients.find((client) => client.id === identifier || client.mac === identifier);
            if (!match) {
                return undefined;
            }
            mac = normalizeMac(match.mac) ?? match.mac;
        }

        const response = await this.request.get<OmadaApiResponse<OmadaClientInfo>>(
            this.buildPath(`/sites/${encodeURIComponent(resolvedSiteId)}/clients/${encodeURIComponent(mac)}`)
        );
        if (response.errorCode === CLIENT_DOES_NOT_EXIST) {
            return undefined;
        }
        return this.request.ensureSuccess(response);
    }

    /**
     * Get most active clients in a site (dashboard endpoint).
     * Returns clients sorted by total traffic.
     *
     * @param siteId - Optional site ID, uses default from config if not provided
     * @returns Array of active client information
     */
    public async listMostActiveClients(siteId?: string): Promise<ActiveClientInfo[]> {
        const resolvedSiteId = this.site.resolveSiteId(siteId);
        const response = await this.request.get<OmadaApiResponse<ActiveClientInfo[]>>(
            this.buildPath(`/sites/${encodeURIComponent(resolvedSiteId)}/dashboard/active-clients`)
        );
        return response.result ?? [];
    }

    /**
     * Get client activity statistics over time (dashboard endpoint).
     * Returns time-series data about new, active, and disconnected clients.
     *
     * @param options - Options including optional siteId, start, and end timestamps
     * @returns Array of client activity snapshots over time
     */
    public async listClientsActivity(options: GetClientActivityOptions = {}): Promise<ClientActivity[]> {
        const resolvedSiteId = this.site.resolveSiteId(options.siteId);
        const params: Record<string, unknown> = {};

        if (options.start !== undefined) {
            params.start = options.start;
        }
        if (options.end !== undefined) {
            params.end = options.end;
        }

        const response = await this.request.get<OmadaApiResponse<ClientActivity[]>>(
            this.buildPath(`/sites/${encodeURIComponent(resolvedSiteId)}/dashboard/client-activity`),
            params
        );
        return response.result ?? [];
    }

    /**
     * Get client past connection list (insight endpoint).
     * Returns historical client connection data with support for pagination, filtering, and sorting.
     *
     * @param options - Options including siteId, pagination, filters, and search parameters
     * @returns Array of client past connection information
     */
    public async listClientsPastConnections(options: ListClientsPastConnectionsOptions): Promise<ClientPastConnection[]> {
        const resolvedSiteId = this.site.resolveSiteId(options.siteId);
        const params: Record<string, unknown> = {
            page: options.page,
            pageSize: options.pageSize,
        };

        // Add optional sort parameter
        if (options.sortLastSeen !== undefined) {
            params['sorts.lastSeen'] = options.sortLastSeen;
        }

        // Add optional filter parameters
        if (options.timeStart !== undefined) {
            params['filters.timeStart'] = String(options.timeStart);
        }
        if (options.timeEnd !== undefined) {
            params['filters.timeEnd'] = String(options.timeEnd);
        }
        if (options.guest !== undefined) {
            params['filters.guest'] = String(options.guest);
        }

        // Add optional search parameter
        if (options.searchKey !== undefined) {
            params.searchKey = options.searchKey;
        }

        const response = await this.request.get<OmadaApiResponse<PaginatedResult<ClientPastConnection>>>(
            this.buildPath(`/sites/${encodeURIComponent(resolvedSiteId)}/insight/past-connection`),
            params
        );

        const result = this.request.ensureSuccess(response);
        return result.data ?? [];
    }
}
