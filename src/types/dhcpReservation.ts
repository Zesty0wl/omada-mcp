/** A DHCP reservation, as GET /sites/{siteId}/setting/service/dhcp returns it. */
export interface DhcpReservation {
    id?: string;
    description?: string;
    /** LAN network the reservation belongs to. */
    netId?: string;
    netName?: string;
    mac: string;
    ip: string;
    /** Whether the reservation is enabled. Disabled reservations stay in the list. */
    status?: boolean;
    exportToIpMacBinding?: boolean;
    clientName?: string;
    [key: string]: unknown;
}
