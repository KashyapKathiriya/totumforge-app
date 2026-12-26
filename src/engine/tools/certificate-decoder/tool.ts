import { defineTool } from "../../core/contract";

export default defineTool({
  slug: "certificate-decoder",
  ref: "SEC-10",
  name: "Certificate decoder",
  description: "Read certificates, requests and chains",
  category: "security",
  aliases: ["x509", "ssl certificate", "tls certificate", "csr decoder", "pem", "fingerprint"],
  layout: "transform",
  network: "none",
  limits: "Files up to 1 MB",
  inputs: [
    {
      id: "certificate",
      kind: "text",
      label: "Certificate",
      placeholder: "Paste PEM, or open a .pem, .crt, .der or .csr file",
      sample:
        "-----BEGIN CERTIFICATE-----\nMIICtTCCAlqgAwIBAgIEEjSrzTAKBggqhkjOPQQDAjBCMQswCQYDVQQGEwJJTjEZ\nMBcGA1UECgwQRXhhbXBsZSBXb3Jrc2hvcDEYMBYGA1UEAwwPRXhhbXBsZSBUZXN0\nIENBMB4XDTI2MTIyNTEwMjAwMVoXDTQ4MTExOTEwMjAwMVowGzEZMBcGA1UEAwwQ\nc2hvcC5leGFtcGxlLmNvbTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABAnzBax0\n7QeeK4sXXMhhz6VnDRbYXEVJl5qzIy5c/oa610NQQnq5GPfFklMaALVm/UuLJcCD\nRmiFJsYGuNfRfbGjggFjMIIBXzBVBgNVHREETjBMghBzaG9wLmV4YW1wbGUuY29t\ngg0qLmV4YW1wbGUuY29thwTAAAIKhxAgAQ24AAAAAAAAAAAAAAABgRFhZG1pbkBl\neGFtcGxlLmNvbTAMBgNVHRMBAf8EAjAAMA4GA1UdDwEB/wQEAwIHgDAdBgNVHSUE\nFjAUBggrBgEFBQcDAQYIKwYBBQUHAwIwHQYDVR0OBBYEFOUYs7EsHWcwEH/+OqTp\nLRn2+Ak/MB8GA1UdIwQYMBaAFP4eYfkNDFGIk9ovqGGz4LCcWoDtMF0GCCsGAQUF\nBwEBBFEwTzAjBggrBgEFBQcwAYYXaHR0cDovL29jc3AuZXhhbXBsZS5jb20wKAYI\nKwYBBQUHMAKGHGh0dHA6Ly9jYS5leGFtcGxlLmNvbS9jYS5jcnQwKgYDVR0fBCMw\nITAfoB2gG4YZaHR0cDovL2NhLmV4YW1wbGUuY29tL2NybDAKBggqhkjOPQQDAgNJ\nADBGAiEAyigTbu15wQCBQAgTWjO4j8/+T/1ajOdPoUj2TKB0bv0CIQD5hjSXOdnY\nOaEWMwMiCrm2VXGclhaI4P+mZhoTVZZoYA==\n-----END CERTIFICATE-----\n-----BEGIN CERTIFICATE-----\nMIIB7DCCAZGgAwIBAgIUXzQ6kOrv0RsdAZb57Qw/0JxVprYwCgYIKoZIzj0EAwIw\nQjELMAkGA1UEBhMCSU4xGTAXBgNVBAoMEEV4YW1wbGUgV29ya3Nob3AxGDAWBgNV\nBAMMD0V4YW1wbGUgVGVzdCBDQTAgFw0yNjEyMjUxMDIwMDFaGA8yMDUxMDgxNjEw\nMjAwMVowQjELMAkGA1UEBhMCSU4xGTAXBgNVBAoMEEV4YW1wbGUgV29ya3Nob3Ax\nGDAWBgNVBAMMD0V4YW1wbGUgVGVzdCBDQTBZMBMGByqGSM49AgEGCCqGSM49AwEH\nA0IABEMNiZyTsyYapIBPuYdGhyLiwiFFTXhp+jxVpLPtLSijuC1Uo61OPSFqPG+T\n0CkseIe0b2mn6YJoPaWTHQilxz2jYzBhMB0GA1UdDgQWBBT+HmH5DQxRiJPaL6hh\ns+CwnFqA7TAfBgNVHSMEGDAWgBT+HmH5DQxRiJPaL6hhs+CwnFqA7TAPBgNVHRMB\nAf8EBTADAQH/MA4GA1UdDwEB/wQEAwIBBjAKBggqhkjOPQQDAgNJADBGAiEAqb6S\nmZKI3//9afGslMgw4a/22fqaDlSZVnQE7Ci2Kb8CIQDXZFyYx+DD7agJT/jo/qXN\nSAENzuwskkBdlZKbHBr+ZQ==\n-----END CERTIFICATE-----\n",
      format: "code",
      acceptsFile: true,
      keepFile: true,
    },
  ],
  options: [],
});
