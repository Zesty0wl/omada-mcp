/**
 * Secret redaction shared by tool results and logs.
 *
 * The controller returns secrets in ordinary GET responses: the device account password in site
 * settings, WiFi PSKs, RADIUS secrets, PPPoE/L2TP passwords, SNMP community strings, private keys.
 * Anything this server hands to an MCP client or writes to a log passes through `redactSecrets`.
 */

export const REDACTED = '[REDACTED]';

/**
 * Field-name endings that hold a secret, compared after lower-casing and dropping everything but
 * letters and digits. Matching on the ending catches the controller's many variants
 * (`bridgeSsidPassword`, `encryptionPsk`, `builtInServerSecret`, `accessToken`) while leaving
 * settings about a secret alone (`passwordType`, `pskSetting`, `rekeyPskInterval`).
 */
const SECRET_SUFFIXES = [
    'password',
    'passwd',
    'passphrase',
    'imbpass',
    'psk',
    'presharedkey',
    'secret',
    'token',
    'privatekey',
    'securitykey',
    'simplekey',
    'md5key',
    'apikey',
    'communitystring',
    'authcode',
    'authorization',
    'cookie',
];

export function isSecretKey(key: string): boolean {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    const singular = normalized.endsWith('s') ? normalized.slice(0, -1) : normalized;
    return SECRET_SUFFIXES.some((suffix) => normalized.endsWith(suffix) || singular.endsWith(suffix));
}

/**
 * Return a copy of `value` with every secret replaced by `REDACTED`. Only non-empty strings under a
 * secret key are replaced: an empty string still shows that no secret is set, and numbers or
 * booleans under such keys are enums and flags (`versionPsk`, `ppsk: true`), not secrets.
 */
export function redactSecrets<T>(value: T): T {
    return redactValue(value, false, new Set()) as T;
}

function redactValue(value: unknown, secret: boolean, ancestors: Set<object>): unknown {
    if (typeof value === 'string') {
        return secret && value.length > 0 ? REDACTED : value;
    }

    if (value === null || typeof value !== 'object') {
        return value;
    }

    // Keep JSON.stringify's view of objects such as Date.
    const toJSON = (value as { toJSON?: unknown }).toJSON;
    if (typeof toJSON === 'function') {
        return redactValue(toJSON.call(value), secret, ancestors);
    }

    // `ancestors` holds only the objects on the current path, so a shared (non-circular) reference is
    // still copied in full wherever it appears.
    if (ancestors.has(value)) {
        return '[Circular]';
    }
    ancestors.add(value);

    let result: unknown;
    if (Array.isArray(value)) {
        result = value.map((entry) => redactValue(entry, secret, ancestors));
    } else {
        const copy: Record<string, unknown> = {};
        for (const [key, entry] of Object.entries(value)) {
            copy[key] = redactValue(entry, secret || isSecretKey(key), ancestors);
        }
        result = copy;
    }

    ancestors.delete(value);
    return result;
}

/**
 * List the paths in a request body that still hold the `REDACTED` placeholder. A body built from a
 * redacted tool result would otherwise overwrite the real secret on the controller with that text.
 */
export function findRedactedPlaceholders(value: unknown, path = '$'): string[] {
    if (value === REDACTED) {
        return [path];
    }

    if (value === null || typeof value !== 'object') {
        return [];
    }

    if (Array.isArray(value)) {
        return value.flatMap((entry, index) => findRedactedPlaceholders(entry, `${path}[${index}]`));
    }

    return Object.entries(value).flatMap(([key, entry]) => findRedactedPlaceholders(entry, `${path}.${key}`));
}

export function assertNoRedactedPlaceholders(body: unknown): void {
    const paths = findRedactedPlaceholders(body);
    if (paths.length > 0) {
        throw new Error(
            `Request not sent: ${paths.join(', ')} still hold the "${REDACTED}" placeholder that this server puts in ` +
                'place of secrets in its results. Sending it would replace the real value on the controller. Remove ' +
                'those fields, or set them to the real value.'
        );
    }
}
