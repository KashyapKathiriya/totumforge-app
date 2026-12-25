import type { Output, Sample } from "../../core/contract";

/* Test certificates made for these samples. Their private keys were thrown away. */
const CA = `-----BEGIN CERTIFICATE-----
MIIB7DCCAZGgAwIBAgIUXzQ6kOrv0RsdAZb57Qw/0JxVprYwCgYIKoZIzj0EAwIw
QjELMAkGA1UEBhMCSU4xGTAXBgNVBAoMEEV4YW1wbGUgV29ya3Nob3AxGDAWBgNV
BAMMD0V4YW1wbGUgVGVzdCBDQTAgFw0yNjEyMjUxMDIwMDFaGA8yMDUxMDgxNjEw
MjAwMVowQjELMAkGA1UEBhMCSU4xGTAXBgNVBAoMEEV4YW1wbGUgV29ya3Nob3Ax
GDAWBgNVBAMMD0V4YW1wbGUgVGVzdCBDQTBZMBMGByqGSM49AgEGCCqGSM49AwEH
A0IABEMNiZyTsyYapIBPuYdGhyLiwiFFTXhp+jxVpLPtLSijuC1Uo61OPSFqPG+T
0CkseIe0b2mn6YJoPaWTHQilxz2jYzBhMB0GA1UdDgQWBBT+HmH5DQxRiJPaL6hh
s+CwnFqA7TAfBgNVHSMEGDAWgBT+HmH5DQxRiJPaL6hhs+CwnFqA7TAPBgNVHRMB
Af8EBTADAQH/MA4GA1UdDwEB/wQEAwIBBjAKBggqhkjOPQQDAgNJADBGAiEAqb6S
mZKI3//9afGslMgw4a/22fqaDlSZVnQE7Ci2Kb8CIQDXZFyYx+DD7agJT/jo/qXN
SAENzuwskkBdlZKbHBr+ZQ==
-----END CERTIFICATE-----`;
const LEAF = `-----BEGIN CERTIFICATE-----
MIICtTCCAlqgAwIBAgIEEjSrzTAKBggqhkjOPQQDAjBCMQswCQYDVQQGEwJJTjEZ
MBcGA1UECgwQRXhhbXBsZSBXb3Jrc2hvcDEYMBYGA1UEAwwPRXhhbXBsZSBUZXN0
IENBMB4XDTI2MTIyNTEwMjAwMVoXDTQ4MTExOTEwMjAwMVowGzEZMBcGA1UEAwwQ
c2hvcC5leGFtcGxlLmNvbTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABAnzBax0
7QeeK4sXXMhhz6VnDRbYXEVJl5qzIy5c/oa610NQQnq5GPfFklMaALVm/UuLJcCD
RmiFJsYGuNfRfbGjggFjMIIBXzBVBgNVHREETjBMghBzaG9wLmV4YW1wbGUuY29t
gg0qLmV4YW1wbGUuY29thwTAAAIKhxAgAQ24AAAAAAAAAAAAAAABgRFhZG1pbkBl
eGFtcGxlLmNvbTAMBgNVHRMBAf8EAjAAMA4GA1UdDwEB/wQEAwIHgDAdBgNVHSUE
FjAUBggrBgEFBQcDAQYIKwYBBQUHAwIwHQYDVR0OBBYEFOUYs7EsHWcwEH/+OqTp
LRn2+Ak/MB8GA1UdIwQYMBaAFP4eYfkNDFGIk9ovqGGz4LCcWoDtMF0GCCsGAQUF
BwEBBFEwTzAjBggrBgEFBQcwAYYXaHR0cDovL29jc3AuZXhhbXBsZS5jb20wKAYI
KwYBBQUHMAKGHGh0dHA6Ly9jYS5leGFtcGxlLmNvbS9jYS5jcnQwKgYDVR0fBCMw
ITAfoB2gG4YZaHR0cDovL2NhLmV4YW1wbGUuY29tL2NybDAKBggqhkjOPQQDAgNJ
ADBGAiEAyigTbu15wQCBQAgTWjO4j8/+T/1ajOdPoUj2TKB0bv0CIQD5hjSXOdnY
OaEWMwMiCrm2VXGclhaI4P+mZhoTVZZoYA==
-----END CERTIFICATE-----`;
const REQUEST = `-----BEGIN CERTIFICATE REQUEST-----
MIIBPzCB5QIBADAbMRkwFwYDVQQDDBBzaG9wLmV4YW1wbGUuY29tMFkwEwYHKoZI
zj0CAQYIKoZIzj0DAQcDQgAECfMFrHTtB54rixdcyGHPpWcNFthcRUmXmrMjLlz+
hrrXQ1BCerkY98WSUxoAtWb9S4slwINGaIUmxga419F9saBoMGYGCSqGSIb3DQEJ
DjFZMFcwVQYDVR0RBE4wTIIQc2hvcC5leGFtcGxlLmNvbYINKi5leGFtcGxlLmNv
bYcEwAACCocQIAENuAAAAAAAAAAAAAAAAYERYWRtaW5AZXhhbXBsZS5jb20wCgYI
KoZIzj0EAwIDSQAwRgIhAOcjjdvW9Wox7KUMjonSgFWcySUk2WPwhTZWj+dVntjK
AiEAgXL0DxGD7pmHFjYHzzFCREhb2rhHNyk9ptFZyIRS+xg=
-----END CERTIFICATE REQUEST-----`;
const RSA = `-----BEGIN CERTIFICATE-----
MIIDFTCCAf2gAwIBAgIULIZ6RC0f7NSU2cMaSZ6+yVAg53gwDQYJKoZIhvcNAQEL
BQAwGjEYMBYGA1UEAwwPb2xkLmV4YW1wbGUuY29tMB4XDTI2MTIyNTEwMjAwMVoX
DTI2MTIyNjEwMjAwMVowGjEYMBYGA1UEAwwPb2xkLmV4YW1wbGUuY29tMIIBIjAN
BgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA9ZCgpXB8sRhx+OZx3MZZyxXXWALL
hhuO5y5QVrkKbuEtJxRzvX81V/WfPus7uZjrNrCjqafUHJCGx/exJFhXEGObIGUW
hbEj8JOtnaJxjO95bzzZg0o7NBD5pnLSk9adXPONb3YaK3cv1DWUgfUu11rkrFV/
Dxu0nOuTob68kNokg0GwcRHoysqiBos2xuzhQ6duGKQBK2zYuLfXmgoviMNbk2pj
la04BC4256j7CYQ+wVY90syVr8Jid7+Xz7Vxnh40NcT+3rQmlKrp0FdqJxE357lD
/o9iS0Xjmxh7QTAfC+prc86egGDNaMQsELF4PIPPMDgUD7r5BO/YV+U3zwIDAQAB
o1MwUTAdBgNVHQ4EFgQUd4YnJh/l6ET1rf8XU0UNk8VZidswHwYDVR0jBBgwFoAU
d4YnJh/l6ET1rf8XU0UNk8VZidswDwYDVR0TAQH/BAUwAwEB/zANBgkqhkiG9w0B
AQsFAAOCAQEAd85/kmgDmreyfpWgtEGvoU7BqY3huYByqw1f5z3hAXngYEz3IUel
cxK/gSpVa8nCWJcZETHGU2/zhw2SR9OuDyv6lyqX8hQieelyrkHSke9mhTm6jsd8
nn6ulmClRRzzbC9LQ0qbl7perKPDZ2Cgg17iC/z2fkO2IQpJoofK6cnn5B0ZxeuT
ONE/08cSMtooiV8JojEnvAhWiePL38/15NuMmWRvVqT9NxA9IrBAW87Un5l5Bt3w
zsL3WLnB3rQJyvQ3ShcENfS5DubLU29XSJFyHN7xwYuxFMJNCh5IrQA/lNcBopli
NMlxkM/ivjBoCg0B77SRxi0x97Ml0W9zkA==
-----END CERTIFICATE-----`;
const ED25519 = `-----BEGIN CERTIFICATE-----
MIIBSDCB+6ADAgECAhRRI/Uxo4SwHVNi1TGS7Ndet27neTAFBgMrZXAwGTEXMBUG
A1UEAwwOZWQuZXhhbXBsZS5jb20wIBcNMjYxMjI1MTAyMDAxWhgPMjA1MTA4MTYx
MDIwMDFaMBkxFzAVBgNVBAMMDmVkLmV4YW1wbGUuY29tMCowBQYDK2VwAyEAVqd3
Rnv7bzPG3sKL8MRS8sN8Z1oq2TVnK4bkW7My5cWjUzBRMB0GA1UdDgQWBBSKci2r
UTo3VkgfeEV1ssO44xRpfzAfBgNVHSMEGDAWgBSKci2rUTo3VkgfeEV1ssO44xRp
fzAPBgNVHRMBAf8EBTADAQH/MAUGAytlcANBAJylY0oNiNRQFwSJyxrWp0+WKCwA
zgiV4SWTHFi/Q0ilYpnc8h9KSKBQxbVuNVI0sXfkvsEOK+U0LtCUJeSJmw0=
-----END CERTIFICATE-----`;
const OLD = `-----BEGIN CERTIFICATE-----
MIIBHDCBwgIBATAKBggqhkjOPQQDAjAaMRgwFgYDVQQDDA9vbGQuZXhhbXBsZS5j
b20wHhcNMjAwMTAxMDAwMDAwWhcNMjEwMTAxMDAwMDAwWjAaMRgwFgYDVQQDDA9v
bGQuZXhhbXBsZS5jb20wWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAAQV3GgaRGot
3GRLZrC/Uo0BnoYVu6Js2/Xdg6uc17aE0x4hjb2RmD0FjlNgwJx4ona6JeMJ6qk7
83e/ruYY2y/0MAoGCCqGSM49BAMCA0kAMEYCIQCGI8A8hHJyfgmgNru4vQl2OzsX
hmAsv+1IhdC0nxfS9AIhAItEkwEBHIWI50pehBFmLQbC/fXG52MwehU5nTT4Og6X
-----END CERTIFICATE-----`;

