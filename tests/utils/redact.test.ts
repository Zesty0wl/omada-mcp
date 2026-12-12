import { describe, expect, it } from 'vitest';

import { assertNoRedactedPlaceholders, findRedactedPlaceholders, isSecretKey, REDACTED, redactSecrets } from '../../src/utils/redact.js';

describe('utils/redact', () => {
    describe('isSecretKey', () => {
        it.each([
            'password',
            'accountPassword',
            'bridgeSsidPassword',
            'coaPassword',
            'keyPassword',
            'imbPass',
            'psk',
            'encryptionPsk',
            'preSharedKey',
            'presharedKey',
            'secret',
            'builtInServerSecret',
            'shardedSecret',
            'token',
            'accessToken',
            'authToken',
            'privateKey',
            'securityKey',
            'simpleKey',
            'md5Key',
            'communityString',
            'authCode',
            'Authorization',
            'Cookie',
            'Csrf-Token',
            'api_key',
            'ppskPasswords',
            'secrets',
            'autoCreatePsks',
        ])('treats %s as a secret', (key) => {
            expect(isSecretKey(key)).toBe(true);
        });

        it.each([
            'passwordType',
            'pskSetting',
            'rekeyPskInterval',
            'intervalPskType',
            'key',
            'keys',
            'keyId',
            'searchKey',
            'publicKey',
            'x509Certificate',
            'username',
            'clientId',
            'passthrough',
            'bypass',
            'authType',
            'name',
        ])('does not treat %s as a secret', (key) => {
            expect(isSecretKey(key)).toBe(false);
        });
    });

    describe('redactSecrets', () => {
        it('redacts nested secrets as returned by site settings', () => {
            const settings = {
                site: { key: '62161b69029321559ad589d7', name: 'Default' },
                deviceAccount: { username: 'admin@example.com', password: 'hunter22' },
                bandSteering: { enable: true },
            };

            expect(redactSecrets(settings)).toEqual({
                site: { key: '62161b69029321559ad589d7', name: 'Default' },
                deviceAccount: { username: 'admin@example.com', password: REDACTED },
                bandSteering: { enable: true },
            });
        });

        it('redacts secrets inside arrays of objects and arrays of strings', () => {
            const value = {
                ssids: [
                    { name: 'Home', pskSetting: { securityKey: 'wifi-pass', versionPsk: 2 } },
                    { name: 'Guest', pskSetting: { securityKey: '' } },
                ],
                ppskPasswords: ['one', 'two'],
            };

            expect(redactSecrets(value)).toEqual({
                ssids: [
                    { name: 'Home', pskSetting: { securityKey: REDACTED, versionPsk: 2 } },
                    { name: 'Guest', pskSetting: { securityKey: '' } },
                ],
                ppskPasswords: [REDACTED, REDACTED],
            });
        });

        it('redacts every string under an object held by a secret key', () => {
            expect(redactSecrets({ secret: { value: 'abc', length: 3 } })).toEqual({
                secret: { value: REDACTED, length: 3 },
            });
        });

        it('keeps numbers, booleans and empty strings under secret keys', () => {
            expect(redactSecrets({ psk: 2, ppsk: true, autoCreatePsks: false, password: '' })).toEqual({
                psk: 2,
                ppsk: true,
                autoCreatePsks: false,
                password: '',
            });
        });

        it('does not change the input', () => {
            const input = { password: 'hunter22' };
            redactSecrets(input);
            expect(input.password).toBe('hunter22');
        });

        it('passes through primitives and null', () => {
            expect(redactSecrets('text')).toBe('text');
            expect(redactSecrets(42)).toBe(42);
            expect(redactSecrets(null)).toBeNull();
            expect(redactSecrets(undefined)).toBeUndefined();
        });

        it('copies shared references in full and marks only true cycles', () => {
            const shared = { name: 'Default' };
            const looped: Record<string, unknown> = { name: 'loop' };
            looped.self = looped;

            expect(redactSecrets({ a: shared, b: shared })).toEqual({ a: shared, b: shared });
            expect(redactSecrets(looped)).toEqual({ name: 'loop', self: '[Circular]' });
        });

        it('serializes objects with toJSON as JSON.stringify would', () => {
            const date = new Date('2026-12-12T00:00:00.000Z');
            expect(redactSecrets({ when: date })).toEqual({ when: '2026-12-12T00:00:00.000Z' });
        });
    });

    describe('placeholder guard', () => {
        it('finds placeholders anywhere in a body', () => {
            const body = { name: 'Home', pskSetting: { securityKey: REDACTED }, list: ['ok', REDACTED] };
            expect(findRedactedPlaceholders(body)).toEqual(['$.pskSetting.securityKey', '$.list[1]']);
        });

        it('accepts bodies without placeholders', () => {
            expect(() => assertNoRedactedPlaceholders(undefined)).not.toThrow();
            expect(() => assertNoRedactedPlaceholders({ password: 'real-value' })).not.toThrow();
        });

        it('refuses bodies that still hold placeholders', () => {
            expect(() => assertNoRedactedPlaceholders({ deviceAccount: { password: REDACTED } })).toThrow(/\$\.deviceAccount\.password/);
        });
    });
});
