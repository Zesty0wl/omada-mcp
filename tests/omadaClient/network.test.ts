import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NetworkOperations } from '../../src/omadaClient/network.js';
import type { RequestHandler } from '../../src/omadaClient/request.js';
import type { SiteOperations } from '../../src/omadaClient/site.js';
import type { OmadaApiResponse, PaginatedResult } from '../../src/types/index.js';

describe('NetworkOperations', () => {
    let networkOps: NetworkOperations;
    let mockRequest: RequestHandler;
    let mockSite: SiteOperations;
    let mockBuildPath: (path: string, version?: string) => string;

    beforeEach(() => {
        mockRequest = {
            get: vi.fn(),
            post: vi.fn(),
            put: vi.fn(),
            patch: vi.fn(),
            delete: vi.fn(),
            fetchPaginated: vi.fn(),
            ensureSuccess: vi.fn((response: OmadaApiResponse<unknown>) => {
                if (response.errorCode === 0) {
                    return response.result;
                }
                throw new Error(response.msg ?? 'API Error');
            }),
        } as unknown as RequestHandler;

        mockSite = {
            resolveSiteId: vi.fn((siteId?: string) => siteId ?? 'default-site'),
        } as unknown as SiteOperations;

        mockBuildPath = vi.fn((path: string, version = 'v1') => `/openapi/${version}/test-omadac${path}`);

        networkOps = new NetworkOperations(mockRequest, mockSite, mockBuildPath);
    });

    describe('getInternetInfo', () => {
        it('should fetch internet info for a site', async () => {
            const mockResponse: OmadaApiResponse<unknown> = {
                errorCode: 0,
                result: { wanType: 'static', ip: '192.168.1.1' },
            };

            vi.mocked(mockRequest.get).mockResolvedValue(mockResponse);

            const result = await networkOps.getInternetInfo('site-123');

            expect(mockSite.resolveSiteId).toHaveBeenCalledWith('site-123');
            expect(mockRequest.get).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/internet');
            expect(result).toEqual({ wanType: 'static', ip: '192.168.1.1' });
        });

        it('should use default site when siteId is not provided', async () => {
            const mockResponse: OmadaApiResponse<unknown> = {
                errorCode: 0,
                result: {},
            };

            vi.mocked(mockRequest.get).mockResolvedValue(mockResponse);

            await networkOps.getInternetInfo();

            expect(mockSite.resolveSiteId).toHaveBeenCalledWith(undefined);
        });
    });

    describe('getPortForwardingStatus', () => {
        it('should fetch port forwarding status for User type', async () => {
            const mockResult: PaginatedResult<unknown> = {
                data: [{ name: 'Rule1', externalPort: 80 }],
                totalRows: 1,
                currentPage: 1,
                currentSize: 1,
            };
            const mockResponse: OmadaApiResponse<PaginatedResult<unknown>> = {
                errorCode: 0,
                result: mockResult,
            };

            vi.mocked(mockRequest.get).mockResolvedValue(mockResponse);

            const result = await networkOps.getPortForwardingStatus('User', 'site-123', 1, 10);

            expect(mockRequest.get).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/insight/port-forwarding/User', {
                page: 1,
                pageSize: 10,
            });
            expect(result).toEqual(mockResult);
        });

        it('should fetch port forwarding status for UPnP type', async () => {
            const mockResult: PaginatedResult<unknown> = {
                data: [{ name: 'UPnP Rule', externalPort: 8080 }],
                totalRows: 1,
                currentPage: 1,
                currentSize: 1,
            };
            const mockResponse: OmadaApiResponse<PaginatedResult<unknown>> = {
                errorCode: 0,
                result: mockResult,
            };

            vi.mocked(mockRequest.get).mockResolvedValue(mockResponse);

            const result = await networkOps.getPortForwardingStatus('UPnP', 'site-123');

            expect(mockRequest.get).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/insight/port-forwarding/UPnP', {
                page: 1,
                pageSize: 10,
            });
            expect(result).toEqual(mockResult);
        });
    });

    describe('getLanNetworkList', () => {
        it('should fetch LAN network list using v2 API', async () => {
            const mockData = [
                { id: 'net1', name: 'LAN1', vlan: 10 },
                { id: 'net2', name: 'LAN2', vlan: 20 },
            ];

            vi.mocked(mockRequest.fetchPaginated).mockResolvedValue(mockData);

            const result = await networkOps.getLanNetworkList('site-123');

            expect(mockRequest.fetchPaginated).toHaveBeenCalledWith('/openapi/v2/test-omadac/sites/site-123/lan-networks');
            expect(result).toEqual(mockData);
        });
    });

    describe('getLanProfileList', () => {
        it('should fetch LAN profile list', async () => {
            const mockData = [
                { id: 'prof1', name: 'Profile1' },
                { id: 'prof2', name: 'Profile2' },
            ];

            vi.mocked(mockRequest.fetchPaginated).mockResolvedValue(mockData);

            const result = await networkOps.getLanProfileList('site-123');

            expect(mockRequest.fetchPaginated).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/lan-profiles');
            expect(result).toEqual(mockData);
        });
    });

    describe('getWlanGroupList', () => {
        it('should fetch WLAN group list', async () => {
            const mockData = [
                { id: 'wlan1', name: 'WLAN Group 1' },
                { id: 'wlan2', name: 'WLAN Group 2' },
            ];
            const mockResponse: OmadaApiResponse<unknown[]> = {
                errorCode: 0,
                result: mockData,
            };

            vi.mocked(mockRequest.get).mockResolvedValue(mockResponse);

            const result = await networkOps.getWlanGroupList('site-123');

            expect(mockRequest.get).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/wireless-network/wlans');
            expect(result).toEqual(mockData);
        });
    });

    describe('getSsidList', () => {
        it('should fetch SSID list for a WLAN group', async () => {
            const mockData = [
                { id: 'ssid1', name: 'WiFi-1' },
                { id: 'ssid2', name: 'WiFi-2' },
            ];

            vi.mocked(mockRequest.fetchPaginated).mockResolvedValue(mockData);

            const result = await networkOps.getSsidList('wlan-123', 'site-123');

            expect(mockRequest.fetchPaginated).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/wireless-network/wlans/wlan-123/ssids');
            expect(result).toEqual(mockData);
        });

        it('should throw error when wlanId is not provided', async () => {
            await expect(networkOps.getSsidList('', 'site-123')).rejects.toThrow(
                'A wlanId must be provided. Use getWlanGroupList to get available WLAN group IDs.'
            );
        });
    });

    describe('getSsidDetail', () => {
        it('should fetch detailed SSID information', async () => {
            const mockData = {
                id: 'ssid1',
                name: 'WiFi-1',
                security: 'WPA2',
                encryption: 'AES',
            };
            const mockResponse: OmadaApiResponse<unknown> = {
                errorCode: 0,
                result: mockData,
            };

            vi.mocked(mockRequest.get).mockResolvedValue(mockResponse);

            const result = await networkOps.getSsidDetail('wlan-123', 'ssid-456', 'site-123');

            expect(mockRequest.get).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/wireless-network/wlans/wlan-123/ssids/ssid-456');
            expect(result).toEqual(mockData);
        });

        it('should throw error when wlanId is not provided', async () => {
            await expect(networkOps.getSsidDetail('', 'ssid-456', 'site-123')).rejects.toThrow(
                'A wlanId must be provided. Use getWlanGroupList to get available WLAN group IDs.'
            );
        });

        it('should throw error when ssidId is not provided', async () => {
            await expect(networkOps.getSsidDetail('wlan-123', '', 'site-123')).rejects.toThrow(
                'An ssidId must be provided. Use getSsidList to get available SSID IDs.'
            );
        });
    });

    describe('getFirewallSetting', () => {
        it('should fetch firewall settings for a site', async () => {
            const mockData = {
                aclEnabled: true,
                rules: [{ name: 'Rule1', action: 'allow' }],
            };
            const mockResponse: OmadaApiResponse<unknown> = {
                errorCode: 0,
                result: mockData,
            };

            vi.mocked(mockRequest.get).mockResolvedValue(mockResponse);

            const result = await networkOps.getFirewallSetting('site-123');

            expect(mockRequest.get).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/firewall');
            expect(result).toEqual(mockData);
        });
    });

    describe('LAN network writes', () => {
        const ok: OmadaApiResponse<unknown> = { errorCode: 0, result: undefined };

        it('creates a LAN network with POST on the v2 path', async () => {
            vi.mocked(mockRequest.post).mockResolvedValue(ok);

            await networkOps.createLanNetwork({ name: 'IoT' }, 'site-123');

            expect(mockRequest.post).toHaveBeenCalledWith('/openapi/v2/test-omadac/sites/site-123/lan-networks', { name: 'IoT' });
        });

        it('updates a LAN network with PATCH on the v2 path', async () => {
            vi.mocked(mockRequest.patch).mockResolvedValue(ok);

            await networkOps.updateLanNetwork('net-1', { name: 'Default' }, 'site-123');

            expect(mockRequest.patch).toHaveBeenCalledWith('/openapi/v2/test-omadac/sites/site-123/lan-networks/net-1', { name: 'Default' });
        });

        it('deletes a LAN network on the v1 path', async () => {
            vi.mocked(mockRequest.delete).mockResolvedValue(ok);

            await networkOps.deleteLanNetwork('net-1', 'site-123');

            expect(mockRequest.delete).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/lan-networks/net-1');
        });
    });

    describe('port forwarding writes', () => {
        const ok: OmadaApiResponse<unknown> = { errorCode: 0, result: undefined };

        it('creates a rule with POST on the v1 NAT path', async () => {
            vi.mocked(mockRequest.post).mockResolvedValue(ok);

            await networkOps.createPortForwarding({ name: 'Plex' }, 'site-123');

            expect(mockRequest.post).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/nat/port-forwardings', { name: 'Plex' });
        });

        it('replaces a rule with PUT, the only method the controller routes there', async () => {
            vi.mocked(mockRequest.put).mockResolvedValue(ok);

            await networkOps.updatePortForwarding('pf-1', { name: 'Plex' });

            expect(mockRequest.put).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/default-site/nat/port-forwardings/pf-1', { name: 'Plex' });
        });

        it('deletes a rule on the v1 NAT path', async () => {
            vi.mocked(mockRequest.delete).mockResolvedValue(ok);

            await networkOps.deletePortForwarding('pf-1', 'site-123');

            expect(mockRequest.delete).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/nat/port-forwardings/pf-1');
        });

        it('throws when the controller rejects the write', async () => {
            vi.mocked(mockRequest.post).mockResolvedValue({ errorCode: -1505, msg: 'no permission' });

            await expect(networkOps.createPortForwarding({}, 'site-123')).rejects.toThrow('no permission');
        });
    });

    describe('updateLanProfile', () => {
        it('uses PATCH', async () => {
            vi.mocked(mockRequest.patch).mockResolvedValue({ errorCode: 0, result: undefined });

            await networkOps.updateLanProfile('prof-1', { name: 'Cameras' }, 'site-123');

            expect(mockRequest.patch).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/lan-profiles/prof-1', { name: 'Cameras' });
        });
    });

    describe('updateFirewallSetting', () => {
        it('uses PATCH', async () => {
            vi.mocked(mockRequest.patch).mockResolvedValue({ errorCode: 0, result: undefined });

            await networkOps.updateFirewallSetting({ synCookies: true }, 'site-123');

            expect(mockRequest.patch).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/firewall', { synCookies: true });
        });
    });

    describe('listLogs', () => {
        const page: PaginatedResult<unknown> = { totalRows: 0, currentPage: 1, currentSize: 10, data: [] };

        it('reads the Open API event log with a default seven-day window', async () => {
            vi.useFakeTimers();
            vi.setSystemTime(new Date('2026-09-02T12:00:00Z'));
            vi.mocked(mockRequest.get).mockResolvedValue({ errorCode: 0, result: page });

            try {
                await networkOps.listLogs('site-123', 2, 50);
            } finally {
                vi.useRealTimers();
            }

            const now = new Date('2026-09-02T12:00:00Z').getTime();
            expect(mockRequest.get).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/logs/events', {
                page: 2,
                pageSize: 50,
                'filters.timeStart': now - 7 * 24 * 60 * 60 * 1000,
                'filters.timeEnd': now,
            });
        });

        it('passes an explicit window and module', async () => {
            vi.mocked(mockRequest.get).mockResolvedValue({ errorCode: 0, result: page });

            await networkOps.listLogs('site-123', 1, 10, { timeStart: 1000, timeEnd: 2000, module: 'Client' });

            expect(mockRequest.get).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/logs/events', {
                page: 1,
                pageSize: 10,
                'filters.timeStart': 1000,
                'filters.timeEnd': 2000,
                'filters.module': 'Client',
            });
        });
    });

    describe('listEvents', () => {
        it('falls back to the Open API event log without web credentials', async () => {
            vi.mocked(mockRequest.get).mockResolvedValue({ errorCode: 0, result: { totalRows: 0, currentPage: 1, currentSize: 10, data: [] } });

            await networkOps.listEvents('site-123', 1, 10, { timeStart: 5, timeEnd: 6 });

            expect(mockRequest.get).toHaveBeenCalledWith(
                '/openapi/v1/test-omadac/sites/site-123/logs/events',
                expect.objectContaining({ 'filters.timeStart': 5, 'filters.timeEnd': 6 })
            );
        });
    });

    describe('listDhcpReservations', () => {
        it('reads every DHCP reservation', async () => {
            const reservations = [{ mac: '9C-76-0E-84-7A-77', ip: '192.168.68.242', status: true }];
            vi.mocked(mockRequest.fetchPaginated).mockResolvedValue(reservations);

            const result = await networkOps.listDhcpReservations('site-123');

            expect(mockRequest.fetchPaginated).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/setting/service/dhcp', {});
            expect(result).toEqual(reservations);
        });

        it('passes a search to the controller', async () => {
            vi.mocked(mockRequest.fetchPaginated).mockResolvedValue([]);

            await networkOps.listDhcpReservations('site-123', '9C-76-0E-84-7A-77');

            expect(mockRequest.fetchPaginated).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/setting/service/dhcp', {
                searchKey: '9C-76-0E-84-7A-77',
            });
        });
    });

    describe('listPortForwardings', () => {
        it('reads the configured NAT port forwarding rules', async () => {
            vi.mocked(mockRequest.fetchPaginated).mockResolvedValue([{ name: 'Web', externalPort: '443' }]);

            const result = await networkOps.listPortForwardings('site-123');

            expect(mockRequest.fetchPaginated).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/nat/port-forwardings');
            expect(result).toEqual([{ name: 'Web', externalPort: '443' }]);
        });
    });

    describe('listRoutes', () => {
        it('reads the static routing list', async () => {
            vi.mocked(mockRequest.fetchPaginated).mockResolvedValue([]);

            await networkOps.listRoutes('site-123');

            expect(mockRequest.fetchPaginated).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/routing/static-routings');
        });
    });

    describe('getSwitchPorts', () => {
        it('serves portList from the switch detail when the internal API is not configured', async () => {
            const ports = [{ port: 1, name: 'Port1' }];
            vi.mocked(mockRequest.get).mockResolvedValue({ errorCode: 0, result: { mac: 'AA', portList: ports } });

            const result = await networkOps.getSwitchPorts('AA', 'site-123');

            expect(mockRequest.get).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/switches/AA');
            expect(result).toEqual(ports);
        });
    });

    describe('listFirewallAcls', () => {
        it('falls back to the Open API gateway ACL list', async () => {
            vi.mocked(mockRequest.fetchPaginated).mockResolvedValue([]);

            await networkOps.listFirewallAcls('site-123');

            expect(mockRequest.fetchPaginated).toHaveBeenCalledWith('/openapi/v1/test-omadac/sites/site-123/acls/osg-acls');
        });
    });
});