const shows = (wanted: Record<string, RegExp>) => (output: Output) => {
  if (output.kind !== "record") throw new Error("Expected a record");
  for (const [label, pattern] of Object.entries(wanted)) {
    const row = output.rows.find((r) => r.label === label);
    const found = `${row?.value} ${row?.note ?? ""}`;
    if (!row || !pattern.test(found)) throw new Error(`${label}: ${found}`);
  }
};
const gives = (name: string, certificate: string, wanted: Record<string, RegExp>): Sample => ({
  name,
  inputs: { certificate },
  expect: shows(wanted),
});
const der = (pem: string) => Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));

const samples: Sample[] = [
  gives("certificate fields", LEAF, {
    Subject: /^CN=shop\.example\.com /,
    Issuer: /^CN=Example Test CA, O=Example Workshop, C=IN /,
    "Valid until": /^2048-11-19 .* left$/,
    "Serial number": /^12:34:AB:CD /,
    "Public key": /P-256/,
    "Alternative names": /DNS:shop\.example\.com\nDNS:\*\.example\.com\nIP:192\.0\.2\.10\nIP:2001:db8::1\nemail:admin@example\.com/,
    "Key usage": /^Digital signature \(critical\)/,
    "Used for": /^Server, Client /,
    "SHA-256 fingerprint": /^1D:A4:BE:18:F7:0B:DB:2C/,
  }),
  gives("chain", `${LEAF}\n${CA}`, { "1 · Chain": /Signed by the issuer/, "2 · Chain": /own key/, "2 · Certificate authority": /^Yes/ }),
  gives("request", REQUEST, { Type: /CSR/, "Alternative names": /shop/, "Request signature": /own key/ }),
  gives("RSA", RSA, { "Public key": /^RSA 2048 bits exponent 65537$/, Chain: /own key/ }),
  gives("Ed25519", ED25519, { "Public key": /Ed25519/, Chain: /own key/ }),
  gives("expired", OLD, { "Valid until": /^2021-01-01 00:00:00 UTC expired/ }),
  {
    name: "DER file",
    inputs: { certificate: { name: "a.der", blob: new Blob([der(CA)]) } },
    expect: shows({ Subject: /Example Test CA/ }),
  },
  { name: "empty", inputs: { certificate: "" }, error: "invalid_input" },
  { name: "cut short", inputs: { certificate: LEAF.slice(0, 300) + "\n-----END CERTIFICATE-----" }, error: "invalid_input" },
  { name: "private key", inputs: { certificate: "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----" }, error: "invalid_input" },
];
export default samples;
