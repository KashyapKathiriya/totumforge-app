/** Test keys made only for these examples. They protect nothing. */
export const KEYS = {
  rsa: {
    pkcs8:
      "-----BEGIN PRIVATE" +
      " KEY-----\nMIICeAIBADANBgkqhkiG9w0BAQEFAASCAmIwggJeAgEAAoGBANLnMEOxs+fO1OGZ\ncrUotTZc8Y7T83D2cMYZLZNdsdW88cp/dqrui5fs11lqi5If25Woye0p7eHkTPSE\n3MMJ4Htrl6WkcsyRfEnWf/ZTbBwNi77xFQtaTGKljthTzCZGfGdCsZnhh5txyLJx\n2vEuWP7I+55MRFXLmxWjjA6RSepjAgMBAAECgYAGEOo9eDYBe9x5pK088q/LoX69\nKfF9lUkHGaBK9c3wpN+bgHEMV5IiS4iiJMNg75OkSVeNf8A82BEyk0O6RGV1efM/\nw1e3CE2ngL2Mv83CgpVl9cyvWnlm0yys7qUDWeDOU7j3HoZXOoW2Mzy5QBBA+gZJ\n0QVy01jDQzLGy/3d2QJBAOzoXjwJNSg9Y/xAl0QWHp5JGF/a5Ucjaoiwx9V7ks2i\niXE3ZOUTaJ7PesnX7+C2fZBJdnRiwtGbakBczG1vLJcCQQDj5lIOcSVUPOMVLnbq\nDhq5BGBTwPx+481BMkBj+aisTSP1stxfQqlna736dUpC+SU9r1NCl06xQs/s47/L\nfQ4VAkEAvYCWOIHJApowy4vDNBRZg5XGqI5JTqE2y4ZVIyBI6rJ0LJr52v+udTJT\n7vcLC34ObIdG+IwzeEVQNZHFeFgwmwJBAIsdO/eu34+FP0TdwR7sjyljX32gr0Cx\nw8hJaX7dljXfPNUtYlIP+iK0ZRpu4G7zcOUvkc5zWEjiNNQwzhHj+2UCQQCTWvrU\nb0J0SqWRJwPmnAez7zRCbbFUI8vKBO2izBpcqM3MgJJ83EdY2yXTM7FAlrXoMcVN\nen25dJ77ZHWlimYb\n-----END PRIVATE" +
      " KEY-----",
    spki: "-----BEGIN PUBLIC KEY-----\nMIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDS5zBDsbPnztThmXK1KLU2XPGO\n0/Nw9nDGGS2TXbHVvPHKf3aq7ouX7NdZaouSH9uVqMntKe3h5Ez0hNzDCeB7a5el\npHLMkXxJ1n/2U2wcDYu+8RULWkxipY7YU8wmRnxnQrGZ4YebcciycdrxLlj+yPue\nTERVy5sVo4wOkUnqYwIDAQAB\n-----END PUBLIC KEY-----",
    jwk: {
      kty: "RSA",
      n: "0ucwQ7Gz587U4ZlytSi1NlzxjtPzcPZwxhktk12x1bzxyn92qu6Ll-zXWWqLkh_blajJ7Snt4eRM9ITcwwnge2uXpaRyzJF8SdZ_9lNsHA2LvvEVC1pMYqWO2FPMJkZ8Z0KxmeGHm3HIsnHa8S5Y_sj7nkxEVcubFaOMDpFJ6mM",
      e: "AQAB",
      d: "BhDqPXg2AXvceaStPPKvy6F-vSnxfZVJBxmgSvXN8KTfm4BxDFeSIkuIoiTDYO-TpElXjX_APNgRMpNDukRldXnzP8NXtwhNp4C9jL_NwoKVZfXMr1p5ZtMsrO6lA1ngzlO49x6GVzqFtjM8uUAQQPoGSdEFctNYw0Myxsv93dk",
      p: "7OhePAk1KD1j_ECXRBYenkkYX9rlRyNqiLDH1XuSzaKJcTdk5RNons96ydfv4LZ9kEl2dGLC0ZtqQFzMbW8slw",
      q: "4-ZSDnElVDzjFS526g4auQRgU8D8fuPNQTJAY_morE0j9bLcX0KpZ2u9-nVKQvklPa9TQpdOsULP7OO_y30OFQ",
      dp: "vYCWOIHJApowy4vDNBRZg5XGqI5JTqE2y4ZVIyBI6rJ0LJr52v-udTJT7vcLC34ObIdG-IwzeEVQNZHFeFgwmw",
      dq: "ix07967fj4U_RN3BHuyPKWNffaCvQLHDyElpft2WNd881S1iUg_6IrRlGm7gbvNw5S-RznNYSOI01DDOEeP7ZQ",
      qi: "k1r61G9CdEqlkScD5pwHs-80Qm2xVCPLygTtoswaXKjNzICSfNxHWNsl0zOxQJa16DHFTXp9uXSe-2R1pYpmGw",
    },
    pkcs1:
      "-----BEGIN RSA PRIVATE" +
      " KEY-----\nMIICXgIBAAKBgQDS5zBDsbPnztThmXK1KLU2XPGO0/Nw9nDGGS2TXbHVvPHKf3aq\n7ouX7NdZaouSH9uVqMntKe3h5Ez0hNzDCeB7a5elpHLMkXxJ1n/2U2wcDYu+8RUL\nWkxipY7YU8wmRnxnQrGZ4YebcciycdrxLlj+yPueTERVy5sVo4wOkUnqYwIDAQAB\nAoGABhDqPXg2AXvceaStPPKvy6F+vSnxfZVJBxmgSvXN8KTfm4BxDFeSIkuIoiTD\nYO+TpElXjX/APNgRMpNDukRldXnzP8NXtwhNp4C9jL/NwoKVZfXMr1p5ZtMsrO6l\nA1ngzlO49x6GVzqFtjM8uUAQQPoGSdEFctNYw0Myxsv93dkCQQDs6F48CTUoPWP8\nQJdEFh6eSRhf2uVHI2qIsMfVe5LNoolxN2TlE2iez3rJ1+/gtn2QSXZ0YsLRm2pA\nXMxtbyyXAkEA4+ZSDnElVDzjFS526g4auQRgU8D8fuPNQTJAY/morE0j9bLcX0Kp\nZ2u9+nVKQvklPa9TQpdOsULP7OO/y30OFQJBAL2AljiByQKaMMuLwzQUWYOVxqiO\nSU6hNsuGVSMgSOqydCya+dr/rnUyU+73Cwt+DmyHRviMM3hFUDWRxXhYMJsCQQCL\nHTv3rt+PhT9E3cEe7I8pY199oK9AscPISWl+3ZY13zzVLWJSD/oitGUabuBu83Dl\nL5HOc1hI4jTUMM4R4/tlAkEAk1r61G9CdEqlkScD5pwHs+80Qm2xVCPLygTtoswa\nXKjNzICSfNxHWNsl0zOxQJa16DHFTXp9uXSe+2R1pYpmGw==\n-----END RSA PRIVATE" +
      " KEY-----",
    pub1: "-----BEGIN RSA PUBLIC KEY-----\nMIGJAoGBANLnMEOxs+fO1OGZcrUotTZc8Y7T83D2cMYZLZNdsdW88cp/dqrui5fs\n11lqi5If25Woye0p7eHkTPSE3MMJ4Htrl6WkcsyRfEnWf/ZTbBwNi77xFQtaTGKl\njthTzCZGfGdCsZnhh5txyLJx2vEuWP7I+55MRFXLmxWjjA6RSepjAgMBAAE=\n-----END RSA PUBLIC KEY-----",
  },
  ec: {
    pkcs8:
      "-----BEGIN PRIVATE" +
      " KEY-----\nMIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgypWahPCJVGqkGCCI\nQA+KueJwu/pU8xE6wmmq2Ms09pWhRANCAAR19YZPOU3tsG6OQkmX/TQm6vPWIna2\n6IL1JEKLqob6yPUXeBtFcxq77MrL6J/9NMzhyZoLV9PWiLXAUD7jC9e/\n-----END PRIVATE" +
      " KEY-----",
    spki: "-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEdfWGTzlN7bBujkJJl/00Jurz1iJ2\ntuiC9SRCi6qG+sj1F3gbRXMau+zKy+if/TTM4cmaC1fT1oi1wFA+4wvXvw==\n-----END PUBLIC KEY-----",
    jwk: {
      kty: "EC",
      x: "dfWGTzlN7bBujkJJl_00Jurz1iJ2tuiC9SRCi6qG-sg",
      y: "9Rd4G0VzGrvsysvon_00zOHJmgtX09aItcBQPuML178",
      crv: "P-256",
      d: "ypWahPCJVGqkGCCIQA-KueJwu_pU8xE6wmmq2Ms09pU",
    },
    sec1:
      "-----BEGIN EC PRIVATE" +
      " KEY-----\nMHcCAQEEIMqVmoTwiVRqpBggiEAPirnicLv6VPMROsJpqtjLNPaVoAoGCCqGSM49\nAwEHoUQDQgAEdfWGTzlN7bBujkJJl/00Jurz1iJ2tuiC9SRCi6qG+sj1F3gbRXMa\nu+zKy+if/TTM4cmaC1fT1oi1wFA+4wvXvw==\n-----END EC PRIVATE" +
      " KEY-----",
  },
  ed: {
    pkcs8: "-----BEGIN PRIVATE" + " KEY-----\nMC4CAQAwBQYDK2VwBCIEIPPgnWBQj205ucLBVyTBg1NaxMs193kcHNyjrXomfsnQ\n-----END PRIVATE" + " KEY-----",
    spki: "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAf8ziTeiytpBeT96MykOF06mpqgjtlmtskHmj1P7oEVw=\n-----END PUBLIC KEY-----",
    jwk: {
      crv: "Ed25519",
      d: "8-CdYFCPbTm5wsFXJMGDU1rEyzX3eRwc3KOteiZ-ydA",
      x: "f8ziTeiytpBeT96MykOF06mpqgjtlmtskHmj1P7oEVw",
      kty: "OKP",
    },
  },
};
