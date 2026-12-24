// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

import { isIP } from 'node:net';

// A name copied from the address bar may come with https://, a port or a slash: keep just the name.
const nameOf = (s: string) => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[:/].*$/, '');

/**
 * Whether to answer a request with this Host header. Without a login, a hostile page could otherwise
 * point its own name at this server (DNS rebinding) and use the app. Such a page always sends its own
 * name, so `localhost`, IP addresses and the name in `origin` are safe to answer.
 */
export function isAllowedHost(host: string, origin: string): boolean {
  const lower = host.toLowerCase();
  // Without the port; an IPv6 address comes in brackets.
  const name = lower.startsWith('[') ? lower.slice(1, lower.indexOf(']')) : lower.replace(/:\d+$/, '');
  return name === 'localhost' || isIP(name) !== 0 || (name !== '' && name === nameOf(origin));
}
