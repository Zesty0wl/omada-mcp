/** A client's DHCP address setting, as the client detail endpoint returns it. */
export interface ClientIpSetting {
    /** Whether the client has an enabled DHCP reservation. A disabled reservation reads as false. */
    useFixedAddr?: boolean;
    /** LAN network the address belongs to. */
    netId?: string;
    /** The reserved address, or the last address the client had when it has no reservation. */
    ip?: string;
    serverType?: string;
    serverMac?: string;
}

export interface OmadaClientInfo {
    id?: string;
    mac: string;
    name?: string;
    hostName?: string;
    deviceType?: string;
    ssid?: string;
    ip?: string;
    siteId?: string;
    /** Only in the client detail (getClient), not in the client list. */
    ipSetting?: ClientIpSetting;
    /** Only in the client detail (getClient), not in the client list. */
    rateLimit?: Record<string, unknown>;
    /** Only in the client detail (getClient), not in the client list. */
    clientLockToApSetting?: Record<string, unknown>;
    [key: string]: unknown;
}
